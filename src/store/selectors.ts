import type { Mark, Place, Post, Stop, Trip } from '@/data/types';

export const EMPTY_MARK: Mark = { wishlist: false, visited: false, favorite: false, updatedAt: 0 };

/** Seed months from the place plus one vote per best_time post (and a half vote from reviews' absence). */
export function monthVotes(place: Place, posts: Post[]): number[] {
  const votes = new Array(12).fill(0);
  place.bestMonths.forEach((m) => (votes[m - 1] += 1));
  posts.forEach((p) => {
    if (p.placeId === place.id && p.type === 'best_time') p.months?.forEach((m) => (votes[m - 1] += 1));
  });
  return votes;
}

export function bestMonthLabelIndexes(votes: number[]): number[] {
  const max = Math.max(...votes, 0);
  if (max === 0) return [];
  return votes.map((v, i) => (v >= Math.max(1, max * 0.6) ? i : -1)).filter((i) => i >= 0);
}

export function ratingOf(placeId: string, posts: Post[]): { avg: number; count: number } | null {
  const rs = posts.filter((p) => p.placeId === placeId && p.type === 'review' && p.rating);
  if (!rs.length) return null;
  return { avg: rs.reduce((a, p) => a + (p.rating ?? 0), 0) / rs.length, count: rs.length };
}

/** An amount in the trip's currency, or null when it is in another currency and no rate has been typed in. */
export function inTripCurrency(amount: number, currency: string | undefined, trip: Pick<Trip, 'currency' | 'rates'>): number | null {
  if (!currency || currency === trip.currency) return amount;
  const rate = trip.rates?.[currency];
  return rate && rate > 0 ? amount * rate : null;
}

export interface Spent {
  /** Everything that could be converted into the trip's currency. */
  total: number;
  byCategory: Record<string, number>;
  planned: number;
  extra: number;
  /** Amounts in currencies that have no rate yet, per currency. They are not in `total`. */
  unconverted: Record<string, number>;
  /** Every currency other than the trip's that is used on this trip. */
  foreign: string[];
}

export function tripSpent(t: Trip): Spent {
  const byCategory: Record<string, number> = {};
  const unconverted: Record<string, number> = {};
  let planned = 0;
  let extra = 0;
  const add = (amount: number, currency: string | undefined, category: string, plannedItem: boolean) => {
    if (!amount) return;
    const v = inTripCurrency(amount, currency, t);
    if (v === null) {
      unconverted[currency!] = (unconverted[currency!] ?? 0) + amount;
      return;
    }
    if (plannedItem) planned += v; else extra += v;
    byCategory[category] = (byCategory[category] ?? 0) + v;
  };
  t.days.forEach((d) => d.stops.forEach((s) => add(s.cost, s.currency, s.category, true)));
  t.expenses.forEach((e) => add(e.amount, e.currency, e.category, false));
  const foreign = new Set<string>();
  t.days.forEach((d) => d.stops.forEach((s) => { if (s.cost && s.currency && s.currency !== t.currency) foreign.add(s.currency); }));
  t.expenses.forEach((e) => { if (e.currency && e.currency !== t.currency) foreign.add(e.currency); });
  return { total: planned + extra, byCategory, planned, extra, unconverted, foreign: [...foreign] };
}

/** Stops on a day that overlap the previous one. Stops without a start time are never compared. Used to warn, never to block. */
export function overlaps(stops: { id: string; start?: number; durationMin: number }[]): Set<string> {
  const timed = stops.filter((s): s is { id: string; start: number; durationMin: number } => s.start !== undefined);
  const sorted = [...timed].sort((a, b) => a.start - b.start);
  const bad = new Set<string>();
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i].start < sorted[i - 1].start + sorted[i - 1].durationMin) bad.add(sorted[i].id);
  }
  return bad;
}

/**
 * Keeps a day in time order without losing the place of untimed items: a timed stop leads a group, and the
 * untimed stops after it (a taxi ride, a note) travel with it.
 */
