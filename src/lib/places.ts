import type { Category, Place } from '@/data/types';
import { searchPlaces } from '@/lib/search';

/**
 * Google Places (New) integration. Set EXPO_PUBLIC_GOOGLE_PLACES_KEY to get live search, real
 * photos, ratings and opening hours. Without a key the app searches the places already in
 * the app (sample data + anything imported), so it is fully usable offline.
 */
const KEY = process.env.EXPO_PUBLIC_GOOGLE_PLACES_KEY;
export const hasGoogle = !!KEY;

const FIELDS = [
  'places.id', 'places.displayName', 'places.formattedAddress', 'places.location', 'places.rating',
  'places.userRatingCount', 'places.photos', 'places.types', 'places.priceLevel',
  'places.editorialSummary', 'places.regularOpeningHours.weekdayDescriptions',
].join(',');

const typeToCategory = (types: string[] = []): Category => {
  const has = (...k: string[]) => types.some((t) => k.includes(t));
  if (has('restaurant', 'cafe', 'bar', 'bakery', 'food')) return 'food';
  if (has('lodging', 'hotel', 'resort_hotel')) return 'stay';
  if (has('beach')) return 'beach';
  if (has('park', 'national_park', 'natural_feature', 'campground')) return 'nature';
  if (has('museum', 'art_gallery', 'place_of_worship', 'hindu_temple', 'church', 'mosque', 'synagogue', 'cultural_landmark')) return 'culture';
  if (has('amusement_park', 'tourist_attraction', 'adventure_sports_activity')) return 'adventure';
  return 'landmark';
};

const priceMap: Record<string, 0 | 1 | 2 | 3 | 4> = {
  PRICE_LEVEL_FREE: 0, PRICE_LEVEL_INEXPENSIVE: 1, PRICE_LEVEL_MODERATE: 2, PRICE_LEVEL_EXPENSIVE: 3, PRICE_LEVEL_VERY_EXPENSIVE: 4,
};

export const photoUrlFor = (photoName: string, maxWidthPx = 900) =>
  `https://places.googleapis.com/v1/${photoName}/media?maxWidthPx=${maxWidthPx}&key=${KEY}`;

export async function searchGoogle(query: string, signal?: AbortSignal): Promise<Place[]> {
  if (!KEY || query.trim().length < 2) return [];
  const res = await fetch('https://places.googleapis.com/v1/places:searchText', {
    method: 'POST', signal,
    headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': KEY, 'X-Goog-FieldMask': FIELDS },
    body: JSON.stringify({ textQuery: query, pageSize: 6 }),
  });
  if (!res.ok) throw new Error(`Places search failed (${res.status})`);
  const json = await res.json();
  return (json.places ?? []).map((g: any): Place => {
    const parts = String(g.formattedAddress ?? '').split(',').map((s: string) => s.trim());
    const photos: string[] = (g.photos ?? []).slice(0, 6).map((ph: any) => photoUrlFor(ph.name));
    return {
      id: `g-${g.id}`, googlePlaceId: g.id,
      name: g.displayName?.text ?? 'Place',
      city: parts.length > 2 ? parts[parts.length - 2] : parts[0] ?? '',
      country: parts[parts.length - 1] ?? '',
      address: g.formattedAddress,
      category: typeToCategory(g.types),
      lat: g.location?.latitude ?? 0, lng: g.location?.longitude ?? 0,
      blurb: g.editorialSummary?.text ?? '',
      photoUrl: photos[0], photos,
      googleRating: g.rating, googleRatingCount: g.userRatingCount,
      hours: g.regularOpeningHours?.weekdayDescriptions?.[0],
      priceLevel: g.priceLevel ? priceMap[g.priceLevel] : undefined,
      typicalMinutes: 120, bestMonths: [], tags: (g.types ?? []).slice(0, 3),
    };
  });
}

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** Instant, offline search over every place in the app. Understands "castles in scotland" style queries. */
export function searchLocal(query: string, places: Place[], limit = 6): Place[] {
  if (!query.trim()) return [];
  return searchPlaces(query, places, {}, limit).results;
}

/** Looks through a pasted reel caption for place names we already know. */
export function suggestFromCaption(caption: string, places: Place[], limit = 3): Place[] {
  const text = norm(caption);
  if (text.length < 3) return [];
  return places
    .filter((p) => text.includes(norm(p.name)) || (p.city && text.includes(norm(p.city))))
    .slice(0, limit);
}

/** Opens the exact pin in Google Maps (app on phones, browser elsewhere). Needs no API key. */
export const googleMapsUrl = (p: Pick<Place, 'lat' | 'lng' | 'name'>) =>
  `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`;
export const googleDirectionsUrl = (p: Pick<Place, 'lat' | 'lng'>) =>
  `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`;
