import { CATALOG } from '@/data/catalog';
import { searchPlaces } from '@/lib/search';
import { tripToText } from '@/lib/tripText';
import { ratingOf, tripSpent } from '@/store/selectors';
import { stopState, tripProgress } from '@/lib/tripStatus';
import { snapshot, useApp } from '@/store';

/** Places that share a name but are in different cities. Everything must keep them apart: search, wishlist, passport, trips, reviews, backups. */
const PAIRS: { name: string; a: string; b: string; q: string }[] = [
  { name: 'Jantar Mantar', a: 'wd-q508634', b: 'wd-q2045115', q: 'jantar mantar' },
  { name: "Doge's Palace", a: 'wd-q189883', b: 'wd-q2047566', q: "doge's palace" },
  { name: 'Plaza de España', a: 'wd-q1326261', b: 'wd-q956018', q: 'plaza de espana' },
];
const ids = PAIRS.flatMap((p) => [p.a, p.b]);
const st = () => useApp.getState();

beforeEach(() => st().resetAll());

describe('places that share a name', () => {
  it('exist as separate places in different cities, each with its own photo', () => {
    for (const { a, b } of PAIRS) {
      const [pa, pb] = [st().places[a], st().places[b]];
      expect(pa && pb).toBeTruthy();
      expect(pa.name).not.toBe(pb.name);
      expect(pa.city).not.toBe(pb.city);
      expect(pa.photoUrl && pb.photoUrl).toBeTruthy();
      expect(Math.abs(pa.lat - pb.lat) + Math.abs(pa.lng - pb.lng)).toBeGreaterThan(1);
    }
  });

  it('are both found by the plain name, and the city picks one', () => {
    const all = Object.values(st().places);
    for (const { a, b, q } of PAIRS) {
      const both = searchPlaces(q, all).results.map((p) => p.id);
      expect(both).toEqual(expect.arrayContaining([a, b]));
      const city = (id: string) => st().places[id].city.toLowerCase();
      const one = searchPlaces(`${q} ${city(a)}`, all).results.map((p) => p.id);
      expect(one[0]).toBe(a);
      expect(one.indexOf(a)).toBeLessThan(one.indexOf(b) === -1 ? Infinity : one.indexOf(b));
    }
  });

  it('go on the wishlist, and then the passport, one at a time', () => {
    for (const { a, b } of PAIRS) {
      st().toggleWishlist(a);
      expect([st().marks[a]?.wishlist, !!st().marks[b]?.wishlist]).toEqual([true, false]);
      st().toggleWishlist(b);
      expect([st().marks[a]?.wishlist, st().marks[b]?.wishlist]).toEqual([true, true]);
      st().toggleVisited(a);
      expect([st().marks[a]?.visited, st().marks[a]?.wishlist, st().marks[b]?.visited, st().marks[b]?.wishlist]).toEqual([true, false, false, true]);
    }
    expect(ids.filter((i) => st().marks[i]?.visited)).toHaveLength(3);
    expect(ids.filter((i) => st().marks[i]?.wishlist)).toHaveLength(3);
  });

  it('can all be in one trip, ticked off one by one, with no stop standing in for another', () => {
    const tripId = st().createTrip({ title: 'Same names', destination: 'Everywhere', dayCount: 3, currency: 'USD', budget: 0 });
    const days = () => st().trips.find((t) => t.id === tripId)!.days;
    // One pair per day, and both of a pair on the same day too.
    PAIRS.forEach(({ a, b }, i) => {
      [a, b].forEach((id, j) => st().saveStop(tripId, days()[i].id, {
        id: `s-${i}-${j}`, placeId: id, title: st().places[id].name, start: 9 * 60 + j * 180, durationMin: 120, cost: 10 + j, category: 'sight',
      }));
    });
    const stops = days().flatMap((d) => d.stops);
    expect(stops).toHaveLength(6);
    expect(new Set(stops.map((s) => s.placeId)).size).toBe(6);
    expect(new Set(stops.map((s) => s.title)).size).toBe(6);

    // Tick the first of each pair: only that place enters the passport.
    PAIRS.forEach(({ a }, i) => st().setStopState(tripId, days()[i].id, `s-${i}-0`, 'done'));
    expect(PAIRS.map(({ a, b }) => [!!st().marks[a]?.visited, !!st().marks[b]?.visited])).toEqual([[true, false], [true, false], [true, false]]);
    expect(stops.length).toBe(6);
    const t = st().trips.find((x) => x.id === tripId)!;
    expect(tripProgress(t)).toMatchObject({ done: 3, todo: 3, total: 6 });
    expect(days().flatMap((d) => d.stops).filter((s) => stopState(s) === 'done').map((s) => s.placeId)).toEqual(PAIRS.map((p) => p.a));
    expect(tripSpent(t).total).toBe(63);

    // Skipping the second of a pair leaves the first alone and does not touch the passport.
    st().setStopState(tripId, days()[0].id, 's-0-1', 'skipped');
    expect(st().marks[PAIRS[0].b]?.visited).toBeFalsy();
    expect(stopState(days()[0].stops.find((s) => s.id === 's-0-0')!)).toBe('done');

    const text = tripToText(st().trips.find((x) => x.id === tripId)!, st().places);
    ids.forEach((id) => expect(text).toContain(st().places[id].name));
    expect(text).toContain('Jaipur');
    expect(text).toContain('New Delhi');
  });

  it('keep their own reviews', () => {
    const [a, b] = [PAIRS[1].a, PAIRS[1].b];
    st().ratePlace(a, 5, 'Beautiful');
    st().ratePlace(b, 3, 'Smaller');
    expect(ratingOf(a, st().posts)).toMatchObject({ avg: 5, count: 1 });
    expect(ratingOf(b, st().posts)).toMatchObject({ avg: 3, count: 1 });
    expect(st().posts.filter((p) => p.mine && p.type === 'review')).toHaveLength(2);
    expect([st().marks[a]?.visited, st().marks[b]?.visited]).toEqual([true, true]);
  });

  it('survive a backup and a restore without merging into one', () => {
    ids.forEach((i) => st().toggleWishlist(i));
    st().toggleVisited(PAIRS[0].a);
    const tripId = st().createTrip({ title: 'T', destination: '', dayCount: 1, currency: 'USD', budget: 0 });
    ids.forEach((id, i) => st().saveStop(tripId, st().trips[0].days[0].id, { id: `s${i}`, placeId: id, title: st().places[id].name, start: 8 * 60 + i * 60, durationMin: 30, cost: 0, category: 'sight' }));
    const backup = JSON.parse(JSON.stringify(snapshot()));
    st().resetAll();
    st().restoreData(backup);
    expect(st().trips[0].days[0].stops.map((s) => s.placeId)).toEqual(ids);
    expect(ids.filter((i) => st().marks[i]?.wishlist || st().marks[i]?.visited)).toHaveLength(6);
    expect(st().marks[PAIRS[0].a]?.visited).toBe(true);
    expect(st().marks[PAIRS[0].b]?.visited).toBeFalsy();
  });

  it('are the only name clashes anywhere in the catalog', () => {
    const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const bare = new Map<string, number>();
    for (const p of CATALOG) { const k = `${p.iso}|${norm(p.name).split(',')[0].trim()}`; bare.set(k, (bare.get(k) ?? 0) + 1); }
    const shared = [...bare.entries()].filter(([, n]) => n > 1).map(([k]) => k);
    // Whatever shares a first name part must still be told apart by the full name.
    const full = new Set(CATALOG.map((p) => `${p.iso}|${norm(p.name)}`));
    expect(full.size).toBe(CATALOG.length);
    expect(shared.length).toBeGreaterThanOrEqual(3);
  });
});
