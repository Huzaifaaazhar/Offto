import { CATALOG } from '@/data/catalog';
import type { Stop, Trip } from '@/data/types';
import { effectiveStatus, liveCost, plannedCostOf, progressOf, stopState, tripEnded } from '@/lib/tripStatus';
import { tripSpent, tripSummary } from '@/store/selectors';
import { snapshot, useApp } from '@/store';

const stop = (id: string, over: Partial<Stop> = {}): Stop => ({ id, title: id, durationMin: 60, cost: 0, category: 'sight', ...over });
const mk = (days: { date?: string; stops: Stop[] }[], over: Partial<Trip> = {}): Trip => ({
  id: 't', title: 'T', destination: '', currency: 'USD', budget: 0, expenses: [], createdAt: 1, updatedAt: 1,
  days: days.map((d, i) => ({ id: `d${i}`, ...d })), ...over,
});

describe('stop state and progress', () => {
  it('reads a stop as to do, done or skipped, and skipped wins', () => {
    expect(stopState(stop('a'))).toBe('todo');
    expect(stopState(stop('a', { visited: true }))).toBe('done');
    expect(stopState(stop('a', { skipped: true }))).toBe('skipped');
    expect(stopState(stop('a', { visited: true, skipped: true }))).toBe('skipped');
  });
  it('counts every state and the stops added on the trip', () => {
    expect(progressOf([stop('a', { visited: true }), stop('b'), stop('c', { skipped: true }), stop('d', { visited: true, addedOnTrip: true })]))
      .toEqual({ done: 2, skipped: 1, todo: 1, added: 1, total: 4 });
  });
});

describe('trip status', () => {
  const dated = mk([{ date: '2027-03-10', stops: [] }, { date: '2027-03-12', stops: [] }]);
  it('is planning before the first day and under way from then on', () => {
    expect(effectiveStatus(dated, '2027-03-09')).toBe('planning');
    expect(effectiveStatus(dated, '2027-03-10')).toBe('active');
    expect(effectiveStatus(dated, '2027-04-01')).toBe('active');
  });
  it('knows when the last day is behind us, so the app can offer to finish', () => {
    expect(tripEnded(dated, '2027-03-12')).toBe(false);
    expect(tripEnded(dated, '2027-03-13')).toBe(true);
    expect(tripEnded(mk([{ stops: [] }]), '2099-01-01')).toBe(false);
  });
  it('follows the first tick when there are no dates', () => {
    expect(effectiveStatus(mk([{ stops: [stop('a')] }]), '2027-03-10')).toBe('planning');
    expect(effectiveStatus(mk([{ stops: [stop('a', { visited: true })] }]), '2027-03-10')).toBe('active');
  });
  it('lets a status set by hand win over the dates', () => {
    expect(effectiveStatus({ ...dated, status: 'planning' }, '2027-03-11')).toBe('planning');
    expect(effectiveStatus({ ...dated, status: 'done' }, '2027-01-01')).toBe('done');
  });
});

describe('money once things are skipped or cost something else', () => {
  it('stops counting a skipped stop, but keeps a ticket that was bought', () => {
    expect(liveCost(stop('a', { cost: 50, skipped: true }))).toBe(0);
    expect(liveCost(stop('a', { cost: 50, skipped: true, kind: 'place' }))).toBe(0);
    expect(liveCost(stop('f', { cost: 300, skipped: true, kind: 'flight' }))).toBe(300);
    expect(liveCost(stop('a', { cost: 50 }))).toBe(50);
  });
  it('plans with the first price and not at all for what was added on the trip', () => {
    expect(plannedCostOf(stop('a', { cost: 135, plannedCost: 120 }))).toBe(120);
    expect(plannedCostOf(stop('a', { cost: 40 }))).toBe(40);
    expect(plannedCostOf(stop('a', { cost: 40, addedOnTrip: true }))).toBe(0);
  });
  it('totals the real spend against the plan', () => {
    const t = mk([{ stops: [
      stop('a', { cost: 135, plannedCost: 120, visited: true }),
      stop('b', { cost: 60, skipped: true }),
      stop('c', { cost: 30, addedOnTrip: true, visited: true }),
      stop('d', { cost: 10 }),
    ] }]);
    const sp = tripSpent(t);
    expect([sp.total, sp.plan]).toEqual([175, 190]);
    expect(tripSummary(t)).toMatchObject({ done: 2, skipped: 1, todo: 1, added: 1, total: 4, plan: 190, actual: 175 });
  });
  it('still counts a skipped stop in the plan that was in a foreign currency with a rate', () => {
    const t = mk([{ stops: [stop('a', { cost: 100, currency: 'EUR', skipped: true })] }], { rates: { EUR: 2 } });
    expect([tripSpent(t).total, tripSpent(t).plan]).toEqual([0, 200]);
  });
});

