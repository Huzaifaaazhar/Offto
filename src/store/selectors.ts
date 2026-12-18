import type { Split, Mark, Place, Post, Stop, Trip } from '@/data/types';
import { isRide, rideOf } from '@/lib/ride';
import { allStops, liveCost, plannedCostOf, tripProgress } from '@/lib/tripStatus';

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
  /** What the stops were planned to cost, skipped ones included, in the trip's currency. Compare with `planned`, which is what counts now. */
  plan: number;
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
  let plan = 0;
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
  t.days.forEach((d) => d.stops.forEach((s) => {
    add(liveCost(s), s.currency, s.category, true);
    const was = plannedCostOf(s);
    const v = was ? inTripCurrency(was, s.currency, t) : 0;
    if (v) plan += v;
  }));
  t.expenses.forEach((e) => add(e.amount, e.currency, e.category, false));
  const foreign = new Set<string>();
  t.days.forEach((d) => d.stops.forEach((s) => { if (liveCost(s) && s.currency && s.currency !== t.currency) foreign.add(s.currency); }));
  t.expenses.forEach((e) => { if (e.currency && e.currency !== t.currency) foreign.add(e.currency); });
  return { total: planned + extra, byCategory, planned, extra, plan, unconverted, foreign: [...foreign] };
}

