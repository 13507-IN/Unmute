export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

// Prefer the roofline. A short move up the same building can clear the player,
// and a small sideways adjustment keeps the portrait clear of the zoom buttons.
export function placePin(
  anchor: Rect,
  screen: { w: number; h: number },
  blocked: Rect[],
  active: boolean,
) {
  const { w, h } = anchor;
  const gap = active ? 16 : 7;
  const x = anchor.x - w / 2;
  const y = anchor.y - h;
  const offsets = active
    ? [[0, 0], [0, -24], [-24, 0], [24, 0], [0, 24], [24, 24], [0, -48]]
    : [[0, 0], [0, 24], [0, -24]];
  for (const [dx, dy] of offsets) {
    const left = x + dx;
    const top = y + dy;
    if (left < 5 || left + w + gap > screen.w || top < gap || top + h > screen.h) continue;
    if (blocked.some(r => left < r.x + r.w + 6 && left + w + gap > r.x &&
      top < r.y + r.h + gap && top + h > r.y - 5)) continue;
    return { x: left, y: top, w, h };
  }
}
