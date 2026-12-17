import { CATALOG } from '@/data/catalog';
import type { Trip } from '@/data/types';
import { snapshot, useApp } from '@/store';

const CATALOG_INDEX = Object.fromEntries(CATALOG.map((p) => [p.id, p]));
const id = CATALOG[0].id;
const fresh = () => useApp.getState().resetAll();
const trip = (tid: string, updatedAt: number, title = 'T'): Trip => ({
  id: tid, title, destination: '', currency: 'USD', budget: 0, days: [], expenses: [], createdAt: 1, updatedAt,
});

beforeEach(fresh);

describe('exact pins', () => {
  it('moves a place, marks it exact and remembers it was set by the traveller', () => {
    useApp.getState().setPin(id, 10.5, 20.5);
    const p = useApp.getState().places[id];
    expect([p.lat, p.lng, p.approx, p.pinSource]).toEqual([10.5, 20.5, false, 'you']);
    expect(useApp.getState().pins[id]).toMatchObject({ lat: 10.5, lng: 20.5 });
  });
  it('ignores coordinates outside the globe', () => {
    useApp.getState().setPin(id, 95, 20);
    expect(useApp.getState().pins[id]).toBeUndefined();
    expect(useApp.getState().places[id].lat).toBe(CATALOG_INDEX[id].lat);
  });
  it('goes back to the catalog pin and flag when cleared', () => {
    useApp.getState().setPin(id, 1, 2);
    useApp.getState().clearPin(id);
    const p = useApp.getState().places[id];
    expect([p.lat, p.lng, p.approx]).toEqual([CATALOG_INDEX[id].lat, CATALOG_INDEX[id].lng, CATALOG_INDEX[id].approx]);
    expect(p.pinSource).toBeUndefined();
    expect(useApp.getState().pins[id]).toBeUndefined();
  });
  it('does not change the shared catalog object', () => {
    const before = { ...CATALOG_INDEX[id] };
    useApp.getState().setPin(id, 1, 2);
    useApp.getState().clearPin(id);
    expect(CATALOG_INDEX[id]).toEqual(before);
  });
});

describe('backup and restore', () => {
  it('round-trips marks, trips and pins into an empty app', () => {
    useApp.getState().toggleWishlist(id);
    useApp.getState().setPin(id, 3, 4);
    useApp.setState({ trips: [trip('a', 5)] });
    const backup = JSON.parse(JSON.stringify(snapshot()));
    fresh();
    const counts = useApp.getState().restoreData(backup);
    expect(counts.trips).toBe(1);
    expect(useApp.getState().trips).toHaveLength(1);
    expect(useApp.getState().marks[id]?.wishlist).toBe(true);
    expect(useApp.getState().places[id]).toMatchObject({ lat: 3, lng: 4, pinSource: 'you' });
  });
  it('is safe to restore twice and keeps the newer copy of a trip', () => {
    useApp.setState({ trips: [trip('a', 5, 'Old')] });
    const backup = { marks: {}, saves: [], posts: [], extraPlaces: [], trips: [trip('a', 9, 'New')] };
    useApp.getState().restoreData(backup);
    useApp.getState().restoreData(backup);
    const t = useApp.getState().trips;
    expect(t).toHaveLength(1);
    expect(t[0].title).toBe('New');
  });
  it('never replaces a newer trip on the phone with an older backup, and never deletes', () => {
    useApp.setState({ trips: [trip('a', 9, 'Phone'), trip('b', 1, 'Only here')] });
    useApp.getState().restoreData({ marks: {}, saves: [], posts: [], extraPlaces: [], trips: [trip('a', 5, 'Backup')] });
    const t = useApp.getState().trips;
    expect(t.find((x) => x.id === 'a')?.title).toBe('Phone');
    expect(t.find((x) => x.id === 'b')).toBeDefined();
  });
  it('keeps the newer pin', () => {
    useApp.getState().setPin(id, 1, 1);
    const at = useApp.getState().pins[id].at;
    useApp.getState().restoreData({ marks: {}, saves: [], posts: [], extraPlaces: [], trips: [], pins: { [id]: { lat: 9, lng: 9, at: at - 1000 } } });
    expect(useApp.getState().places[id].lat).toBe(1);
    useApp.getState().restoreData({ marks: {}, saves: [], posts: [], extraPlaces: [], trips: [], pins: { [id]: { lat: 8, lng: 8, at: at + 1000 } } });
    expect(useApp.getState().places[id].lat).toBe(8);
  });
});
