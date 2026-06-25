// Location — backed by the FastAPI `location` module.
//   GET /location/{id}/history?limit=1 → latest known position (REST)
//
// NOTE: the backend ingests live fixes over a WebSocket (`/location/ws`), not
// REST. `postCurrentLocation` is therefore a best-effort no-op here; this
// device's own position is still shown locally from the GPS watch in
// locationStore. Wiring the uplink WebSocket is a follow-up.

import { authedFetch } from './client';
import type { LocationPoint } from './types';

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

interface ApiSnapshot {
  user_id: number;
  lat: number;
  lng: number;
  accuracy?: number | null;
  heading?: number | null;
  speed?: number | null;
  recorded_at: string;
}

export async function postCurrentLocation(input: PostLocationInput): Promise<LocationPoint> {
  // No REST ingest endpoint yet — echo back a client-side point.
  return {
    id: `local_${Date.now()}`,
    userId: 'me',
    latitude: input.latitude,
    longitude: input.longitude,
    accuracyMeters: input.accuracyMeters,
    speedMps: input.speedMps,
    headingDegrees: input.headingDegrees,
    altitudeMeters: input.altitudeMeters,
    batteryLevel: input.batteryLevel,
    source: input.source ?? 'gps',
    recordedAt: new Date().toISOString(),
  };
}

// GET /location/{userId}/history?limit=1
export async function getUserCurrentLocation(targetId: string): Promise<LocationPoint | null> {
  const fixes = await authedFetch<ApiSnapshot[]>(
    `/location/${targetId}/history?limit=1`,
  );
  if (!fixes.length) return null;
  const s = fixes[0];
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
