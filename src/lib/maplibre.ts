/** Default camera centre (central Hanoi) used until a real location is known. */
export const DEFAULT_CENTER: [number, number] = [105.8342, 21.0278];

/** Free OSM vector tiles via OpenFreeMap (openstreetmap.org data) — no API key required. */
export const MAP_STYLE = 'https://tiles.openfreemap.org/styles/liberty';

/** Reserved for one-time map setup; v11+ needs no access token for OSM tiles. */
export function initMap(): void {}
