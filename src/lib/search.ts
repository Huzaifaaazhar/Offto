import type { Place } from '@/data/types';
import { KINDS, KIND_BY_KEY } from '@/lib/kinds';
import { GAZETTEER, type Hub } from '@/lib/gazetteer';
import { distanceKm } from '@/lib/format';

/**
 * Natural-language place search.
 *
 *   "castles in scotland"      -> kind=castle, where=Scotland
 *   "lakes in skardu"          -> kind=lake, where=Skardu (hub: everything within its radius)
 *   "waterfalls iceland"       -> kind=waterfall, where=Iceland
 *   "tallinn old town"         -> kind=old town, where=Tallinn
 *   "olde hansa"               -> free text, matches names / aliases
 *
 * The query is split into three parts: kinds (what), locations (where) and leftover words
 * (free text). Each part is resolved against the catalog on its own, so people can type
 * them in any order and with typos.
 */

export const norm = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ø/g, 'o').replace(/æ/g, 'ae').replace(/ß/g, 'ss')
    .replace(/[’'`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

const STOP = new Set([
  'in', 'near', 'nearby', 'at', 'around', 'the', 'of', 'best', 'top', 'all', 'famous', 'popular', 'beautiful', 'places', 'place',
  'to', 'visit', 'things', 'thing', 'do', 'see', 'show', 'me', 'find', 'any', 'some', 'good', 'great', 'amazing', 'from', 'and',
  'a', 'an', 'for', 'with', 'within', 'around', 'close', 'by', 'what', 'where', 'is', 'are', 'there', 'tourist', 'spots', 'spot',
]);

/** Country words people type that differ from the name in the catalog. Value = ISO codes. */
const COUNTRY_ALIASES: Record<string, string[]> = {
  uk: ['GB-ENG', 'GB-SCT', 'GB-NIR', 'GB-WLS'], 'united kingdom': ['GB-ENG', 'GB-SCT', 'GB-NIR', 'GB-WLS'],
  britain: ['GB-ENG', 'GB-SCT', 'GB-NIR', 'GB-WLS'], 'great britain': ['GB-ENG', 'GB-SCT', 'GB-WLS'],
  usa: ['US'], us: ['US'], america: ['US'], 'united states': ['US'], 'united states of america': ['US'],
  uae: ['AE'], emirates: ['AE'], 'united arab emirates': ['AE'],
  holland: ['NL'], 'the netherlands': ['NL'], turkey: ['TR'], turkiye: ['TR'],
  bosnia: ['BA'], faroe: ['FO'], faroes: ['FO'], czechia: ['CZ'], 'czech republic': ['CZ'],
  england: ['GB-ENG'], scotland: ['GB-SCT'], 'northern ireland': ['GB-NIR'], wales: ['GB-WLS'],
  'ireland': ['IE'], 'republic of ireland': ['IE'], 'new zealand': ['NZ'], nz: ['NZ'], 'cook islands': ['CK'],
};

export interface Interpretation {
  kinds: string[];
  /** Human readable location labels that were understood, e.g. "Scotland", "Skardu". */
  where: string[];
  free: string;
}

export interface SearchResult {
  results: Place[];
  interpreted: Interpretation;
}

export interface SearchFilters {
  iso?: string[];
  region?: string;
  kinds?: string[];
}

interface LocationIndex {
  /** normalized phrase -> predicate keys */
  byPhrase: Map<string, { label: string; iso?: string[]; field?: 'region' | 'city' | 'district' | 'state'; value?: string }>;
  countryName: Record<string, string>;
}

const indexCache = new WeakMap<Place[], LocationIndex>();

function splitParts(s?: string): string[] {
  if (!s) return [];
  return s.split(/[,;/]/).map((x) => x.trim()).filter(Boolean);
}

const stripSuffix = (s: string) =>
  s.replace(/\b(district|county|province|region|department|state|prefecture|municipality|governorate|island|islands)\b/gi, ' ').replace(/\s+/g, ' ').trim();

function buildIndex(places: Place[]): LocationIndex {
  const cached = indexCache.get(places);
  if (cached) return cached;
  const byPhrase: LocationIndex['byPhrase'] = new Map();
  const countryName: Record<string, string> = {};
  const add = (phrase: string, entry: LocationIndex['byPhrase'] extends Map<string, infer V> ? V : never) => {
    const k = norm(phrase);
    if (k.length < 3 || byPhrase.has(k)) return;
    byPhrase.set(k, entry);
  };

  for (const p of places) {
    if (p.iso && p.country) countryName[p.iso] = p.country;
  }
  for (const [iso, name] of Object.entries(countryName)) add(name, { label: name, iso: [iso] });
  for (const [alias, isos] of Object.entries(COUNTRY_ALIASES)) {
    const present = isos.filter((i) => countryName[i]);
    if (present.length) add(alias, { label: present.length === 1 ? countryName[present[0]] : alias.toUpperCase(), iso: present });
  }
  for (const p of places) {
    for (const part of splitParts(p.region)) {
      const clean = stripSuffix(part);
      if (clean) add(clean, { label: clean, field: 'region', value: part });
      add(part, { label: part, field: 'region', value: part });
    }
    if (p.city) add(p.city, { label: p.city, field: 'city', value: p.city });
    if (p.district) add(stripSuffix(p.district), { label: stripSuffix(p.district), field: 'district', value: p.district });
    if (p.state) add(stripSuffix(p.state), { label: stripSuffix(p.state), field: 'state', value: p.state });
  }
  const idx = { byPhrase, countryName };
  indexCache.set(places, idx);
  return idx;
}

const hubIndex: Map<string, Hub> = (() => {
  const m = new Map<string, Hub>();
  for (const h of GAZETTEER) {
    m.set(norm(h.name), h);
    for (const a of h.aliases) m.set(norm(a), h);
  }
  return m;
})();

// kind word -> kind key, longest phrases first
const kindWords: { words: string[]; key: string }[] = KINDS.flatMap((k) =>
  k.words.map((w) => ({ words: norm(w).split(' '), key: k.key })),
).sort((a, b) => b.words.length - a.words.length);

const kindPhrases = new Set(kindWords.map((k) => k.words.join(' ')));
const singleKindWords = kindWords.filter((k) => k.words.length === 1);

function matchPhrase(tokens: string[], at: number, phrase: string[]) {
  for (let i = 0; i < phrase.length; i++) if (tokens[at + i] !== phrase[i]) return false;
  return true;
}

/** Edit distance with an early exit; used for typo tolerance on names (max 2). */
function within(a: string, b: string, max: number): boolean {
  if (Math.abs(a.length - b.length) > max) return false;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let last = i - 1;
    prev[0] = i;
    let rowMin = prev[0];
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, last + (a[i - 1] === b[j - 1] ? 0 : 1));
      last = tmp;
      if (prev[j] < rowMin) rowMin = prev[j];
    }
    if (rowMin > max) return false;
  }
  return prev[b.length] <= max;
}

