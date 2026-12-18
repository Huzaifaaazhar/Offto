import type { Stop, Trip } from '@/data/types';
import { journeys, moveTicketCost, orderStops, tickets, tripSpent } from '@/store/selectors';

const stop = (o: Partial<Stop> & { id: string }): Stop => ({ title: o.id, durationMin: 0, cost: 0, category: 'other', ...o });
const flight = (id: string, from: string, to: string, f: Partial<NonNullable<Stop['flight']>> = {}, s: Partial<Stop> = {}): Stop =>
  stop({ id, kind: 'flight', category: 'transport', flight: { from, to, ...f }, ...s });
const trip = (days: Stop[][], extra: Partial<Trip> = {}): Trip => ({
  id: 't', title: 'T', destination: '', currency: 'USD', budget: 0,
  days: days.map((stops, i) => ({ id: `d${i}`, stops })), expenses: [], createdAt: 0, updatedAt: 0, ...extra,
});

describe('tripSpent', () => {
  it('counts a ticket price once, even though it covers two directions', () => {
    const t = trip([[flight('out', 'LHE', 'DXB', { ticket: 'k', leg: 'out' }, { cost: 1800 })], [flight('back', 'DXB', 'LHE', { ticket: 'k', leg: 'back' })]]);
    expect(tripSpent(t).total).toBe(1800);
  });
  it('converts other currencies only with a typed rate and lists the rest as not counted', () => {
    const t = trip([[stop({ id: 'a', cost: 100, currency: 'EUR' }), stop({ id: 'b', cost: 50, currency: 'GBP' })]], { rates: { EUR: 1.1 } });
    const s = tripSpent(t);
    expect(s.total).toBeCloseTo(110);
    expect(s.unconverted).toEqual({ GBP: 50 });
  });
  it('adds expenses and splits them by category', () => {
    const t = trip([[stop({ id: 'a', cost: 10, category: 'food' })]], { expenses: [{ id: 'e', title: 'x', amount: 5, category: 'food' }] });
    const s = tripSpent(t);
    expect(s.total).toBe(15);
    expect(s.byCategory.food).toBe(15);
  });
});

describe('journeys and tickets', () => {
  it('chains a connecting flight onto the one before and keeps the layover', () => {
    const t = trip([[
      flight('a', 'LHE', 'LHR', { departs: 120, arrives: 460 }),
      flight('b', 'LHR', 'EDI', { connection: true, departs: 595, arrives: 670 }),
    ]]);
    const j = journeys(t);
    expect(j).toHaveLength(1);
    expect(j[0].legs).toHaveLength(2);
    expect(j[0].layovers).toEqual([135]);
    expect(j[0].to).toBe('EDI');
  });
  it('does not guess a layover when the plane lands the next day', () => {
    const t = trip([[flight('a', 'A', 'B', { departs: 1200, arrives: 200, nextDay: true }), flight('b', 'B', 'C', { connection: true, departs: 300 })]]);
    expect(journeys(t)[0].layovers).toEqual([undefined]);
  });
  it('groups the way there and the way back into one ticket', () => {
    const t = trip([[flight('a', 'LHE', 'DXB', { ticket: 'k', leg: 'out' }, { cost: 900 })], [], [flight('b', 'DXB', 'LHE', { ticket: 'k', leg: 'back' })]]);
    const tk = tickets(t);
    expect(tk).toHaveLength(1);
    expect(tk[0].journeys).toHaveLength(2);
    expect(tk[0].price).toBe(900);
  });
  it('keeps unrelated flights as separate tickets', () => {
    const t = trip([[flight('a', 'A', 'B'), flight('b', 'C', 'D')]]);
    expect(tickets(t)).toHaveLength(2);
  });
});

describe('moveTicketCost', () => {
  it('hands the price to a leg that stays when the carrying leg is removed', () => {
    const out = flight('out', 'A', 'B', { ticket: 'k', leg: 'out' }, { cost: 500, currency: 'AED' });
    const back = flight('back', 'B', 'A', { ticket: 'k', leg: 'back' });
    const t = moveTicketCost(trip([[out], [back]]), [out]);
    const kept = t.days[1].stops[0];
    expect(kept.cost).toBe(500);
    expect(kept.currency).toBe('AED');
  });
  it('does nothing when the removed stop carried no price', () => {
    const out = flight('out', 'A', 'B', { ticket: 'k' }, { cost: 500 });
    const back = flight('back', 'B', 'A', { ticket: 'k' });
    const t = moveTicketCost(trip([[out], [back]]), [back]);
    expect(t.days[0].stops[0].cost).toBe(500);
  });
});

describe('orderStops', () => {
  it('sorts timed stops and keeps untimed ones after the stop they followed', () => {
    const a = stop({ id: 'a', start: 600 });
    const a2 = stop({ id: 'a2' });
    const b = stop({ id: 'b', start: 480 });
    expect(orderStops([a, a2, b]).map((s) => s.id)).toEqual(['b', 'a', 'a2']);
  });
  it('keeps untimed stops at the start in the order given', () => {
    expect(orderStops([stop({ id: 'x' }), stop({ id: 'y' }), stop({ id: 'z', start: 100 })]).map((s) => s.id)).toEqual(['x', 'y', 'z']);
  });
});

describe('adding a place to a day', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { quickStop } = require('@/lib/quickStop');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { overlaps } = require('@/store/selectors');
  const places = require('@/data/catalog.json').slice(0, 8) as any[];

  it('gives no start time, so it never guesses one', () => {
    const s = quickStop({ id: 'x', name: 'X', typicalMinutes: 90, category: 'landmark' });
    expect([s.start, s.cost, s.placeId, s.title, s.durationMin]).toEqual([undefined, 0, 'x', 'X', 90]);
  });
  it('can add a whole day of places without a single overlap warning', () => {
    const stops = places.map((p) => quickStop({ ...p, typicalMinutes: 240 }));
    expect(stops.every((s: any) => s.start === undefined)).toBe(true);
    expect(overlaps(stops).size).toBe(0);
  });
});
