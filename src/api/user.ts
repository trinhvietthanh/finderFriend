// Profile — backed by the FastAPI `users` module.
//   GET   /users/me          → current user
//   PATCH /users/{id}        → update name/phone
//
// Privacy settings have no backend table yet, so they are kept in-memory for
// the session (toggles work in the UI but do not persist across launches).

import { mapUser } from './auth';
import { authedFetch } from './client';
import type { ApiUser, PrivacySettings, User } from './types';

// GET /users/me
export async function getMe(): Promise<User> {
  const me = await authedFetch<ApiUser>('/users/me');
  return mapUser(me);
}

export type UpdateMeInput = Partial<
  Pick<User, 'fullName' | 'phone' | 'avatarUrl' | 'dateOfBirth' | 'gender'>
>;

// PATCH /users/{id}
export async function updateMe(input: UpdateMeInput): Promise<User> {
  const me = await authedFetch<ApiUser>('/users/me');
  const body: Record<string, unknown> = {};
  if (input.fullName !== undefined) body.full_name = input.fullName;
  if (input.phone !== undefined) body.phone = input.phone;
  const updated = await authedFetch<ApiUser>(`/users/${me.id}`, {
    method: 'PATCH',
    body,
  });
  return mapUser(updated);
}

// ---- Privacy settings (client-side stub; no backend table yet) ----

let privacy: PrivacySettings = {
  userId: 'me',
  allowLocationSharing: true,
  locationPrecision: 'exact',
  defaultShareDurationMinutes: 1440,
  allowLocationHistory: true,
  historyRetentionDays: 7,
  updateIntervalSeconds: 30,
};

export async function getPrivacySettings(): Promise<PrivacySettings> {
  return { ...privacy };
}

export type UpdatePrivacyInput = Partial<Omit<PrivacySettings, 'userId'>>;

export async function updatePrivacySettings(
  input: UpdatePrivacyInput,
): Promise<PrivacySettings> {
  privacy = { ...privacy, ...input };
  return { ...privacy };
}
