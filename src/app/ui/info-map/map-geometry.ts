import type { MapBounds } from './info-map';

/** Whether a place has real coordinates (the backend leaves them out when unknown). */
export function hasCoordinates<T extends { lat?: number | null; lon?: number | null }>(
  place: T,
): place is T & { lat: number; lon: number } {
  return typeof place.lat === 'number' && typeof place.lon === 'number';
}

/** The backend's `bounds` ([[south, west], [north, east]]) when they are two corners of numbers. */
export function asMapBounds(bounds: unknown): MapBounds | undefined {
  const valid =
    Array.isArray(bounds) &&
    bounds.length === 2 &&
    bounds.every(
      corner =>
        Array.isArray(corner) &&
        corner.length === 2 &&
        corner.every(n => typeof n === 'number'),
    );
  return valid ? (bounds as MapBounds) : undefined;
}

/** The smallest bounds around the points; undefined without points. */
export function boundsOf(
  points: readonly { lat: number; lon: number }[],
): MapBounds | undefined {
  if (!points.length) return undefined;
  const lats = points.map(point => point.lat);
  const lons = points.map(point => point.lon);
  return [
    [Math.min(...lats), Math.min(...lons)],
    [Math.max(...lats), Math.max(...lons)],
  ];
}

/** Within the area or no further from it than half its size. */
export function isNear(
  point: { lat: number; lon: number },
  [[s, w], [n, e]]: MapBounds,
): boolean {
  const lat = (n - s) / 2;
  const lon = (e - w) / 2;
  return (
    point.lat >= s - lat &&
    point.lat <= n + lat &&
    point.lon >= w - lon &&
    point.lon <= e + lon
  );
}
