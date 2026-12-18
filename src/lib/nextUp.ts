import type { Day, Stop, Trip } from '@/data/types';
import { orderStops } from '@/store/selectors';
import { effectiveStatus, progressOf, stopState } from './tripStatus';

/**
 * What a person on a trip needs first: the next thing to do. Looks at trips that are under way, picks today's day (or, for an
 * undated trip, the first day with something left), and returns its next unticked stop and how the day is going.
 */
export interface NextUp {
  trip: Trip;
  day: Day;
  dayNumber: number;
  /** The next stop still to do, in the day's order. Undefined when everything on the day is done or skipped. */
  stop?: Stop;
  done: number;
  total: number;
}

export function nextUp(trips: Trip[], today: string): NextUp | null {
  for (const trip of trips) {
    if (effectiveStatus(trip, today) !== 'active') continue;
    const dated = trip.days.findIndex((d) => d.date === today);
    const open = trip.days.findIndex((d) => d.stops.some((s) => stopState(s) === 'todo'));
    const i = dated >= 0 ? dated : open;
    if (i < 0) continue;
    const day = trip.days[i];
    const p = progressOf(day.stops);
    const stop = orderStops(day.stops).find((s) => stopState(s) === 'todo');
    return { trip, day, dayNumber: i + 1, stop, done: p.done + p.skipped, total: p.total };
  }
  return null;
}
