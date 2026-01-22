import os
import json
from typing import Any
from urllib.parse import urlparse
from datetime import datetime as py_datetime

import pandas as pd
from pendulum import datetime
from markdownify import markdownify

from airflow.sdk import dag, task, Asset
from airflow.providers.amazon.aws.operators.athena import AthenaOperator
from airflow.providers.amazon.aws.sensors.athena import AthenaSensor
from airflow.providers.amazon.aws.hooks.athena import AthenaHook
from airflow.providers.amazon.aws.hooks.s3 import S3Hook

# Configurable Athena parameters using environment variables
ATHENA_DATABASE = os.getenv("ATHENA_DATABASE", "agentic_ai_db")
ATHENA_OUTPUT_LOCATION = os.getenv("ATHENA_OUTPUT_LOCATION", "s3://vsf-dev-ext-agentic-data/athena/")
ATHENA_CONN_ID = os.getenv("ATHENA_CONN_ID", "aws_default")
ATHENA_WORKGROUP = os.getenv("ATHENA_WORKGROUP", "agentic_ai_wg")

VEC_RAW_S3_URI = os.getenv("VEC_RAW_S3_URI")
VEC_MARKDOWN_S3_URI = os.getenv("VEC_MARKDOWN_S3_URI") 
VEC_SOURCE_QUERY = """
    SELECT event.*, 
           store.title AS store_title, 
           store.description AS store_description, 
           store.industry, 
           store.image_url AS store_image_url
      FROM vec_events AS event 
 LEFT JOIN vec_stores AS store 
        ON event.id = store.event_id 
     WHERE event_type = 'event' and event.status = 'published';
"""

