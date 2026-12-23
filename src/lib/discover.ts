import type { Place } from '@/data/types';
import { categoryOfKinds, OSM_SELECTORS } from '@/lib/kinds';
import { distanceKm } from '@/lib/format';
import { norm, parseQuery } from '@/lib/search';
import { hasGoogle, searchGoogle } from '@/lib/places';

/**
 * "Search the whole map". The catalog answers instantly; this layer reaches beyond it:
 *   - with a Google Places key: Google text search (the same thing you get typing into Google Maps)
 *   - without one: OpenStreetMap, using Nominatim to find the area and Overpass to list every
 *     named castle / lake / waterfall / ... inside it.
 * Everything is best effort. If the network or a service is down the caller just gets [].
 */

const NOMINATIM = 'https://nominatim.openstreetmap.org';
const OVERPASS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];

async function getJSON(url: string, signal?: AbortSignal, init?: RequestInit) {
  const res = await fetch(url, { signal, headers: { Accept: 'application/json' }, ...init });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}

const cache = new Map<string, Place[]>();

interface NomHit {
  osm_type?: string; osm_id?: number; lat: string; lon: string; name?: string; display_name: string;
  category?: string; type?: string; addresstype?: string; boundingbox?: string[];
  address?: Record<string, string>; extratags?: Record<string, string>;
}

function isoOf(addr: Record<string, string> = {}): string | undefined {
  const sub = addr['ISO3166-2-lvl4'];
  if (addr.country_code === 'gb' && sub && /^GB-(ENG|SCT|WLS|NIR)$/.test(sub)) return sub;
  return addr.country_code?.toUpperCase();
}

const KIND_OF_OSM: [RegExp, string][] = [
  [/castle|fort/, 'castle'], [/waterfall/, 'waterfall'], [/lake|water|reservoir/, 'lake'], [/peak|volcano/, 'mountain'],
  [/beach/, 'beach'], [/museum/, 'museum'], [/viewpoint/, 'viewpoint'], [/park|garden|nature_reserve/, 'park'], [/glacier/, 'glacier'],
  [/cave/, 'cave'], [/ruins|archaeological/, 'ruins'], [/church|cathedral|place_of_worship/, 'church'], [/island/, 'island'],
  [/restaurant/, 'restaurant'], [/cafe/, 'cafe'], [/hotel|resort/, 'hotel'], [/city/, 'city'], [/town/, 'town'], [/village/, 'village'],
  [/attraction/, 'landmark'],
];
const kindOfOsm = (cls = '', type = '', fallback?: string) => {
  const s = `${cls} ${type}`;
  return KIND_OF_OSM.find(([re]) => re.test(s))?.[1] ?? fallback ?? 'landmark';
};

function fromNominatim(h: NomHit, fallbackKind?: string): Place | null {
  const name = h.extratags?.['name:en'] || h.name || h.display_name.split(',')[0];
  if (!name || !h.osm_id) return null;
  const a = h.address ?? {};
  const kind = kindOfOsm(h.category, h.type, fallbackKind);
  const kinds = [kind];
  return {
    id: `osm-${h.osm_type?.[0] ?? 'n'}${h.osm_id}`,
    name, city: a.city || a.town || a.village || a.county || '', country: a.country ?? '', iso: isoOf(a),
    region: [a.county || a.state_district, a.state].filter(Boolean).join(', ') || undefined, state: a.state,
    lat: Number(h.lat), lng: Number(h.lon), kinds, category: categoryOfKinds(kinds), blurb: '', typicalMinutes: 90,
    bestMonths: [], tags: kinds, source: 'osm', osm: `${h.osm_type}/${h.osm_id}`, wikipedia: h.extratags?.wikipedia,
  };
}

interface OverpassEl { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> }

function fromOverpass(el: OverpassEl, kind: string, iso?: string, country?: string): Place | null {
  const t = el.tags ?? {};
  const name = t['name:en'] || t.name;
  const lat = el.lat ?? el.center?.lat, lng = el.lon ?? el.center?.lon;
  if (!name || lat === undefined || lng === undefined) return null;
  const kinds = [kind];
  return {
    id: `osm-${el.type[0]}${el.id}`, name, city: t['addr:city'] ?? '', country: country ?? '', iso,
    lat, lng, kinds, category: categoryOfKinds(kinds), blurb: t.description ?? '', typicalMinutes: 90, bestMonths: [], tags: kinds,
    source: 'osm', osm: `${el.type}/${el.id}`, wikipedia: t.wikipedia,
  };
}

async function overpass(query: string, signal?: AbortSignal): Promise<OverpassEl[]> {
  for (const base of OVERPASS) {
    try {
      const j = await getJSON(base, signal, {
        method: 'POST', body: `data=${encodeURIComponent(query)}`, headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      });
      if (j?.elements) return j.elements as OverpassEl[];
    } catch (e: any) {
      if (e?.name === 'AbortError') throw e;
    }
  }
  return [];
}

const words = (s: string) => norm(s).split(' ').filter((w) => w.length > 2);

/**
 * The same thing under two names: "Jantar Mantar Astronomical Observatory, Delhi" from the map is the catalog's "Jantar Mantar,
 * New Delhi". Close together and most of the shorter name is in the longer one. Two different places on one square that
 * merely share a word ("Hotel Plaza Mayor", "Cafe Plaza Mayor") stay apart, and so do same-named places in other cities.
 */
