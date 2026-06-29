// Friends / tracking — backed by the FastAPI `friends` + `location` modules.
//   GET    /friends            → friends + the permissions I grant each of them
//   PATCH  /friends/{id}        → update a friend's permissions / pause state
//   DELETE /friends/{id}        → unfriend (revoke mutual tracking)
//   GET    /location/{id}/history?limit=1 → that friend's latest position
//
// Friendship is a mutual edge, but the permissions are directional: each entry
// carries what *I* grant that friend (see the current location, history,
// receive my alerts) + a pause state. The fields are optional so the client
// still works against a backend that hasn't shipped them yet — they default to
// "all granted, active". See docs/backend-contract-m2.0-permissions.md.

import { mapUser } from './auth';
import { authedFetch } from './client';
import type {
  ApiUser,
  FollowedPerson,
  Follower,
  LocationPoint,
  PresenceStatus,
  RelationshipStatus,
  TrackingRelationship,
} from './types';

/** A /friends entry: the friend's user fields plus the permissions I grant them. */
type ApiFriend = ApiUser & {
  status?: RelationshipStatus;
  can_view_current_location?: boolean;
  can_view_location_history?: boolean;
  can_receive_alerts?: boolean;
};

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

/** Build a relationship from a /friends entry. `id` stays the friend's user id
 *  so revoke/update can address it via /friends/{id}. Missing permission fields
 *  default to granted, so an older backend keeps working. */
function relationshipFor(f: ApiFriend, friendId: string): TrackingRelationship {
  const now = new Date().toISOString();
  return {
    id: friendId,
    followerUserId: friendId,
    targetUserId: friendId,
    status: f.status ?? 'active',
    canViewCurrentLocation: f.can_view_current_location ?? true,
    canViewLocationHistory: f.can_view_location_history ?? true,
    canReceiveAlerts: f.can_receive_alerts ?? true,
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

async function toFollowedPerson(f: ApiFriend): Promise<FollowedPerson> {
  const user = mapUser(f);
  const lastLocation = await latestLocation(user.id);
  return {
    relationship: relationshipFor(f, user.id),
    user,
    lastLocation,
    presence: presenceFor(lastLocation),
  };
}

// GET /friends
export async function getFollowing(): Promise<FollowedPerson[]> {
  const friends = await authedFetch<ApiFriend[]>('/friends');
  return Promise.all(friends.map(toFollowedPerson));
}

// Friendship is mutual → followers == following (with the permissions I grant).
export async function getFollowers(): Promise<Follower[]> {
  const friends = await authedFetch<ApiFriend[]>('/friends');
  return friends.map((f) => {
    const user = mapUser(f);
    return { relationship: relationshipFor(f, user.id), user };
  });
}

export type UpdateRelationshipInput = Partial<{
  status: RelationshipStatus;
  canViewCurrentLocation: boolean;
  canViewLocationHistory: boolean;
  canReceiveAlerts: boolean;
}>;

// PATCH /friends/{id} — update what this friend may see / whether they're paused.
export async function updateRelationship(
  id: string,
  input: UpdateRelationshipInput,
): Promise<TrackingRelationship> {
  const body: Record<string, unknown> = {};
  if (input.status !== undefined) body.status = input.status;
  if (input.canViewCurrentLocation !== undefined)
    body.can_view_current_location = input.canViewCurrentLocation;
  if (input.canViewLocationHistory !== undefined)
    body.can_view_location_history = input.canViewLocationHistory;
  if (input.canReceiveAlerts !== undefined) body.can_receive_alerts = input.canReceiveAlerts;

  await authedFetch<void>(`/friends/${id}`, { method: 'PATCH', body, allowEmpty: true });

  // Optimistic shape; the caller refetches /friends for the source of truth.
  return { ...relationshipFor({} as ApiFriend, id), ...input };
}

// DELETE /friends/{id} — unfriend (revokes mutual tracking both directions).
export async function revokeRelationship(id: string): Promise<void> {
  await authedFetch<void>(`/friends/${id}`, { method: 'DELETE', allowEmpty: true });
}
