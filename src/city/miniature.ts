import * as T from 'three';
import { randomSource, surfaces } from './lighting';
import { mayor } from './story';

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
  type Paint = 'finish' | 'foliage' | 'shade' | 'water';
  type Piece = { matrix: T.Matrix4; color: number };
  const batches = new Map<string, { shape: Shape; paint: Paint; pieces: Piece[] }>();
  const scratch = new T.Object3D();
  const animate: Array<(t: number) => void> = [];
  const items: T.InstancedMesh[] = [];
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
    const key = shape + paint;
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
    put('round', 0xffe59a, x, 1.78, z, 0.34, 0.38, 0.34);
    put('spire', ink, x, 2, z, 0.45, 0.22, 0.45);
    shade(x, z, 1, 1);
  }
  function windows(x: number, y: number, z: number, w: number, count: number, side = false) {
    const step = w / count;
    for (let i = 0; i < count; i++) {
      const offset = (i - (count - 1) * 0.5) * step;
      const pane = (c: number, u: number, v: number, width: number, h: number, depth: number) =>
        side
          ? box(c, x + 0.035, y + v, z + offset + u, depth, h, width)
          : box(c, x + offset + u, y + v, z + 0.035, width, h, depth);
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

  // Canal, embankments, stone paving and a tree-lined tramway.
  box(stone, 0, -0.68, -12, 85, 1.35, 43);
  box(lawn, 0, -0.69, 36, 85, 1.35, 43);
  box(0xd6a580, 0, -0.14, 1, 36, 0.28, 17);
  for (let i = -17; i < 18; i++)
    for (let j = -7; j < 10; j++) {
      box(rand() > 0.48 ? 0xf4d6a9 : 0xeecb9f, i, 0.008, j, 0.989, 0.028, 0.989);
    }
  box(0x748095, 0, 0.024, -6.1, 76, 0.04, 2.72);
  for (let i = -32; i < 34; i += 2) box(white, i, 0.052, -6.1, 0.91, 0.02, 0.065);
  for (const z of [-7.54, -4.66, 9.38, 14.62]) box(cream, 0, 0.065, z, 75, 0.14, 0.22);
  for (let j = 0; j < 6; j++) box(white, -1.3, 0.052, -7.18 + j * 0.42, 1.38, 0.02, 0.22);
  put('box', 0xffffff, 0, -0.54, 12, 84, 0.06, 5, 0, 0, 0, 'water');
  for (let i = 0; i < 160; i++)
    box(
      rand() > 0.3 ? 0x97e6de : 0x4cc3cf,
      rand() * 52 - 26,
      -0.5,
      9.6 + rand() * 4.8,
      rand() * 0.7 + 0.1,
      0.01,
      0.045,
    );
  for (const x of [-12, 4, 18]) {
    box(wood, x, 0.02, 12, 3, 0.52, 5.58);
    for (let i = 0; i < 22; i++) box(0xd8844d, x, 0.29, 9.4 + i * 0.25, 3, 0.07, 0.22);
    for (const s of [-1, 1]) {
      box(red, x + s * 1.43, 0.95, 12, 0.11, 0.16, 5.53);
      for (let i = 0; i < 9; i++) box(wood, x + s * 1.43, 0.59, 9.4 + i * 0.65, 0.11, 0.71, 0.11);
    }
  }
  for (let x = -26; x < 26; x += 1.5) {
    if (Math.abs(x - 4) < 2 || Math.abs(x + 12) < 2) continue;
    disk(ink, x, 0.43, 9.35, 0.09, 0.78);
    box(ink, x, 0.72, 9.35, 1.5, 0.07, 0.075);
  }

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

  // Recording studio with rooftop dish and a raised play sign.
  house(13, -2, 5.5, 4, 3, 0xa99ade, 0x614d91);
  box(ink, 13, 6.76, -1, 3.1, 2, 0.25);
  box(red, 13, 6.76, -0.79, 2.78, 1.7, 0.24);
  put('spire', white, 13.12, 6.76, -0.57, 1.41, 1.02, 1, 0, 0, -Math.PI / 2);
  entrance(13, 0);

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
  for (const x of [-15, -9.9, -4, 1.3, 15]) {
    garden(x, 6.8, 3.3, 3.7);
    if (x !== 1.3) tree(x - 0.45, 6.8, 1.1, x === -4 || x === 15);
    tree(x + 0.8, 7.45, 0.65);
  }
  for (const x of [-16, -13, -1, 4, 8, 10, 16]) {
    tree(x, -3.15, 0.86, x === 4 || x === -13);
    lamp(x, -4.35);
  }
  for (const x of [-13, -4, 3.7, 12.67]) {
    lamp(x, 2.36);
    lamp(x, 8.6);
  }
  for (const x of [-5, 3.87]) {
    for (let i = 0; i < 3; i++) box(wood, x, 0.49, 4.18 + i * 0.18, 1.84, 0.08, 0.145);
    for (const s of [-1, 1]) box(ink, x + s * 0.68, 0.27, 4.36, 0.09, 0.48, 0.51);
    box(wood, x, 0.86, 4.09, 1.84, 0.43, 0.08);
    shade(x, 4.3, 3, 1.6);
  }
  for (let x = -30; x < 33; x += 2.49) {
    tree(x, 18, 0.78 + rand() * 0.4, rand() < 0.2);
    if (x < -3.8 || x > 8) tree(x, -8.34, 0.84 + rand() * 0.39);
    if (x < -13 || x > 16.5) tree(x, 2, 1 + rand() * 0.5);
  }
  for (let i = -5; i <= 5; i++) {
    const x = i * 5.88;
    const building = (z: number, f: number) =>
      house(
        x,
        z,
        5.45,
        5.13,
        f,
        palettes[Math.floor(rand() * palettes.length)],
        rand() < 0.5 ? 0xbf5246 : 0x457592,
      );
    if (i < 0 || i > 1) building(-12.4, 2 + Math.floor(rand() * 2));
    if (i < -2 || i > 2) building(-1.35, 2);
    if (i < -2 || i > 3) building(5.52, 2);
    building(-19, 3 + Math.floor(rand() * 4));
    building(26.5, 2);
  }
  for (let i = 0; i < 48; i++) {
    const x = rand() * 60 - 30;
    put('bush', 0x68b594, x, 1, -28, 13, rand() * 15 + 5, 12);
  }
  // Extra bunting, festival stalls and civic flags mark community milestones.
  if (level >= 3)
    for (let j = 0; j < 12; j++) {
      put(
        'peak',
        j % 2 ? red : gold,
        -3.84 + j * 0.64,
        2.9 - 0.74 * Math.sin((j / 11) * Math.PI),
        2.36,
        0.53,
        0.58,
        0.06,
        Math.PI,
      );
    }
  if (level >= 5)
    for (const x of [-13, 4]) {
      box(wood, x, 0.62, -1, 2, 1.2, 1.5);
      put('cap', red, x, 2.12, -1, 3.4, 0.66, 2.5);
      for (const s of [-1, 1]) disk(wood, x + s * 0.92, 1.49, -1, 0.09, 1.4);
    }
  if (level >= mayor)
    for (const x of [-1.5, 5.5]) {
      disk(gold, x, 2.65, -7.83, 0.08, 5.3);
      box(red, x + 0.56, 4.8, -7.83, 1.12, 0.72, 0.05);
    }
  for (const { shape, paint, pieces } of batches.values()) {
    const batch = new T.InstancedMesh(shapes[shape], mat[paint], pieces.length);
    pieces.forEach(({ matrix, color }, i) => {
      batch.setMatrixAt(i, matrix);
      batch.setColorAt(i, new T.Color(color));
    });
    batch.castShadow = paint === 'finish' || paint === 'foliage';
    batch.receiveShadow = paint !== 'shade';
    items.push(batch);
    scene.add(batch);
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
      for (let i = 0; i < count; i++) {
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
  }
  moving('box', 24, 'finish', (i, t, o) => {
    const k = Math.floor(i / 4),
      part = i % 4,
      side = k % 2 ? 1 : -1;
    const x = side * (((k * 10 + t * 2.2) % 60) - 30);
    o.position.set(x, [0.35, 0.67, 0.81, 0.17][part], -6.1 + 0.64 * side);
    o.scale.set([1.61, 1.04, 1, 1.4][part], [0.41, 0.33, 0.11, 0.28][part], part === 3 ? 0.91 : 0.82);
    return [[red, teal, gold, white, 0x7e7ee9, red][k], ink, cream, ink][part];
  });
  moving('bush', (14 + Math.min(12, level * 2)) * 5, 'finish', (i, t, o) => {
    const k = Math.floor(i / 5),
      part = i % 5;
    const f = t * (0.4 + (k % 4) * 0.11) + k * 7;
    const x = Math.sin(f * 0.095) * 9,
      z = k % 2 ? 8.65 : k % 4 === 0 ? 2.84 : -0.58;
    const step = Math.sin(f * 8);
    o.position.set(
      k % 2 ? x : (k % 4 === 0 ? -7 : 2.1) + Math.sin(f * 0.33) * 1.46,
      [0.46, 0.8, 0.93, 0.19, 0.19][part] + 0.025 * Math.abs(step),
      z + (k % 4 === 0 ? Math.sin(k) * 0.35 : 0),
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
  const flakes = Array.from({ length: 175 }, () => [
    rand() * 44 - 22,
    rand() * 13,
    rand() * 29 - 13,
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
    o.position.set(Math.cos(a) * f, 2.49 + 2.4 * f - 3.24 * f * f, 3 + Math.sin(a) * f);
    o.scale.set(0.065, 0.135, 0.065);
    return 0xb5ffff;
  });
  return {
    update(t: number) {
      animate.forEach((fn) => fn(t));
    },
    dispose() {
      items.forEach((m) => m.dispose());
      Object.values(shapes).forEach((g) => g.dispose());
      mat.maps.forEach((m) => m.dispose());
      mat.finish.dispose();
      mat.foliage.dispose();
      mat.shade.dispose();
      mat.water.dispose();
    },
  };
}