/** Stops on a day that overlap the previous one. Stops without a start time are never compared. Used to warn, never to block. */
export function overlaps(stops: { id: string; start?: number; durationMin: number; kind?: string }[]): Set<string> {
  // A fuel stop happens during a road trip, so it is never a clash with the drive it belongs to.
  const timed = stops.filter((s): s is { id: string; start: number; durationMin: number; kind?: string } => s.start !== undefined && s.kind !== 'fuel');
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
export interface Journey { from: string; to: string; legs: FlightLeg[]; layovers: (number | undefined)[]; ticket?: string; mode: 'flight' | 'train' }

/** Flights and trains in trip order, grouped into journeys: a leg marked as a connection continues the one before it, if it is the same kind of vehicle. */
export function journeys(trip: Trip): Journey[] {
  const legs: FlightLeg[] = [];
  trip.days.forEach((d, dayIndex) => d.stops.forEach((s) => { if (isRide(s) && rideOf(s)) legs.push({ stop: s, dayIndex }); }));
  const out: Journey[] = [];
  legs.forEach((leg, i) => {
    const f = rideOf(leg.stop)!;
    const mode = leg.stop.kind === 'train' ? 'train' : 'flight';
    const prev = legs[i - 1];
    if (f.connection && prev && out.length && out[out.length - 1].mode === mode) {
      const j = out[out.length - 1];
      const pf = rideOf(prev.stop)!;
      const sameDay = prev.dayIndex === leg.dayIndex && !pf.nextDay;
      j.layovers.push(sameDay && pf.arrives !== undefined && f.departs !== undefined && f.departs >= pf.arrives ? f.departs - pf.arrives : undefined);
      j.legs.push(leg);
      j.to = f.to;
    } else {
      out.push({ from: f.from, to: f.to, legs: [leg], layovers: [], ticket: f.ticket, mode });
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
    const tid = rideOf(r)?.ticket;
    if (!tid || !(r.cost > 0)) continue;
    const gone = new Set(removed.map((x) => x.id));
    let target: string | undefined;
    for (const d of days) for (const s of d.stops) if (!target && !gone.has(s.id) && rideOf(s)?.ticket === tid) target = s.id;
    if (!target) continue;
    days = days.map((d) => ({ ...d, stops: d.stops.map((s) => (s.id === target ? { ...s, cost: r.cost, currency: r.currency, split: r.split } : s)) }));
  }
  return { ...trip, days };
}

/** The name that stands for the person holding the phone. */
export const ME = 'You';

export interface Transfer { from: string; to: string; amount: number }
export interface Settlement {
  /** Everyone on the trip, You first. */
  people: string[];
  /** What each person paid, and what each owes as their share, in the trip's currency. */
  paid: Record<string, number>;
  owes: Record<string, number>;
  /** Positive: is owed money. Negative: owes money. */
  net: Record<string, number>;
  /** The fewest payments that settle everyone up. */
  transfers: Transfer[];
  /** The shared money that was counted, in the trip's currency. */
  shared: number;
  /** Shared amounts in currencies with no typed rate: left out, like in the trip total. */
  unconverted: Record<string, number>;
}

const cents = (n: number) => Math.round(n * 100) / 100;

/**
 * Who owes whom, from the costs marked as shared. A shared cost is paid by one person and split evenly
 * between the people it names. Rates are the ones typed on the trip; a currency without a rate is listed, never guessed.
 */
export function settle(trip: Trip): Settlement {
  const people = [ME, ...(trip.people ?? []).filter((p) => p && p !== ME)];
  const known = new Set(people);
  const paid: Record<string, number> = {};
  const owes: Record<string, number> = {};
  const unconverted: Record<string, number> = {};
  let shared = 0;
  const add = (amount: number, currency: string | undefined, split: Split | undefined) => {
    if (!split || !(amount > 0)) return;
    const among = [...new Set(split.among)].filter((p) => known.has(p));
    if (!among.length) return;
    const payer = known.has(split.paidBy) ? split.paidBy : ME;
    const v = inTripCurrency(amount, currency, trip);
    if (v === null) {
      unconverted[currency!] = (unconverted[currency!] ?? 0) + amount;
      return;
    }
    shared += v;
    paid[payer] = (paid[payer] ?? 0) + v;
    for (const p of among) owes[p] = (owes[p] ?? 0) + v / among.length;
  };
  trip.days.forEach((d) => d.stops.forEach((s) => add(s.cost, s.currency, s.split)));
  trip.expenses.forEach((e) => add(e.amount, e.currency, e.split));

  const net: Record<string, number> = {};
  for (const p of people) net[p] = cents((paid[p] ?? 0) - (owes[p] ?? 0));
  // Greedy matching of the biggest debtor with the biggest creditor gives at most (people - 1) payments.
  const give = people.filter((p) => net[p] < -0.005).map((p) => ({ p, v: -net[p] })).sort((a, b) => b.v - a.v);
  const get = people.filter((p) => net[p] > 0.005).map((p) => ({ p, v: net[p] })).sort((a, b) => b.v - a.v);
  const transfers: Transfer[] = [];
  let i = 0;
  let j = 0;
  while (i < give.length && j < get.length) {
    const x = Math.min(give[i].v, get[j].v);
    if (x > 0.005) transfers.push({ from: give[i].p, to: get[j].p, amount: cents(x) });
    give[i].v -= x;
    get[j].v -= x;
    if (give[i].v < 0.005) i++;
    if (get[j].v < 0.005) j++;
  }
  return { people, paid: Object.fromEntries(Object.entries(paid).map(([k, v]) => [k, cents(v)])), owes: Object.fromEntries(Object.entries(owes).map(([k, v]) => [k, cents(v)])), net, transfers, shared: cents(shared), unconverted };
}

export interface TripSummary {
  done: number; skipped: number; todo: number; added: number; total: number;
  /** What was planned, what it came to, and the budget. */
  plan: number; actual: number; budget: number;
  /** Photos taken and places rated on the trip. */
  photos: number; rated: number;
}

/** The numbers behind "how did the trip go": ticked, skipped, added, and money planned against money spent. */
export function tripSummary(t: Trip): TripSummary {
  const sp = tripSpent(t);
  const stops = allStops(t);
  return {
    ...tripProgress(t), plan: sp.plan, actual: sp.total, budget: t.budget,
    photos: stops.reduce((n, s) => n + (s.photos?.length ?? 0), 0), rated: stops.filter((s) => s.rating).length,
  };
}
