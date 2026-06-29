// QR invite links — backed by the FastAPI `friends` module.
//   POST   /friends/invite-links              → create (returns token + deep_link)
//   GET    /friends/invite-links              → list mine
//   GET    /friends/invite-links/{token}      → preview (who invited)
//   POST   /friends/invite-links/{token}/accept → accept (mutual friendship)
//   DELETE /friends/invite-links/{id}         → revoke
//
// The invite carries the permissions the creator grants (current location,
// history, alerts); accepting establishes the friendship with those permissions,
// optionally narrowed by the accepter's overrides. Extra body fields are ignored
// by a backend that hasn't shipped permissions yet (forward-compatible).
// See docs/backend-contract-m2.0-permissions.md.

import { mapUser } from './auth';
import { authedFetch } from './client';
import type {
  ApiUser,
  CreateInviteInput,
  InvitePreview,
  TrackingInvite,
  TrackingRelationship,
} from './types';

interface ApiInviteLinkRead {
  id: number;
  token: string;
  deep_link: string;
  max_uses: number;
  used_count: number;
  expires_at: string;
  created_at: string;
}

interface ApiInviteLinkInfo {
  id: number;
  max_uses: number;
  used_count: number;
  expires_at: string;
  revoked_at: string | null;
  active: boolean;
  created_at: string;
}

interface ApiInviteLinkPreview {
  inviter: ApiUser;
  max_uses: number;
  used_count: number;
  expires_at: string;
}

interface ApiAcceptResult {
  friend: ApiUser;
  already_friends: boolean;
}

export interface CreatedInvite {
  invite: TrackingInvite;
  token: string;
  url: string;
}

function minutesUntil(iso: string): number {
  return Math.max(0, Math.round((new Date(iso).getTime() - Date.now()) / 60_000));
}

// POST /friends/invite-links
export async function createInvite(input: CreateInviteInput): Promise<CreatedInvite> {
  const res = await authedFetch<ApiInviteLinkRead>('/friends/invite-links', {
    method: 'POST',
    body: {
      expires_in_minutes: input.inviteValidMinutes,
      max_uses: input.maxUses,
      // Permissions the creator grants whoever accepts this link.
      permission_current_location: input.permissionCurrentLocation,
      permission_location_history: input.permissionLocationHistory,
      permission_alerts: input.permissionAlerts,
      location_precision: input.locationPrecision,
      share_duration_minutes: input.shareDurationMinutes,
    },
  });
  const invite: TrackingInvite = {
    id: String(res.id),
    createdBy: '',
    title: input.title,
    permissionCurrentLocation: input.permissionCurrentLocation,
    permissionLocationHistory: input.permissionLocationHistory,
    permissionAlerts: input.permissionAlerts,
    locationPrecision: input.locationPrecision,
    shareDurationMinutes: input.shareDurationMinutes,
    maxUses: res.max_uses,
    usedCount: res.used_count,
    expiresAt: res.expires_at,
    status: 'active',
    createdAt: res.created_at,
  };
  return { invite, token: res.token, url: res.deep_link };
}

// GET /friends/invite-links/{token}
export async function getInvitePreview(token: string): Promise<InvitePreview> {
  const res = await authedFetch<ApiInviteLinkPreview>(
    `/friends/invite-links/${encodeURIComponent(token)}`,
  );
  const creator = mapUser(res.inviter);
  const invite: TrackingInvite = {
    id: '',
    createdBy: creator.id,
    permissionCurrentLocation: true,
    permissionLocationHistory: true,
    permissionAlerts: true,
    locationPrecision: 'exact',
    shareDurationMinutes: minutesUntil(res.expires_at),
    maxUses: res.max_uses,
    usedCount: res.used_count,
    expiresAt: res.expires_at,
    status: 'active',
    createdAt: new Date().toISOString(),
  };
  return {
    invite,
    creator: { id: creator.id, fullName: creator.fullName, avatarUrl: creator.avatarUrl },
  };
}

export interface AcceptInviteOverrides {
  canViewCurrentLocation?: boolean;
  canViewLocationHistory?: boolean;
  canReceiveAlerts?: boolean;
}

// POST /friends/invite-links/{token}/accept
export async function acceptInvite(
  token: string,
  overrides: AcceptInviteOverrides = {},
): Promise<TrackingRelationship> {
  const res = await authedFetch<ApiAcceptResult>(
    `/friends/invite-links/${encodeURIComponent(token)}/accept`,
    {
      method: 'POST',
      // Accepter can narrow the invite's permissions before confirming.
      body: {
        can_view_current_location: overrides.canViewCurrentLocation,
        can_view_location_history: overrides.canViewLocationHistory,
        can_receive_alerts: overrides.canReceiveAlerts,
      },
    },
  );
  const friendId = String(res.friend.id);
  const now = new Date().toISOString();
  return {
    id: friendId,
    followerUserId: friendId,
    targetUserId: '',
    inviteId: undefined,
    status: 'active',
    canViewCurrentLocation: overrides.canViewCurrentLocation ?? true,
    canViewLocationHistory: overrides.canViewLocationHistory ?? true,
    canReceiveAlerts: overrides.canReceiveAlerts ?? true,
    locationPrecision: 'exact',
    startsAt: now,
    createdAt: now,
    updatedAt: now,
  };
}

/** No backend endpoint — declining a scanned QR is purely client-side. */
export async function rejectInvite(_token: string): Promise<void> {
  return;
}

// DELETE /friends/invite-links/{id}
export async function revokeInvite(inviteId: string): Promise<void> {
  await authedFetch<void>(`/friends/invite-links/${inviteId}`, {
    method: 'DELETE',
    allowEmpty: true,
  });
}

// GET /friends/invite-links
export async function listMyInvites(): Promise<TrackingInvite[]> {
  const links = await authedFetch<ApiInviteLinkInfo[]>('/friends/invite-links');
  return links.map((l) => ({
    id: String(l.id),
    createdBy: '',
    permissionCurrentLocation: true,
    permissionLocationHistory: true,
    permissionAlerts: true,
    locationPrecision: 'exact',
    shareDurationMinutes: minutesUntil(l.expires_at),
    maxUses: l.max_uses,
    usedCount: l.used_count,
    expiresAt: l.expires_at,
    status: l.revoked_at
      ? 'revoked'
      : l.active
        ? 'active'
        : l.used_count >= l.max_uses
          ? 'used'
          : 'expired',
    createdAt: l.created_at,
  }));
}
