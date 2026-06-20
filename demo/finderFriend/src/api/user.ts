import { ApiError, delay, nowIso } from './client';
import { addAudit, getDb, persist } from './mockDb';
import type { PrivacySettings, User } from './types';

function requireCurrentUser(db: Awaited<ReturnType<typeof getDb>>): User {
  const user = db.users.find((u) => u.id === db.currentUserId);
  if (!user) throw new ApiError('Chưa đăng nhập', 401);
  return user;
}

// GET /api/me
export async function getMe(): Promise<User> {
  await delay(120);
  const db = await getDb();
  return requireCurrentUser(db);
}

export type UpdateMeInput = Partial<
  Pick<User, 'fullName' | 'phone' | 'avatarUrl' | 'dateOfBirth' | 'gender'>
>;

// PATCH /api/me
export async function updateMe(input: UpdateMeInput): Promise<User> {
  await delay();
  const db = await getDb();
  const user = requireCurrentUser(db);
  Object.assign(user, input, { updatedAt: nowIso() });
  addAudit(db, 'profile_updated', { actorUserId: user.id });
  await persist();
  return user;
}

// GET /api/me/privacy-settings
export async function getPrivacySettings(): Promise<PrivacySettings> {
  await delay(120);
  const db = await getDb();
  const user = requireCurrentUser(db);
  const settings = db.privacy.find((p) => p.userId === user.id);
  if (!settings) throw new ApiError('Không tìm thấy cài đặt', 404);
  return settings;
}

export type UpdatePrivacyInput = Partial<Omit<PrivacySettings, 'userId'>>;

// PATCH /api/me/privacy-settings
export async function updatePrivacySettings(
  input: UpdatePrivacyInput
): Promise<PrivacySettings> {
  await delay();
  const db = await getDb();
  const user = requireCurrentUser(db);
  const settings = db.privacy.find((p) => p.userId === user.id);
  if (!settings) throw new ApiError('Không tìm thấy cài đặt', 404);
  Object.assign(settings, input);
  await persist();
  return settings;
}
