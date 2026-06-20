// Mapbox removed for this build. The two screens that used it fall back to
// plain text views. Restore @rnmapbox/maps + EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN
// to re-enable the map UI.

let initialized = false;

export function initMapbox(): void {
  if (initialized) return;
  initialized = true;
  // No-op while Mapbox is disabled.
}

export const hasMapboxToken = false;

/** Default camera centre (central Hanoi) used until a real location is known. */
export const DEFAULT_CENTER: [number, number] = [105.8342, 21.0278];
