import { ApiError, delay, nowIso, uid } from './client';
import { addAudit, getDb, persist } from './mockDb';
import type { SosEvent, User } from './types';

function requireCurrentUserId(db: Awaited<ReturnType<typeof getDb>>): string {
  if (!db.currentUserId) throw new ApiError('Chưa đăng nhập', 401);
  return db.currentUserId;
}

export interface TriggerSosInput {
  latitude?: number;
  longitude?: number;
  batteryLevel?: number;
  message?: string;
}

export interface SosResult {
  event: SosEvent;
  /** Users who will be notified (followers with alert permission + emergency contacts). */
  recipients: Pick<User, 'id' | 'fullName'>[];
}

// Trigger SOS: store the event and compute who should be notified.
export async function triggerSos(input: TriggerSosInput): Promise<SosResult> {
  await delay();
  const db = await getDb();
  const userId = requireCurrentUserId(db);

  const event: SosEvent = {
    id: uid('sos'),
    userId,
    latitude: input.latitude,
    longitude: input.longitude,
    batteryLevel: input.batteryLevel,
    message: input.message,
    status: 'active',
    triggeredAt: nowIso(),
  };
  db.sosEvents.unshift(event);

  // Recipients: anyone following me who can receive alerts.
  const recipients = db.relationships
    .filter((r) => r.targetUserId === userId && r.status === 'active' && r.canReceiveAlerts)
    .map((r) => db.users.find((u) => u.id === r.followerUserId))
    .filter((u): u is User => Boolean(u))
    .map((u) => ({ id: u.id, fullName: u.fullName }));

  addAudit(db, 'sos_triggered', { actorUserId: userId, metadata: { sosId: event.id } });
  await persist();
  return { event, recipients };
}

/** SOS events relevant to the current user: their own + those raised by people they follow. */
export async function listSosEvents(): Promise<(SosEvent & { user: User })[]> {
  await delay(120);
  const db = await getDb();
  const userId = requireCurrentUserId(db);
  const followedIds = new Set(
    db.relationships
      .filter((r) => r.followerUserId === userId && r.status === 'active')
      .map((r) => r.targetUserId)
  );
  return db.sosEvents
    .filter((e) => e.userId === userId || followedIds.has(e.userId))
    .map((e) => ({ ...e, user: db.users.find((u) => u.id === e.userId)! }))
    .filter((e) => e.user);
}

export async function resolveSos(id: string): Promise<void> {
  await delay();
  const db = await getDb();
  requireCurrentUserId(db);
  const event = db.sosEvents.find((e) => e.id === id);
  if (!event) throw new ApiError('Không tìm thấy sự kiện SOS', 404);
  event.status = 'resolved';
  event.resolvedAt = nowIso();
  await persist();
}
