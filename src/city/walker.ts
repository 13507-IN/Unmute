import * as T from 'three';
import { palettes, type Appearance } from './appearance';
import { pavementHeight, sampleRoute, type Route } from './streets';

// The jointed model shares the portrait's palette and backpack straps.
export function walker(scene: T.Scene) {
  const avatar = new T.Group();
  scene.add(avatar);
  const ball = new T.SphereGeometry(0.5, 12, 8);
  const cube = new T.BoxGeometry();
  const ring = new T.TorusGeometry(0.69, 0.052, 8, 32);
  const arrow = new T.ConeGeometry(0.26, 0.37, 4);
  const ink = 0x26304c,
    skin = 0xf6a066,
    hair = 0x45283b,
    gold = 0xffbb1c;
  const paint = new Map<number, T.MeshStandardMaterial>();
  function part(
    parent: T.Group,
    geo: T.BufferGeometry,
    c: number,
    x: number,
    y: number,
    z: number,
    w = 1,
    h = 1,
    d = 1,
  ) {
    if (!paint.has(c)) paint.set(c, new T.MeshStandardMaterial({ color: c }));
    const mesh = new T.Mesh(geo, paint.get(c));
    mesh.scale.set(w, h, d);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }
  const coat = new T.Group();
  coat.scale.setScalar(1.14);
  avatar.add(coat);
  part(coat, ball, gold, 0, 0.88, 0, 0.77, 0.86, 0.53);
  const head = new T.Group();
  head.position.y = 1.57;
  coat.add(head);
  part(head, ball, skin, 0, 0, 0.02, 0.96, 0.93, 0.91);
  part(head, ball, hair, 0, 0.26, -0.07, 1.08, 0.72, 1.05);
  part(head, ball, hair, -0.21, 0.29, 0.29, 0.72, 0.39, 0.42);
  part(head, ball, hair, 0.29, 0.25, 0.26, 0.47, 0.38, 0.42);
  part(head, ball, ink, 0, -0.18, 0.437, 0.16, 0.065, 0.047);
  part(coat, cube, ink, 0, 0.93, -0.33, 0.63, 0.68, 0.28);
  part(coat, cube, 0x49a8b5, 0, 0.91, -0.5, 0.51, 0.39, 0.1);
  const limbs = [-1, 1].map((side) => {
    part(coat, cube, ink, side * 0.24, 0.95, 0.18, 0.075, 0.48, 0.1);
    part(head, ball, ink, side * 0.2, -0.02, 0.432, 0.088, 0.138, 0.07);
    part(head, ball, skin, side * 0.48, -0.02, 0.01, 0.17, 0.23, 0.19);
    const leg = new T.Group(),
      arm = new T.Group();
    leg.position.set(side * 0.17, 0.61, 0);
    arm.position.set(side * 0.39, 1.09, 0);
    coat.add(leg, arm);
    part(leg, ball, ink, 0, -0.25, 0, 0.27, 0.63, 0.3);
    part(leg, cube, 0xfff4da, 0, -0.49, 0.06, 0.26, 0.18, 0.41);
    part(arm, ball, gold, 0, -0.2, 0, 0.25, 0.58, 0.29);
    part(arm, ball, skin, 0, -0.44, 0, 0.21, 0.24, 0.25);
    return { arm, leg, side };
  });
  const shine = new T.MeshBasicMaterial({ color: 0xffdf4f });
  const shadowMaterial = new T.MeshBasicMaterial({
    color: 0x302546,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
  });
  const shadow = new T.Mesh(ball, shadowMaterial);
  shadow.scale.set(1.15, 0.015, 0.86);
  shadow.position.set(0.13, 0.03, 0.05);
  avatar.add(shadow);
  const outer = new T.Mesh(ring, shine);
  outer.rotation.x = -Math.PI / 2;
  outer.position.y = 0.044;
  const pointer = new T.Mesh(arrow, shine);
  pointer.rotation.z = Math.PI;
  avatar.add(outer, pointer);
  const dots = new T.InstancedMesh(ball, shine, 145);
  dots.frustumCulled = false;
  scene.add(dots);
  const m = new T.Matrix4();
  const tint = new T.Color();
  const trailPoints: { x: number; z: number; distance: number }[] = [];
  function trail(route: Route) {
    trailPoints.length = 0;
    for (let d = 0.96; d < route.length; d += 0.71) {
      const { x, z } = sampleRoute(route, d);
      trailPoints.push({ x, z, distance: d });
    }
  }
  function pose(x: number, z: number, yaw: number, stride: number, time: number) {
    dots.count = 0;
    for (const pt of trailPoints) {
      if (pt.distance <= stride + 0.42) continue;
      const pulse = Math.max(0, Math.cos(pt.distance * 1.38 - time * 4.5)) ** 5;
      const size = 0.28 + pulse * 0.14;
      dots.setMatrixAt(
        dots.count,
        m.makeScale(size, 0.14, size).setPosition(pt.x, pavementHeight(pt.x, pt.z) + 0.074, pt.z),
      );
      dots.setColorAt(dots.count++, tint.setRGB(1, 0.59 + pulse * 0.39, 0.02 + 0.46 * pulse));
    }
    dots.instanceMatrix.needsUpdate = true;
    if (dots.instanceColor) dots.instanceColor.needsUpdate = true;
    avatar.position.set(x, pavementHeight(x, z), z);
    coat.rotation.y = yaw;
    head.rotation.x = stride ? -0.1 : -0.38;
    const swing = Math.sin(stride * 1.9);
    for (const { arm, leg, side } of limbs) {
      leg.rotation.x = side * swing * 0.68;
      arm.rotation.x = -side * swing * 0.55;
    }
    coat.position.y = 0.075 * Math.abs(swing);
    pointer.position.y = 3.05 + 0.085 * Math.sin(time * 3);
    pointer.rotation.y = time * 1.7;
  }
  return {
    position: avatar.position,
    dress(look: Appearance) {
      paint.get(skin)!.color.set(palettes.skin[look.skin]);
      paint.get(hair)!.color.set(palettes.hair[look.hair]);
      paint.get(gold)!.color.set(palettes.jacket[look.jacket]);
      paint.forEach(material => material.emissive.copy(material.color));
    },
    night(enabled: boolean) {
      paint.forEach(material => { material.emissiveIntensity = enabled ? 0.42 : 0; });
    },
    pose,
    trail,
    dispose() {
      [ball, cube, ring, arrow, shine, shadowMaterial, dots].forEach((item) => item.dispose());
      paint.forEach((p) => p.dispose());
    },
  };
}