const haystack = new WeakMap<Place, { name: string; alias: string; where: string; all: string; words: string[] }>();
function hay(p: Place) {
  let h = haystack.get(p);
  if (!h) {
    const name = norm(p.name);
    const alias = norm((p.aliases ?? []).join(' '));
    const where = norm([p.city, p.district, p.region, p.state, p.country].filter(Boolean).join(' '));
    const all = `${name} ${alias} ${where} ${norm((p.kinds ?? []).join(' '))} ${norm(p.tags.join(' '))}`;
    h = { name, alias, where, all, words: all.split(' ') };
    haystack.set(p, h);
  }
  return h;
}

export function parseQuery(query: string, places: Place[]): {
  kinds: string[];
  iso: string[];
  fields: { field: 'region' | 'city' | 'district' | 'state'; value: string }[];
  hubs: Hub[];
  whereLabels: string[];
  free: string[];
} {
  const idx = buildIndex(places);
  const tokens = norm(query).split(' ').filter(Boolean);
  const used = new Array(tokens.length).fill(false);
  const kinds: string[] = [];
  const iso: string[] = [];
  const fields: { field: 'region' | 'city' | 'district' | 'state'; value: string }[] = [];
  const hubs: Hub[] = [];
  const whereLabels: string[] = [];

  // 1) locations, longest n-gram first so "isle of skye" wins over "isle"
  for (let n = Math.min(5, tokens.length); n >= 1; n--) {
    for (let i = 0; i + n <= tokens.length; i++) {
      if (used.slice(i, i + n).some(Boolean)) continue;
      const phrase = tokens.slice(i, i + n).join(' ');
      if (n === 1 && (STOP.has(phrase) || phrase.length < 3)) continue;
      const entry = idx.byPhrase.get(phrase);
      const hub = hubIndex.get(phrase);
      // A phrase that is a kind word ("park", "old town", "national park") is a kind first, not a place.
      if (!hub && !entry?.iso && kindPhrases.has(phrase)) continue;
      if (!entry && !hub) continue;
      if (entry?.iso) iso.push(...entry.iso);
      else if (entry?.field && entry.value) fields.push({ field: entry.field, value: entry.value });
      if (hub && !entry?.iso) hubs.push(hub);
      whereLabels.push(entry?.label ?? hub!.name);
      for (let k = i; k < i + n; k++) used[k] = true;
    }
  }

  // 2) kinds, longest phrase first, only over tokens not already used as a location
  for (let i = 0; i < tokens.length; i++) {
    if (used[i]) continue;
    for (const kw of kindWords) {
      if (i + kw.words.length > tokens.length) continue;
      if (used.slice(i, i + kw.words.length).some(Boolean)) continue;
      if (matchPhrase(tokens, i, kw.words)) {
        if (!kinds.includes(kw.key)) kinds.push(kw.key);
        for (let k = i; k < i + kw.words.length; k++) used[k] = true;
        break;
      }
    }
  }

  // Typos in kind words ("castels", "watefalls"): one edit away from a known word of 5+ letters.
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (used[i] || STOP.has(t) || t.length < 5) continue;
    const near = singleKindWords.find((k) => k.words[0].length >= 5 && within(t, k.words[0], t.length >= 7 ? 2 : 1));
    if (near) {
      if (!kinds.includes(near.key)) kinds.push(near.key);
      used[i] = true;
    }
  }

  const free = tokens.filter((t, i) => !used[i] && !STOP.has(t));
  return { kinds, iso: [...new Set(iso)], fields, hubs, whereLabels: [...new Set(whereLabels)], free };
}

