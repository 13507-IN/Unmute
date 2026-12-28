import * as T from 'three';
import { daylight, grading } from './lighting';
import { miniature } from './miniature';
import type { Place } from './story';

const anchors: Record<Place, number[]> = {
  Campus: [-7, 1.65, 1.8],
  Café: [8.55, 3.5, 5.7],
  Studio: [13, 4.8, 0.6],
  'City Hall': [2, 3, -7.4],
};

export function renderTown(host: HTMLElement, level: number, still: boolean, failed: () => void) {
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
  const camera = new T.OrthographicCamera(-20, 20, 12, -12, 0.1, 130);
  const scene = new T.Scene();
  scene.fog = new T.Fog(0xffefdc, 65, 92);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  const sky = daylight(scene, lowPower);
  const town = miniature(scene, level);
  const grade = grading(renderer, lowPower);
  let frame = 0,
    last = 0,
    elapsed = 0;
  function draw(time: number) {
    if (!still) frame = requestAnimationFrame(draw);
    if (
      document.hidden ||
      time - last < 1000 / (lowPower ? 14 : 40) ||
      host.parentElement?.querySelector('dialog[open]')
    )
      return;
    elapsed += Math.min(100, time - last) / 1000;
    last = time;
    if (!still) town.update(elapsed);
    grade.draw(scene, camera, time, !still);
  }
  let size = '';
  function resize() {
    const { clientWidth: w, clientHeight: h } = host;
    if (!w || !h || size === w + 'x' + h) return;
    size = w + 'x' + h;
    const mobile = w / h < 0.99;
    const width = Math.max(mobile ? 23 : 33, Math.min(56, (w / h) * 22));
    const height = (width * h) / w;
    const cx = mobile ? 1.25 : 0;
    camera.position.set(cx + 20, 32, 50);
    camera.lookAt(cx, 1, 0);
    if (mobile) camera.position.y -= height * 0.115;
    Object.assign(camera, { left: -width / 2, right: width / 2, top: height / 2, bottom: -height / 2 });
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    host.parentElement?.querySelectorAll<HTMLElement>('[data-place]').forEach((el) => {
      const name = el.dataset.place as Place;
      const point = new T.Vector3(...anchors[name]).project(camera);
      const margin = Math.min(w * 0.22, mobile ? 60 : 80);
      el.style.left = T.MathUtils.clamp((point.x + 1) * w * 0.5, margin, w - margin) + 'px';
      el.style.top =
        T.MathUtils.clamp((1 - point.y) * h * 0.5, mobile ? 146 : 156, h - (w <= 760 ? 258 : 104)) +
        'px';
    });
    const ratio = Math.min(devicePixelRatio, 1.6, Math.sqrt((lowPower ? 900000 : 1930000) / (w * h)));
    const rw = Math.round(w * ratio),
      rh = Math.round(h * ratio);
    renderer.setSize(rw, rh, false);
    grade.resize(rw, rh);
    grade.draw(scene, camera, performance.now(), false);
  }
  resize();
  host.appendChild(canvas);
  canvas.addEventListener('webglcontextlost', failed);
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  if (!still) frame = requestAnimationFrame(draw);
  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    canvas.removeEventListener('webglcontextlost', failed);
    canvas.remove();
    town.dispose();
    sky();
    grade.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  };
}
