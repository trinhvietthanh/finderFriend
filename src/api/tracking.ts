import { ApiError, delay, nowIso } from './client';
import { addAudit, getDb, persist } from './mockDb';
import type {
  FollowedPerson,
  Follower,
  LocationPoint,
  PresenceStatus,
  TrackingRelationship,
} from './types';

function requireCurrentUserId(db: Awaited<ReturnType<typeof getDb>>): string {
  if (!db.currentUserId) throw new ApiError('Chưa đăng nhập', 401);
  return db.currentUserId;
}

function latestLocation(
  db: Awaited<ReturnType<typeof getDb>>,
  userId: string
): LocationPoint | undefined {
  return db.locations
    .filter((l) => l.userId === userId)
    .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt))[0];
}

function presenceOf(loc?: LocationPoint): PresenceStatus {
  if (!loc) return 'no_gps';
  const ageMs = Date.now() - new Date(loc.recordedAt).getTime();
  return ageMs < 2 * 60_000 ? 'online' : 'offline';
}

function isLive(rel: TrackingRelationship): boolean {
  if (rel.status === 'revoked' || rel.status === 'expired') return false;
  if (rel.expiresAt && new Date(rel.expiresAt).getTime() < Date.now()) return false;
  return true;
}

// GET /api/tracking/following
export async function getFollowing(): Promise<FollowedPerson[]> {
  await delay(150);
  const db = await getDb();
  const userId = requireCurrentUserId(db);
  return db.relationships
    .filter((r) => r.followerUserId === userId && isLive(r))
    .map((relationship) => {
      const user = db.users.find((u) => u.id === relationship.targetUserId)!;
      const lastLocation =
        relationship.status === 'active' ? latestLocation(db, user.id) : undefined;
      return {
        relationship,
        user,
        lastLocation,
        presence: relationship.status === 'paused' ? 'offline' : presenceOf(lastLocation),
      } satisfies FollowedPerson;
    })
    .filter((p) => p.user);
}

// GET /api/tracking/followers
export async function getFollowers(): Promise<Follower[]> {
  await delay(150);
  const db = await getDb();
  const userId = requireCurrentUserId(db);
  return db.relationships
    .filter((r) => r.targetUserId === userId && isLive(r))
    .map((relationship) => ({
      relationship,
      user: db.users.find((u) => u.id === relationship.followerUserId)!,
    }))
    .filter((f) => f.user);
}

export type UpdateRelationshipInput = Partial<
  Pick<
    TrackingRelationship,
    'status' | 'canViewCurrentLocation' | 'canViewLocationHistory' | 'canReceiveAlerts'
  >
>;

// PATCH /api/tracking/relationships/{id}
export async function updateRelationship(
  id: string,
  input: UpdateRelationshipInput
): Promise<TrackingRelationship> {
  await delay();
  const db = await getDb();
  const userId = requireCurrentUserId(db);
  const rel = db.relationships.find((r) => r.id === id);
  // Either party may update (follower removes; target pauses/changes perms).
  if (!rel || (rel.followerUserId !== userId && rel.targetUserId !== userId)) {
    throw new ApiError('Không tìm thấy quan hệ theo dõi', 404);
  }
  Object.assign(rel, input, { updatedAt: nowIso() });
  await persist();
  return rel;
}

// DELETE /api/tracking/relationships/{id}
export async function revokeRelationship(id: string): Promise<void> {
  await delay();
  const db = await getDb();
  const userId = requireCurrentUserId(db);
  const rel = db.relationships.find((r) => r.id === id);
  if (!rel || (rel.followerUserId !== userId && rel.targetUserId !== userId)) {
    throw new ApiError('Không tìm thấy quan hệ theo dõi', 404);
  }
  rel.status = 'revoked';
  rel.revokedAt = nowIso();
  rel.updatedAt = rel.revokedAt;
  addAudit(db, 'tracking_permission_revoked', {
    actorUserId: userId,
    targetUserId: rel.targetUserId,
    metadata: { relationshipId: rel.id },
  });
  await persist();
}
