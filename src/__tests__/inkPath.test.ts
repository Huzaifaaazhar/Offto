import { hash, wobblePath } from '@/lib/inkPath';

describe('ink paths', () => {
  test('a wobble is repeatable and stays within its amplitude', () => {
    const d = 'M3.5 11.5 L12 4 L20.5 11.5 M12 3.2 A8.8 8.8 0 1 0 12.2 3.2 Z M6 6 C7 7 8 8 9 9 10 10 11 11';
    const a = wobblePath(d, 3, 0.4);
    expect(a).toBe(wobblePath(d, 3, 0.4));
    expect(a).not.toBe(wobblePath(d, 4, 0.4));
    const before = d.match(/-?\d*\.?\d+/g)!.map(Number);
    const after = a.match(/-?\d*\.?\d+/g)!.map(Number);
    expect(after).toHaveLength(before.length);
    after.forEach((v, i) => expect(Math.abs(v - before[i])).toBeLessThanOrEqual(0.41));
  });

  test('arc radii and flags are left alone', () => {
    const a = wobblePath('M10 10 A5 6 0 1 0 20 20', 1, 0.5);
    expect(a).toMatch(/A 5 6 0 1 0 /);
  });

  test('the hash is spread across [-1, 1)', () => {
    const v = Array.from({ length: 400 }, (_, i) => hash(7, i));
    expect(Math.min(...v)).toBeGreaterThanOrEqual(-1);
    expect(Math.max(...v)).toBeLessThan(1);
    expect(Math.abs(v.reduce((s, x) => s + x, 0) / v.length)).toBeLessThan(0.15);
  });
});
