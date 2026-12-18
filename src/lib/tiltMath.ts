/** The arithmetic behind tilt, kept apart from the sensors and animation code so it can be tested on its own. */

/** About 20 degrees of tilt reaches the edge of the range. */
export const FULL_TILT = 0.35;
const FOLLOW = 0.02;
const SMOOTH = 0.28;

export interface TiltState { x: number; y: number; baseBeta: number; baseGamma: number }
export const REST: TiltState = { x: 0, y: 0, baseBeta: NaN, baseGamma: NaN };

const clamp = (v: number) => Math.max(-1, Math.min(1, v));

/** One sensor reading (radians) in, the next tilt out. Pure, so it can be tested without a phone. */
export function stepTilt(s: TiltState, beta: number, gamma: number): TiltState {
  const baseBeta = Number.isNaN(s.baseBeta) ? beta : s.baseBeta + (beta - s.baseBeta) * FOLLOW;
  const baseGamma = Number.isNaN(s.baseGamma) ? gamma : s.baseGamma + (gamma - s.baseGamma) * FOLLOW;
  const tx = clamp((gamma - baseGamma) / FULL_TILT);
  const ty = clamp((beta - baseBeta) / FULL_TILT);
  return { x: s.x + (tx - s.x) * SMOOTH, y: s.y + (ty - s.y) * SMOOTH, baseBeta, baseGamma };
}

/** Pointer position across a window, as -1..1. */
export const tiltFromPointer = (px: number, py: number, w: number, h: number) => ({
  x: clamp((px / Math.max(1, w) - 0.5) * 2),
  y: clamp((py / Math.max(1, h) - 0.5) * 2),
});

