/**
 * The maths of the app's loader, kept free of React so it can be tested and run on the UI thread.
 *
 * The loader is a 5 by 5 grid of dots with the four corners left out, which makes a circle of 21 dots. Each dot's brightness is a blend of
 * three waves: a five-petal wave that turns around the centre, a ring wave that moves outward, and a diagonal wave that sweeps across.
 * Adapted from the "Gate Shift" loader (dotm-circular-7) from the Dot Matrix project, ported from CSS and DOM to React Native.
 * See docs/THIRD_PARTY.md for where it comes from and what its licence allows.
 */

export const GRID = 5;
export const BASE_OPACITY = 0.08;
export const GATE_OPACITY = 0.92;

/** The waves run at 1.7, 1.2 and 1.35 times the base rate. All three come back to the start together after 20 base cycles, so the loop has no jump. */
export const LOOP_CYCLES = 20;
/** One base cycle, in milliseconds, at the speed the loader runs (1600 ms divided by a speed of 1.8). */
export const CYCLE_MS = 1600 / 1.8;

/** The 21 cells that are drawn: every cell of the 5 by 5 grid except the four corners. */
export const CELLS: readonly { row: number; col: number }[] = (() => {
  const out: { row: number; col: number }[] = [];
  for (let row = 0; row < GRID; row++) {
    for (let col = 0; col < GRID; col++) {
      const corner = (row === 0 || row === GRID - 1) && (col === 0 || col === GRID - 1);
      if (!corner) out.push({ row, col });
    }
  }
  return out;
})();

/** Brightness of one dot, from 0.08 to 0.92. `progress` runs from 0 to 1 over a whole loop (LOOP_CYCLES base cycles). */
export function gateOpacity(row: number, col: number, progress: number): number {
  'worklet';
  const x = col - 2;
  const y = row - 2;
  const t = progress * LOOP_CYCLES * Math.PI * 2;
  const ring = Math.sqrt(x * x + y * y);
  const angle = Math.atan2(y, x);
  const petalWave = 0.5 + 0.5 * Math.cos(5 * angle - t * 1.7);
  const ringWave = 0.5 + 0.5 * Math.cos(ring * 3.3 - t * 1.2);
  const chordWave = 0.5 + 0.5 * Math.cos((x + y) * 1.6 + t * 1.35);
  // Sharpen the petals so the lit dots form clear groups.
  const petalGate = Math.pow(petalWave, 2.2);
  const blend = 0.68 * petalGate + 0.22 * ringWave + 0.1 * chordWave;
  return BASE_OPACITY + (GATE_OPACITY - BASE_OPACITY) * blend;
}

/** Size of the dots and the gap between them for a loader that is `size` wide. At 36 this is 5 px dots with a gap of about 2.75 px. */
export function dotLayout(size: number): { dot: number; gap: number } {
  const dot = (size * 5) / 36;
  return { dot, gap: (size - dot * GRID) / (GRID - 1) };
}
