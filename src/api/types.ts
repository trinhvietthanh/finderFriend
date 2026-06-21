// Domain types for FinderFriend. Mirror the DB design in FriendFinder.md (section 4)
// so the mock layer can later be swapped for a real backend without UI changes.

export type LocationPrecision = 'exact' | 'approximate';

export type UserStatus = 'active' | 'suspended' | 'deleted';

export interface User {
  id: string;
  fullName: string;
  email: string;
  phone?: string;
  avatarUrl?: string;
  dateOfBirth?: string; // ISO date
  gender?: string;
  status: UserStatus;
  createdAt: string;
  updatedAt: string;
}

export interface PrivacySettings {
  userId: string;
  allowLocationSharing: boolean;
  locationPrecision: LocationPrecision;
  defaultShareDurationMinutes: number;
  allowLocationHistory: boolean;
  historyRetentionDays: number;
  updateIntervalSeconds: number;
}

export type InviteStatus = 'active' | 'used' | 'expired' | 'revoked';

export interface TrackingInvite {
  id: string;
  createdBy: string;
  title?: string;
  permissionCurrentLocation: boolean;
  permissionLocationHistory: boolean;
  permissionAlerts: boolean;
  locationPrecision: LocationPrecision;
  shareDurationMinutes: number;
  maxUses: number;
  usedCount: number;
  expiresAt: string;
  status: InviteStatus;
  createdAt: string;
}

export type RelationshipStatus = 'active' | 'paused' | 'revoked' | 'expired';

export interface TrackingRelationship {
  id: string;
  followerUserId: string;
  targetUserId: string;
  inviteId?: string;
  status: RelationshipStatus;
  canViewCurrentLocation: boolean;
  canViewLocationHistory: boolean;
  canReceiveAlerts: boolean;
  locationPrecision: LocationPrecision;
  startsAt: string;
  expiresAt?: string;
  revokedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type LocationSource = 'gps' | 'wifi' | 'cellular';

export interface LocationPoint {
  id: string;
  userId: string;
  latitude: number;
  longitude: number;
  accuracyMeters?: number;
  speedMps?: number;
  headingDegrees?: number;
  altitudeMeters?: number;
  batteryLevel?: number;
  source?: LocationSource;
  recordedAt: string;
}

export type SosStatus = 'active' | 'resolved';

export interface SosEvent {
  id: string;
  userId: string;
  latitude?: number;
  longitude?: number;
  batteryLevel?: number;
  message?: string;
  status: SosStatus;
  triggeredAt: string;
  resolvedAt?: string;
}

export interface AuditLog {
  id: string;
  actorUserId?: string;
  targetUserId?: string;
  action: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

// ---- View models returned to the UI (joined data) ----

export type PresenceStatus = 'online' | 'offline' | 'no_gps';

/** A person the current user is following, plus their latest location/status. */
export interface FollowedPerson {
  relationship: TrackingRelationship;
  user: User;
  lastLocation?: LocationPoint;
  presence: PresenceStatus;
}

/** Someone who is following the current user. */
export interface Follower {
  relationship: TrackingRelationship;
  user: User;
}

export interface AuthSession {
  token: string;
  user: User;
}

// ---- Backend-mirroring types ----
// Raw shapes returned by the FastAPI backend. Convert via `mapUser()` in
// src/api/auth.ts before exposing them to the UI so existing screens keep
// their camelCase `User` contract.

/** Mirrors POST /auth/register|login|refresh response. */
export interface ApiTokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  session_id: string;
}

/** Mirrors GET /users/me response (UserRead in the backend). */
export interface ApiUser {
  id: number;
  email: string | null;
  phone: string | null;
  full_name: string | null;
  is_active: boolean;
  is_superuser: boolean;
  password_reset_required: boolean;
  last_login_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateInviteInput {
  title?: string;
  permissionCurrentLocation: boolean;
  permissionLocationHistory: boolean;
  permissionAlerts: boolean;
  locationPrecision: LocationPrecision;
  shareDurationMinutes: number;
  inviteValidMinutes: number;
  maxUses: number;
}

/** Public view of an invite shown on the consent screen (no creator-private data). */
export interface InvitePreview {
  invite: TrackingInvite;
  creator: Pick<User, 'id' | 'fullName' | 'avatarUrl'>;
}