function matchesField(p: Place, f: { field: 'region' | 'city' | 'district' | 'state'; value: string }) {
  const v = p[f.field];
  if (!v) return false;
  if (f.field === 'region') return splitParts(v).some((x) => x === f.value) || v.includes(f.value);
  // The same district is written both ways ("Jaipur" and "Jaipur district"), so compare without the generic word.
  if (f.field === 'district' || f.field === 'state') return v === f.value || stripSuffix(v).toLowerCase() === stripSuffix(f.value).toLowerCase();
  return v === f.value;
}

export function searchPlaces(query: string, places: Place[], filters: SearchFilters = {}, limit = 400): SearchResult {
  const q = parseQuery(query, places);
  const kinds = [...new Set([...(filters.kinds ?? []), ...q.kinds])];
  const hasWhere = q.iso.length > 0 || q.fields.length > 0 || q.hubs.length > 0;

  const scored: { p: Place; score: number; dist: number }[] = [];
  for (const p of places) {
    if (filters.iso?.length && !(p.iso && filters.iso.includes(p.iso))) continue;
    if (filters.region && !matchesField(p, { field: 'region', value: filters.region })) continue;
    if (filters.kinds?.length && !filters.kinds.some((k) => p.kinds?.includes(k) || p.category === k)) continue;

    let score = 0;
    let dist = Infinity;

    if (q.kinds.length) {
      // every parsed kind must match ("lakes and waterfalls" -> either)
      const ok = q.kinds.some((k) => p.kinds?.includes(k));
      if (!ok) continue;
      score += 10;
    }

    if (hasWhere) {
      let matched = false;
      if (q.iso.length && p.iso && q.iso.includes(p.iso)) { matched = true; score += 8; }
      for (const f of q.fields) if (matchesField(p, f)) { matched = true; score += 8; }
      for (const h of q.hubs) {
        const d = distanceKm(p, h);
        if (d <= h.radiusKm) { matched = true; score += 6 + (1 - d / h.radiusKm) * 4; dist = Math.min(dist, d); }
      }
      if (!matched) continue;
    }

    if (q.free.length) {
      const h = hay(p);
      let freeScore = 0;
      for (const w of q.free) {
        if (h.name.includes(w)) freeScore += h.name.startsWith(w) ? 6 : 4;
        else if (h.alias.includes(w)) freeScore += 4;
        else if (h.where.includes(w)) freeScore += 3;
        else if (h.all.includes(w)) freeScore += 1;
        else if (w.length >= 5 && h.words.some((x) => x.length >= 4 && within(w, x, w.length >= 8 ? 2 : 1))) freeScore += 2;
        else { freeScore = -1; break; }
      }
      if (freeScore < 0) continue;
      score += freeScore;
    }

    if (!q.kinds.length && !hasWhere && !q.free.length && !filters.iso?.length && !filters.region && !filters.kinds?.length) continue;
    // Places with a photo and description rank a little higher: they make better result rows.
    if (p.photoUrl) score += 0.3;
    if (p.blurb) score += 0.2;
    scored.push({ p, score, dist });
  }

  scored.sort((a, b) => b.score - a.score || a.dist - b.dist || a.p.name.localeCompare(b.p.name));
  return {
    results: scored.slice(0, limit).map((s) => s.p),
    interpreted: {
      kinds,
      where: q.whereLabels,
      free: q.free.join(' '),
    },
  };
}

