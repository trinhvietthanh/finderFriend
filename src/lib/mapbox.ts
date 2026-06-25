/**
 * Mapbox setup shared by every screen that renders a map.
 *
 * The public Mapbox token lives in EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN so it is
 * inlined at build time. Set it once via `Mapbox.setAccessToken` at app boot
 * (see app/_layout.tsx) — rnmapbox remembers it for every MapView afterwards.
 */

/** Public Mapbox token (pk.*). Empty string when not configured yet. */
export const MAPBOX_ACCESS_TOKEN = process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN ?? '';

/** Mapbox Streets style URL. */
export const MAP_STYLE = 'mapbox://styles/mapbox/streets-v12';

/**
 * Default camera centre (central Hanoi) used until real coordinates arrive.
 * Order is [longitude, latitude] to match GeoJSON / rnmapbox convention.
 */
export const DEFAULT_CENTER: [number, number] = [105.8342, 21.0278];

/** Whether a usable token is configured. UI can gate map rendering on this. */
export const HAS_MAPBOX_TOKEN = MAPBOX_ACCESS_TOKEN.length > 0;
