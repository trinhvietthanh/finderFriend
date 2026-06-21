import i18next from 'i18next';

import type { LocationPoint, LocationPrecision } from '@/src/api/types';

/** Approximate (blur) a coordinate to ~hundreds of metres for privacy. */
export function blurCoordinate(value: number): number {
  // Round to 3 decimal places (~110m). Spec 3.3: làm mờ vị trí nếu privacy yêu cầu.
  return Math.round(value * 1000) / 1000;
}

export function applyPrecision(
  point: LocationPoint,
  precision: LocationPrecision
): LocationPoint {
  if (precision === 'exact') return point;
  return {
    ...point,
    latitude: blurCoordinate(point.latitude),
    longitude: blurCoordinate(point.longitude),
    accuracyMeters: Math.max(point.accuracyMeters ?? 0, 150),
  };
}

/** Haversine distance in metres between two coordinates. */
export function distanceMeters(
  a: { latitude: number; longitude: number },
  b: { latitude: number; longitude: number }
): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const lat1 = toRad(a.latitude);
  const lat2 = toRad(b.latitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Locale-aware relative time, e.g. "5 phút trước" / "5 min ago". */
export function timeAgo(iso?: string): string {
  if (!iso) return i18next.t('relative.unknown');
  const diffMs = Date.now() - new Date(iso).getTime();
  const sec = Math.round(diffMs / 1000);
  if (sec < 60) return i18next.t('relative.justNow');
  const min = Math.round(sec / 60);
  if (min < 60) return i18next.t('relative.minutesAgo', { count: min });
  const hr = Math.round(min / 60);
  if (hr < 24) return i18next.t('relative.hoursAgo', { count: hr });
  const day = Math.round(hr / 24);
  return i18next.t('relative.daysAgo', { count: day });
}