/** Counts of kinds / countries for the filter sheet. Cached per places array. */
export interface Facets {
  countries: { iso: string; name: string; count: number }[];
  kinds: { key: string; count: number }[];
  regionsByIso: Record<string, { name: string; count: number }[]>;
}
const facetCache = new WeakMap<Place[], Facets>();
export function buildFacets(places: Place[]): Facets {
  const hit = facetCache.get(places);
  if (hit) return hit;
  const c = new Map<string, { name: string; count: number }>();
  const k = new Map<string, number>();
  const r = new Map<string, Map<string, number>>();
  for (const p of places) {
    if (p.iso) {
      const cur = c.get(p.iso) ?? { name: p.country, count: 0 };
      cur.count++;
      c.set(p.iso, cur);
      if (p.region) {
        const m = r.get(p.iso) ?? new Map<string, number>();
        m.set(p.region, (m.get(p.region) ?? 0) + 1);
        r.set(p.iso, m);
      }
    }
    for (const kind of p.kinds ?? []) k.set(kind, (k.get(kind) ?? 0) + 1);
  }
  const out: Facets = {
    countries: [...c.entries()].map(([iso, v]) => ({ iso, ...v })).sort((a, b) => a.name.localeCompare(b.name)),
    kinds: KINDS.map((x) => ({ key: x.key, count: k.get(x.key) ?? 0 })).filter((x) => x.count > 0).sort((a, b) => b.count - a.count),
    regionsByIso: Object.fromEntries(
      [...r.entries()].map(([iso, m]) => [iso, [...m.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count)]),
    ),
  };
  facetCache.set(places, out);
  return out;
}

export const kindIcon = (key: string) => KIND_BY_KEY[key]?.icon ?? 'location-outline';
