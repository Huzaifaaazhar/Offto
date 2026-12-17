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

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
const squash = (s: string) => norm(s).replace(/[^a-z0-9]+/g, ' ').trim();

interface Alias { text: string; words: number; weak: boolean }
const aliasCache = new WeakMap<Place, Alias[]>();

/**
 * The ways people actually write a place in a caption: the full catalog name is long
 * ("Seven Sisters Cliffs, near Seaford and Eastbourne"), so we also try the part before a
 * comma or dash and anything in brackets. One short word (Vail, Wells) counts as weak and is
 * only accepted when it is capitalised in the caption.
 */
export function aliasesOf(p: Place): Alias[] {
  const hit = aliasCache.get(p);
  if (hit) return hit;
  // The name, its first segment ("Chillingham Castle" from "Chillingham Castle, near Alnwick"),
  // and anything in brackets. Later segments are places around it (a town, a county), not its name.
  const first = p.name.split(/\s+[—–-]\s+|,\s*|\s*\(/)[0];
  const raw = [p.name, first, ...(p.name.match(/\(([^)]+)\)/g) ?? []).map((s) => s.slice(1, -1))];
  const seen = new Set<string>();
  const out: Alias[] = [];
  for (const r of raw) {
    const text = squash(r);
    const words = text ? text.split(' ').length : 0;
    if (text.length < 4 || seen.has(text)) continue;
    seen.add(text);
    out.push({ text, words, weak: words === 1 && text.length < 6 });
  }
  aliasCache.set(p, out);
  return out;
}

/**
 * Looks through a pasted reel caption for places we already know, best match first.
 * It reads the words only; it never looks at the video. A place the app does not have will not show up.
 */
export function suggestFromCaption(caption: string, places: Place[], limit = 3): Place[] {
  if (caption.trim().length < 3) return [];
  const text = ` ${squash(caption)} `;
  const hashtags = new Set((caption.match(/#[\p{L}\p{N}_]+/gu) ?? []).map((h) => squash(h.slice(1)).replace(/ /g, '')));
  const scored: { p: Place; score: number }[] = [];
  for (const p of places) {
    let best = 0;
    for (const a of aliasesOf(p)) {
      let s = 0;
      if (text.includes(` ${a.text} `)) {
        if (a.weak) {
          // a short single word (Vail, Wells) is only trusted when written as a proper noun
          const cap = a.text.charAt(0).toUpperCase() + a.text.slice(1);
          if (!new RegExp(`\\b(?:${cap}|${a.text.toUpperCase()})\\b`).test(fold(caption))) continue;
        }
        s = a.words * 10 + a.text.length - (a.weak ? 8 : 0);
      } else if (a.words > 1 && hashtags.has(a.text.replace(/ /g, ''))) s = a.words * 8 + a.text.length;
      best = Math.max(best, s);
    }
    if (best <= 0) continue;
    if (p.city && text.includes(` ${squash(p.city)} `)) best += 4;
    if (p.country && text.includes(` ${squash(p.country)} `)) best += 2;
    scored.push({ p, score: best });
  }
  return scored.sort((x, y) => y.score - x.score || x.p.name.localeCompare(y.p.name)).slice(0, limit).map((x) => x.p);
}

/** Opens the exact pin in Google Maps (app on phones, browser elsewhere). Needs no API key. */
export const googleMapsUrl = (p: Pick<Place, 'lat' | 'lng' | 'name'>) =>
  `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`;
export const googleDirectionsUrl = (p: Pick<Place, 'lat' | 'lng'>) =>
  `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`;
