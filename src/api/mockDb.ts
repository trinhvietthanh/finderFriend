import AsyncStorage from '@react-native-async-storage/async-storage';

import { nowIso, uid } from './client';
import type {
  AuditLog,
  LocationPoint,
  PrivacySettings,
  SosEvent,
  TrackingInvite,
  TrackingRelationship,
  User,
} from './types';

const STORAGE_KEY = 'finderfriend.mockdb.v1';

interface InviteToken {
  inviteId: string;
  tokenHash: string;
}

interface Credential {
  userId: string;
  password: string; // mock only — never store plaintext in a real backend
}

export interface DbState {
  users: User[];
  privacy: PrivacySettings[];
  invites: TrackingInvite[];
  inviteTokens: InviteToken[];
  relationships: TrackingRelationship[];
  locations: LocationPoint[];
  sosEvents: SosEvent[];
  auditLogs: AuditLog[];
  credentials: Credential[];
  /** The user "logged in" within the mock backend. */
  currentUserId: string | null;
}

// Base point used for seeded locations (central Hanoi).
const BASE_LAT = 21.0278;
const BASE_LNG = 105.8342;

function near(deltaLat: number, deltaLng: number): { latitude: number; longitude: number } {
  return { latitude: BASE_LAT + deltaLat, longitude: BASE_LNG + deltaLng };
}

function makeUser(partial: Partial<User> & { fullName: string; email: string }): User {
  const ts = nowIso();
  return {
    id: uid('usr'),
    phone: undefined,
    avatarUrl: undefined,
    status: 'active',
    createdAt: ts,
    updatedAt: ts,
    ...partial,
  };
}

function defaultPrivacy(userId: string): PrivacySettings {
  return {
    userId,
    allowLocationSharing: true,
    locationPrecision: 'exact',
    defaultShareDurationMinutes: 1440,
    allowLocationHistory: true,
    historyRetentionDays: 7,
    updateIntervalSeconds: 30,
  };
}

function seed(): DbState {
  const ts = nowIso();

  const demo = makeUser({
    fullName: 'Người Dùng Demo',
    email: 'demo@finder.app',
    phone: '0900000000',
  });
  const nam = makeUser({ fullName: 'Nam', email: 'nam@finder.app' });
  const lan = makeUser({ fullName: 'Lan', email: 'lan@finder.app' });
  const minh = makeUser({ fullName: 'Minh', email: 'minh@finder.app' });

  const users = [demo, nam, lan, minh];

  const privacy = users.map((u) => defaultPrivacy(u.id));

  // Latest location for each seeded contact (and the demo user).
  const loc = (userId: string, p: { latitude: number; longitude: number }, battery: number, agoMin: number): LocationPoint => ({
    id: uid('loc'),
    userId,
    latitude: p.latitude,
    longitude: p.longitude,
    accuracyMeters: 12,
    batteryLevel: battery,
    source: 'gps',
    recordedAt: new Date(Date.now() - agoMin * 60_000).toISOString(),
  });

  const locations: LocationPoint[] = [
    loc(demo.id, near(0, 0), 88, 0),
    loc(nam.id, near(0.004, 0.003), 65, 1),
    loc(lan.id, near(-0.006, 0.005), 20, 8),
    loc(minh.id, near(0.002, -0.004), 47, 3),
  ];

  const rel = (
    followerUserId: string,
    targetUserId: string,
    overrides: Partial<TrackingRelationship> = {}
  ): TrackingRelationship => ({
    id: uid('rel'),
    followerUserId,
    targetUserId,
    status: 'active',
    canViewCurrentLocation: true,
    canViewLocationHistory: false,
    canReceiveAlerts: true,
    locationPrecision: 'exact',
    startsAt: ts,
    expiresAt: new Date(Date.now() + 1440 * 60_000).toISOString(),
    createdAt: ts,
    updatedAt: ts,
    ...overrides,
  });

  const relationships: TrackingRelationship[] = [
    // Demo user is following Nam and Lan.
    rel(demo.id, nam.id),
    rel(demo.id, lan.id, { canViewLocationHistory: true }),
    // Minh is following the demo user.
    rel(minh.id, demo.id),
  ];

  return {
    users,
    privacy,
    invites: [],
    inviteTokens: [],
    relationships,
    locations,
    sosEvents: [],
    auditLogs: [],
    credentials: [{ userId: demo.id, password: '123456' }],
    currentUserId: null,
  };
}

let state: DbState | null = null;
let loading: Promise<DbState> | null = null;

async function load(): Promise<DbState> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as DbState;
    }
  } catch {
    // fall through to fresh seed
  }
  const fresh = seed();
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
  return fresh;
}

export async function getDb(): Promise<DbState> {
  if (state) return state;
  if (!loading) loading = load();
  state = await loading;
  return state;
}

export async function persist(): Promise<void> {
  if (!state) return;
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

/** Test/dev helper: wipe persisted data and reseed. */
export async function resetDb(): Promise<void> {
  state = seed();
  loading = Promise.resolve(state);
  await persist();
}

export function addAudit(
  db: DbState,
  action: string,
  opts: { actorUserId?: string; targetUserId?: string; metadata?: Record<string, unknown> } = {}
): void {
  db.auditLogs.unshift({
    id: uid('aud'),
    action,
    actorUserId: opts.actorUserId,
    targetUserId: opts.targetUserId,
    metadata: opts.metadata,
    createdAt: nowIso(),
  });
}
