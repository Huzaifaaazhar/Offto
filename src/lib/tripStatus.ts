import type { Day, Stop, Trip, TripStatus } from '@/data/types';
import { isRide } from '@/lib/ride';

/**
 * A trip is made in advance and ticked off on the way. These helpers hold the rules in one place:
 * what state a stop is in, how far along a trip is, and which prices still count once things are skipped.
 * No imports from the store, so the screens, the store and the tests all share the same answers.
 */

export type StopState = 'todo' | 'done' | 'skipped';

export const stopState = (s: Pick<Stop, 'visited' | 'skipped'>): StopState => (s.skipped ? 'skipped' : s.visited ? 'done' : 'todo');

export const allStops = (t: Pick<Trip, 'days'>): Stop[] => t.days.flatMap((d) => d.stops);

export interface Progress { done: number; skipped: number; todo: number; added: number; total: number }

export function progressOf(stops: Pick<Stop, 'visited' | 'skipped' | 'addedOnTrip'>[]): Progress {
  const p: Progress = { done: 0, skipped: 0, todo: 0, added: 0, total: stops.length };
  stops.forEach((s) => {
    p[stopState(s)] += 1;
    if (s.addedOnTrip) p.added += 1;
  });
  return p;
}

export const tripProgress = (t: Pick<Trip, 'days'>) => progressOf(allStops(t));
export const dayProgress = (d: Pick<Day, 'stops'>) => progressOf(d.stops);

/**
 * The price that counts. A skipped stop costs nothing, except a flight or train ticket: that was bought
 * whether or not it was used, so it keeps counting.
 */
export const liveCost = (s: Pick<Stop, 'cost' | 'skipped' | 'kind'>): number => (s.skipped && !isRide(s) ? 0 : s.cost);

/** What this stop was planned to cost. A stop added after the trip began was not part of the plan. */
export const plannedCostOf = (s: Pick<Stop, 'cost' | 'plannedCost' | 'addedOnTrip'>): number => (s.addedOnTrip ? 0 : s.plannedCost ?? s.cost);

const dated = (t: Pick<Trip, 'days'>) => t.days.map((d) => d.date).filter((x): x is string => !!x).sort();

/** True when the last day of a dated trip is behind us. */
export function tripEnded(t: Pick<Trip, 'days'>, today: string): boolean {
  const ds = dated(t);
  return ds.length > 0 && ds[ds.length - 1] < today;
}

/**
 * A status set by hand always wins. Otherwise a dated trip is planning until its first day and under way from
 * then on (it stays under way until it is finished, because only the traveller knows it is over), and an
 * undated trip is under way once anything on it has been ticked.
 */
export function effectiveStatus(t: Pick<Trip, 'status' | 'days'>, today: string): TripStatus {
  if (t.status) return t.status;
  const ds = dated(t);
  if (ds.length) return today >= ds[0] ? 'active' : 'planning';
  return allStops(t).some((s) => s.visited || s.skipped) ? 'active' : 'planning';
}

export const STATUS_LABEL: Record<TripStatus, string> = { planning: 'Planning', active: 'On the trip', done: 'Done' };
