import { isoToDmy, monthRanges, parseDmy } from '@/lib/format';
import { tripRecap, recapText } from '@/lib/recap';
import { CATALOG } from '@/data/catalog';
import type { Place, Trip } from '@/data/types';

describe('typed dates', () => {
  it('reads day/month/year', () => {
    expect(parseDmy('14/03/2024')).toBe('2024-03-14');
    expect(isoToDmy('2024-03-14')).toBe('14/03/2024');
  });
  it('refuses dates that do not exist', () => {
    expect(parseDmy('31/02/2024')).toBeUndefined();
    expect(parseDmy('14/13/2024')).toBeUndefined();
    expect(parseDmy('14/03/24')).toBeUndefined();
    expect(parseDmy('')).toBeUndefined();
  });
  it('accepts a leap day only in a leap year', () => {
    expect(parseDmy('29/02/2024')).toBe('2024-02-29');
    expect(parseDmy('29/02/2023')).toBeUndefined();
  });
});

describe('months', () => {
  it('names a run of months', () => { expect(monthRanges([3, 4, 5, 8])).toBe('Apr–Jun, Sep'); });
});

const places = Object.fromEntries(CATALOG.slice(0, 6).map((p) => [p.id, p])) as Record<string, Place>;
const [a, b, c] = Object.values(places);
const stop = (id: string, over: object = {}) => ({ id, title: places[id]?.name ?? id, durationMin: 60, cost: 0, category: 'sight', placeId: id, ...over });
const trip = (): Trip => ({
  id: 't', title: 'Spring away', destination: 'Somewhere', currency: 'EUR', budget: 0, createdAt: 1, updatedAt: 1, expenses: [],
  days: [
    { id: 'd1', stops: [stop(a.id, { visited: true }), stop(b.id, { skipped: true })] },
    { id: 'd2', stops: [stop(c.id, { visited: true, cost: 12 }), stop(a.id, { visited: true })] },
  ],
} as unknown as Trip);

describe('trip recap', () => {
  it('lists only what was done, each place once, in order', () => {
    const r = tripRecap(trip(), places);
    expect(r.route).toEqual([a.name, c.name]);
    expect(r.days).toBe(2);
    expect(r.done).toBe(3);
  });
  it('turns into text that names the route', () => {
    const t = recapText(trip(), places);
    expect(t).toContain('Spring away');
    expect(t).toContain(`${a.name} → ${c.name}`);
    expect(t).not.toContain(b.name);
  });
});
