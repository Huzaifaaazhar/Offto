import type { Place } from '@/data/types';
import { distanceKm } from '@/lib/format';

export type LatLng = { lat: number; lng: number };

/** The `n` places closest to `pos`, nearest first, each with its distance in km. */
export function nearestPlaces(places: Place[], pos: LatLng, n: number): { place: Place; km: number }[] {
  return places
    .map((place) => ({ place, km: distanceKm(pos, place) }))
    .sort((a, b) => a.km - b.km)
    .slice(0, n);
}

/**
 * How far to look around someone so the map never opens empty. It is the distance to the `want`-th nearest place, padded
 * a little, and kept between `min` and `max` km. In a city full of places that is a few km; far from anything it is wider.
 */
export function aroundRadiusKm(places: Place[], pos: LatLng, opts: { want?: number; min?: number; max?: number } = {}): number {
  const { want = 14, min = 15, max = 1500 } = opts;
  if (!places.length) return min;
  const near = nearestPlaces(places, pos, want);
  const edge = near[near.length - 1].km * 1.25;
  return Math.round(Math.min(max, Math.max(min, edge)));
}

/** Map bounds that show a circle of `radiusKm` around `pos`. */
export function boundsAround(pos: LatLng, radiusKm: number) {
  const dLat = radiusKm / 111;
  const dLng = radiusKm / (111 * Math.max(0.2, Math.cos((pos.lat * Math.PI) / 180)));
  return { minLat: pos.lat - dLat, maxLat: pos.lat + dLat, minLng: pos.lng - dLng, maxLng: pos.lng + dLng };
}

export type GateState = 'open' | 'ask' | 'asking' | 'settings';

/**
 * What the map page shows. The map is only drawn once the traveller has allowed location. Until then there is a page that
 * asks, and if they said no and the system will not ask again, it points them to Settings.
 */
export function gateFor(status: 'idle' | 'asking' | 'granted' | 'denied', canAskAgain: boolean): GateState {
  if (status === 'granted') return 'open';
  if (status === 'asking') return 'asking';
  if (status === 'denied' && !canAskAgain) return 'settings';
  return 'ask';
}

/** A short, readable distance for the "around you" line. */
export const fmtRadius = (km: number) => (km >= 100 ? `${Math.round(km / 10) * 10} km` : `${km} km`);
