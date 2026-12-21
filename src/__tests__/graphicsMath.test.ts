import { ellipseLength, inOutCubic, outBack, outCubic, pinDrop, quadAngle, quadLength, quadPoint, seg } from '@/lib/graphicsMath';

describe('graphics maths', () => {
  it('seg clamps to its window', () => {
    expect(seg(0.1, 0.2, 0.6)).toBe(0);
    expect(seg(0.4, 0.2, 0.6)).toBeCloseTo(0.5);
    expect(seg(0.9, 0.2, 0.6)).toBe(1);
    expect(seg(0.5, 0.5, 0.5)).toBe(1);
  });

  it('easings start at 0, end at 1 and never go backwards (except the back ease overshoot)', () => {
    for (const f of [outCubic, inOutCubic]) {
      expect(f(0)).toBeCloseTo(0);
      expect(f(1)).toBeCloseTo(1);
      let last = -1;
      for (let i = 0; i <= 20; i++) { const v = f(i / 20); expect(v).toBeGreaterThanOrEqual(last); last = v; }
    }
    expect(outBack(0)).toBeCloseTo(0);
    expect(outBack(1)).toBeCloseTo(1);
    expect(Math.max(...Array.from({ length: 21 }, (_, i) => outBack(i / 20)))).toBeGreaterThan(1);
  });

  it('a curve hits its ends, and its measured length is longer than the straight line', () => {
    expect(quadPoint(0, 0, 0, 50, -40, 100, 0)).toEqual({ x: 0, y: 0 });
    expect(quadPoint(1, 0, 0, 50, -40, 100, 0)).toEqual({ x: 100, y: 0 });
    expect(quadLength(0, 0, 50, -40, 100, 0)).toBeGreaterThan(100);
    expect(quadLength(0, 0, 50, 0, 100, 0)).toBeCloseTo(100, 3);
  });

  it('a curve points up and right when it leaves and down and right when it arrives', () => {
    expect(quadAngle(0, 0, 0, 50, -40, 100, 0)).toBeLessThan(0);
    expect(quadAngle(1, 0, 0, 50, -40, 100, 0)).toBeGreaterThan(0);
  });

  it('an ellipse measures like a circle when both radii match', () => {
    expect(ellipseLength(10, 10)).toBeCloseTo(2 * Math.PI * 10, 4);
    expect(ellipseLength(20, 10)).toBeGreaterThan(2 * Math.PI * 10);
  });

  it('a pin drops from above, squashes on landing and ends at its true shape', () => {
    expect(pinDrop(0, 60).y).toBe(-60);
    expect(pinDrop(1, 60)).toEqual({ y: 0, sx: 1, sy: 1 });
    // Stretches tall while falling.
    expect(pinDrop(0.5, 60).sy).toBeGreaterThan(1);
    // Squashed short and wide just after it lands.
    const land = Array.from({ length: 40 }, (_, i) => pinDrop(0.56 + (i / 40) * 0.43, 60));
    expect(Math.min(...land.map((s) => s.sy))).toBeLessThan(0.85);
    expect(Math.max(...land.map((s) => s.sx))).toBeGreaterThan(1.05);
    // Falls monotonically.
    let last = -61;
    for (let i = 0; i <= 11; i++) { const y = pinDrop(i / 20, 60).y; expect(y).toBeGreaterThanOrEqual(last); last = y; }
  });
});
