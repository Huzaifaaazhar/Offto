import { FULL_TILT, REST, stepTilt, tiltFromPointer } from '@/lib/tiltMath';

const run = (readings: [number, number][]) => readings.reduce((s, [b, g]) => stepTilt(s, b, g), REST);

describe('tilt', () => {
  it('is at rest however the phone is held, until it moves', () => {
    const s = run(Array.from({ length: 30 }, () => [0.8, 0.1] as [number, number]));
    expect(Math.abs(s.x)).toBeLessThan(0.01);
    expect(Math.abs(s.y)).toBeLessThan(0.01);
  });
  it('leans the way the phone is tilted and stays inside -1..1', () => {
    const held = run(Array.from({ length: 20 }, () => [0.8, 0] as [number, number]));
    let s = held;
    for (let i = 0; i < 40; i++) s = stepTilt(s, 0.8, FULL_TILT * 3);
    expect(s.x).toBeGreaterThan(0.8);
    expect(s.x).toBeLessThanOrEqual(1);
    let t = held;
    for (let i = 0; i < 40; i++) t = stepTilt(t, 0.8 - FULL_TILT * 3, 0);
    expect(t.y).toBeLessThan(-0.8);
    expect(t.y).toBeGreaterThanOrEqual(-1);
  });
  it('drifts back to rest if you keep holding the phone tilted (the baseline follows you)', () => {
    let s = run(Array.from({ length: 10 }, () => [0.8, 0] as [number, number]));
    for (let i = 0; i < 400; i++) s = stepTilt(s, 0.8, 0.3);
    expect(Math.abs(s.x)).toBeLessThan(0.05);
  });
  it('reads the pointer across a window on the web', () => {
    expect(tiltFromPointer(0, 0, 400, 800)).toEqual({ x: -1, y: -1 });
    expect(tiltFromPointer(200, 400, 400, 800)).toEqual({ x: 0, y: 0 });
    expect(tiltFromPointer(900, 400, 400, 800).x).toBe(1);
  });
});
