import { BASE_OPACITY, CELLS, GATE_OPACITY, GRID, LOOP_CYCLES, dotLayout, gateOpacity } from '@/lib/dotLoader';

describe('dot loader', () => {
  test('is a circle of 21 dots: the 5 by 5 grid without its four corners', () => {
    expect(GRID).toBe(5);
    expect(CELLS).toHaveLength(21);
    for (const corner of [[0, 0], [0, 4], [4, 0], [4, 4]]) expect(CELLS.some((c) => c.row === corner[0] && c.col === corner[1])).toBe(false);
    expect(new Set(CELLS.map((c) => `${c.row},${c.col}`)).size).toBe(21);
  });

  test('every dot stays between the base and the gate brightness through the whole loop', () => {
    for (let i = 0; i <= 400; i++) {
      for (const { row, col } of CELLS) {
        const o = gateOpacity(row, col, i / 400);
        expect(o).toBeGreaterThanOrEqual(BASE_OPACITY - 1e-9);
        expect(o).toBeLessThanOrEqual(GATE_OPACITY + 1e-9);
      }
    }
  });

  test('the loop is seamless: the last frame is the first frame', () => {
    for (const { row, col } of CELLS) expect(gateOpacity(row, col, 1)).toBeCloseTo(gateOpacity(row, col, 0), 9);
    expect(LOOP_CYCLES).toBe(20);
  });

  test('it moves: the pattern is different a moment later, and the dots are not all equally bright', () => {
    const frame = (p: number) => CELLS.map(({ row, col }) => gateOpacity(row, col, p));
    const a = frame(0.1), b = frame(0.1 + 1 / 400);
    expect(a.some((v, i) => Math.abs(v - b[i]) > 0.01)).toBe(true);
    expect(Math.max(...a) - Math.min(...a)).toBeGreaterThan(0.3);
  });

  test('dots and gaps fill the width of the loader', () => {
    for (const size of [18, 24, 36, 64]) {
      const { dot, gap } = dotLayout(size);
      expect(dot * 5 + gap * 4).toBeCloseTo(size, 6);
      expect(gap).toBeGreaterThan(0);
    }
  });
});
