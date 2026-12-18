import type { Stop, Trip } from '@/data/types';
import { nextUp } from '@/lib/nextUp';

const stop = (id: string, o: Partial<Stop> = {}): Stop => ({ id, title: id, durationMin: 60, cost: 0, category: 'sight', ...o });
const trip = (o: Partial<Trip>): Trip => ({
  id: 't', title: 'T', destination: '', currency: 'GBP', rates: {}, days: [], expenses: [], createdAt: 0, updatedAt: 0, ...o,
} as Trip);

describe('nextUp', () => {
  it('is nothing when no trip is under way', () => {
    expect(nextUp([trip({ days: [{ id: 'd', date: '2030-01-01', stops: [stop('a')] }] })], '2029-12-30')).toBeNull();
    expect(nextUp([], '2026-01-01')).toBeNull();
  });
  it("picks today's day and the first stop still to do, in the day's order", () => {
    const t = trip({ days: [
      { id: 'd1', date: '2026-05-01', stops: [stop('x', { visited: true })] },
      { id: 'd2', date: '2026-05-02', stops: [stop('late', { start: 900 }), stop('early', { start: 540 }), stop('gone', { start: 480, skipped: true })] },
    ] });
    const n = nextUp([t], '2026-05-02')!;
    expect(n.dayNumber).toBe(2);
    expect(n.stop?.id).toBe('early');
    expect(n.done).toBe(1);
    expect(n.total).toBe(3);
  });
  it('for an undated trip that has been started, takes the first day with something left', () => {
    const t = trip({ days: [{ id: 'd1', stops: [stop('a', { visited: true })] }, { id: 'd2', stops: [stop('b')] }] });
    expect(nextUp([t], '2026-05-02')?.stop?.id).toBe('b');
  });
  it('says when today is finished', () => {
    const t = trip({ status: 'active', days: [{ id: 'd1', date: '2026-05-02', stops: [stop('a', { visited: true })] }] });
    const n = nextUp([t], '2026-05-02')!;
    expect(n.stop).toBeUndefined();
    expect(n.done).toBe(1);
  });
  it('skips a finished trip', () => {
    expect(nextUp([trip({ status: 'done', days: [{ id: 'd', date: '2026-05-02', stops: [stop('a')] }] })], '2026-05-02')).toBeNull();
  });
});
