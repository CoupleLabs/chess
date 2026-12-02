import { describe, expect, it } from 'vitest';
import { boundCamera, centerOn, fitZoom, maxZoom, zoomAt } from './mapCamera';

const s = { width: 360, height: 480, mapWidth: 800, mapHeight: 600 };

describe('map camera', () => {
  it('keeps the terrain beneath the pointer fixed while zooming in and back out', () => {
    const c = { x: -160, y: -80, zoom: 1 };
    const next = zoomAt(s, c, 2, [100, 250]);
    expect(next).toEqual({ x: -420, y: -410, zoom: 2 });
    expect(zoomAt(s, next, 1, [100,250])).toEqual(c);
  });
  it('pans and zooms with the midpoint of a moving two-finger gesture', () => {
    expect(zoomAt(s, { x:-180, y:-30, zoom:1 }, 1.5, [180,240], [170,220]))
      .toEqual({ x:-370, y:-185, zoom:1.5 });
  });
  it('fits the whole map, centers the shorter axis and clamps close-up panning', () => {
    const fit = centerOn(s, [15,72], 0.01);
    expect(fit.zoom).toBe(fitZoom(s));
    expect(fit.x).toBe(0);
    expect(fit.y).toBe((s.height - s.mapHeight * fit.zoom)/2);
    expect(zoomAt(s, fit, 99, [0,0]).zoom).toBe(maxZoom);
    expect(boundCamera(s, { x:-5000, y:100, zoom:2 })).toEqual({x:-1240, y:0, zoom:2});
  });
});
