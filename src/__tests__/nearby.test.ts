import { aroundRadiusKm, boundsAround, gateFor, nearestPlaces, fmtRadius } from '@/lib/nearby';
import { INTRO, ONBOARDING_PAGES, diversify, tasteSuggestions, TASTE_KINDS } from '@/lib/onboarding';
import type { Place } from '@/data/types';

const at = (id: string, lat: number, lng: number) => ({ id, name: id, lat, lng } as unknown as Place);
const lahore = { lat: 31.55, lng: 74.34 };

describe('nearby', () => {
  const places = [at('far', 51.5, -0.12), at('mid', 35.92, 74.31), at('near', 31.6, 74.3), at('nearer', 31.56, 74.35)];

  test('nearest places come back nearest first, with distances', () => {
    const r = nearestPlaces(places, lahore, 3);
    expect(r.map((x) => x.place.id)).toEqual(['nearer', 'near', 'mid']);
    expect(r[0].km).toBeLessThan(5);
  });

  test('the radius widens until enough places are inside, and stays within its limits', () => {
    const tight = aroundRadiusKm(places, lahore, { want: 2, min: 5, max: 3000 });
    const wide = aroundRadiusKm(places, lahore, { want: 3, min: 5, max: 3000 });
    expect(wide).toBeGreaterThan(tight);
    expect(aroundRadiusKm(places, lahore, { want: 4, min: 5, max: 800 })).toBe(800);
    expect(aroundRadiusKm([], lahore)).toBe(15);
    expect(aroundRadiusKm([at('here', lahore.lat, lahore.lng)], lahore)).toBe(15);
  });

  test('bounds around a point contain a circle of that radius', () => {
    const b = boundsAround(lahore, 100);
    expect(b.maxLat - b.minLat).toBeCloseTo(200 / 111, 1);
    expect(b.maxLng - b.minLng).toBeGreaterThan(b.maxLat - b.minLat); // longitude degrees are shorter than latitude degrees
    const polar = boundsAround({ lat: 89.9, lng: 0 }, 50);
    expect(Number.isFinite(polar.maxLng)).toBe(true);
  });

  test('the map page is shown only once location is allowed', () => {
    expect(gateFor('granted', true)).toBe('open');
    expect(gateFor('idle', true)).toBe('ask');
    expect(gateFor('asking', true)).toBe('asking');
    expect(gateFor('denied', true)).toBe('ask'); // the system will still ask again
    expect(gateFor('denied', false)).toBe('settings'); // only Settings can change it now
  });

  test('radius text', () => {
    expect(fmtRadius(42)).toBe('42 km');
    expect(fmtRadius(754)).toBe('750 km');
  });
});

describe('onboarding', () => {
  test('four intro screens and one taste screen, each intro with a title and a body', () => {
    expect(INTRO.length).toBeLessThanOrEqual(4);
    expect(ONBOARDING_PAGES).toBe(INTRO.length + 1);
    for (const s of INTRO) { expect(s.title.length).toBeGreaterThan(0); expect(s.body.length).toBeGreaterThan(20); expect(s.items.length).toBeLessThanOrEqual(3); }
  });
  test('it says the map will ask for location before the map does', () => {
    expect(INTRO.some((s) => /location/i.test(s.body))).toBe(true);
  });
  test('few kinds are offered (Hick)', () => { expect(TASTE_KINDS.length).toBeLessThanOrEqual(8); });
  test('diversify keeps a spread of countries', () => {
    const list = ['a', 'a', 'a', 'b', 'c', 'c'].map((iso, i) => ({ iso, i }));
    expect(diversify(list, 1, 10).map((x) => x.iso)).toEqual(['a', 'b', 'c']);
    expect(diversify(list, 2, 4).map((x) => x.iso)).toEqual(['a', 'a', 'b', 'c']);
  });
  test('with nothing picked the suggestions are hand-picked places from different countries, photos first', () => {
    const mk = (id: string, iso: string, pool: string, photo?: string) => ({ id, name: id, iso, pool, photoUrl: photo, lat: 0, lng: 0, kinds: [], bestMonths: [], country: iso, city: '', category: 'nature' } as unknown as Place);
    const list = [mk('w1', 'FR', 'world', 'x'), mk('c1', 'IT', 'curated'), mk('c2', 'IT', 'curated', 'y'), mk('c3', 'JP', 'curated', 'z')];
    const out = tasteSuggestions(list, [], '', 8);
    expect(out.map((p) => p.id)).toEqual(['c2', 'c3']); // one per country, photo first, no world places
  });
});
