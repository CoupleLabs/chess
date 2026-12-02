export type Point = [number, number];
export interface Camera { x: number; y: number; zoom: number }
export interface MapSize { width: number; height: number; mapWidth: number; mapHeight: number }
export interface MapView { center: Point; zoom: number; walker: Point }

export const maxZoom = 2.5;
export const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));
export const fitZoom = (s: MapSize) => Math.min(s.width / s.mapWidth, s.height / s.mapHeight, 1);

function limitOffset(value: number, space: number) {
  return space >= 0 ? space / 2 : clamp(value, space, 0);
}
export function boundCamera(s: MapSize, c: Camera): Camera {
  return { zoom: c.zoom,
    x: limitOffset(c.x, s.width - s.mapWidth * c.zoom),
    y: limitOffset(c.y, s.height - s.mapHeight * c.zoom) };
}

// Keep the terrain point under the old midpoint beneath the new midpoint.
// The same operation covers a stationary wheel cursor and a moving pinch.
export function zoomAt(s: MapSize, c: Camera, requested: number, from: Point, to: Point = from): Camera {
  const zoom = clamp(requested, fitZoom(s), maxZoom);
  const ratio = zoom / c.zoom;
  return boundCamera(s, { zoom, x: to[0] - (from[0] - c.x) * ratio, y: to[1] - (from[1] - c.y) * ratio });
}

export function centerOn(s: MapSize, point: Point, requested: number): Camera {
  const zoom = clamp(requested, fitZoom(s), maxZoom);
  return boundCamera(s, { zoom, x: s.width / 2 - point[0] / 100 * s.mapWidth * zoom,
    y: s.height / 2 - point[1] / 100 * s.mapHeight * zoom });
}
