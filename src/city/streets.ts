import type { Place } from './story';

export type Stop = Place | 'Home' | 'Riverside';
export type Point = readonly [number, number];
export const stops: Record<Stop, Point> = {
  Riverside: [0, 8.6],
  Campus: [-13, 2.4],
  'City Hall': [0, -12],
  Studio: [15, 2.4],
  Café: [14, 24.5],
  Home: [-15, 24.5],
};
export const stopNames = Object.keys(stops) as Stop[];
export const bridges = [-10, 9];
export const avenues = [-31, -9, 5.5, 28];
export const boulevards = [-23, 23];
export const crossings = [-13, -5, 5, 15];
export const canal = 13;

// Route via the two pedestrian bridges and marked crossings, never through the fountain.
const paths: Point[][] = [
  [stops.Campus, [-5, 2.4], [-5, 3.7], [5, 3.7], [5, 2.4], stops.Studio],
  [
    stops.Campus,
    [-13, 8.6],
    [-10, 8.6],
    [-5, 8.6],
    stops.Riverside,
    [5, 8.6],
    [9, 8.6],
    [15, 8.6],
    stops.Studio,
  ],
  [
    [-5, 8.6],
    [-5, 3.7],
  ],
  [
    [5, 8.6],
    [5, 3.7],
  ],
  [[-5, 2.4], [-5, -12], stops['City Hall'], [5, -12], [5, 2.4]],
  [stops.Home, [-10, 24.5], [9, 24.5], stops.Café],
  ...bridges.map((x): Point[] => [
    [x, 8.6],
    [x, 24.5],
  ]),
];
const key = (p: Point) => p.join(',');
const graph = new Map<string, Point[]>();
for (const path of paths)
  path.forEach((point, i) => {
    const adjacent = graph.get(key(point)) ?? [];
    if (i > 0) adjacent.push(path[i - 1]);
    if (i + 1 < path.length) adjacent.push(path[i + 1]);
    graph.set(key(point), adjacent);
  });

export const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export function walkingRoute(from: Stop, to: Stop) {
  const queue = [{ length: 0, points: [stops[from]] }];
  const visited = new Set<string>();
  while (queue.length) {
    queue.sort((a, b) => b.length - a.length);
    const route = queue.pop()!;
    const end = route.points[route.points.length - 1];
    if (key(end) === key(stops[to])) return route;
    if (visited.has(key(end))) continue;
    visited.add(key(end));
    for (const next of graph.get(key(end)) ?? []) {
      if (!visited.has(key(next)))
        queue.push({ length: route.length + distance(end, next), points: [...route.points, next] });
    }
  }
  throw new Error('Disconnected destination ' + to);
}

export type Route = ReturnType<typeof walkingRoute>;
export function sampleRoute(route: Route, travelled: number) {
  let remaining = Math.max(0, travelled);
  for (let i = 1; i < route.points.length; i++) {
    const a = route.points[i - 1],
      b = route.points[i];
    const length = distance(a, b);
    if (remaining < length) {
      const dx = b[0] - a[0],
        dz = b[1] - a[1];
      return {
        x: a[0] + (dx * remaining) / length,
        z: a[1] + (dz * remaining) / length,
        yaw: Math.atan2(dx, dz),
      };
    }
    remaining -= length;
  }
  const [x, z] = route.points[route.points.length - 1];
  return { x, z, yaw: 0.32 };
}

export function pavementHeight(x: number, z: number) {
  if (z > 10 && z < 16 && bridges.some((b) => Math.abs(b - x) < 1.5))
    return 0.13 + 0.46 * Math.sin(((z - 10) * Math.PI) / 6);
  return 0.13;
}