function sameThing(p: Place, q: Place): boolean {
  const near = distanceKm(p, q);
  const n = norm(p.name), qn = norm(q.name);
  if (qn === n && near < 25) return true;
  if (near < 0.15 && (qn.includes(n) || n.includes(qn))) return true;
  if (near < 0.3) {
    const a = new Set(words(p.name)), b = new Set(words(q.name));
    const shared = [...a].filter((w) => b.has(w)).length;
    return shared >= 2 && shared >= 0.75 * Math.min(a.size, b.size);
  }
  return false;
}

/** Drops what is already known: the same thing nearby, even when it is named a little differently. */
export function dedupe(found: Place[], have: Place[]): Place[] {
  const out: Place[] = [];
  const all = [...have];
  for (const p of found) {
    if (!all.some((q) => sameThing(p, q))) { out.push(p); all.push(p); }
  }
  return out;
}

export async function discover(query: string, local: Place[], signal?: AbortSignal): Promise<Place[]> {
  const q = query.trim();
  if (q.length < 3) return [];
  const key = norm(q);
  const hit = cache.get(key);
  if (hit) return dedupe(hit, local);

  let found: Place[] = [];
  try {
    if (hasGoogle) {
      found = await searchGoogle(q, signal);
    } else {
      const parsed = parseQuery(q, local);
      const areaText = parsed.whereLabels.join(' ');
      const kind = parsed.kinds.find((k) => OSM_SELECTORS[k]);

      if (kind && areaText) {
        // "castles in scotland": find the area, then ask OSM for every named castle inside it.
        const area: NomHit[] = await getJSON(`${NOMINATIM}/search?q=${encodeURIComponent(areaText)}&format=jsonv2&limit=1&addressdetails=1&accept-language=en`, signal);
        const bb = area[0]?.boundingbox?.map(Number);
        if (bb) {
          const [south, north, west, east] = bb;
          const box = `${south},${west},${north},${east}`;
          const selectors = OSM_SELECTORS[kind].map((s) => `nwr${s}["name"](${box});`).join('');
          const els = await overpass(`[out:json][timeout:25];(${selectors});out center 60;`, signal);
          const iso = isoOf(area[0].address);
          found = els.map((e) => fromOverpass(e, kind, iso, area[0].address?.country)).filter((p): p is Place => !!p);
        }
      }
      if (found.length === 0) {
        const hits: NomHit[] = await getJSON(`${NOMINATIM}/search?q=${encodeURIComponent(q)}&format=jsonv2&limit=15&addressdetails=1&extratags=1&accept-language=en`, signal);
        found = hits.map((h) => fromNominatim(h, kind)).filter((p): p is Place => !!p);
      }
    }
  } catch (e: any) {
    if (e?.name === 'AbortError') throw e;
    return [];
  }
  cache.set(key, found);
  return dedupe(found, local);
}

/** Fills in a description and photo from Wikipedia for places that came from the map and have none. */
export async function enrich(p: Place, signal?: AbortSignal): Promise<Partial<Place> | null> {
  const title = p.wikipedia?.replace(/^en:/, '') ?? undefined;
  if (!title || p.blurb) return null;
  try {
    const j = await getJSON(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}`, signal);
    const thumb: string | undefined = j?.thumbnail?.source?.replace(/\/\d+px-/, '/960px-');
    const text: string = (j?.extract ?? '').trim();
    return {
      blurb: text.length > 320 ? text.slice(0, 317).replace(/\s+\S*$/, '') + '…' : text,
      photoUrl: thumb ?? p.photoUrl, photos: thumb ? [thumb] : p.photos, photoCredit: thumb ? 'Wikimedia Commons' : p.photoCredit,
      sourceUrl: j?.content_urls?.desktop?.page,
    };
  } catch {
    return null;
  }
}

/** A town, city or area found by name, to look at on the map. */
export interface Spot { name: string; detail: string; lat: number; lng: number }

/**
 * Finds where a typed city or place is, so the map can open there without the phone's location. It asks OpenStreetMap's
 * Nominatim and keeps what it needs: a short name, a line saying where it is, and the point. Returns [] when offline.
 */
export async function findSpot(query: string, signal?: AbortSignal): Promise<Spot[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  try {
    const hits: NomHit[] = await getJSON(`${NOMINATIM}/search?q=${encodeURIComponent(q)}&format=jsonv2&limit=6&addressdetails=1&accept-language=en`, signal);
    const seen = new Set<string>();
    return hits.flatMap((h) => {
      const a = h.address ?? {};
      const name = h.name || h.display_name.split(',')[0];
      const detail = [a.city || a.town || a.village || a.county, a.state, a.country].filter((x) => x && x !== name).join(', ');
      const key = `${name}|${detail}`;
      const lat = Number(h.lat), lng = Number(h.lon);
      if (!name || !Number.isFinite(lat) || !Number.isFinite(lng) || seen.has(key)) return [];
      seen.add(key);
      return [{ name, detail, lat, lng }];
    });
  } catch (e: any) {
    if (e?.name === 'AbortError') throw e;
    return [];
  }
}
