import crowd from '@/data/crowd.json';
import type { Mark } from '@/data/types';

/**
 * How many travellers have visited / wishlisted a place.
 *
 * There is no server yet, so the only real signal on a device is the owner's own mark. `crowd.json` holds
 * the counts of everyone else, keyed by place id, and is empty until a backend fills it. Nothing here
 * invents a number: with no crowd data a place shows 1 if you marked it and 0 if you did not.
 */
export interface PlaceCounts {
  visited: number;
  wishlisted: number;
}

type Crowd = Record<string, Partial<PlaceCounts> | undefined>;

export function placeCounts(placeId: string, mark?: Pick<Mark, 'visited' | 'wishlist'>, source: Crowd = crowd as Crowd): PlaceCounts {
  const others = source[placeId];
  return {
    visited: Math.max(0, others?.visited ?? 0) + (mark?.visited ? 1 : 0),
    wishlisted: Math.max(0, others?.wishlisted ?? 0) + (mark?.wishlist ? 1 : 0),
  };
}

/** 950 -> "950", 1,240 -> "1.2k", 12,000 -> "12k", 1,300,000 -> "1.3M". */
export function compactCount(n: number): string {
  if (n < 1000) return String(Math.max(0, Math.round(n)));
  const fmt = (v: number, s: string) => `${v >= 10 ? Math.round(v) : Math.round(v * 10) / 10}${s}`.replace('.0', '');
  return n < 1_000_000 ? fmt(n / 1000, 'k') : fmt(n / 1_000_000, 'M');
}
