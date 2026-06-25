// HTTP client + shared helpers for the API layer.
//
// The mock helpers (delay, uid, nowIso, minutesFromNow) are still used by the
// SOS module (no backend yet). Keep them.

import {
  getRefreshToken,
  getToken,
  saveToken,
} from '@/src/lib/secureStore';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

/** Simulate network latency so loading/optimistic UI behaves realistically. */
export function delay(ms = 250): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function uid(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function minutesFromNow(minutes: number): string {
  return new Date(Date.now() + minutes * 60_000).toISOString();
}

// ---- Real HTTP client ----

/**
 * Base URL of the FinderFriend API. Set EXPO_PUBLIC_API_URL in .env.
 * Defaults assume the Android emulator's host alias (10.0.2.2 → host loopback).
 * For a physical device, set this to your dev machine's LAN IP, e.g.
 *   EXPO_PUBLIC_API_URL=http://192.168.1.37:8000
 */
export const API_BASE_URL =
  (process.env.EXPO_PUBLIC_API_URL as string | undefined)?.replace(/\/$/, '') ??
  'http://0.0.0.0:8000';

interface ApiFetchOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  /** Bearer token. Omit for unauthenticated requests (e.g. login/register). */
  token?: string | null;
  /** Accept a 204 No Content response as success without parsing a body. */
  allowEmpty?: boolean;
  /** Override the default 10s timeout. */
  timeoutMs?: number;
}

/**
 * Thin wrapper around fetch that targets the FastAPI backend.
 * Throws ApiError with the server's `detail` string when status >= 400.
 */
export async function apiFetch<T>(path: string, opts: ApiFetchOptions = {}): Promise<T> {
  const { method = 'GET', body, token, allowEmpty = false, timeoutMs = 10_000 } = opts;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    if (!res.ok) {
      throw await toApiError(res);
    }

    if (allowEmpty && (res.status === 204 || res.headers.get('content-length') === '0')) {
      return undefined as T;
    }

    // 204 responses have no body — fall back gracefully.
    const text = await res.text();
    if (!text) return undefined as T;
    return JSON.parse(text) as T;
  } catch (e) {
    if (e instanceof ApiError) throw e;
    if (e instanceof DOMException && e.name === 'AbortError') {
      throw new ApiError('Yêu cầu quá thời gian, thử lại sau', 408);
    }
    // Network errors arrive as TypeError from fetch.
    throw new ApiError(
      e instanceof Error ? `Không kết nối được tới server: ${e.message}` : 'Lỗi mạng',
      0,
    );
  } finally {
    clearTimeout(timer);
  }
}

/** Convert a non-2xx FastAPI response into an ApiError with a usable message. */
async function toApiError(res: Response): Promise<ApiError> {
  let detail: unknown;
  try {
    detail = await res.json();
  } catch {
    return new ApiError(`Lỗi ${res.status}`, res.status);
  }

  // FastAPI validation errors: { detail: [{ msg, ... }, ...] }
  if (Array.isArray((detail as any)?.detail)) {
    const msgs = (detail as any).detail.map((e: any) => e?.msg ?? JSON.stringify(e)).join('; ');
    return new ApiError(msgs || 'Dữ liệu không hợp lệ', res.status);
  }

  // Standard error envelope: { detail: "string" }
  const message =
    (detail as any)?.detail ??
    (detail as any)?.message ??
    (typeof detail === 'string' ? detail : `Lỗi ${res.status}`);
  return new ApiError(String(message), res.status);
}

/** Exchange the stored refresh token for a fresh access token (persisted). */
async function tryRefresh(): Promise<string | null> {
  const refreshToken = await getRefreshToken();
  if (!refreshToken) return null;
  try {
    const res = await apiFetch<{ access_token: string }>('/auth/refresh', {
      method: 'POST',
      body: { refresh_token: refreshToken },
    });
    await saveToken(res.access_token);
    return res.access_token;
  } catch {
    return null;
  }
}

/**
 * Authenticated request: injects the current access token and, on a 401,
 * refreshes once and retries. Use this for every endpoint behind auth.
 */
export async function authedFetch<T>(
  path: string,
  opts: Omit<ApiFetchOptions, 'token'> = {},
): Promise<T> {
  const token = await getToken();
  try {
    return await apiFetch<T>(path, { ...opts, token });
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) {
      const fresh = await tryRefresh();
      if (fresh) return await apiFetch<T>(path, { ...opts, token: fresh });
    }
    throw e;
  }
}
