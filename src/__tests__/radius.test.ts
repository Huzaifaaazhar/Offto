import { innerRadius, radius } from '@/theme';

describe('concentric corners', () => {
  test('the inner radius is the outer radius minus the gap', () => {
    expect(innerRadius(28, 12)).toBe(16);
    expect(innerRadius(20, 8)).toBe(12);
    expect(innerRadius(32, 6)).toBe(26);
  });

  test('it never goes below half of the outer radius', () => {
    expect(innerRadius(20, 16)).toBe(10);
    expect(innerRadius(14, 16)).toBe(7);
    expect(innerRadius(28, 40)).toBe(14);
  });

  test('a zero gap keeps the outer radius, and the radii used in the app stay in order', () => {
    expect(innerRadius(radius.lg, 0)).toBe(radius.lg);
    expect(innerRadius(radius.xl, 16)).toBeLessThanOrEqual(radius.xl);
    expect(innerRadius(radius.xl, 16)).toBeGreaterThanOrEqual(radius.xl / 2);
  });
});
