import * as T from 'three';
import { daylight, grading } from './lighting';
import { miniature } from './miniature';
import { sampleRoute, stops, walkingRoute, type Route, type Stop } from './streets';
import { walker } from './walker';

const pins: Record<Stop, number[]> = {
  Campus: [-16.2, 3.75, 0],
  Café: [14, 4.65, 21.9],
  Studio: [15, 4.25, -0.4],
  'City Hall': [0, 1.5, -12.2],
  Home: [-15, 4.2, 21.3],
  Riverside: [0, 2.4, 0],
};

export type TownMap = ReturnType<typeof renderTown>;

export function renderTown(
  host: HTMLElement,
  level: number,
  still: boolean,
  failed: () => void,
  initial: Stop,
) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2', { alpha: false, antialias: false });
  if (!context) throw new Error('WebGL2 unavailable');
  const renderer = new T.WebGLRenderer({ canvas, context });
  const info = context.getExtension('WEBGL_debug_renderer_info');
  const lowPower =
    navigator.hardwareConcurrency <= 4 ||
    !!(
      info && /swiftshader|llvmpipe|software/i.test(context.getParameter(info.UNMASKED_RENDERER_WEBGL))
    );
  const camera = new T.OrthographicCamera(-20, 20, 12, -12, 0.1, 205);
  const scene = new T.Scene();
  scene.fog = new T.Fog(0xffefdc, 108, 147);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  const sky = daylight(scene, lowPower);
  const town = miniature(scene, level);
  let rank = -1;
  let touring = false;
  let mapZoom = 1;
  const student = walker(scene);
  const grade = grading(renderer, lowPower);
  const controls = Array.from(host.parentElement!.querySelectorAll<HTMLElement>('[data-place]'));
  let here = initial,
    goal: Stop = initial;
  let trip: null | {
    route: Route;
    to: Stop;
    start: number;
    fromX: number;
    fromZ: number;
    zoom: number;
    duration: number;
    progress: (n: number) => void;
    arrived: () => void;
  } = null;
  let w = 0,
    h = 0,
    zoom = 1,
    frame = 0,
    last = 0,
    elapsed = 0,
    dirty = true;
  let cx = 0,
    cz = 0;
  function follow(x: number, z: number) {
    cx = x;
    cz = z + (w <= 760 ? 3 : -3.5);
  }
  function center() {
    if (trip) return;
    if (touring) {
      cx = w <= 760 ? -15 : -17.3;
      cz = w <= 760 ? 23 : 18;
      const width = Math.min(72, Math.max(w <= 760 ? 29 : 42, (w / h) * 36));
      zoom = width / Math.max(15.5, (w / h) * 16.5);
    } else if (here === 'Riverside') {
      cx = w <= 760 ? -3 : 0;
      cz = w <= 760 ? 10 : 3;
    } else follow(...stops[here]);
    dirty = true;
  }
  function project() {
    const width = Math.min(72, Math.max(w <= 760 ? 29 : 42, (w / h) * 36)) / zoom;
    const height = (width * h) / w;
    cx = T.MathUtils.clamp(cx, -29, 29);
    cz = T.MathUtils.clamp(cz, -21, 24);
    camera.position.set(cx + 30, 61, cz + 80);
    camera.lookAt(cx, 1, cz);
    Object.assign(camera, { left: -width / 2, right: width / 2, top: height / 2, bottom: -height / 2 });
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    for (const el of controls) {
      const name = el.dataset.place as Stop;
      const point = new T.Vector3(...pins[name]);
      if (name === 'Home' && rank >= 4) point.y = rank >= 9 ? 7.65 : 5.6;
      point.project(camera);
      const left = (point.x + 1) * w * 0.5,
        top = (1 - point.y) * h * 0.5;
      const small = w <= 760;
      const obscured = small
        ? top > h - 249 || top < 142
        : top < 151 || (left < 445 && top > h - 275) || (left > w - 437 && top > h - 129);
      el.style.visibility =
        touring ||
        obscured ||
        left < 54 ||
        left > w - 58 ||
        (trip && name !== trip.to) ||
        (name === here && name === 'Riverside')
          ? 'hidden'
          : 'visible';
      el.style.left = left + 'px';
      el.style.top = top + 'px';
    }
    dirty = false;
  }
  function stand() {
    const [x, z] = stops[here];
    student.pose(x, z, 0.34, 0, elapsed);
    student.trail(walkingRoute(here, goal));
  }
  function finish() {
    if (!trip) return;
    const { to, arrived } = trip;
    zoom = trip.zoom;
    trip = null;
    here = to;
    center();
    stand();
    arrived();
  }
  function draw(time: number) {
    frame = requestAnimationFrame(draw);
    if (
      document.hidden ||
      (!dirty &&
        (still ||
          time - last < 1000 / (lowPower ? 15 : 40) ||
          host.parentElement?.querySelector('dialog[open]')))
    )
      return;
    if (!still) elapsed += Math.min(110, time - last) / 1000;
    last = time;
    if (trip) {
      const t = Math.min(1, Math.max(0, (time - trip.start) / trip.duration));
      const d = trip.route.length * t;
      const { x, z, yaw } = sampleRoute(trip.route, d);
      const approach = T.MathUtils.smoothstep(t, 0, 0.21);
      follow(x, z);
      cx = T.MathUtils.lerp(trip.fromX, cx, approach);
      cz = T.MathUtils.lerp(trip.fromZ, cz, approach);
      zoom = T.MathUtils.lerp(trip.zoom, Math.max(trip.zoom, 1.48), Math.sin(t * Math.PI) ** 2);
      student.pose(x, z, yaw, d, elapsed);
      trip.progress(Math.ceil((trip.route.length - d) * 2));
      dirty = true;
      if (t >= 1) finish();
    } else student.pose(...stops[here], 0.34, 0, elapsed);
    const movingCamera = dirty;
    if (dirty) project();
    if (!still) town.update(elapsed);
    grade.draw(scene, camera, time, !still && !movingCamera);
  }
  function resize() {
    if (!host.clientWidth || !host.clientHeight || (w === host.clientWidth && h === host.clientHeight))
      return;
    w = host.clientWidth;
    h = host.clientHeight;
    center();
    const ratio = Math.min(devicePixelRatio, 1.6, Math.sqrt((lowPower ? 850000 : 1930000) / (w * h)));
    const rw = Math.round(w * ratio),
      rh = Math.round(h * ratio);
    renderer.setSize(rw, rh, false);
    grade.resize(rw, rh);
    dirty = true;
  }
  function magnify(factor: number) {
    if (trip) return;
    zoom = T.MathUtils.clamp(zoom * factor, 0.82, 2.5);
    dirty = true;
  }
  function pan(dx: number, dy: number) {
    if (trip) return;
    const sx = (dx * (camera.right - camera.left)) / w;
    const sy = (dy * (camera.top - camera.bottom)) / h;
    const tilt = camera.matrixWorld.elements[9];
    cx += sx * camera.matrixWorld.elements[0] - (sy * camera.matrixWorld.elements[4]) / (tilt * tilt);
    cz += sx * camera.matrixWorld.elements[2] - (sy * camera.matrixWorld.elements[6]) / (tilt * tilt);
    dirty = true;
  }
  let drag: PointerEvent | null = null;
  canvas.onpointerdown = (e) => {
    if (trip || e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    drag = e;
  };
  canvas.onpointermove = (e) => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    pan(drag.clientX - e.clientX, drag.clientY - e.clientY);
    drag = e;
  };
  canvas.onlostpointercapture = () => {
    drag = null;
  };
  canvas.onwheel = (e) => {
    e.preventDefault();
    magnify(Math.exp(-e.deltaY * 0.0012));
  };
  function key(e: KeyboardEvent) {
    if (e.ctrlKey || e.altKey || e.metaKey || host.parentElement?.querySelector('dialog[open]')) return;
    const step = 58;
    switch (e.key) {
      case 'ArrowLeft':
      case 'a':
        pan(-step, 0);
        break;
      case 'ArrowRight':
      case 'd':
        pan(step, 0);
        break;
      case 'ArrowDown':
      case 's':
        pan(0, step);
        break;
      case 'ArrowUp':
      case 'w':
        pan(0, -step);
        break;
      case '+':
      case '=':
        magnify(1.18);
        break;
      case '-':
        magnify(1 / 1.18);
        break;
      case 'Home':
        center();
        break;
      default:
        return;
    }
    e.preventDefault();
  }
  window.addEventListener('keydown', key);
  canvas.addEventListener('webglcontextlost', failed);
  host.appendChild(canvas);
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();
  stand();
  frame = requestAnimationFrame(draw);
  return {
    center,
    magnify,
    finish,
    upgrade(next: number) {
      if (next === rank) return;
      town.upgrade(next);
      rank = next;
      renderer.shadowMap.needsUpdate = true;
      dirty = true;
    },
    viewHome(enabled: boolean) {
      if (touring === enabled) return;
      if (enabled) mapZoom = zoom;
      else zoom = mapZoom;
      touring = enabled;
      center();
    },
    guide(next: Stop) {
      goal = next;
      if (!trip) stand();
      dirty = true;
    },
    travel(to: Stop, progress: (n: number) => void, arrived: () => void) {
      const route = walkingRoute(here, to);
      if (trip) return;
      trip = {
        to,
        route,
        start: performance.now(),
        fromX: cx,
        fromZ: cz,
        zoom,
        duration: Math.min(7400, 1250 + route.length * 106),
        progress,
        arrived,
      };
      student.trail(route);
      dirty = true;
      if (still || !route.length) finish();
    },
    dispose() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('keydown', key);
      canvas.removeEventListener('webglcontextlost', failed);
      canvas.remove();
      for (const el of controls) el.removeAttribute('style');
      town.dispose();
      student.dispose();
      sky();
      grade.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