export function orderStops(stops: Stop[]): Stop[] {
  let lead = { key: -1, items: [] as Stop[] };
  const groups = [lead];
  for (const s of stops) {
    if (s.start === undefined) lead.items.push(s);
    else {
      lead = { key: s.start, items: [s] };
      groups.push(lead);
    }
  }
  return groups.sort((a, b) => a.key - b.key).flatMap((g) => g.items);
}

export interface FlightLeg { stop: Stop; dayIndex: number }
export interface Journey { from: string; to: string; legs: FlightLeg[]; layovers: (number | undefined)[]; ticket?: string }

/** Flights in trip order, grouped into journeys: a leg marked as a connection continues the one before it. */
export function journeys(trip: Trip): Journey[] {
  const legs: FlightLeg[] = [];
  trip.days.forEach((d, dayIndex) => d.stops.forEach((s) => { if (s.kind === 'flight' && s.flight) legs.push({ stop: s, dayIndex }); }));
  const out: Journey[] = [];
  legs.forEach((leg, i) => {
    const f = leg.stop.flight!;
    const prev = legs[i - 1];
    if (f.connection && prev && out.length) {
      const j = out[out.length - 1];
      const pf = prev.stop.flight!;
      const sameDay = prev.dayIndex === leg.dayIndex && !pf.nextDay;
      j.layovers.push(sameDay && pf.arrives !== undefined && f.departs !== undefined && f.departs >= pf.arrives ? f.departs - pf.arrives : undefined);
      j.legs.push(leg);
      j.to = f.to;
    } else {
      out.push({ from: f.from, to: f.to, legs: [leg], layovers: [], ticket: f.ticket });
    }
  });
  return out;
}

/** Pinned stops of a day, in order: the catalog place's pin, or the stop's own. */
export function dayPins(stops: Stop[], places: Record<string, Place>): { lat: number; lng: number }[] {
  return stops
    .map((s) => s.pin ?? (s.placeId ? places[s.placeId] : undefined))
    .filter((p): p is { lat: number; lng: number } => !!p && typeof p.lat === 'number' && typeof p.lng === 'number');
}

/** The signed-in traveller's own review of a place, if any. */
export const myReview = (placeId: string, posts: Post[]): Post | undefined =>
  posts.find((p) => p.mine && p.type === 'review' && p.placeId === placeId);

export interface Ticket { id: string; journeys: Journey[]; carrier?: Stop; price: number; currency?: string }

/** Journeys grouped by the ticket they were bought on. A flight without a ticket is its own group. */
export function tickets(trip: Trip): Ticket[] {
  const out: Ticket[] = [];
  for (const j of journeys(trip)) {
    const id = j.ticket;
    const hit = id ? out.find((t) => t.id === id) : undefined;
    if (hit) hit.journeys.push(j);
    else out.push({ id: id ?? `solo-${out.length}`, journeys: [j], price: 0 });
  }
  for (const t of out) {
    const legs = t.journeys.flatMap((j) => j.legs.map((l) => l.stop));
    t.carrier = legs.find((s) => s.cost > 0);
    t.price = t.carrier?.cost ?? 0;
    t.currency = t.carrier?.currency;
  }
  return out;
}

/** If the stops being removed carried a ticket's price, hand it to a leg that stays, so the money never vanishes. */
export function moveTicketCost(trip: Trip, removed: Stop[]): Trip {
  let days = trip.days;
  for (const r of removed) {
    const tid = r.flight?.ticket;
    if (!tid || !(r.cost > 0)) continue;
    const gone = new Set(removed.map((x) => x.id));
    let target: string | undefined;
    for (const d of days) for (const s of d.stops) if (!target && !gone.has(s.id) && s.flight?.ticket === tid) target = s.id;
    if (!target) continue;
    days = days.map((d) => ({ ...d, stops: d.stops.map((s) => (s.id === target ? { ...s, cost: r.cost, currency: r.currency } : s)) }));
  }
  return { ...trip, days };
}
