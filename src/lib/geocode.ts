// Reverse geocoding — turn coordinates into a short human place label
// ("Lê Lợi, Quận 1") instead of raw lat/lng.
//
// expo-location's reverseGeocodeAsync is rate-limited and costs a round trip, so
// every lookup is cached: in-memory for the session, AsyncStorage across
// sessions, and in-flight promises are de-duped. Keys are rounded to ~110m so
// nearby fixes reuse one label.

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { Platform } from 'react-native';

const PRECISION = 3; // decimal places → ~110m grid
const STORE_PREFIX = 'finderfriend.geocode.';

const memory = new Map<string, string | null>();
const inflight = new Map<string, Promise<string | null>>();

function keyFor(lat: number, lng: number): string {
  return `${lat.toFixed(PRECISION)},${lng.toFixed(PRECISION)}`;
}

/** Build a short, two-part place label from a geocoded address. */
function labelFrom(a: Location.LocationGeocodedAddress): string | null {
  const primary = a.street ?? a.name ?? a.district ?? null;
  const secondary = a.district ?? a.city ?? a.subregion ?? a.region ?? null;
  if (primary && secondary && primary !== secondary) return `${primary}, ${secondary}`;
  return primary ?? secondary ?? a.city ?? a.region ?? null;
}

/**
 * Resolve a coordinate to a place label, or null if unavailable. Never throws —
 * transient failures (offline / rate-limited) resolve to null and are not cached
 * so a later call can retry.
 */
export async function reverseGeocode(lat: number, lng: number): Promise<string | null> {
  if (Platform.OS === 'web') return null; // reverseGeocodeAsync is unsupported on web
  const key = keyFor(lat, lng);

  if (memory.has(key)) return memory.get(key)!;
  const existing = inflight.get(key);
  if (existing) return existing;

  const task = (async () => {
    try {
      // Persisted from a previous session? ('' is a cached "no label" result.)
      try {
        const stored = await AsyncStorage.getItem(STORE_PREFIX + key);
        if (stored !== null) {
          const val = stored === '' ? null : stored;
          memory.set(key, val);
          return val;
        }
      } catch {
        // storage unavailable — fall through to a live lookup
      }

      try {
        const results = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
        const label = results.length ? labelFrom(results[0]) : null;
        memory.set(key, label);
        try {
          await AsyncStorage.setItem(STORE_PREFIX + key, label ?? '');
        } catch {
          // best-effort persistence
        }
        return label;
      } catch {
        return null; // transient — don't cache, allow a later retry
      }
    } finally {
      inflight.delete(key);
    }
  })();

  inflight.set(key, task);
  return task;
}
