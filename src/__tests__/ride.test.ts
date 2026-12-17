import type { Stop, Trip, Waypoint } from '@/data/types';
import { clockMinutes, driveStats, fuelMath, journeyMinutes, pathFromRows, pathKm, rideMinutes, rowsFromPath } from '@/lib/ride';
import { journeys, moveTicketCost, overlaps, tripSpent } from '@/store/selectors';
import { stopDetail } from '@/lib/tripKinds';
import { tripToText } from '@/lib/tripText';

const stop = (o: Partial<Stop> & { id: string }): Stop => ({ title: o.id, durationMin: 0, cost: 0, category: 'other', ...o });
const train = (id: string, from: string, to: string, f: Partial<NonNullable<Stop['train']>> = {}, s: Partial<Stop> = {}): Stop =>
  stop({ id, kind: 'train', category: 'transport', train: { from, to, ...f }, ...s });
const plane = (id: string, from: string, to: string, f: Partial<NonNullable<Stop['flight']>> = {}, s: Partial<Stop> = {}): Stop =>
  stop({ id, kind: 'flight', category: 'transport', flight: { from, to, ...f }, ...s });
const trip = (days: Stop[][], extra: Partial<Trip> = {}): Trip => ({
  id: 't', title: 'T', destination: '', currency: 'USD', budget: 0,
  days: days.map((stops, i) => ({ id: `d${i}`, stops })), expenses: [], createdAt: 0, updatedAt: 0, ...extra,
});
const wp = (id: string, lat: number, lng: number, label?: string): Waypoint => ({ id, lat, lng, label });
const same = (a: number, c: string | undefined) => (c === undefined || c === 'USD' ? a : null);

describe('time taken', () => {
  it('measures clock times and rolls past midnight', () => {
    expect(clockMinutes(9 * 60, 11 * 60 + 30)).toBe(150);
    expect(clockMinutes(23 * 60, 1 * 60)).toBe(120);
    expect(clockMinutes(22 * 60, 6 * 60, true)).toBe(480);
    expect(clockMinutes(undefined, 600)).toBeUndefined();
  });
  it('lets a typed time win, because clocks differ across time zones', () => {
    expect(rideMinutes({ departs: 8 * 60, arrives: 7 * 60, minutes: 540 })).toBe(540);
    expect(rideMinutes({ departs: 8 * 60, arrives: 10 * 60 })).toBe(120);
  });
  it('adds the waits between connecting legs to get door to door time', () => {
    const t = trip([[
      train('a', 'Edinburgh', 'York', { departs: 8 * 60, arrives: 10 * 60 }),
      train('b', 'York', 'London', { departs: 10 * 60 + 30, arrives: 12 * 60, connection: true }),
    ]]);
    const [j] = journeys(t);
    expect(journeyMinutes(j.legs)).toBe(4 * 60);
  });
  it('gives no total when a leg has no times, instead of guessing', () => {
    const t = trip([[train('a', 'A', 'B', { departs: 100, arrives: 200 }), train('b', 'B', 'C', { connection: true })]]);
    expect(journeyMinutes(journeys(t)[0].legs)).toBeUndefined();
  });
});

describe('trains share the ticket and connection logic', () => {
  it('counts a return train ticket once', () => {
    const t = trip([[train('out', 'A', 'B', { ticket: 'k', leg: 'out' }, { cost: 80 })], [train('back', 'B', 'A', { ticket: 'k', leg: 'back' })]]);
    expect(tripSpent(t).total).toBe(80);
    expect(journeys(t).map((j) => j.mode)).toEqual(['train', 'train']);
  });
  it('does not chain a train onto a flight', () => {
    const t = trip([[plane('f', 'LHR', 'EDI'), train('t', 'EDI', 'Glasgow', { connection: true })]]);
    expect(journeys(t).map((j) => j.mode)).toEqual(['flight', 'train']);
  });
  it('moves the price to the remaining leg when the first is removed', () => {
    const out = train('out', 'A', 'B', { ticket: 'k', leg: 'out' }, { cost: 80, currency: 'USD' });
    const back = train('back', 'B', 'A', { ticket: 'k', leg: 'back' });
    const after = moveTicketCost(trip([[out], [back]]), [out]);
    expect(after.days[1].stops[0].cost).toBe(80);
  });
  it('describes the time on board', () => {
    expect(stopDetail(train('a', 'A', 'B', { departs: 8 * 60, arrives: 10 * 60 }))).toMatch(/2h/);
  });
});

