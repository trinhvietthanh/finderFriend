// Location — backed by the FastAPI `location` module.
//   POST /location                     → ingest one fix (used by foreground watch
//                                         and the background task)
//   GET  /location/{id}/history?limit=1 → latest known position
//
// The backend also accepts live fixes over a WebSocket (`/location/ws`) for the
// foreground, but background tasks can't reliably hold a socket, so we POST over
// REST from both paths for consistency.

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

// POST /location — ingest a single fix for the current user.
export async function postCurrentLocation(input: PostLocationInput): Promise<void> {
  await authedFetch<void>('/location', {
    method: 'POST',
    allowEmpty: true,
    body: {
      lat: input.latitude,
      lng: input.longitude,
      accuracy: input.accuracyMeters,
      speed: input.speedMps,
      heading: input.headingDegrees,
      altitude: input.altitudeMeters,
      battery_level: input.batteryLevel,
      source: input.source ?? 'gps',
    },
  });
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
