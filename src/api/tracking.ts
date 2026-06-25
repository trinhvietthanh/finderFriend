// Friends / tracking — backed by the FastAPI `friends` + `location` modules.
//   GET    /friends                       → mutual friends (UserRead[])
//   GET    /location/{id}/history?limit=1  → that friend's latest position
//   DELETE /friends/{id}                   → unfriend (revoke mutual tracking)
//
// The backend models friendship as a *mutual* edge with no per-relationship
// permissions or pause state, so "following" and "followers" are the same set,
// and `updateRelationship` (pause/permissions) is a client-side no-op for now.

import { mapUser } from './auth';
import { authedFetch } from './client';
import type {
  ApiUser,
  FollowedPerson,
  Follower,
  LocationPoint,
  PresenceStatus,
  TrackingRelationship,
} from './types';

interface ApiSnapshot {
  user_id: number;
  lat: number;
  lng: number;
  accuracy?: number | null;
  heading?: number | null;
  speed?: number | null;
  recorded_at: string;
}

function mapSnapshot(s: ApiSnapshot): LocationPoint {
  return {
    id: `loc_${s.user_id}_${s.recorded_at}`,
    userId: String(s.user_id),
    latitude: s.lat,
    longitude: s.lng,
    accuracyMeters: s.accuracy ?? undefined,
    headingDegrees: s.heading ?? undefined,
    speedMps: s.speed ?? undefined,
    recordedAt: s.recorded_at,
  };
}

function presenceFor(point?: LocationPoint): PresenceStatus {
  if (!point) return 'no_gps';
  const ageMs = Date.now() - new Date(point.recordedAt).getTime();
  return ageMs < 2 * 60_000 ? 'online' : 'offline';
}

/** A synthetic relationship: the backend has no relationship row, so the id is
 *  the friend's user id (which `revokeRelationship` passes to DELETE /friends/{id}). */
function syntheticRelationship(friendId: string): TrackingRelationship {
  const now = new Date().toISOString();
  return {
    id: friendId,
    followerUserId: '',
    targetUserId: friendId,
    status: 'active',
    canViewCurrentLocation: true,
    canViewLocationHistory: true,
    canReceiveAlerts: true,
    locationPrecision: 'exact',
    startsAt: now,
    createdAt: now,
    updatedAt: now,
  };
}

async function latestLocation(friendId: string): Promise<LocationPoint | undefined> {
  try {
    const fixes = await authedFetch<ApiSnapshot[]>(
      `/location/${friendId}/history?limit=1`,
    );
    return fixes.length ? mapSnapshot(fixes[0]) : undefined;
  } catch {
    // No permission / no data yet — friend still listed, just without a pin.
    return undefined;
  }
}

async function toFollowedPerson(apiUser: ApiUser): Promise<FollowedPerson> {
  const user = mapUser(apiUser);
  const lastLocation = await latestLocation(user.id);
  return {
    relationship: syntheticRelationship(user.id),
    user,
    lastLocation,
    presence: presenceFor(lastLocation),
  };
}

// GET /friends
export async function getFollowing(): Promise<FollowedPerson[]> {
  const friends = await authedFetch<ApiUser[]>('/friends');
  return Promise.all(friends.map(toFollowedPerson));
}

// Friendship is mutual → followers == following.
export async function getFollowers(): Promise<Follower[]> {
  const friends = await authedFetch<ApiUser[]>('/friends');
  return friends.map((apiUser) => {
    const user = mapUser(apiUser);
    return { relationship: syntheticRelationship(user.id), user };
  });
}

export type UpdateRelationshipInput = Partial<{
  status: 'active' | 'paused' | 'revoked' | 'expired';
  canViewCurrentLocation: boolean;
  canViewLocationHistory: boolean;
  canReceiveAlerts: boolean;
}>;

/** Pause / per-permission edits are not supported by the backend (mutual-only
 *  model). Returns an updated client-side relationship without persisting. */
export async function updateRelationship(
  id: string,
  input: UpdateRelationshipInput,
): Promise<TrackingRelationship> {
  return { ...syntheticRelationship(id), ...input };
}

// DELETE /friends/{id} — unfriend (revokes mutual tracking both directions).
export async function revokeRelationship(id: string): Promise<void> {
  await authedFetch<void>(`/friends/${id}`, { method: 'DELETE', allowEmpty: true });
}
