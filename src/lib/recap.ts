import type { Place, Trip } from '@/data/types';
import { money, tripRange } from '@/lib/format';
import { flagEmoji } from '@/lib/flags';
import { tripSummary } from '@/store/selectors';
import { stopState } from '@/lib/tripStatus';

export interface Recap {
  title: string;
  range: string;
  /** The places you actually went to, in order, each once. */
  route: string[];
  /** Flags of the countries those places are in, each once. */
  flags: string[];
  /** Places that have a photo of their own, for the strip on the card. */
  photoPlaces: Place[];
  /** Photos the traveller took on the trip. */
  photos: string[];
  days: number;
  done: number;
  spent: string;
  /** The first country on the route, for the stamp. */
  stampFrom?: Place;
}

/** What a finished trip adds up to: the route, the countries, the photos, the days and what it cost. Only what was done counts. */
export function tripRecap(trip: Trip, places: Record<string, Place>): Recap {
  const s = tripSummary(trip);
  const seen = new Set<string>();
  const route: string[] = [];
  const used: Place[] = [];
  for (const d of trip.days) {
    for (const st of d.stops) {
      if (stopState(st) !== 'done' || st.kind === 'move' || st.kind === 'fuel') continue;
      const p = st.placeId ? places[st.placeId] : undefined;
      const name = (p?.name ?? st.title).trim();
      if (!name || seen.has(name.toLowerCase())) continue;
      seen.add(name.toLowerCase());
      if (st.kind === 'flight' || st.kind === 'train' || st.kind === 'drive') continue;
      route.push(name);
      if (p) used.push(p);
    }
  }
  const flags = [...new Set(used.map((p) => p.iso).filter((x): x is string => !!x))].map((i) => flagEmoji(i));
  return {
    title: trip.title,
    range: tripRange(trip.days),
    route,
    flags,
    photoPlaces: used.filter((p) => p.photoUrl).slice(0, 4),
    photos: trip.days.flatMap((d) => d.stops.flatMap((x) => x.photos ?? [])).slice(0, 4),
    days: trip.days.length,
    done: s.done,
    spent: money(s.actual, trip.currency),
    stampFrom: used.find((p) => p.iso),
  };
}

/** The recap as a few lines of text for sharing. */
export function recapText(trip: Trip, places: Record<string, Place>): string {
  const r = tripRecap(trip, places);
  const lines = [`${r.flags.join(' ')} ${r.title}`.trim(), r.range];
  lines.push(`${r.days} ${r.days === 1 ? 'day' : 'days'}, ${r.done} ${r.done === 1 ? 'thing' : 'things'} done${trip.expenses.length || r.spent ? `, ${r.spent}` : ''}`);
  if (r.route.length) lines.push('', r.route.slice(0, 8).join(' → ') + (r.route.length > 8 ? ' …' : ''));
  if (trip.suggestions) lines.push('', `Next time: ${trip.suggestions}`);
  return lines.join('\n');
}
