import { generateInviteToken, hashToken } from '@/src/lib/qr';

import { ApiError, delay, minutesFromNow, nowIso, uid } from './client';
import { addAudit, getDb, persist } from './mockDb';
import type {
  CreateInviteInput,
  InvitePreview,
  LocationPoint,
  TrackingInvite,
  TrackingRelationship,
  User,
} from './types';

function requireCurrentUserId(db: Awaited<ReturnType<typeof getDb>>): string {
  if (!db.currentUserId) throw new ApiError('Chưa đăng nhập', 401);
  return db.currentUserId;
}

export interface CreatedInvite {
  invite: TrackingInvite;
  /** Raw token, returned exactly once for rendering the QR. Only its hash is stored. */
  token: string;
  url: string;
}

// POST /api/tracking-invites
export async function createInvite(input: CreateInviteInput): Promise<CreatedInvite> {
  await delay();
  const db = await getDb();
  const userId = requireCurrentUserId(db);

  const token = generateInviteToken();
  const tokenHash = await hashToken(token);

  const invite: TrackingInvite = {
    id: uid('inv'),
    createdBy: userId,
    title: input.title?.trim() || undefined,
    permissionCurrentLocation: input.permissionCurrentLocation,
    permissionLocationHistory: input.permissionLocationHistory,
    permissionAlerts: input.permissionAlerts,
    locationPrecision: input.locationPrecision,
    shareDurationMinutes: input.shareDurationMinutes,
    maxUses: input.maxUses,
    usedCount: 0,
    expiresAt: minutesFromNow(input.inviteValidMinutes),
    status: 'active',
    createdAt: nowIso(),
  };
  db.invites.push(invite);
  db.inviteTokens.push({ inviteId: invite.id, tokenHash });
  addAudit(db, 'tracking_invite_created', { actorUserId: userId, metadata: { inviteId: invite.id } });
  await persist();

  return { invite, token, url: `finderfriend://tracking-invite?token=${token}` };
}

async function findInviteByToken(
  db: Awaited<ReturnType<typeof getDb>>,
  token: string
): Promise<TrackingInvite> {
  const tokenHash = await hashToken(token);
  const ref = db.inviteTokens.find((t) => t.tokenHash === tokenHash);
  const invite = ref && db.invites.find((i) => i.id === ref.inviteId);
  if (!invite) throw new ApiError('Mã QR không hợp lệ', 404);
  return invite;
}

function assertUsable(invite: TrackingInvite): void {
  if (invite.status === 'revoked') throw new ApiError('Lời mời đã bị thu hồi', 410);
  if (invite.status === 'used' || invite.usedCount >= invite.maxUses) {
    throw new ApiError('Mã QR đã được sử dụng', 410);
  }
  if (new Date(invite.expiresAt).getTime() < Date.now()) {
    invite.status = 'expired';
    throw new ApiError('Mã QR đã hết hạn', 410);
  }
}

// GET /api/tracking-invites/{token}
export async function getInvitePreview(token: string): Promise<InvitePreview> {
  await delay();
  const db = await getDb();
  const invite = await findInviteByToken(db, token);
  assertUsable(invite);
  const creator = db.users.find((u) => u.id === invite.createdBy);
  if (!creator) throw new ApiError('Người mời không tồn tại', 404);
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

/** Create a synthetic contact so the QR round-trip is demoable on a single device. */
function createDemoContact(db: Awaited<ReturnType<typeof getDb>>): User {
  const n = db.users.filter((u) => u.fullName.startsWith('Khách quét QR')).length + 1;
  const ts = nowIso();
  const user: User = {
    id: uid('usr'),
    fullName: `Khách quét QR ${n}`,
    email: `guest${n}.${Date.now()}@finder.app`,
    status: 'active',
    createdAt: ts,
    updatedAt: ts,
  };
  db.users.push(user);
  db.privacy.push({
    userId: user.id,
    allowLocationSharing: true,
    locationPrecision: 'exact',
    defaultShareDurationMinutes: 1440,
    allowLocationHistory: true,
    historyRetentionDays: 7,
    updateIntervalSeconds: 30,
  });
  const point: LocationPoint = {
    id: uid('loc'),
    userId: user.id,
    latitude: 21.0278 + (Math.random() - 0.5) * 0.02,
    longitude: 105.8342 + (Math.random() - 0.5) * 0.02,
    accuracyMeters: 15,
    batteryLevel: 50 + Math.floor(Math.random() * 50),
    source: 'gps',
    recordedAt: ts,
  };
  db.locations.push(point);
  return user;
}

// POST /api/tracking-invites/{token}/accept
export async function acceptInvite(
  token: string,
  overrides: AcceptInviteOverrides = {}
): Promise<TrackingRelationship> {
  await delay();
  const db = await getDb();
  const currentUserId = requireCurrentUserId(db);
  const invite = await findInviteByToken(db, token);
  assertUsable(invite);

  // The person scanning consents to be tracked → they are the target.
  // On a single device the creator is the current user, so spin up a demo
  // contact to play the role of the scanner.
  const target =
    invite.createdBy === currentUserId ? createDemoContact(db) : db.users.find((u) => u.id === currentUserId)!;

  const ts = nowIso();
  const relationship: TrackingRelationship = {
    id: uid('rel'),
    followerUserId: invite.createdBy,
    targetUserId: target.id,
    inviteId: invite.id,
    status: 'active',
    canViewCurrentLocation: overrides.canViewCurrentLocation ?? invite.permissionCurrentLocation,
    canViewLocationHistory: overrides.canViewLocationHistory ?? invite.permissionLocationHistory,
    canReceiveAlerts: overrides.canReceiveAlerts ?? invite.permissionAlerts,
    locationPrecision: invite.locationPrecision,
    startsAt: ts,
    expiresAt: minutesFromNow(invite.shareDurationMinutes),
    createdAt: ts,
    updatedAt: ts,
  };
  db.relationships.push(relationship);

  invite.usedCount += 1;
  if (invite.usedCount >= invite.maxUses) invite.status = 'used';
  addAudit(db, 'tracking_invite_accepted', {
    actorUserId: target.id,
    targetUserId: target.id,
    metadata: { inviteId: invite.id, followerUserId: invite.createdBy },
  });
  await persist();
  return relationship;
}

// POST /api/tracking-invites/{token}/reject
export async function rejectInvite(token: string): Promise<void> {
  await delay();
  const db = await getDb();
  const invite = await findInviteByToken(db, token);
  addAudit(db, 'tracking_invite_rejected', {
    actorUserId: db.currentUserId ?? undefined,
    metadata: { inviteId: invite.id },
  });
  await persist();
}

// DELETE /api/tracking-invites/{inviteId}
export async function revokeInvite(inviteId: string): Promise<void> {
  await delay();
  const db = await getDb();
  const userId = requireCurrentUserId(db);
  const invite = db.invites.find((i) => i.id === inviteId && i.createdBy === userId);
  if (!invite) throw new ApiError('Không tìm thấy lời mời', 404);
  invite.status = 'revoked';
  await persist();
}

// GET own invites (helper for the create screen history).
export async function listMyInvites(): Promise<TrackingInvite[]> {
  await delay(120);
  const db = await getDb();
  const userId = requireCurrentUserId(db);
  return db.invites
    .filter((i) => i.createdBy === userId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
