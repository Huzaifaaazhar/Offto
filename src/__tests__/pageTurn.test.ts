import { MAX_ANGLE, dragToProgress, shouldCommit, turnAngle, turnEdge, turnShade } from '@/lib/pageTurn';

describe('page turn', () => {
  test('the leaf lies flat at 1 and stands raised toward the reader at 0', () => {
    expect(turnAngle(1)).toBe(-0);
    expect(turnAngle(0)).toBe(-MAX_ANGLE);
    expect(turnAngle(-3)).toBe(-MAX_ANGLE);
    expect(turnAngle(5)).toBe(-0);
    expect(MAX_ANGLE).toBeLessThan(90);
  });

  test('a raised leaf is shaded and shows its edge; a flat one shows neither', () => {
    expect(turnShade(1)).toBe(0);
    expect(turnShade(0)).toBeGreaterThan(0.3);
    expect(turnShade(0.5)).toBeLessThan(turnShade(0.2));
    expect(turnEdge(1)).toBe(0);
    expect(turnEdge(0.98)).toBe(0);
    expect(turnEdge(0.3)).toBeCloseTo(0.7);
  });

  test('dragging across the screen sets the progress, clamped', () => {
    expect(dragToProgress(0, 400)).toBe(1);
    expect(dragToProgress(200, 400)).toBe(0.5);
    expect(dragToProgress(900, 400)).toBe(0);
    expect(dragToProgress(-40, 400)).toBe(1);
  });

  test('the leaf keeps turning past a third of the width or on a quick flick', () => {
    expect(shouldCommit(100, 0, 400)).toBe(false);
    expect(shouldCommit(140, 0, 400)).toBe(true);
    expect(shouldCommit(20, 900, 400)).toBe(true);
  });
});
