import type { Mark, Place, Post, Trip } from '@/data/types';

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

export function tripSpent(t: Trip): { total: number; byCategory: Record<string, number>; planned: number; extra: number } {
  const byCategory: Record<string, number> = {};
  let planned = 0;
  t.days.forEach((d) =>
    d.stops.forEach((s) => {
      planned += s.cost;
      byCategory[s.category] = (byCategory[s.category] ?? 0) + s.cost;
    }),
  );
  let extra = 0;
  t.expenses.forEach((e) => {
    extra += e.amount;
    byCategory[e.category] = (byCategory[e.category] ?? 0) + e.amount;
  });
  return { total: planned + extra, byCategory, planned, extra };
}

/** Stops on a day that overlap the previous one. Used to warn, never to block. */
export function overlaps(stops: { id: string; start: number; durationMin: number }[]): Set<string> {
  const sorted = [...stops].sort((a, b) => a.start - b.start);
  const bad = new Set<string>();
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i].start < sorted[i - 1].start + sorted[i - 1].durationMin) bad.add(sorted[i].id);
  }
  return bad;
}

/** The signed-in traveller's own review of a place, if any. */
export const myReview = (placeId: string, posts: Post[]): Post | undefined =>
  posts.find((p) => p.mine && p.type === 'review' && p.placeId === placeId);
