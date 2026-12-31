import * as T from 'three';
import { randomSource, surfaces } from './lighting';
import { mayor } from './story';
import { avenues, boulevards, bridges, canal, crossings, pavementHeight } from './streets';

const cream = 0xffebc0,
  white = 0xfff6dc,
  ink = 0x293959,
  glass = 0x45758a,
  red = 0xe95846,
  teal = 0x258786;
const lawn = 0x91cb61,
  gold = 0xffba34,
  wood = 0x995332,
  stone = 0xe7c59c;
const palettes = [0xe7926d, 0xf9c276, 0x8ac6c6, 0xf5ac9f, 0xf4d79c, 0x96a7cd];

export function miniature(scene: T.Scene, level: number) {
  const rand = randomSource(54);
  const mat = surfaces();
  const shapes = {
    box: new T.BoxGeometry(),
    round: new T.SphereGeometry(0.5, 16, 10),
    bush: new T.DodecahedronGeometry(0.5),
    pillar: new T.CylinderGeometry(0.5, 0.5, 1, 18),
    cap: new T.CylinderGeometry(0.32, 0.5, 1, 4, 1, false, Math.PI / 4),
    peak: new T.ConeGeometry(0.707, 1, 4, 1, false, Math.PI / 4),
    spire: new T.ConeGeometry(0.5, 1, 14),
    plane: new T.PlaneGeometry(),
  };
  type Shape = keyof typeof shapes;
  type Paint = 'finish' | 'foliage' | 'shade' | 'water' | 'lit' | 'pool';
  type Piece = { matrix: T.Matrix4; color: number };
  const batches = new Map<string, { shape: Shape; paint: Paint; pieces: Piece[] }>();
  const scratch = new T.Object3D();
  const animate: Array<(t: number) => void> = [];
  const items: T.InstancedMesh[] = [];
  let ox = 0,
    oz = 0;
  function put(
    shape: Shape,
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rx = 0,
    ry = 0,
    rz = 0,
    paint: Paint = 'finish',
  ) {
    x += ox;
    z += oz;
    const key =
      shape + paint + (w > 10 || d > 10 ? 'base' : Math.floor(x / 18) + ',' + Math.floor(z / 18));
    if (!batches.has(key)) batches.set(key, { shape, paint, pieces: [] });
    scratch.position.set(x, y, z);
    scratch.scale.set(w, h, d);
    scratch.rotation.set(rx, ry, rz);
    scratch.updateMatrix();
    batches.get(key)!.pieces.push({ matrix: scratch.matrix.clone(), color: c });
  }
  const box = (c: number, x: number, y: number, z: number, w: number, h: number, d: number) =>
    put('box', c, x, y, z, w, h, d);
  const disk = (c: number, x: number, y: number, z: number, w: number, h: number) =>
    put('pillar', c, x, y, z, w, h, w);
  const shade = (x: number, z: number, w: number, d: number, y = 0.045) =>
    put('plane', 0xffffff, x, y, z, w, d, 1, -Math.PI / 2, 0, 0, 'shade');
  function tree(x: number, z: number, s = 1, pink = false) {
    shade(x, z, 4 * s, 3 * s, 0.105);
    disk(wood, x, 0.81 * s, z, 0.24 * s, 1.62 * s);
    const leaves = pink
      ? [0xef8096, 0xffa6b1, 0xffc3ba]
      : rand() > 0.5
        ? [0x408951, 0x6eae44, 0xbad94c]
        : [0x227759, 0x439963, 0x86c84d];
    for (let i = 0; i < 6; i++) {
      const a = i * 2.51,
        r = i === 5 ? 0 : 0.54;
      put(
        'bush',
        leaves[Math.floor(i / 2)],
        x + Math.cos(a) * r * s,
        (1.53 + 0.19 * i) * s,
        z + Math.sin(a) * r * s,
        1.56 * s,
        1.65 * s,
        1.48 * s,
        rand(),
        rand(),
        0,
        'foliage',
      );
    }
  }
  function garden(x: number, z: number, w: number, d: number) {
    box(cream, x, 0.02, z, w + 0.16, 0.12, d + 0.16);
    box(lawn, x, 0.08, z, w, 0.04, d);
    for (let i = 0; i < w * d * 0.65; i++) {
      const u = x + (rand() - 0.5) * w,
        v = z + (rand() - 0.5) * d;
      put('bush', rand() > 0.35 ? 0x71ac42 : gold, u, 0.135, v, 0.14, 0.15, 0.14);
    }
  }
  function lamp(x: number, z: number) {
    disk(ink, x, 0.8, z, 0.075, 1.6);
    disk(ink, x, 0.2, z, 0.2, 0.4);
    disk(ink, x, 1.62, z, 0.32, 0.09);
    put('round', 0xffe59a, x, 1.78, z, 0.34, 0.38, 0.34, 0, 0, 0, 'lit');
    put('plane', white, x, 0.145, z, 5.4, 5.4, 1, -Math.PI / 2, 0, 0, 'pool');
    put('spire', ink, x, 2, z, 0.45, 0.22, 0.45);
    shade(x, z, 1, 1);
  }
  function windows(x: number, y: number, z: number, w: number, count: number, side = false) {
    const step = w / count;
    for (let i = 0; i < count; i++) {
      const offset = (i - (count - 1) * 0.5) * step;
      const occupied = Math.floor(x + z + y * 3 + i * 5) % 3 !== 0;
      const pane = (c: number, u: number, v: number, width: number, h: number, depth: number) => {
        const paint = occupied && (c === glass || c === 0x93c4c5) ? 'lit' : 'finish';
        if (side) put('box', c, x + 0.035, y + v, z + offset + u, depth, h, width, 0, 0, 0, paint);
        else put('box', c, x + offset + u, y + v, z + 0.035, width, h, depth, 0, 0, 0, paint);
      };
      pane(ink, 0, 0, 0.74, 1.12, 0.06);
      pane(glass, 0, 0.07, 0.63, 0.88, 0.085);
      pane(0x93c4c5, 0, 0.31, 0.61, 0.24, 0.1);
      pane(cream, 0, 0.17, 0.73, 0.055, 0.125);
      pane(cream, 0, 0, 0.048, 1, 0.13);
      pane(white, 0, -0.56, 0.94, 0.12, 0.26);
    }
  }
  function house(
    x: number,
    z: number,
    w: number,
    d: number,
    floors: number,
    color: number,
    roof: number,
  ) {
    const h = floors * 1.7 + 0.25;
    shade(x, z, w * 2, d * 2);
    box(color, x, h / 2, z, w, h, d);
    box(stone, x, 0.15, z, w + 0.09, 0.32, d + 0.1);
    for (let i = 0; i < floors; i++) {
      windows(x, 1.07 + i * 1.7, z + d / 2, w, Math.floor(w / 1.32));
      windows(x + w / 2, 1.07 + i * 1.7, z, d, Math.floor(d / 1.28), true);
      box(cream, x, 1.79 + i * 1.7, z, w + 0.16, 0.12, d + 0.16);
    }
    box(white, x, h, z, w + 0.36, 0.2, d + 0.36);
    box(ink, x, h + 0.14, z, w + 0.49, 0.12, d + 0.49);
    put('cap', roof, x, h + 0.7, z, (w + 0.55) * 1.414, 1.06, (d + 0.55) * 1.414);
    box(roof, x, h + 1.23, z, w * 0.67, 0.1, d * 0.67);
    box(color, x + w * 0.32, h + 1.23, z - 0.5, 0.5, 1.24, 0.55);
    box(cream, x + w * 0.32, h + 1.86, z - 0.5, 0.62, 0.15, 0.67);
    return h;
  }
  function entrance(x: number, z: number) {
    for (let i = 0; i < 3; i++)
      box(cream, x, 0.07 + i * 0.13, z + 0.24, 2.66 - i * 0.2, 0.14, 1.44 - i * 0.34);
    box(wood, x, 1.18, z, 1.86, 2, 0.22);
    for (const s of [-1, 1]) {
      box(glass, x + s * 0.38, 1.37, z + 0.12, 0.62, 1.2, 0.06);
      box(gold, x + s * 0.11, 1, z + 0.18, 0.05, 0.28, 0.06);
      disk(white, x + s * 1.12, 1.48, z + 0.22, 0.29, 2.48);
    }
    box(cream, x, 2.64, z + 0.18, 2.85, 0.24, 1.03);
  }

  // Broad avenues join the residential blocks on both sides of the water.
  const asphalt = 0x606d87;
  box(lawn, 0, -0.69, -30, 154, 1.35, 81);
  box(lawn, 0, -0.69, 56, 154, 1.35, 81);
  box(0xebcea6, 0, 0.006, 0, 42, 0.032, 21);
  box(0xebcea6, 0, 0.006, 20.75, 42, 0.032, 10.5);
  box(stone, 0, 0.015, -12, 14, 0.05, 2.6);
  for (let i = -7; i <= 7; i++)
    for (let j = -6; j < 4; j++)
      box(rand() > 0.45 ? 0xf6dbb7 : 0xeecba4, i, 0.03, j, 0.987, 0.022, 0.987);
  for (const z of avenues) {
    box(cream, 0, 0.04, z, 150, 0.09, 6.4);
    box(asphalt, 0, 0.081, z, 150, 0.04, 4.15);
    for (let x = -69; x < 70; x += 2.5) {
      if (boulevards.some((b) => Math.abs(b - x) < 3) || crossings.some((b) => Math.abs(x - b) < 1.5))
        continue;
      box(white, x, 0.11, z, 1.08, 0.01, 0.072);
    }
    for (const s of [-1, 1]) {
      box(white, 0, 0.108, z + s * 1.93, 150, 0.012, 0.066);
      box(stone, 0, 0.105, z + s * 2.17, 150, 0.07, 0.18);
    }
    for (const x of crossings)
      for (let i = -3; i <= 3; i++) box(white, x, 0.12, z + i * 0.53, 1.68, 0.012, 0.28);
  }
  for (const x of boulevards) {
    box(stone, x, -0.23, 0, 5.4, 0.55, 140);
    for (const z of avenues) {
      for (const side of [-1, 1])
        for (let i = -3; i <= 3; i++) box(white, x + i * 0.53, 0.16, z + side * 3.15, 0.27, 0.012, 1.25);
      for (const s of [-1, 1]) for (const v of [-1, 1]) lamp(x + s * 2.9, z + v * 3.75);
    }
    box(asphalt, x, 0.12, 0, 4.18, 0.055, 140);
    for (let z = -65; z <= 65; z += 2.5)
      if (avenues.every((a) => Math.abs(a - z) > 4)) box(white, x, 0.155, z, 0.065, 0.012, 1.1);
    for (const s of [-1, 1]) {
      box(cream, x + s * 2.38, 0.38, canal, 0.28, 0.7, 6);
      box(teal, x + s * 2.38, 0.8, canal, 0.29, 0.15, 6);
    }
  }
  for (const z of [10.42, 15.58]) {
    box(stone, 0, -0.24, z, 146, 0.59, 0.2);
    for (let x = -50; x <= 50; x++) {
      if ([...bridges, ...boulevards].some((b) => Math.abs(b - x) < (boulevards.includes(b) ? 3 : 2)))
        continue;
      disk(ink, x, 0.42, z, 0.073, 0.8);
      box(ink, x, 0.78, z, 1, 0.07, 0.072);
      box(ink, x, 0.41, z, 1, 0.05, 0.055);
    }
  }
  put('box', 0xffffff, 0, -0.54, canal, 152, 0.06, 5, 0, 0, 0, 'water');
  for (const x of bridges) {
    for (let j = 0; j < 24; j++) {
      const z = 10.125 + j * 0.25;
      const y = pavementHeight(x, z);
      box(j % 2 ? 0xc97042 : 0xe09551, x, y - 0.11, z, 3.05, 0.21, 0.246);
      for (const s of [-1, 1]) {
        box(red, x + s * 1.43, y + 0.81, z, 0.14, 0.15, 0.28);
        box(wood, x + s * 1.43, y + 0.22, z, 0.11, 0.14, 0.28);
        if (j % 3 === 0) box(wood, x + s * 1.43, y + 0.36, z, 0.145, 0.9, 0.13);
      }
    }
    for (const s of [-1, 1]) for (const z of [9.9, 16.1]) lamp(x + s * 1.53, z);
  }
  // Keep authored landmark details local when moving buildings between blocks.
  function offset(x: number, z: number) {
    ox = x;
    oz = z;
  }
  offset(-6, 0);
  // Clock tower and brick school.
  garden(-7, -1.26, 10.9, 6.1);
  house(-7, -2, 9.5, 4, 2, 0xe57a51, 0x386787);
  box(0xdb6748, -7, 3, -0.3, 2.8, 6, 2.25);
  entrance(-7, 0.86);
  for (const s of [-1, 1]) {
    box(cream, -7 + 1.29 * s, 3.3, 0.85, 0.2, 5.5, 0.2);
    box(cream, -7 + 1.41 * s, 3.3, -0.24, 0.08, 5.5, 2.21);
    windows(-7 + 1.41 * s, 4.86, -0.25, 2, 1, true);
  }
  box(white, -7, 5.96, -0.3, 3.26, 0.35, 2.7);
  put('peak', teal, -7, 7, -0.3, 3.49, 1.98, 3.14);
  disk(ink, -7, 8.42, -0.3, 0.055, 1.35);
  box(red, -6.55, 8.8, -0.3, 0.93, 0.51, 0.055);
  for (const [w, c, z] of [
    [1.82, ink, 0.88],
    [1.61, gold, 0.96],
    [1.45, white, 1.01],
  ])
    put('pillar', c, -7, 4.46, z, w, 0.1, w, Math.PI / 2);
  for (let i = 0; i < 12; i++)
    put(
      'box',
      ink,
      -7 + 0.6 * Math.sin((i * Math.PI) / 6),
      4.46 + 0.6 * Math.cos((i * Math.PI) / 6),
      1.072,
      0.045,
      0.12,
      0.03,
      0,
      0,
      (-i * Math.PI) / 6,
    );
  put('box', ink, -6.86, 4.61, 1.1, 0.07, 0.53, 0.04, 0, 0, -0.74);
  put('box', ink, -7.14, 4.53, 1.11, 0.067, 0.36, 0.04, 0, 0, 1.12);
  box(stone, -7, 0.116, 2, 2.95, 0.04, 2.4);
  for (const x of [-11, -9, -5, -3]) tree(x, 1.12, 0.68, x === -3 || x === -11);

  offset(-2, -5);
  // Council building, copper dome and portico.
  house(2, -11.06, 10, 5.4, 2, 0xffd792, teal);
  disk(cream, 2, 4.94, -11, 3.65, 1.38);
  disk(ink, 2, 5.58, -11, 3.98, 0.18);
  put('round', 0x32ac98, 2, 5.62, -11, 3.83, 3.95, 3.83);
  disk(gold, 2, 7.63, -11, 0.53, 0.56);
  put('spire', gold, 2, 8.24, -11, 0.42, 1.03, 0.42);
  entrance(2, -8.3);
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    disk(white, 2 + i * 0.84, 2, -7.98, 0.43, 3.85);
    disk(cream, 2 + i * 0.84, 0.32, -7.98, 0.61, 0.64);
  }
  box(cream, 2, 3.92, -7.98, 6.3, 0.43, 1.13);
  put('peak', white, 2, 4.72, -8, 6.5, 1.34, 1.4);
  put('pillar', gold, 2, 4.47, -7.53, 0.62, 0.2, 0.62, Math.PI / 2);

  offset(2, -1);
  // Recording studio with rooftop dish and a raised play sign.
  house(13, -2, 5.5, 4, 3, 0xa99ade, 0x614d91);
  box(ink, 13, 6.76, -1, 3.1, 2, 0.25);
  box(red, 13, 6.76, -0.79, 2.78, 1.7, 0.24);
  put('spire', white, 13.12, 6.76, -0.57, 1.41, 1.02, 1, 0, 0, -Math.PI / 2);
  entrance(13, 0);

  offset(5.45, 16.56);
  // Corner café with fabric awning, terrace umbrellas and bistro tables.
  house(8.55, 3.44, 5.85, 4.25, 2, 0xffc362, red);
  entrance(8.55, 5.57);
  for (let i = 0; i < 15; i++) {
    const c = i % 2 ? white : red,
      x = 5.56 + i * 0.428;
    put('box', c, x, 2.12, 6.04, 0.43, 0.14, 1.32, 0.42);
    put('round', c, x, 1.78, 6.61, 0.46, 0.47, 0.17);
  }
  for (const x of [6.38, 10.65, 13.12]) {
    disk(wood, x, 0.49, 7.5, 0.1, 1);
    disk(cream, x, 0.82, 7.5, 1.25, 0.13);
    for (const s of [-1, 1]) disk(wood, x + s * 0.82, 0.35, 7.5, 0.44, 0.64);
    disk(ink, x, 1.4, 7.5, 0.055, 1.74);
    put('spire', x === 10.65 ? gold : 0x22af9c, x, 2.12, 7.5, 1.96, 0.58, 1.96);
    shade(x, 7.5, 3, 2.5);
  }
  offset(0, -3.65);
  // Tiered fountain in the central square.
  for (const [r, y, h, c] of [
    [6.6, 0.04, 0.08, cream],
    [5.6, 0.09, 0.07, 0xe1b582],
    [4.78, 0.22, 0.35, white],
    [4.37, 0.4, 0.07, 0x48d4dc],
    [0.84, 1, 1.4, cream],
    [2.32, 1.56, 0.24, white],
    [2.15, 1.7, 0.08, 0x4ccedf],
    [0.38, 1.95, 0.69, cream],
    [1.02, 2.25, 0.17, white],
  ])
    disk(c, 0, y, 3, r, h);
  put('round', gold, 0, 2.6, 3, 0.6, 0.6, 0.6);
  for (let i = 0; i < 16; i++) {
    const a = i * 0.3927;
    for (let j = 0; j < 9; j++) {
      const t = j / 9,
        r = 1 + t * 0.68;
      put(
        'round',
        0xa0faff,
        r * Math.cos(a),
        1.75 + 0.45 * t - 1.92 * t * t,
        3 + r * Math.sin(a),
        0.077,
        0.115 + t * 0.64,
        0.077,
      );
    }
  }

  offset(0, 0);
  // A cottage overlooking the canal and detached homes with private gardens.
  function cottage(x: number, z: number, index: number) {
    const roof = [0xb74a43, 0x416887, 0x378386, 0x864658][index % 4];
    const w = 4.35 + rand() * 0.76;
    garden(x, z + 0.47, 7.7, 6.99);
    house(x, z, w, 3.78, index % 3 === 0 ? 1 : 2, palettes[index % palettes.length], roof);
    box(wood, x, 0.96, z + 1.97, 1.04, 1.88, 0.18);
    box(glass, x, 1.37, z + 2.08, 0.62, 0.68, 0.09);
    disk(gold, x + 0.33, 0.86, z + 2.117, 0.11, 0.14);
    box(cream, x, 2.02, z + 2.1, 1.5, 0.17, 0.75);
    box(stone, x, 0.116, z + 3, 1.43, 0.06, 2.1);
    for (const s of [-1, 1]) {
      for (let j = 0; j < 7; j++) box(white, x + s * (1.14 + j * 0.42), 0.45, z + 3.67, 0.21, 0.72, 0.1);
      box(white, x + s * 2.43, 0.47, z + 3.66, 3, 0.126, 0.14);
    }
    tree(x - 3.03, z + 1.29, 0.9, index % 3 === 0);
    tree(x + 3.05, z - 0.97, 0.75);
    box(wood, x + 1.27, 0.54, z + 3.45, 0.08, 0.9, 0.08);
    box(red, x + 1.27, 1.05, z + 3.45, 0.39, 0.3, 0.5);
  }

  // The player's lot has its own batches so a promotion never regenerates the neighborhood.
  function playerHouse(rank: number) {
    offset(-15, 20);
    const wall = rank >= 7 ? 0xffe8bc : 0xffbc72;
    const roof = rank >= 7 ? 0x265773 : 0x177e83;
    const second = rank >= 4;
    const height = second ? 4.26 : 2.35;
    box(cream, 0, 0.01, 0.4, 8.9, 0.11, 7.56);
    box(0xa6cf57, 0, 0.07, 0.4, 8.7, 0.06, 7.4);
    shade(0, 0.42, 10, 7, 0.119);
    box(wall, 0, height / 2, 0, 4.26, height, 3.65);
    windows(2.13, 1.22, 0, 3.5, 2, true);
    for (const s of [-1, 1]) {
      windows(s * 1.35, 1.27, 1.825, 1.25, 1);
      box(white, s * 2.04, height / 2, 1.83, 0.16, height, 0.14);
      box(teal, s * 1.84, 1.25, 1.91, 0.17, 1.13, 0.09);
      box(teal, s * 0.86, 1.25, 1.91, 0.17, 1.13, 0.09);
    }
    if (second) {
      box(white, 0, 2.28, 0, 4.53, 0.19, 3.94);
      windows(0, 3.29, 1.83, 4.1, 3);
      windows(2.13, 3.29, 0, 3.63, 2, true);
    }
    box(cream, 0, height, 0, 4.61, 0.25, 3.98);
    put('cap', roof, 0, height + 0.62, 0, 6.85, 1.12, 5.98);
    box(roof, 0, height + 1.18, 0, 3.1, 0.1, 2.73);
    box(red, -1.38, height + 1.12, -0.78, 0.49, 1.24, 0.53);
    box(white, -1.38, height + 1.79, -0.78, 0.61, 0.14, 0.67);
    box(white, 0, 1, 1.89, 1.3, 2, 0.2);
    box(0xaa4436, 0, 1, 2, 1, 1.83, 0.1);
    box(0x88d6dd, 0, 1.45, 2.06, 0.61, 0.49, 0.05);
    put('round', gold, 0.32, 0.88, 2.11, 0.13, 0.13, 0.13);
    for (let i = 0; i < 5; i++) box(cream, 0, 0.12, 2.29 + i * 0.44, 1.41, 0.085, 0.398);
    box(wood, 1.19, 0.57, 3.95, 0.1, 1, 0.12);
    box(red, 1.19, 1.07, 3.95, 0.46, 0.36, 0.55);
    box(white, 1.19, 1.13, 4.24, 0.28, 0.05, 0.025);

    for (const s of [-1, 1]) {
      // Ground-floor side rooms leave a clear walkway to the street.
      if ((s === -1 && rank >= 3) || (s === 1 && rank >= 5)) {
        const x = s * 3;
        box(wall, x, 1.26, 0.01, 1.89, 2.52, 3.2);
        box(cream, x, 2.5, 0, 2.04, 0.15, 3.49);
        put('cap', roof, x, 2.88, 0, 3.13, 0.75, 5.18);
        box(roof, x, 3.25, 0, 1.43, 0.12, 2.35);
        if (s < 0) {
          windows(x, 1.3, 1.61, 1.72, 2);
          put('box', red, x, 2.13, 1.89, 1.9, 0.13, 0.76, 0.32);
        } else {
          box(ink, x, 1.35, 1.63, 1.75, 1.75, 0.14);
          for (let j = -1; j <= 1; j++) box(0x69bec9, x + j * 0.52, 1.35, 1.73, 0.45, 1.54, 0.08);
          windows(3.95, 1.31, 0, 3, 2, true);
          box(red, x, 2.21, 1.81, 0.65, 0.3, 0.1);
          put('spire', white, x, 2.21, 1.89, 0.24, 0.2, 0.24, 0, 0, -Math.PI / 2);
        }
      } else {
        disk(wood, s * 3.19, 0.88, -0.54, 0.23, 1.6);
        for (let j = 0; j < 3; j++)
          put(
            'bush',
            j === 0 ? 0x398758 : 0x73ac41,
            s * 3.19,
            1.48 + j * 0.53,
            -0.54,
            1.68 - 0.31 * j,
            1.48,
            1.68 - 0.31 * j,
            0,
            j,
            0,
            'foliage',
          );
      }
      if (rank >= 1) {
        for (let j = 0; j < 9; j++) {
          const x = s * (1.58 + j * 0.33);
          box(white, x, 0.44, 4, 0.16, 0.69, 0.12);
          put('peak', white, x, 0.85, 4, 0.16, 0.14, 0.12);
          put('bush', 0x429f67, x, 0.39, 3.39, 0.51, 0.58, 0.68);
          put('round', j % 2 ? 0xff7487 : gold, x, 0.71, 3.39, 0.24, 0.28, 0.27);
        }
        box(white, 2.91 * s, 0.55, 4, 2.89, 0.13, 0.13);
      }
      if (rank >= 2) {
        const post = rank >= 7 ? 3.58 : 1.91;
        disk(white, s * post, 1.19, 2.76, rank >= 7 ? 0.31 : 0.16, 2.15);
        disk(gold, s * post, 2.14, 2.76, 0.37, 0.13);
        box(wood, s * 1.33, 0.55, 2.36, 0.88, 0.16, 0.51);
        box(wood, s * 1.33, 0.75, 2.13, 0.88, 0.55, 0.13);
      }
      if (rank >= 8) {
        lamp(s * 3.88, 3.51);
        box(red, s * 2.02, 3.41, 1.96, 0.47, 1.54, 0.14);
        put('box', gold, s * 2.02, 3.45, 2.055, 0.25, 0.25, 0.05, 0, 0, Math.PI / 4);
      }
    }
    if (rank >= 2) {
      const span = rank >= 7 ? 7.95 : 4.41;
      box(cream, 0, 0.16, 2.42, span, 0.14, 1.43);
      box(rank >= 7 ? gold : teal, 0, 2.21, 2.34, span, 0.2, 1.3);
    }
    if (rank >= 6) {
      box(white, 0, 2.36, 2.41, 4.4, 0.15, 1.34);
      for (let j = -7; j <= 7; j++) box(ink, j * 0.295, 2.74, 3.02, 0.05, 0.73, 0.05);
      box(gold, 0, 3.1, 3.02, 4.36, 0.09, 0.095);
      disk(ink, 3, 3.75, 0, 0.065, 1.03);
      put('round', white, 3, 4.21, 0, 1.07, 0.21, 1.05, 0.6, 0, -0.44);
    }
    if (rank >= mayor) {
      disk(white, 0, 5.72, 0, 2.58, 0.81);
      disk(gold, 0, 6.08, 0, 2.87, 0.19);
      put('round', 0x2dac9f, 0, 6.15, 0, 2.78, 2.43, 2.78);
      disk(gold, 0, 7.94, 0, 0.09, 1.38);
      box(red, 0.55, 8.34, 0, 1.06, 0.67, 0.055);
      put('box', gold, 0.51, 8.34, 0.04, 0.32, 0.32, 0.05, 0, 0, Math.PI / 4);
    }
    offset(0, 0);
  }

  cottage(-4.75, 20, 3);
  cottage(4.27, 20, 2);
  let index = 4;
  for (const x of [-40, -30, -15, -5, 5, 15, 30, 40]) {
    for (const z of [-38, -24, 36]) cottage(x, z, index++);
    if (Math.abs(x) > 10) cottage(x, -15.5, index++);
    if (Math.abs(x) > 25) for (const z of [-1, 20]) cottage(x, z, index++);
    for (const z of [-46, 46]) house(x, z, 6.8, 5, 3 + (index++ % 3), palettes[index % 6], teal);
  }
  for (const x of [-52, 52])
    for (let z = -40; z < 45; z += 10)
      if (Math.abs(z - canal) > 4) house(x, z, 6, 5, 3, palettes[index++ % 6], 0x536796);

  // Landscaped sidewalks leave an uninterrupted walking lane on every route.
  for (const x of [-19, -8, 0, 7, 19]) {
    for (const z of [-5.2, 9.55, 16.58]) {
      if (z > 0 && (x === 7 || x === 0 || x === -8)) continue;
      tree(x, z, 0.77 + rand() * 0.3, x === -8 || x === 19);
      lamp(x + 1.23, z);
    }
  }
  for (const x of [-6.8, 3.5, 12.5]) {
    box(wood, x, 0.24, 9.91, 1.83, 0.42, 0.55);
    for (let i = 0; i < 8; i++) {
      put('bush', 0x508645, x - 0.73 + i * 0.21, 0.49, 9.91, 0.36, 0.32, 0.45);
      put('round', i % 2 ? 0xff6288 : 0xffe36f, x - 0.73 + i * 0.21, 0.66, 9.91, 0.2, 0.2, 0.2);
    }
  }
  for (const x of [-19, -9, 10, 19]) for (const z of [-11.86, 3.14, 25.5]) lamp(x, z);
  for (const x of [-8, 8]) {
    garden(x, -1.85, 3.05, 6.25);
    tree(x, -3.63, 0.92);
    tree(x, -0.78, 1.02, true);
    for (let j = 0; j < 15; j++) {
      const side = j % 2 ? 1 : -1;
      put(
        'round',
        j % 3 ? gold : red,
        x + side * (1 + rand() * 0.4),
        0.23,
        -4.5 + j * 0.35,
        0.19,
        0.24,
        0.21,
      );
    }
  }
  for (const x of [-3.94, 3.94]) {
    for (let i = 0; i < 3; i++) box(wood, x, 0.49, 0.1 + i * 0.18, 1.43, 0.08, 0.145);
    for (const s of [-1, 1]) box(ink, x + s * 0.55, 0.27, 0.29, 0.09, 0.48, 0.51);
    box(wood, x, 0.86, 0.07, 1.43, 0.43, 0.08);
    shade(x, 0.35, 2, 1.6);
  }
  for (let x = -44; x <= 44; x += 3.5) {
    if (boulevards.some((b) => Math.abs(b - x) < 3)) continue;
    if (Math.abs(x) > 25) {
      tree(x, 9.3, 1.15);
      tree(x, -5.06, 1.1, true);
    }
    tree(x, -43, 1.4);
    tree(x, 42, 1.53, rand() < 0.25);
  }
  for (let i = 0; i < 55; i++) {
    const x = rand() * 132 - 66;
    put('bush', 0x68b594, x, 1, -56, 17, rand() * 15 + 7, 16);
  }
  // Extra bunting, festival stalls and civic flags mark community milestones.
  function milestones(rank: number) {
    offset(0, 0);
    if (rank >= 3)
      for (let j = 0; j < 12; j++) {
        put(
          'peak',
          j % 2 ? red : gold,
          -3.84 + j * 0.64,
          2.9 - 0.74 * Math.sin((j / 11) * Math.PI),
          -4.7,
          0.53,
          0.58,
          0.06,
          Math.PI,
        );
      }
    if (rank >= 5)
      for (const x of [-19, 10]) {
        box(wood, x, 0.62, -1, 2, 1.2, 1.5);
        put('cap', red, x, 2.12, -1, 3.4, 0.66, 2.5);
        for (const s of [-1, 1]) disk(wood, x + s * 0.92, 1.49, -1, 0.09, 1.4);
      }
    if (rank >= mayor)
      for (const x of [-3.5, 3.5]) {
        disk(gold, x, 2.65, -12.83, 0.08, 5.3);
        box(red, x + 0.56, 4.8, -12.83, 1.12, 0.72, 0.05);
      }
  }
  function flushBatches(target: T.InstancedMesh[]) {
    for (const { shape, paint, pieces } of batches.values()) {
      const batch = new T.InstancedMesh(shapes[shape], mat[paint], pieces.length);
      pieces.forEach(({ matrix, color }, i) => {
        batch.setMatrixAt(i, matrix);
        batch.setColorAt(i, new T.Color(color));
      });
      batch.castShadow = paint === 'finish' || paint === 'foliage';
      batch.receiveShadow = paint !== 'shade';
      target.push(batch);
      scene.add(batch);
    }
    batches.clear();
  }
  flushBatches(items);
  const homeMeshes: T.InstancedMesh[] = [];
  let crowdMesh: T.InstancedMesh | null = null;
  function upgrade(rank: number) {
    for (const mesh of homeMeshes) {
      scene.remove(mesh);
      mesh.dispose();
    }
    homeMeshes.length = 0;
    playerHouse(rank);
    milestones(rank);
    flushBatches(homeMeshes);
    if (crowdMesh) crowdMesh.count = (14 + Math.min(12, rank * 2)) * 5;
  }

  // Animated parts share geometry and update only their transforms each frame.
  function moving(
    shape: Shape,
    count: number,
    paint: Paint,
    update: (i: number, t: number, o: T.Object3D) => number,
  ) {
    const mesh = new T.InstancedMesh(shapes[shape], mat[paint], count);
    mesh.frustumCulled = false;
    const tick = (time: number) => {
      const activeCount = time ? mesh.count : count;
      for (let i = 0; i < activeCount; i++) {
        scratch.rotation.set(0, 0, 0);
        const color = update(i, time, scratch);
        scratch.updateMatrix();
        mesh.setMatrixAt(i, scratch.matrix);
        if (!time) mesh.setColorAt(i, new T.Color(color));
      }
      mesh.instanceMatrix.needsUpdate = true;
    };
    tick(0);
    animate.push(tick);
    items.push(mesh);
    scene.add(mesh);
    return mesh;
  }
  moving('box', 160, 'finish', (i, t, o) => {
    const k = Math.floor(i / 10),
      part = i % 10,
      side = k % 2 ? 1 : -1;

    const vertical = k >= 12;
    const lane = vertical ? boulevards[Math.floor((k - 12) / 2)] : avenues[Math.floor(k / 4) + 1];
    const along = side * (((k * 23 + t * 3.4) % 98) - 49);
    o.position.set(
      vertical ? lane + side : along,
      [0.43, 0.75, 0.89, 0.24][part],
      vertical ? along : lane + side,
    );
    if (vertical) o.rotation.y = Math.PI / 2;
    if (part >= 4) {
      const forward = part < 8 ? (part < 6 ? 0.82 : -0.82) : 0.02;
      const across = part < 8 ? (part % 2 ? 0.29 : -0.29) : part % 2 ? 0.416 : -0.416;
      o.position.set(
        vertical ? lane + side + across : along + forward * side,
        part < 8 ? 0.46 : 0.72,
        vertical ? along + forward * side : lane + side + across,
      );
      o.scale.set(0.078, part < 8 ? 0.119 : 0.29, part < 8 ? 0.2 : 0.043);
      return part < 6 ? 0xffeea7 : part < 8 ? 0xe43639 : ink;
    }
    o.scale.set([1.61, 1.04, 1, 1.4][part], [0.41, 0.33, 0.11, 0.28][part], part === 3 ? 0.91 : 0.82);
    return [[red, teal, gold, white, 0x7e7ee9, red][k % 6], ink, cream, ink][part];
  });
  moving('box', 180, 'finish', (i, t, o) => {
    const x = ((i * 3.71) % 88) - 44;
    const wave = Math.sin(t * 2.2 + x + i);
    o.position.set(x + wave * 0.28, -0.48, 10.68 + ((i * 7.13) % 4.63));
    o.scale.set(0.52 + 0.42 * wave, 0.011, 0.043);
    return i % 5 ? 0x72dfde : 0xeaffff;
  });
  crowdMesh = moving('bush', (14 + 12) * 5, 'finish', (i, t, o) => {
    const k = Math.floor(i / 5),
      part = i % 5;
    const f = t * (0.4 + (k % 4) * 0.11) + k * 7;
    const z = [8.75, 2.6, -11.86, 25.14][k % 4];
    const step = Math.sin(f * 8);
    o.position.set(
      Math.sin(f * 0.093) * 18,
      [0.56, 0.9, 1.03, 0.29, 0.29][part] + 0.025 * Math.abs(step),
      z + Math.sin(k) * 0.25,
    );
    if (part > 2) {
      o.position.x += (part === 3 ? 1 : -1) * 0.095;
      o.rotation.x = step * (part === 3 ? 0.6 : -0.6);
    }
    o.scale.set(
      [0.43, 0.42, 0.48, 0.14, 0.14][part],
      [0.55, 0.4, 0.26, 0.36, 0.36][part],
      part > 2 ? 0.15 : 0.42,
    );
    return [
      [red, teal, gold, 0x9564ce, ink][k % 5],
      k % 3 ? 0xffc28b : 0xaa6246,
      k % 2 ? ink : wood,
      ink,
      ink,
    ][part];
  });
  crowdMesh.count = (14 + Math.min(12, level * 2)) * 5;
  const flakes = Array.from({ length: 175 }, () => [
    rand() * 62 - 31,
    rand() * 13,
    rand() * 56 - 24,
    rand() * 5,
  ]);
  moving('bush', flakes.length, 'foliage', (i, t, o) => {
    const [x, y, z, a] = flakes[i];
    o.position.set(x + Math.sin(a + t * 0.55) * 1.85, 13 - ((y + t * 0.51) % 13), z + Math.cos(t + a));
    o.rotation.set(t + a, t * 0.68 + a, a);
    o.scale.set(0.16, 0.045, 0.11);
    return i % 4 ? 0xffb5c6 : 0xffeda4;
  });
  moving('round', 48, 'finish', (i, t, o) => {
    const f = (i / 48 + t * 0.63) % 1,
      a = i * 2.41;
    o.position.set(Math.cos(a) * f, 2.49 + 2.4 * f - 3.24 * f * f, -0.65 + Math.sin(a) * f);
    o.scale.set(0.065, 0.135, 0.065);
    return 0xb5ffff;
  });
  return {
    upgrade,
    night: mat.night,
    update(t: number) {
      mat.clock.value = t;
      animate.forEach((fn) => fn(t));
    },
    dispose() {
      homeMeshes.forEach((m) => m.dispose());
      items.forEach((m) => m.dispose());
      Object.values(shapes).forEach((g) => g.dispose());
      mat.maps.forEach((m) => m.dispose());
      mat.finish.dispose();
      mat.foliage.dispose();
      mat.shade.dispose();
      mat.lit.dispose();
      mat.pool.dispose();
      mat.water.dispose();
    },
  };
}
