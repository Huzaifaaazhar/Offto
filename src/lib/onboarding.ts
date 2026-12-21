import type { Place } from '@/data/types';
import type { IconName } from '@/components/ui';
import { searchPlaces } from '@/lib/search';
import type { SceneKind } from '@/components/graphics';

export type IntroStep = { icon: IconName; scene: SceneKind; title: string; body: string; items: { icon: IconName; label: string }[] };

/**
 * The first screens a new traveller sees: four short ones, then one that asks for their taste. They say plainly what you can do, not how
 * great it is. Every screen is skippable, and the last asks for nothing you have to give.
 */
export const INTRO: IntroStep[] = [
  {
    icon: 'compass-outline',
    scene: 'pin',
    title: 'Welcome to Offto',
    body: 'Turn the reels you save into places you actually go. Here is a quick look around.',
    items: [],
  },
  {
    icon: 'bookmark-outline',
    scene: 'reel',
    title: 'Save a reel, get a place',
    body: 'Tap the + button, paste a reel link and pick the place it shows. It lands on your wishlist and on the map. Mark it visited when you go.',
    items: [
      { icon: 'bookmark-outline', label: 'Wishlist' },
      { icon: 'checkmark-circle-outline', label: 'Visited' },
      { icon: 'star-outline', label: 'Rate and tips' },
    ],
  },
  {
    icon: 'navigate-outline',
    scene: 'nearby',
    title: 'See what is around you',
    body: 'The Explore map shows places and things to do near where you are. Pinch to zoom out and it shows more. It asks to use your location when you open it.',
    items: [
      { icon: 'navigate-outline', label: 'Near you' },
      { icon: 'search-outline', label: 'Search anywhere' },
      { icon: 'earth-outline', label: 'Zoom out for more' },
    ],
  },
  {
    icon: 'airplane-outline',
    scene: 'route',
    title: 'Plan the whole trip',
    body: 'Add flights, trains, road trips with pins, hotels and fares in any currency. Tick things off as you go, add your photos, and back it all up.',
    items: [
      { icon: 'airplane-outline', label: 'Flights and trains' },
      { icon: 'car-outline', label: 'Road trips and fuel' },
      { icon: 'wallet-outline', label: 'Any currency' },
    ],
  },
];

/** Total screens: the intro ones plus the taste screen. */
export const ONBOARDING_PAGES = INTRO.length + 1;

/** The kinds offered on the taste screen. Few on purpose (Hick's law); search reaches everything else. */
export const TASTE_KINDS = ['beach', 'mountain', 'castle', 'lake', 'island', 'waterfall', 'old town', 'desert'] as const;

/** Keeps a list varied: at most `perCountry` places from any one country, in the order given. */
export function diversify<T extends { iso?: string }>(items: T[], perCountry: number, n: number): T[] {
  const seen: Record<string, number> = {};
  const out: T[] = [];
  for (const it of items) {
    const k = it.iso ?? '?';
    if ((seen[k] ?? 0) >= perCountry) continue;
    seen[k] = (seen[k] ?? 0) + 1;
    out.push(it);
    if (out.length >= n) break;
  }
  return out;
}

/**
 * Places to offer on the taste screen. A search shows what it finds. Otherwise the picked kinds narrow it, and with nothing picked
 * it is a spread of the hand-picked places from different countries. Places with a photo come first, so every tile has a picture.
 */
export function tasteSuggestions(places: Place[], kinds: string[], query: string, n = 8): Place[] {
  const withPhoto = (p: Place) => (p.photoUrl ? 0 : 1);
  const rank = (list: Place[]) => [...list].sort((a, b) => withPhoto(a) - withPhoto(b) || (a.pool === 'world' ? 1 : 0) - (b.pool === 'world' ? 1 : 0));
  const q = query.trim();
  if (q) return rank(searchPlaces(q, places).results).slice(0, n);
  if (kinds.length) return diversify(rank(searchPlaces('', places, { kinds }).results), 2, n);
  return diversify(rank(places.filter((p) => p.pool !== 'world')), 1, n);
}
