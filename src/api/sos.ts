// SOS — backed by the FastAPI `sos` module.
//   POST /sos                → raise an alert; the backend fans out an FCM push
//                              to followers with alert permission + emergency
//                              contacts, and returns how many were notified.
//   GET  /sos                → SOS events relevant to me (my own + people I follow)
//   POST /sos/{id}/resolve   → mark an active alert resolved
//
// IMPORTANT: delivery to recipients is the backend's job (server push). The
// sender only gets a local confirmation; see app/(app)/sos.tsx.

import { mapUser } from './auth';
import { authedFetch } from './client';
import type { ApiUser, SosEvent, User } from './types';

interface ApiSosEvent {
  id: number;
  user_id: number;
  /** Sender, joined by the backend so the alerts list can show a name. */
  user?: ApiUser | null;
  lat: number | null;
  lng: number | null;
  battery_level: number | null;
  message: string | null;
  status: 'active' | 'resolved';
  triggered_at: string;
  resolved_at: string | null;
}

/** POST /sos response: the created event plus the number of people pushed to. */
interface ApiSosTriggerResponse extends ApiSosEvent {
  notified_count?: number;
}

function mapSosEvent(e: ApiSosEvent): SosEvent {
  return {
    id: String(e.id),
    userId: String(e.user_id),
    latitude: e.lat ?? undefined,
    longitude: e.lng ?? undefined,
    batteryLevel: e.battery_level ?? undefined,
    message: e.message ?? undefined,
    status: e.status,
    triggeredAt: e.triggered_at,
    resolvedAt: e.resolved_at ?? undefined,
  };
}

export interface TriggerSosInput {
  latitude?: number;
  longitude?: number;
  batteryLevel?: number;
  message?: string;
}

export interface SosResult {
  event: SosEvent;
  /** How many recipients the backend pushed the alert to. */
  notifiedCount: number;
}

// POST /sos
export async function triggerSos(input: TriggerSosInput): Promise<SosResult> {
  const res = await authedFetch<ApiSosTriggerResponse>('/sos', {
    method: 'POST',
    body: {
      lat: input.latitude,
      lng: input.longitude,
      battery_level: input.batteryLevel,
      message: input.message,
    },
  });
  return { event: mapSosEvent(res), notifiedCount: res.notified_count ?? 0 };
}

// GET /sos — my own alerts plus those raised by people I follow.
export async function listSosEvents(): Promise<(SosEvent & { user: User })[]> {
  const events = await authedFetch<ApiSosEvent[]>('/sos');
  return events
    .filter((e) => e.user) // need the sender to render the row
    .map((e) => ({ ...mapSosEvent(e), user: mapUser(e.user!) }));
}

// POST /sos/{id}/resolve
export async function resolveSos(id: string): Promise<void> {
  await authedFetch<void>(`/sos/${id}/resolve`, { method: 'POST', allowEmpty: true });
}
