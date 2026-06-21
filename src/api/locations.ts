import { applyPrecision } from '@/src/lib/geo';

import { ApiError, delay, nowIso, uid } from './client';
import { addAudit, getDb, persist } from './mockDb';
import type { LocationPoint } from './types';

function requireCurrentUserId(db: Awaited<ReturnType<typeof getDb>>): string {
  if (!db.currentUserId) throw new ApiError('Chưa đăng nhập', 401);
  return db.currentUserId;
}

export interface PostLocationInput {
  latitude: number;
  longitude: number;
  accuracyMeters?: number;
  speedMps?: number;
  headingDegrees?: number;
  altitudeMeters?: number;
  batteryLevel?: number;
  source?: LocationPoint['source'];
}

// POST /api/locations/current
export async function postCurrentLocation(input: PostLocationInput): Promise<LocationPoint> {
  await delay(100);
  const db = await getDb();
  const userId = requireCurrentUserId(db);
  const point: LocationPoint = {
    id: uid('loc'),
    userId,
    recordedAt: nowIso(),
    source: 'gps',
    ...input,
  };
  db.locations.push(point);
  await persist();
  return point;
}

/** Backend-style permission check before exposing a target's location (spec 8.1). */
function canViewCurrent(
  db: Awaited<ReturnType<typeof getDb>>,
  viewerId: string,
  targetId: string
): { allowed: boolean; precision: 'exact' | 'approximate' } {
  const rel = db.relationships.find(
    (r) =>
      r.followerUserId === viewerId &&
      r.targetUserId === targetId &&
      r.status === 'active' &&
      r.canViewCurrentLocation &&
      (!r.expiresAt || new Date(r.expiresAt).getTime() > Date.now())
  );
  if (!rel) return { allowed: false, precision: 'exact' };
  return { allowed: true, precision: rel.locationPrecision };
}

// GET /api/locations/users/{userId}/current
export async function getUserCurrentLocation(targetId: string): Promise<LocationPoint | null> {
  await delay(120);
  const db = await getDb();
  const viewerId = requireCurrentUserId(db);

  if (viewerId !== targetId) {
    const { allowed, precision } = canViewCurrent(db, viewerId, targetId);
    if (!allowed) throw new ApiError('Bạn không có quyền xem vị trí này', 403);
    const latest = db.locations
      .filter((l) => l.userId === targetId)
      .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt))[0];
    if (!latest) return null;
    addAudit(db, 'location_viewed', { actorUserId: viewerId, targetUserId: targetId });
    await persist();
    return applyPrecision(latest, precision);
  }

  return (
    db.locations
      .filter((l) => l.userId === targetId)
      .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt))[0] ?? null
  );
}
