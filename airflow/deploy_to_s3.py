#!/usr/bin/env python3
"""
Airflow S3 Deployment Script
============================
Deploy Airflow source code (DAGs, plugins, etc.) to AWS S3 bucket.

Usage:
    python deploy_to_s3.py --bucket your-bucket-name
    python deploy_to_s3.py --bucket your-bucket --prefix production/airflow
    python deploy_to_s3.py --bucket your-bucket --dags-only
"""

import argparse
import os
import sys
from pathlib import Path
from typing import Optional, List
from datetime import datetime

try:
    import boto3
    from botocore.exceptions import ClientError, NoCredentialsError, ProfileNotFound
except ImportError:
    print("Error: boto3 is required. Install it with: pip install boto3")
    sys.exit(1)


class Colors:
    """ANSI color codes for terminal output"""
    RED = '\033[0;31m'
    GREEN = '\033[0;32m'
    YELLOW = '\033[1;33m'
    BLUE = '\033[0;34m'
    CYAN = '\033[0;36m'
    NC = '\033[0m'  # No Color


class AirflowS3Deployer:
    """Handles deployment of Airflow source code to S3"""
    
    # Files/directories to exclude from upload
    EXCLUDE_PATTERNS = [
        '__pycache__',
        '*.pyc',
        '*.pyo',
        '.git',
        '.gitignore',
        '*.egg-info',
        '.DS_Store',
        '.env',
        '.venv',
        'venv',
        '*.log',
        '.pytest_cache',
        '.mypy_cache',
    ]
    
    def __init__(
        self,
        bucket: str,
        prefix: str = 'airflow',
        profile: Optional[str] = None,
        region: Optional[str] = None,
        dry_run: bool = False
    ):
        self.bucket = bucket
        self.prefix = prefix.strip('/')
        self.dry_run = dry_run
        self.project_dir = Path(__file__).parent.resolve()
        
        # Initialize S3 client
        session_kwargs = {}
        if profile:
            session_kwargs['profile_name'] = profile
        if region:
            session_kwargs['region_name'] = region
            
        try:
            session = boto3.Session(**session_kwargs)
            self.s3_client = session.client('s3')
            self.s3_resource = session.resource('s3')
        except ProfileNotFound as e:
            self._log_error(f"AWS profile not found: {e}")
            sys.exit(1)
    
    def _log_info(self, message: str):
        print(f"{Colors.GREEN}[INFO]{Colors.NC} {message}")
    
    def _log_warn(self, message: str):
        print(f"{Colors.YELLOW}[WARN]{Colors.NC} {message}")
    
    def _log_error(self, message: str):
        print(f"{Colors.RED}[ERROR]{Colors.NC} {message}")
    
    def _log_success(self, message: str):
        print(f"{Colors.CYAN}[SUCCESS]{Colors.NC} {message}")
    
    def _should_exclude(self, path: Path) -> bool:
        """Check if a file/directory should be excluded from upload"""
        name = path.name
        for pattern in self.EXCLUDE_PATTERNS:
            if pattern.startswith('*'):
                if name.endswith(pattern[1:]):
                    return True
            elif name == pattern:
                return True
        return False
    
    def _print_banner(self):
        """Print the script banner"""
        print(f"{Colors.BLUE}")
        print("╔════════════════════════════════════════════════════════════╗")
        print("║         Airflow S3 Deployment Script (Python)             ║")
        print("╚════════════════════════════════════════════════════════════╝")
        print(f"{Colors.NC}")
    
    def check_credentials(self) -> bool:
        """Verify AWS credentials are configured"""
        self._log_info("Checking AWS credentials...")
        try:
            sts = boto3.client('sts')
            identity = sts.get_caller_identity()
            self._log_info(f"Authenticated as: {identity.get('Arn', 'Unknown')}")
            return True
        except NoCredentialsError:
            self._log_error("AWS credentials not configured.")
            print("  Run: aws configure")
            return False
        except ClientError as e:
            self._log_error(f"Credential error: {e}")
            return False
    
    def check_bucket(self) -> bool:
        """Verify S3 bucket exists and is accessible"""
        self._log_info(f"Checking S3 bucket: {self.bucket}")
        try:
            self.s3_client.head_bucket(Bucket=self.bucket)
            self._log_info("Bucket exists and accessible ✓")
            return True
        except ClientError as e:
            error_code = e.response.get('Error', {}).get('Code', '')
            if error_code == '404':
                self._log_error(f"Bucket '{self.bucket}' does not exist.")
            elif error_code == '403':
                self._log_error(f"Access denied to bucket '{self.bucket}'.")
            else:
                self._log_error(f"Error accessing bucket: {e}")
            return False
    
    def _get_files_to_upload(self, source_dir: Path) -> List[Path]:
        """Get list of files to upload from a directory"""
        files = []
        if not source_dir.exists():
            return files
            
        for item in source_dir.rglob('*'):
            if item.is_file():
                # Check if any parent directory should be excluded
                should_skip = False
                for parent in item.relative_to(source_dir).parents:
                    if self._should_exclude(source_dir / parent):
                        should_skip = True
                        break
                
                if not should_skip and not self._should_exclude(item):
                    files.append(item)
        
        return files
    
    def sync_directory(self, source_dir: Path, s3_subpath: str) -> int:
        """Sync a local directory to S3"""
        dir_name = source_dir.name
        s3_path = f"{self.prefix}/{s3_subpath}"
        
        if not source_dir.exists():
            self._log_warn(f"Directory '{dir_name}' not found, skipping...")
            return 0
        
        files = self._get_files_to_upload(source_dir)
        
        if not files:
            self._log_warn(f"Directory '{dir_name}' is empty, skipping...")
            return 0
        
        self._log_info(f"Syncing {dir_name} to s3://{self.bucket}/{s3_path}/")
        
        uploaded_count = 0
        for file_path in files:
            relative_path = file_path.relative_to(source_dir)
            s3_key = f"{s3_path}/{relative_path}"
            
            if self.dry_run:
                print(f"  [DRY RUN] Would upload: {relative_path} -> {s3_key}")
            else:
                try:
                    self.s3_client.upload_file(
                        str(file_path),
                        self.bucket,
                        s3_key
                    )
                    uploaded_count += 1
                except ClientError as e:
                    self._log_error(f"Failed to upload {file_path}: {e}")
        
        if not self.dry_run:
            self._log_info(f"{dir_name}: {uploaded_count} files synced ✓")
        
        return uploaded_count
    
    def upload_file(self, source_file: Path, s3_subpath: str) -> bool:
        """Upload a single file to S3"""
        if not source_file.exists():
            self._log_warn(f"File '{source_file.name}' not found, skipping...")
            return False
        
        s3_key = f"{self.prefix}/{s3_subpath}"
        
        if self.dry_run:
            print(f"  [DRY RUN] Would upload: {source_file.name} -> {s3_key}")
            return True
        
        self._log_info(f"Uploading {source_file.name} to s3://{self.bucket}/{s3_key}")
        
        try:
            self.s3_client.upload_file(str(source_file), self.bucket, s3_key)
            self._log_info(f"{source_file.name} uploaded ✓")
            return True
        except ClientError as e:
            self._log_error(f"Failed to upload {source_file}: {e}")
            return False
    
    def deploy(self, dags_only: bool = False) -> bool:
        """Execute the full deployment"""
        self._print_banner()
        
        # Print configuration
        print(f"{Colors.BLUE}Configuration:{Colors.NC}")
        print(f"  S3 Bucket:    {self.bucket}")
        print(f"  S3 Prefix:    {self.prefix}")
        print(f"  Project Dir:  {self.project_dir}")
        print(f"  DAGs Only:    {dags_only}")
        print(f"  Dry Run:      {self.dry_run}")
        print()
        
        if self.dry_run:
            self._log_warn("DRY RUN MODE - No files will be uploaded")
            print()
        
        # Pre-flight checks (skip for dry run)
        if not self.dry_run:
            if not self.check_credentials():
                return False
            if not self.check_bucket():
                return False
        
        print()
        self._log_info("Starting deployment...")
        print()
        
        total_files = 0
        
        # Sync DAGs
        dags_dir = self.project_dir / 'dags'
        total_files += self.sync_directory(dags_dir, 'dags')
        
        if not dags_only:
            # Sync Plugins
            plugins_dir = self.project_dir / 'plugins'
            total_files += self.sync_directory(plugins_dir, 'plugins')
            
            # Sync Include
            include_dir = self.project_dir / 'include'
            total_files += self.sync_directory(include_dir, 'include')
            
            # Upload requirements.txt
            requirements_file = self.project_dir / 'requirements.txt'
            if self.upload_file(requirements_file, 'requirements.txt'):
                total_files += 1
            
            # Upload airflow_settings.yaml
            settings_file = self.project_dir / 'airflow_settings.yaml'
            if self.upload_file(settings_file, 'airflow_settings.yaml'):
                total_files += 1
        
        # Print summary
        print()
        print(f"{Colors.GREEN}╔════════════════════════════════════════════════════════════╗{Colors.NC}")
        print(f"{Colors.GREEN}║         Deployment completed successfully! ✓              ║{Colors.NC}")
        print(f"{Colors.GREEN}╚════════════════════════════════════════════════════════════╝{Colors.NC}")
        print()
        print(f"Deployed to: s3://{self.bucket}/{self.prefix}/")
        if not self.dry_run:
            print(f"Total files: {total_files}")
        print(f"Timestamp:   {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
        
        return True


def main():
    parser = argparse.ArgumentParser(
        description='Deploy Airflow source code to AWS S3 bucket',
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
  python deploy_to_s3.py --bucket my-airflow-bucket
  python deploy_to_s3.py --bucket my-bucket --prefix production/airflow
  python deploy_to_s3.py --bucket my-bucket --dags-only
  python deploy_to_s3.py --bucket my-bucket --dry-run
  
Environment Variables:
  AWS_PROFILE - AWS profile name (can also use --profile)
  AWS_DEFAULT_REGION - AWS region (can also use --region)
        """
    )
    
    parser.add_argument(
        '-b', '--bucket',
        required=True,
        help='S3 bucket name'
    )
    parser.add_argument(
        '-p', '--prefix',
        default='airflow',
        help='S3 prefix/folder (default: airflow)'
    )
    parser.add_argument(
        '-r', '--profile',
        default=os.environ.get('AWS_PROFILE'),
        help='AWS profile name'
    )
    parser.add_argument(
        '--region',
        default=os.environ.get('AWS_DEFAULT_REGION'),
        help='AWS region'
    )
    parser.add_argument(
        '-d', '--dags-only',
        action='store_true',
        help='Only sync DAGs folder'
    )
    parser.add_argument(
        '-n', '--dry-run',
        action='store_true',
        help='Show what would be uploaded without uploading'
    )
    
    args = parser.parse_args()
    
    deployer = AirflowS3Deployer(
        bucket=args.bucket,
        prefix=args.prefix,
        profile=args.profile,
        region=args.region,
        dry_run=args.dry_run
    )
    
    success = deployer.deploy(dags_only=args.dags_only)
    sys.exit(0 if success else 1)


if __name__ == '__main__':
    main()