describe('road trips', () => {
  it('measures the path through the pins and uses a typed distance instead when there is one', () => {
    const path = [wp('1', 0, 0), wp('2', 0, 1)];
    expect(pathKm(path)).toBeGreaterThan(110);
    expect(pathKm(path)).toBeLessThan(112);
    expect(pathKm([wp('1', 0, 0)])).toBe(0);
    const t = trip([[stop({ id: 'd', kind: 'drive', drive: { vehicle: 'own', path } })]]);
    expect(driveStats(t, t.days[0].stops[0], same).kmFrom).toBe('pins');
    const typed = trip([[stop({ id: 'd', kind: 'drive', drive: { vehicle: 'own', path, distanceKm: 300 } })]]);
    expect(driveStats(typed, typed.days[0].stops[0], same)).toMatchObject({ km: 300, kmFrom: 'typed' });
  });
  it('totals fuel stops linked to the drive, in litres and money, and works out L per 100 km', () => {
    const drive = stop({ id: 'd', kind: 'drive', drive: { vehicle: 'own', distanceKm: 400, departs: 8 * 60, arrives: 14 * 60 } });
    const fuel = (id: string, litres: number, cost: number, link = 'd') =>
      stop({ id, kind: 'fuel', cost, currency: 'USD', fuel: { fuel: 'petrol', amount: litres, driveId: link } });
    const t = trip([[drive, fuel('f1', 20, 40), fuel('f2', 10, 22), fuel('other', 99, 999, 'elsewhere')]]);
    const st = driveStats(t, drive, same);
    expect(st.fuelStops).toHaveLength(2);
    expect(st.litres).toBe(30);
    expect(st.fuelCost).toBe(62);
    expect(st.avgPerLitre).toBeCloseTo(62 / 30);
    expect(st.lPer100).toBeCloseTo(7.5);
    expect(st.minutes).toBe(360);
  });
  it('keeps electric charging apart from litres and lists money it cannot convert', () => {
    const drive = stop({ id: 'd', kind: 'drive', drive: { vehicle: 'rental' } });
    const ev = stop({ id: 'e', kind: 'fuel', cost: 12, currency: 'USD', fuel: { fuel: 'electric', amount: 40, driveId: 'd' } });
    const eur = stop({ id: 'p', kind: 'fuel', cost: 30, currency: 'EUR', fuel: { fuel: 'petrol', amount: 15, driveId: 'd' } });
    const st = driveStats(trip([[drive, ev, eur]]), drive, same);
    expect(st.kwh).toBe(40);
    expect(st.litres).toBe(15);
    expect(st.fuelCost).toBe(12);
    expect(st.fuelUnconverted).toEqual({ EUR: 30 });
  });
  it('counts fuel as a normal stop cost in the trip total', () => {
    const t = trip([[stop({ id: 'f', kind: 'fuel', cost: 55, fuel: { fuel: 'diesel', amount: 30 } })]]);
    expect(tripSpent(t).total).toBe(55);
  });
  it('fills in the missing one of litres, price per litre and total', () => {
    expect(fuelMath(20, 2, undefined)).toMatchObject({ total: 40, derived: 'total' });
    expect(fuelMath(20, undefined, 50)).toMatchObject({ pricePer: 2.5, derived: 'pricePer' });
    expect(fuelMath(undefined, 2, 40)).toEqual({ total: 40, pricePer: 2 });
  });
  it('turns typed pin rows into pins and drops rows it cannot read, never guessing', () => {
    const rows = [
      { id: 'a', label: 'Start', text: '31.5204, 74.3587' },
      { id: 'b', label: '', text: 'somewhere nice' },
      { id: 'c', label: 'Gas', text: 'https://www.google.com/maps/@25.2048,55.2708,15z' },
    ];
    const path = pathFromRows(rows);
    expect(path.map((p) => p.id)).toEqual(['a', 'c']);
    expect(path[0]).toMatchObject({ lat: 31.5204, lng: 74.3587, label: 'Start' });
    expect(rowsFromPath(path)[1].text).toBe('25.20480, 55.27080');
  });
  it('lists the pins and fuel in the shared trip text', () => {
    const drive = stop({ id: 'd', kind: 'drive', title: 'Lahore to Islamabad', drive: { vehicle: 'own', path: [wp('1', 31.5, 74.3, 'Home'), wp('2', 33.7, 73.0)] } });
    const text = tripToText(trip([[drive]]), {});
    expect(text).toContain('Pin 1: Home (31.50000, 74.30000)');
    expect(text).toContain('Pin 2: Pin 2 (33.70000, 73.00000)');
  });
});

describe('fuel stops during a drive', () => {
  it('are not clashes with the drive, but a real overlap is still caught', () => {
    const drive = stop({ id: 'd', kind: 'drive', start: 8 * 60, durationMin: 9 * 60 });
    const fuel = stop({ id: 'f', kind: 'fuel', start: 11 * 60, durationMin: 15 });
    const lunch = stop({ id: 'l', start: 12 * 60, durationMin: 60 });
    expect(overlaps([drive, fuel, lunch]).has('f')).toBe(false);
    expect(overlaps([drive, fuel, lunch]).has('l')).toBe(true);
  });
});
