/**
 * Hand-drawn lines. A hand never draws the same line twice, so every icon and doodle is drawn from path data whose points have
 * been nudged by a small, repeatable amount. The nudge comes from a hash of (seed, index), so the same shape looks the same
 * every time it is drawn and the tests can rely on it. Arc flags and radii are left alone; only the points move.
 */
const ARITY: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };

/** A repeatable number in [-1, 1) for (seed, i). */
export function hash(seed: number, i: number) {
  let h = (seed * 374761393 + i * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return ((h >>> 0) / 4294967296) * 2 - 1;
}

/**
 * Moves every point of an absolute-coordinate SVG path by up to `amp` units. An arc ends where its drawing started plus the
 * same shift, so a circle drawn as a near-closed arc stays a circle instead of swinging to a new centre.
 */
export function wobblePath(d: string, seed: number, amp = 0.35): string {
  const tokens = d.match(/[MLHVCSQTAZ]|-?\d*\.?\d+(?:e-?\d+)?/gi) ?? [];
  const out: string[] = [];
  let i = 0;
  let k = 0;
  // Where the pen is, in the original drawing and in the wobbled one.
  let ox = 0, oy = 0, nx = 0, ny = 0;
  let sox = 0, soy = 0, snx = 0, sny = 0; // start of the current sub-path
  const r = (v: number) => Math.round(v * 100) / 100;
  while (i < tokens.length) {
    const cmd = tokens[i++].toUpperCase();
    out.push(cmd);
    const n = ARITY[cmd] ?? 0;
    if (n === 0) { ox = sox; oy = soy; nx = snx; ny = sny; continue; }
    // Commands repeat their arguments until the next letter.
    while (i < tokens.length && !/^[MLHVCSQTAZ]$/i.test(tokens[i])) {
      const args = tokens.slice(i, i + n).map(Number);
      i += n;
      const moved = args.map((v, a) => {
        if (cmd === 'H' || cmd === 'V') return v;
        if (cmd === 'A') {
          if (a < 5) return v; // radii, rotation, flags
          // Keep the chord the same as the original by shifting the end like the start.
          const shift = a === 5 ? nx - ox : ny - oy;
          return v + shift + hash(seed, k++) * amp * 0.12;
        }
        return v + hash(seed, k++) * amp;
      });
      out.push(moved.map(r).join(' '));
      if (cmd === 'H') { ox = args[0]; nx = args[0]; }
      else if (cmd === 'V') { oy = args[0]; ny = args[0]; }
      else { ox = args[n - 2]; oy = args[n - 1]; nx = moved[n - 2]; ny = moved[n - 1]; }
      if (cmd === 'M') { sox = ox; soy = oy; snx = nx; sny = ny; }
    }
  }
  return out.join(' ');
}
