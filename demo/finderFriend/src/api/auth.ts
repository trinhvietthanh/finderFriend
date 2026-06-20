// Real backend integration for FinderFriend auth.
// Endpoints (see ~/Desktop/demo/api/src/modules/auth/router.py):
//   POST /auth/register    body: { email?, phone?, full_name?, password, device? }
//                          → { access_token, refresh_token, token_type, session_id } (201)
//   POST /auth/login       body: { identifier, password, device? }
//                          → same shape as register (200)
//   POST /auth/logout      Bearer-auth, no body → 204
//   POST /auth/refresh     body: { refresh_token } → { access_token, token_type }
//   POST /auth/password/forgot  body: { identifier }
//   GET  /users/me         Bearer-auth → UserRead

import { apiFetch, ApiError } from './client';
import {
  clearRefreshToken,
  getRefreshToken,
  getToken,
  saveRefreshToken,
  saveToken,
} from '@/src/lib/secureStore';
import type { ApiTokenResponse, ApiUser, AuthSession, User } from './types';

export interface RegisterInput {
  fullName: string;
  email: string;
  password: string;
  phone?: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

/** Map a backend UserRead into the frontend User contract. */
function mapUser(u: ApiUser): User {
  return {
    id: String(u.id),
    fullName: u.full_name?.trim() || 'Người dùng',
    email: u.email ?? '',
    phone: u.phone ?? undefined,
    status: u.is_active ? 'active' : 'suspended',
    createdAt: u.created_at,
    updatedAt: u.updated_at,
  };
}

/**
 * Exchange an access token for the current user via GET /users/me.
 * On 401 (expired access token), transparently refreshes once and retries.
 */
async function fetchMe(accessToken: string): Promise<User> {
  try {
    const me = await apiFetch<ApiUser>('/users/me', { token: accessToken });
    return mapUser(me);
  } catch (e) {
    if (!(e instanceof ApiError) || e.status !== 401) throw e;
    // Try to refresh once.
    const refreshed = await refreshAccessToken();
    if (!refreshed) throw e;
    const me = await apiFetch<ApiUser>('/users/me', { token: refreshed });
    return mapUser(me);
  }
}

/**
 * Call /auth/refresh with the stored refresh token; persist the new access
 * token and return it. Returns null if no refresh token or refresh failed.
 */
async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = await getRefreshToken();
  if (!refreshToken) return null;
  try {
    const res = await apiFetch<{ access_token: string; token_type: string }>(
      '/auth/refresh',
      { method: 'POST', body: { refresh_token: refreshToken } },
    );
    // Persist updated access token in the existing slot so secureStore stays
    // the single source of truth for the current access token.
    await saveToken(res.access_token);
    return res.access_token;
  } catch {
    return null;
  }
}

// POST /auth/register
export async function register(input: RegisterInput): Promise<AuthSession> {
  const email = input.email.trim().toLowerCase();
  if (!email && !input.phone?.trim()) {
    throw new ApiError('Phải cung cấp email hoặc số điện thoại');
  }
  if (input.password.length < 8) {
    throw new ApiError('Mật khẩu phải có ít nhất 8 ký tự');
  }
  const res = await apiFetch<ApiTokenResponse>('/auth/register', {
    method: 'POST',
    body: {
      email: email || null,
      phone: input.phone?.trim() || null,
      full_name: input.fullName.trim() || null,
      password: input.password,
    },
  });
  await saveRefreshToken(res.refresh_token);
  const user = await fetchMe(res.access_token);
  return { token: res.access_token, user };
}

// POST /auth/login
export async function login(input: LoginInput): Promise<AuthSession> {
  const identifier = input.email.trim();
  if (!identifier || !input.password) {
    throw new ApiError('Thiếu thông tin đăng nhập');
  }
  const res = await apiFetch<ApiTokenResponse>('/auth/login', {
    method: 'POST',
    body: { identifier, password: input.password },
  });
  await saveRefreshToken(res.refresh_token);
  const user = await fetchMe(res.access_token);
  return { token: res.access_token, user };
}

// POST /auth/logout
export async function logout(): Promise<void> {
  const token = await getToken();
  try {
    if (token) {
      await apiFetch<void>('/auth/logout', {
        method: 'POST',
        token,
        allowEmpty: true,
      });
    }
  } catch (e) {
    // Even if the server call fails (already expired, offline, etc.) we still
    // want to drop local credentials so the user is logged out client-side.
    console.warn('logout: server call failed, clearing local tokens anyway', e);
  } finally {
    await clearRefreshToken();
  }
}

/**
 * Resolve a stored access token to a session on app start.
 * Returns null if the token can't be validated (after one refresh attempt).
 */
export async function getSession(token: string): Promise<AuthSession | null> {
  try {
    const user = await fetchMe(token);
    return { token, user };
  } catch {
    return null;
  }
}

// POST /auth/password/forgot
export async function forgotPassword(identifier: string): Promise<void> {
  await apiFetch<{ message: string }>('/auth/password/forgot', {
    method: 'POST',
    body: { identifier: identifier.trim() },
  });
}