describe('ticking stops off in the store', () => {
  const placeId = CATALOG[0].id;
  let tripId = '';
  const dayOf = () => useApp.getState().trips.find((t) => t.id === tripId)!.days[0];
  beforeEach(() => {
    useApp.getState().resetAll();
    tripId = useApp.getState().createTrip({ title: 'T', destination: 'X', dayCount: 1, currency: 'USD', budget: 0 });
    useApp.getState().saveStop(tripId, dayOf().id, stop('s1', { placeId, cost: 20 }));
    useApp.getState().saveStop(tripId, dayOf().id, stop('s2', { cost: 5 }));
  });
  const state = (id: string) => stopState(dayOf().stops.find((s) => s.id === id)!);

  it('ticks a stop off, and a catalog place goes into the passport', () => {
    useApp.getState().setStopState(tripId, dayOf().id, 's1', 'done');
    expect(state('s1')).toBe('done');
    expect(dayOf().stops.find((s) => s.id === 's1')!.visitedAt).toBeGreaterThan(0);
    expect(useApp.getState().marks[placeId]?.visited).toBe(true);
  });
  it('undoing the tick leaves the passport alone', () => {
    useApp.getState().setStopState(tripId, dayOf().id, 's1', 'done');
    useApp.getState().setStopState(tripId, dayOf().id, 's1', 'todo');
    expect(state('s1')).toBe('todo');
    expect(useApp.getState().marks[placeId]?.visited).toBe(true);
  });
  it('skips a stop without touching the passport, and clears what was recorded for it', () => {
    useApp.getState().setStopState(tripId, dayOf().id, 's2', 'done');
    useApp.getState().setStopState(tripId, dayOf().id, 's2', 'skipped');
    const s = dayOf().stops.find((x) => x.id === 's2')!;
    expect([state('s2'), s.visited, s.visitedAt]).toEqual(['skipped', undefined, undefined]);
  });
  it('flags a stop added after the trip began, and not one added while planning', () => {
    useApp.getState().saveStop(tripId, dayOf().id, stop('early'));
    expect(dayOf().stops.find((s) => s.id === 'early')!.addedOnTrip).toBeUndefined();
    useApp.getState().setTripStatus(tripId, 'active');
    useApp.getState().saveStop(tripId, dayOf().id, stop('late'));
    expect(dayOf().stops.find((s) => s.id === 'late')!.addedOnTrip).toBe(true);
    useApp.getState().saveStop(tripId, dayOf().id, { ...dayOf().stops.find((s) => s.id === 'early')!, notes: 'edited' });
    expect(dayOf().stops.find((s) => s.id === 'early')!.addedOnTrip).toBeUndefined();
  });
  it('finishes a trip, optionally skipping what is left, and can reopen it', () => {
    useApp.getState().setStopState(tripId, dayOf().id, 's1', 'done');
    useApp.getState().setTripStatus(tripId, 'done', { skipLeft: true });
    const t = useApp.getState().trips.find((x) => x.id === tripId)!;
    expect([t.status, state('s1'), state('s2')]).toEqual(['done', 'done', 'skipped']);
    expect(t.finishedAt).toBeGreaterThan(0);
    useApp.getState().setTripStatus(tripId, 'active');
    expect(useApp.getState().trips.find((x) => x.id === tripId)!.finishedAt).toBeUndefined();
  });
  it('finishes without skipping when asked not to', () => {
    useApp.getState().setTripStatus(tripId, 'done');
    expect(state('s2')).toBe('todo');
  });
});

describe('backup', () => {
  it('carries the status, skipped stops and planned prices through a backup and restore', () => {
    useApp.getState().resetAll();
    const id = useApp.getState().createTrip({ title: 'T', destination: 'X', dayCount: 1, currency: 'USD', budget: 100 });
    const day = () => useApp.getState().trips[0].days[0];
    useApp.getState().saveStop(id, day().id, stop('a', { cost: 20, plannedCost: 15, visited: true, addedOnTrip: true }));
    useApp.getState().saveStop(id, day().id, stop('b', { cost: 5 }));
    useApp.getState().setStopState(id, day().id, 'b', 'skipped');
    useApp.getState().setTripStatus(id, 'done');
    const backup = JSON.parse(JSON.stringify(snapshot()));
    useApp.getState().resetAll();
    useApp.getState().restoreData(backup);
    const t = useApp.getState().trips[0];
    expect(t.status).toBe('done');
    expect(t.finishedAt).toBeGreaterThan(0);
    expect(t.days[0].stops.find((s) => s.id === 'a')).toMatchObject({ plannedCost: 15, addedOnTrip: true, visited: true });
    expect(t.days[0].stops.find((s) => s.id === 'b')!.skipped).toBe(true);
  });
});