@dag(
    start_date=datetime(2025, 1, 1),
    schedule="@daily",
    catchup=False,
    doc_md=__doc__,
    default_args={
        "owner": "data-engineering",
        "retries": 2,
        "retry_delay": 60,
    },
    tags=["vec", "data-pipeline", "aws"],
)
def vec_pipeline():
    run_query = AthenaOperator(
        task_id="run_athena_query",
        query=VEC_SOURCE_QUERY,
        database=ATHENA_DATABASE,
        output_location=ATHENA_OUTPUT_LOCATION,
        workgroup=ATHENA_WORKGROUP,
        aws_conn_id=ATHENA_CONN_ID,
    )
    wait_for_query = AthenaSensor(
        task_id="wait_for_query",
        query_execution_id="{{ task_instance.xcom_pull('run_athena_query') }}",
        aws_conn_id=ATHENA_CONN_ID,
        timeout=3600,
    )

    def _athena_results_to_dataframe(results: Any) -> pd.DataFrame:
        """
        Normalize AthenaHook.get_query_results output into a pandas DataFrame.
        Handles both:
        - Dict {"ResultSet": {"Rows": [{"Data": [{"VarCharValue": ...}, ...]}, ...]}} (boto3 get_query_results)
        - List[{"Data": [{"VarCharValue": ...}, ...]}, ...] (typical boto3 shape)
        - List[dict] already denormalized
        """
        if not results:
            return pd.DataFrame()

        # boto3 get_query_results shape (dict w/ ResultSet)
        if isinstance(results, dict) and "ResultSet" in results:
            rows = (results.get("ResultSet") or {}).get("Rows") or []
            if not rows:
                return pd.DataFrame()

            header = rows[0].get("Data", []) if isinstance(rows[0], dict) else []
            columns = [c.get("VarCharValue", "") for c in header]
            data_rows = []
            for row in rows[1:]:
                data = row.get("Data", []) if isinstance(row, dict) else []
                data_rows.append([c.get("VarCharValue", None) for c in data])
            return pd.DataFrame(data_rows, columns=columns)

        if isinstance(results, list) and isinstance(results[0], dict) and "Data" in results[0]:
            header = results[0].get("Data", [])
            columns = [c.get("VarCharValue", "") for c in header]
            rows = []
            for row in results[1:]:
                data = row.get("Data", []) if isinstance(row, dict) else []
                rows.append([c.get("VarCharValue", None) for c in data])
            return pd.DataFrame(rows, columns=columns)

        return pd.DataFrame(results)

    def _dedupe_dataframe_columns(df: pd.DataFrame) -> pd.DataFrame:
        """
        Ensure DataFrame column names are unique (required for df.to_json(orient="records")).
        If duplicates exist, suffix them with __dupN in a stable left-to-right order.
        """
        cols = list(df.columns)
        seen: dict[str, int] = {}
        new_cols: list[str] = []
        for c in cols:
            base = str(c)
            if base not in seen:
                seen[base] = 0
                new_cols.append(base)
            else:
                seen[base] += 1
                new_cols.append(f"{base}__dup{seen[base]}")
        if new_cols != cols:
            df = df.copy()
            df.columns = new_cols
        return df

    def _default_vec_s3_uris_from_athena_output(athena_output_location: str) -> tuple[str, str]:
        """
        Derive default S3 destinations from ATHENA_OUTPUT_LOCATION:
        - raw:      s3://<bucket>/vec/raw
        - markdown: s3://<bucket>/vec/markdown
        """
        parsed = urlparse(athena_output_location.rstrip("/"))
        bucket = parsed.netloc
        # Put vec outputs at bucket root by default to keep it simple.
        return f"s3://{bucket}/vec/raw", f"s3://{bucket}/vec/markdown"

    def _parse_s3_uri(s3_uri: str) -> tuple[str, str]:
        parsed = urlparse(s3_uri)
        if parsed.scheme != "s3" or not parsed.netloc:
            raise ValueError(f"Invalid S3 URI: {s3_uri}")
        return parsed.netloc, parsed.path.lstrip("/")

    def _to_int_ms(value: Any) -> int | None:
        if value is None:
            return None
        if isinstance(value, (int, float)):
            return int(value)
        s = str(value).strip()
        if not s:
            return None
        try:
            return int(float(s))
        except ValueError:
            return None

    def _format_time_range(start_ms: Any, end_ms: Any) -> str | None:
        start_ms_i = _to_int_ms(start_ms)
        end_ms_i = _to_int_ms(end_ms)
        if start_ms_i is None and end_ms_i is None:
            return None

        try:
            if start_ms_i is not None and end_ms_i is not None:
                start_dt = py_datetime.fromtimestamp(start_ms_i / 1000)
                end_dt = py_datetime.fromtimestamp(end_ms_i / 1000)
                if start_dt.date() == end_dt.date():
                    return f"{start_dt.strftime('%d/%m/%Y')}, từ {start_dt.strftime('%H:%M')} đến {end_dt.strftime('%H:%M')}"
                return f"Từ {start_dt.strftime('%d/%m/%Y %H:%M')} đến {end_dt.strftime('%d/%m/%Y %H:%M')}"
            if start_ms_i is not None:
                start_dt = py_datetime.fromtimestamp(start_ms_i / 1000)
                return start_dt.strftime("%d/%m/%Y %H:%M")
            end_dt = py_datetime.fromtimestamp(end_ms_i / 1000)  # type: ignore[arg-type]
            return end_dt.strftime("%d/%m/%Y %H:%M")
        except Exception:
            return None

    def _clean_value(value: Any) -> Any:
        if value is None:
            return None
        # pandas sometimes brings NaN/NaT
        try:
            if pd.isna(value):  # type: ignore[arg-type]
                return None
        except Exception:
            pass
        if isinstance(value, str) and value.strip() == "":
            return None
        return value

    def _html_to_markdown(content: Any) -> str | None:
        """Convert HTML content to Markdown using markdownify."""
        val = _clean_value(content)
        if val is None:
            return None
        try:
            return (markdownify(str(val), heading_style="ATX") or "").strip() or None
        except Exception:
            return str(val)

    @task(outlets=[Asset("vec_data")])
    def extract_vec_data_to_s3(**context) -> dict:
        query_execution_id = context["ti"].xcom_pull(task_ids="run_athena_query")
        hook = AthenaHook(aws_conn_id=ATHENA_CONN_ID)
        results = hook.get_query_results(query_execution_id)
        df = _dedupe_dataframe_columns(_athena_results_to_dataframe(results))

        default_raw_uri, default_md_uri = _default_vec_s3_uris_from_athena_output(ATHENA_OUTPUT_LOCATION)
        raw_base_uri = VEC_RAW_S3_URI or default_raw_uri
        bucket, raw_prefix = _parse_s3_uri(raw_base_uri)

        run_ts = context["dag_run"].run_after.strftime("%Y%m%d_%H%M%S")
        raw_key = f"{raw_prefix.rstrip('/')}/{run_ts}/vec_data.json" if raw_prefix else f"{run_ts}/vec_data.json"

        s3_hook = S3Hook(aws_conn_id=ATHENA_CONN_ID)
        s3_hook.load_string(
            string_data=df.to_json(orient="records", date_format="iso"),
            key=raw_key,
            bucket_name=bucket,
            replace=True,
        )

        return {
            "raw_s3_uri": f"s3://{bucket}/{raw_key}",
            "record_count": int(len(df)),
            "default_markdown_base_uri": VEC_MARKDOWN_S3_URI or default_md_uri,
            "run_ts": run_ts,
        }

    @task(outlets=[Asset("vec_markdown")])
    def render_and_upload_markdown(vec_data: dict, **context) -> str:
        """
        Reads raw JSON from S3, converts HTML description to Markdown,
        renders a single markdown file, and uploads it to S3.
        """
        raw_s3_uri = vec_data["raw_s3_uri"]
        markdown_base_uri = vec_data["default_markdown_base_uri"]
        run_ts = vec_data["run_ts"]

        s3_hook = S3Hook(aws_conn_id=ATHENA_CONN_ID)

        raw_bucket, raw_key = _parse_s3_uri(raw_s3_uri)
        raw_json = s3_hook.read_key(key=raw_key, bucket_name=raw_bucket) or ""
        records = json.loads(raw_json)
        if not isinstance(records, list) or not records:
            return ""

        # Pick group key from first record
        first = records[0] if records else {}
        group_key = "id" if "id" in first else ("event_id" if "event_id" in first else None)
        if group_key is None:
            raise ValueError("vec_data is missing required key 'id' (or 'event_id')")

        # Filter events only
        filtered = [r for r in records if str(r.get("event_type", "")).strip().lower() == "event"]

        # Group by key
        groups: dict[Any, list] = {}
        for r in filtered:
            k = r.get(group_key)
            groups.setdefault(k, []).append(r)

        parts = []
        for idx, (_, rows) in enumerate(groups.items()):
            if idx > 0:
                parts.append("\n---\n\n")

            def first_non_empty(key):
                for rr in rows:
                    vv = _clean_value(rr.get(key))
                    if vv is not None:
                        return vv
                return None

            title = first_non_empty("title") or "Sự kiện không có tên"
            start_time = first_non_empty("start_time")
            end_time = first_non_empty("end_time")
            location_title = first_non_empty("location_title")
            description_html = first_non_empty("description")
            image_url = first_non_empty("image_url")

            description_md = _html_to_markdown(description_html)

            parts.append(f"# {title}\n\n")

            time_str = _format_time_range(start_time, end_time)
            if time_str:
                parts.append(f"- Thời gian: {time_str}\n")
            if location_title:
                parts.append(f"- Địa điểm: {location_title}\n")
            if description_md:
                parts.append(f"- Thông tin sự kiện:\n\n{description_md}\n")
            if image_url:
                parts.append(f"\n![Hình ảnh]({image_url})\n")

        markdown_text = "".join(parts)
        if not markdown_text:
            return ""

        md_bucket, md_prefix = _parse_s3_uri(markdown_base_uri)
        md_key = f"{md_prefix.rstrip('/')}/{run_ts}/events_all.md" if md_prefix else f"{run_ts}/events_all.md"
        s3_hook.load_string(
            string_data=markdown_text,
            key=md_key,
            bucket_name=md_bucket,
            replace=True,
        )
        return f"s3://{md_bucket}/{md_key}"

    vec_data_ref = extract_vec_data_to_s3()
    markdown_result = render_and_upload_markdown(vec_data_ref)

    run_query >> wait_for_query >> vec_data_ref >> markdown_result

vec_pipeline()