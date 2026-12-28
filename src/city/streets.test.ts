import { describe, expect, it } from 'vitest';
import {
  bridges,
  canal,
  crossings,
  distance,
  pavementHeight,
  sampleRoute,
  stopNames,
  stops,
  walkingRoute,
} from './streets';

describe('Echo City walking routes', () => {
  it('connects every pair in both directions with valid bridge and crosswalk approaches', () => {
    for (const from of stopNames)
      for (const to of stopNames) {
        const route = walkingRoute(from, to);
        expect(route.length).toBeCloseTo(walkingRoute(to, from).length);
        expect(route.points[0]).toEqual(stops[from]);
        expect(sampleRoute(route, route.length + 0.001)).toMatchObject({
          x: stops[to][0],
          z: stops[to][1],
        });
        for (let i = 1; i < route.points.length; i++) {
          const a = route.points[i - 1],
            b = route.points[i];
          expect(distance(a, b)).toBeGreaterThan(0);
          expect(a[0] === b[0] || a[1] === b[1]).toBe(true);
          if ((a[1] - canal) * (b[1] - canal) < 0) expect(bridges).toContain(a[0]);
          for (const road of [-9, 5.5])
            if ((a[1] - road) * (b[1] - road) < 0) expect(crossings).toContain(a[0]);
        }
      }
  });
  it('keeps feet on the arched bridge and skirts the fountain', () => {
    const route = walkingRoute('City Hall', 'Café');
    for (let d = 0; d < route.length; d += 0.2) {
      const { x, z } = sampleRoute(route, d);
      expect(Math.hypot(x, z + 0.65)).toBeGreaterThan(3.3);
      if (Math.abs(z - canal) < 2.5) expect(pavementHeight(x, z)).toBeGreaterThan(0.13);
    }
  });
});
