/**
 * Maths for the line-drawing motion graphics. Everything here is a pure function marked as a worklet, so the same code runs on the UI
 * thread while an animation plays and in plain tests. A scene is driven by one number, progress 0..1, and each piece of it plays inside
 * its own window of that range (see `seg`), which is how a drawing is staged: the card first, then the line, then the pin.
 */

/** Where `p` sits inside the window [a, b], clamped to 0..1. */
export function seg(p: number, a: number, b: number): number {
  'worklet';
  if (b <= a) return p >= b ? 1 : 0;
  const t = (p - a) / (b - a);
  return t < 0 ? 0 : t > 1 ? 1 : t;
}

/** Arrives fast and settles slowly: for things coming in. */
export function outCubic(t: number): number {
  'worklet';
  const u = 1 - t;
  return 1 - u * u * u;
}

/** Slow at both ends: for things travelling from A to B. */
export function inOutCubic(t: number): number {
  'worklet';
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/** Overshoots its target and settles back: follow through for small, light things. */
export function outBack(t: number, k = 1.7): number {
  'worklet';
  const u = t - 1;
  return 1 + (k + 1) * u * u * u + k * u * u;
}

/** A point on a quadratic curve. */
export function quadPoint(t: number, x0: number, y0: number, cx: number, cy: number, x1: number, y1: number): { x: number; y: number } {
  'worklet';
  const u = 1 - t;
  return { x: u * u * x0 + 2 * u * t * cx + t * t * x1, y: u * u * y0 + 2 * u * t * cy + t * t * y1 };
}

/** The direction (degrees) a quadratic curve is heading at `t`. */
export function quadAngle(t: number, x0: number, y0: number, cx: number, cy: number, x1: number, y1: number): number {
  'worklet';
  const dx = 2 * (1 - t) * (cx - x0) + 2 * t * (x1 - cx);
  const dy = 2 * (1 - t) * (cy - y0) + 2 * t * (y1 - cy);
  return (Math.atan2(dy, dx) * 180) / Math.PI;
}

/** Length of a quadratic curve, measured in short straight steps. */
export function quadLength(x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, steps = 24): number {
  let len = 0;
  let px = x0;
  let py = y0;
  for (let i = 1; i <= steps; i++) {
    const p = quadPoint(i / steps, x0, y0, cx, cy, x1, y1);
    len += Math.hypot(p.x - px, p.y - py);
    px = p.x;
    py = p.y;
  }
  return len;
}

/** Ramanujan's approximation of an ellipse's perimeter. */
export function ellipseLength(rx: number, ry: number): number {
  const h = ((rx - ry) * (rx - ry)) / ((rx + ry) * (rx + ry));
  return Math.PI * (rx + ry) * (1 + (3 * h) / (10 + Math.sqrt(4 - 3 * h)));
}

/**
 * A pin falling onto a spot. Drops from `height` above, stretches tall as it speeds up, lands squashed wide and short, then springs
 * back to its true shape (squash and stretch, keeping its volume). `t` is 0 at the start of the drop and 1 once it has settled.
 */
export function pinDrop(t: number, height: number): { y: number; sx: number; sy: number } {
  'worklet';
  if (t <= 0) return { y: -height, sx: 1, sy: 1 };
  if (t >= 1) return { y: 0, sx: 1, sy: 1 };
  if (t < 0.55) {
    const f = t / 0.55;
    const fall = f * f; // speeds up as it falls
    const stretch = 1 + 0.18 * f;
    return { y: -height * (1 - fall), sx: 1 / Math.sqrt(stretch), sy: stretch };
  }
  const f = (t - 0.55) / 0.45;
  // Squashed on impact, then it rings back past 1 once and settles.
  const w = Math.cos(f * Math.PI * 2.2) * Math.pow(1 - f, 1.6);
  const sy = 1 - 0.3 * w;
  return { y: 0, sx: 1 / Math.sqrt(sy), sy };
}

/** Frames per second of the hand-drawn look. Stop motion is shot on twos, so it holds each drawing for a tenth of a second. */
export const STOP_FPS = 10;
