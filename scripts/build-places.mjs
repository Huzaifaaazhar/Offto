#!/usr/bin/env node
/**
 * Builds src/data/catalog.json from scripts/source/places.txt.
 *
 * For every place we:
 *   1. geocode it with OpenStreetMap Nominatim (coordinates, address, OSM type, wikipedia/wikidata tags)
 *   2. look up the matching Wikipedia article for a description and a public (Wikimedia Commons) photo
 *   3. classify it into searchable kinds (castle, lake, waterfall, old town, ...)
 *
 * Results are cached in scripts/.cache so re-runs only fetch what is missing.
 * Usage: node scripts/build-places.mjs [--limit N]
 *
 * Network calls go through curl so the machine's proxy settings are honoured.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(here, 'source/places.txt');
const OUT = path.join(here, '../src/data/catalog.json');
const REPORT = path.join(here, 'out/report.json');
const CACHE_DIR = path.join(here, '.cache');
fs.mkdirSync(CACHE_DIR, { recursive: true });
fs.mkdirSync(path.dirname(REPORT), { recursive: true });
const UA = 'PlaceDataBuilder/1.0';
const limitArg = process.argv.indexOf('--limit');
const LIMIT = limitArg > -1 ? Number(process.argv[limitArg + 1]) : Infinity;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const slug = (s) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function curl(url, maxAttempts = 5) {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const r = spawnSync('curl', ['-s', '-m', '40', '-A', UA, '-w', '\n%{http_code}', url], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    const out = r.stdout ?? '';
    const i = out.lastIndexOf('\n');
    const code = Number(out.slice(i + 1));
    const body = out.slice(0, i);
    if (code === 200) return { code, body };
    if (code === 404) return { code, body: null };
    if (code === 429 || code === 0 || code >= 500) { spawnSync('sleep', [String(maxAttempts < 5 ? 4 : 3 + attempt * 3)]); continue; }
    return { code, body: null };
  }
  return { code: 429, body: null };
}

const cachePath = (k) => path.join(CACHE_DIR, slug(k).slice(0, 120) + '-' + Buffer.from(k).toString('base64url').slice(-12) + '.json');
async function cached(key, fn) {
  const p = cachePath(key);
  if (fs.existsSync(p)) return JSON.parse(fs.readFileSync(p, 'utf8'));
  const v = await fn();
  if (v === undefined) return null; // transient failure (rate limit): do not cache
  fs.writeFileSync(p, JSON.stringify(v ?? null));
  return v ?? null;
}

let lastNominatim = 0;
async function nominatim(q, cc) {
  return cached(`nom|${q}|${cc ?? ''}`, async () => {
    const wait = 1150 - (Date.now() - lastNominatim);
    if (wait > 0) await sleep(wait);
    lastNominatim = Date.now();
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}${cc ? `&countrycodes=${cc}` : ''}&format=jsonv2&addressdetails=1&extratags=1&limit=5&accept-language=en`;
    const { code, body } = curl(url);
    if (code !== 200) return undefined; // rate limited / network: do not cache, retried on the next run
    try { return body ? JSON.parse(body) : []; } catch { return undefined; }
  });
}

// Wikimedia rate-limits the shared egress address, so wiki calls are spaced out and failures are not cached.
const NO_WIKI = process.env.NO_WIKI === '1';
let lastWiki = 0;
async function wikiGap(ms) {
  const wait = ms - (Date.now() - lastWiki);
  if (wait > 0) await sleep(wait);
  lastWiki = Date.now();
}

async function wikiSummary(title) {
  if (NO_WIKI) { const p = cachePath(`wiki|${title}`); return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : null; }
  return cached(`wiki|${title}`, async () => {
    await wikiGap(1300);
    const { code, body } = curl(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}?redirect=true`, 2);
    if (code === 429 || code === 0 || code >= 500) return undefined;
    try { return body ? JSON.parse(body) : null; } catch { return null; }
  });
}

async function wikidataEnTitle(qid) {
  if (NO_WIKI) { const p = cachePath(`wd|${qid}`); return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : null; }
  return cached(`wd|${qid}`, async () => {
    await wikiGap(700);
    const { code, body } = curl(`https://www.wikidata.org/wiki/Special:EntityData/${qid}.json`, 2);
    if (code === 429 || code === 0 || code >= 500) return undefined;
    try { return JSON.parse(body).entities[qid].sitelinks?.enwiki?.title ?? null; } catch { return null; }
  });
}

const km = (a, b) => {
  const R = 6371, rad = (x) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};

/* ------------------------------ classification ----------------------------- */

const RULES = [
  ['castle', /\b(castle|château|chateau|schloss|fort|fortress|citadel|alcázar|alcazar|barracks|palace)\b/i],
  ['palace', /\b(palace|palacio|château|schloss|manor|hall|house and gardens|stately)\b/i],
  ['old town', /\b(old town|old city|medieval quarter|historic (centre|center|quarter)|stare miasto|old riga)\b/i],
  ['lake', /\b(lake|lagoon|loch|tarn|(?<!the[ -])water\b|reservoir|lac\b|jezero|vatn|lago|see\b)\b|[a-z]mere\b/i],
  ['waterfall', /(\bwaterfalls?\b|\bfalls?\b|foss\b|fossar\b|fossur\b|\bcascade|\bcascata)/i],
  ['canyon', /\b(canyon|gorge|gully|gljúfur|fissure|ravine)\b/i],
  ['glacier', /\b(glacier|jökull|ice cave)\b/i],
  ['volcano', /\b(volcano|volcán|volcan)\b/i],
  ['mountain', /\b(mountain|mount|mt\.?|peak|matterhorn|tunturi|hills?|tatras|alps|range|kirkjufell|riisitunturi)\b/i],
  ['valley', /\b(valley|glen|dale|dales|dalur)\b/i],
  ['pass', /\b(pass|highway|road)\b/i],
  ['beach', /\b(beach|bay|coast|coastline|riviera|reynisfjara|cove)\b/i],
  ['island', /\b(island|islands|isle|islet|atoll)\b/i],
  ['national park', /\b(national park|nature reserve|geopark|forest park|conservation|state park)\b/i],
  ['park', /\b(park|garden|gardens|gärten|arboretum)\b/i],
  ['forest', /\b(forest|woods?|puzzlewood)\b/i],
  ['desert', /\b(desert|dunes?|salt flats?|salar|sandboard)\b/i],
  ['cave', /\b(cave|caves|cavern)\b/i],
  ['hot spring', /\b(hot spring|thermal|spa|baths?|lagoon|geothermal)\b/i],
  ['temple', /\b(temple|shrine|taisha|dera|ji\b|pagoda|mosque|monastery|abbey)\b/i],
  ['church', /\b(church|cathedral|kirk|chapel|dom\b|domkerk|basilica|minster|abbey)\b/i],
  ['museum', /\b(museum|museu|vasamuseet|gallery|library|bibliotheque)\b/i],
  ['library', /\b(library)\b/i],
  ['bridge', /\b(bridge|viaduct|brug)\b/i],
  ['viewpoint', /\b(viewpoint|lookout|overlook|miradouro|vennel|trælanípa)\b/i],
  ['trail', /\b(trail|trek|hike|hiking|walk|walkway|path|rafting)\b/i],
  ['train', /\b(railway|railroad|train|funicular|station|shinkansen|tramway)\b/i],
  ['market', /\b(market|bazaar|souk)\b/i],
  ['ruins', /\b(ruins?|archaeolog|roman|megalith|stone circle|cairns?|henge|stonehenge|tomb|cemetery|army|walls?)\b/i],
  ['restaurant', /\b(restaurant|dinner|lunch|bistro|grill|kitchen|bbq|barbecue|ramen|burgers?|diner|pub)\b/i],
  ['cafe', /\b(cafe|café|coffee|tea room|brunch|bakery|roastery)\b/i],
  ['bar', /\b(bar|club|jazz|nightclub|pub)\b/i],
  ['hotel', /\b(hotel|resort|lodge|camp(site)?|glamping|hostel|inn\b|stay|hoshinoya)\b/i],
  ['theme park', /\b(theme park|amusement|disney|universal|dubai parks|riverland|world:|jurassic|cars land|sanctuary|attraction|experience|festival|fair|winter wonderland|lightcycle)\b/i],
  ['village', /\b(village|hamlet|bibury|snowshill|naunton|eastleach|blockley|paxford|slaughter|aitutaki)\b/i],
  ['street', /\b(street|road|mile|square|plaza|piazza|quarter|rows|gold hill|route 66)\b/i],
  ['city', /\b(city|town)\b/i],
];

// OSM class/type hints override name keywords when they are specific.
const OSM_KIND = {
  'historic:castle': 'castle', 'historic:fort': 'castle', 'historic:manor': 'palace', 'historic:monument': 'landmark',
  'historic:ruins': 'ruins', 'historic:archaeological_site': 'ruins', 'historic:memorial': 'landmark',
  'natural:water': 'lake', 'natural:bay': 'beach', 'natural:beach': 'beach', 'natural:peak': 'mountain', 'natural:volcano': 'volcano',
  'natural:cave_entrance': 'cave', 'natural:glacier': 'glacier', 'natural:valley': 'valley', 'natural:wood': 'forest',
  'natural:hot_spring': 'hot spring', 'waterway:waterfall': 'waterfall', 'natural:waterfall': 'waterfall', 'natural:strait': 'coast',
  'place:island': 'island', 'place:archipelago': 'island', 'place:city': 'city', 'place:town': 'town', 'place:village': 'village',
  'place:hamlet': 'village', 'place:suburb': 'district', 'place:region': 'region', 'place:state': 'region',
  'boundary:national_park': 'national park', 'boundary:protected_area': 'national park', 'leisure:nature_reserve': 'national park',
  'leisure:park': 'park', 'leisure:garden': 'park', 'amenity:restaurant': 'restaurant', 'amenity:cafe': 'cafe', 'amenity:bar': 'bar',
  'amenity:pub': 'bar', 'amenity:nightclub': 'bar', 'amenity:place_of_worship': 'church', 'amenity:library': 'library',
  'tourism:museum': 'museum', 'tourism:hotel': 'hotel', 'tourism:theme_park': 'theme park', 'tourism:viewpoint': 'viewpoint',
  'tourism:attraction': 'landmark', 'tourism:camp_site': 'hotel', 'tourism:resort': 'hotel',
  'railway:station': 'train', 'railway:preserved': 'train', 'highway:pedestrian': 'street', 'highway:path': 'trail', 'mountain_pass:yes': 'pass',
};

const VENUE = ['restaurant', 'cafe', 'bar', 'hotel'];
const NATURE_DESC = ['castle', 'lake', 'waterfall', 'museum', 'national park', 'old town', 'beach', 'island', 'mountain', 'church', 'temple', 'palace'];

function classify(name, osmClass, osmType, desc, addresstype) {
  // Only the first part of the name describes the place; the tail is usually "near X" / "Loch Ness".
  const head = name.split(/[,—–(]|\bnear\b/i)[0];
  const hint = OSM_KIND[`${osmClass}:${osmType}`];
  const AT = { city: 'city', town: 'town', village: 'village', hamlet: 'village', municipality: 'town', state: 'region', region: 'region', county: 'region', island: 'island', suburb: 'district', city_district: 'district', archipelago: 'island' };

  const byName = new Set();
  for (const [k, re] of RULES) if (re.test(head)) byName.add(k);
  if (desc) for (const [k, re] of RULES) if (NATURE_DESC.includes(k) && re.test(desc)) byName.add(k);

  // A town called "Fort William" is a town, not a castle.
  if (hint && ['city', 'town', 'village'].includes(hint)) {
    const kinds = new Set([hint]);
    if (byName.has('old town')) kinds.add('old town');
    // ...but "Windermere" (a town on a lake) can also be a lake.
    for (const k of ['lake', 'waterfall', 'canyon', 'glacier', 'volcano', 'mountain', 'valley', 'beach', 'island', 'national park', 'forest', 'desert', 'cave']) if (byName.has(k)) kinds.add(k);
    return [...kinds];
  }
  // A cafe called "Castle Rock Cafe" is a cafe.
  if (VENUE.some((v) => byName.has(v))) {
    return [...byName].filter((k) => VENUE.includes(k)).slice(0, 2);
  }

  const kinds = new Set();
  // A map "hotel" hint is ignored when the name clearly says something else (Sheosar Lake).
  const hintOk = hint && !(VENUE.includes(hint) && byName.size > 0);
  if (hintOk) kinds.add(hint);
  if (!hintOk && !byName.size && AT[addresstype]) kinds.add(AT[addresstype]);
  for (const k of byName) kinds.add(k);
  if (kinds.size === 0) kinds.add('landmark');
  // Drop overly broad companions when a specific kind exists.
  if (kinds.has('castle') && kinds.has('palace') && /castle|château|chateau|fort/i.test(head)) kinds.delete('palace');
  if (kinds.has('national park') && kinds.has('park')) kinds.delete('park');
  if (kinds.has('lake') && kinds.has('hot spring') && !/spa|bath|hot spring|geothermal/i.test(head)) kinds.delete('hot spring');
  if (kinds.has('city') && kinds.size > 1) kinds.delete('city');
  if (kinds.has('region') && kinds.size > 1) kinds.delete('region');
  if (/^Fort [A-Z]/.test(head) && !/castle|fortress|citadel/i.test(head)) kinds.delete('castle'); // "Fort Augustus Abbey": a place name, not a fort
  if (kinds.has('landmark') && kinds.size > 1) kinds.delete('landmark');
  return [...kinds].slice(0, 4);
}

const CATEGORY_OF = (kinds) => {
  const has = (...k) => k.some((x) => kinds.includes(x));
  if (has('restaurant', 'cafe', 'bar', 'market')) return 'food';
  if (has('hotel')) return 'stay';
  if (has('beach')) return 'beach';
  if (has('lake', 'waterfall', 'canyon', 'glacier', 'volcano', 'mountain', 'valley', 'forest', 'national park', 'cave', 'desert', 'island', 'hot spring', 'pass', 'coast')) return 'nature';
  if (has('museum', 'church', 'temple', 'library', 'old town', 'ruins', 'village', 'street', 'city', 'town', 'district')) return 'culture';
  if (has('theme park', 'trail', 'train', 'viewpoint')) return 'adventure';
  return 'landmark';
};

const MINUTES = (kinds) => {
  const has = (...k) => k.some((x) => kinds.includes(x));
  if (has('national park', 'mountain', 'trail', 'volcano', 'island')) return 240;
  if (has('theme park')) return 360;
  if (has('city', 'old town', 'town', 'region', 'district')) return 240;
  if (has('castle', 'palace', 'museum', 'ruins', 'lake', 'valley', 'canyon', 'park')) return 120;
  if (has('restaurant', 'bar')) return 90;
  if (has('cafe')) return 60;
  if (has('waterfall', 'viewpoint', 'bridge', 'church', 'temple', 'beach', 'hot spring')) return 90;
  return 90;
};

const clean = (s) => (s ?? '').replace(/\s+/g, ' ').trim();
const shortExtract = (s, max = 320) => {
  const t = clean(s);
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const stop = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '));
  return stop > 120 ? cut.slice(0, stop + 1) : cut.replace(/\s+\S*$/, '') + '…';
};
const bigThumb = (u) => (u ? u.replace(/\/(\d+)px-/, '/960px-') : undefined);
const titleCase = (s) => s.toLowerCase().replace(/(^|[\s(-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()).replace(/\b(Of|And|The|De|Du|Der)\b/g, (m) => m.toLowerCase());

/* --------------------------------- parse ---------------------------------- */

function parse() {
  const lines = fs.readFileSync(SRC, 'utf8').split('\n');
  let country = null, iso = null, cc = null, region = '';
  const entries = [], unresolved = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('# ') && false) continue;
    if (line.startsWith('@ ')) {
      const [name, i, c] = line.slice(2).split('|').map((s) => s.trim());
      country = name; iso = i; cc = c; region = '';
    } else if (line.startsWith('!!')) {
      const [name, why] = line.slice(2).split('|').map((s) => s.trim());
      unresolved.push({ name, reason: why });
    } else if (line.startsWith('#')) {
      const h = line.replace(/^#\s*/, '');
      if (/^(Source|Unresolved|Offto)/i.test(h) || h.includes(':') && !country) continue;
      region = h;
    } else if (country) {
      const [name, ...rest] = line.split('|').map((s) => s.trim());
      const e = { name, country, iso, cc, region, q: name, aliases: [], approx: false };
      for (const f of rest) {
        if (f.startsWith('q=')) e.q = f.slice(2);
        else if (f.startsWith('@')) { const [la, ln] = f.slice(1).split(','); e.coords = { lat: Number(la), lng: Number(ln) }; }
        else if (f.startsWith('note=')) e.note = f.slice(5);
        else if (f.startsWith('alias=')) e.aliases = f.slice(6).split(';').map((s) => s.trim()).filter(Boolean);
        else if (f === 'approx') e.approx = true;
      }
      entries.push(e);
    }
  }
  return { entries, unresolved };
}

/* --------------------------------- resolve -------------------------------- */

const COUNTRY_RADIUS = { default: 2500 };

const GENERIC = /\b(lake|reservoir|valley|trail|national park|beach|bridge|cathedral|historic|old town|the|of|and|near|trek|campsite|camp|resort|viewpoint|walkway|park)\b/gi;
function variants(e) {
  const base = e.q.replace(/\(.*?\)/g, ' ');
  const out = [
    base.replace(GENERIC, ' ').replace(/\s+/g, ' ').trim(),
    e.name.split(/[,—–(]/)[0].trim(),
    e.name.split(/[,—–(]/)[0].replace(GENERIC, ' ').replace(/\s+/g, ' ').trim(),
    e.name.split(/[,—–(]/)[0].replace(/\b(Lake|Reservoir)\b/i, '').trim(),
  ];
  return [...new Set(out.filter((x) => x.length > 2 && x !== e.q))].slice(0, 3);
}

const areaCache = new Map();
async function areaInfo(e) {
  if (!e.region) return null;
  const key = `${e.cc}|${e.region}`;
  if (areaCache.has(key)) return areaCache.get(key);
  const cc = e.cc.split(',')[0];
  let r = await nominatim(e.region, cc);
  if (!r?.length) r = await nominatim(e.region.replace(/\b(District|Province|County|Region|State|Department)\b/gi, '').replace(/\s+/g, ' ').trim(), cc);
  // A heading searched as free text often matches a shop or hotel with that name ("North", "South Iceland
  // Guesthouse"). Only trust it when it resolved to a real administrative area or settlement.
  const AREA_TYPES = new Set(['county', 'state', 'region', 'province', 'city', 'town', 'village', 'hamlet', 'island', 'archipelago', 'municipality', 'suburb', 'state_district', 'district', 'city_district', 'country']);
  const h = (r ?? []).find((x) => AREA_TYPES.has(x.addresstype));
  let info = null;
  if (h) {
    const bb = (h.boundingbox ?? []).map(Number);
    const diag = bb.length === 4 ? km({ lat: bb[0], lng: bb[2] }, { lat: bb[1], lng: bb[3] }) : 0;
    info = { hit: h, center: { lat: Number(h.lat), lng: Number(h.lon) }, limit: Math.max(800, diag * 1.5) };
  }
  areaCache.set(key, info);
  return info;
}

async function resolve(e, i, n) {
  const cc = e.cc.split(',')[0];
  let hit = null;
  if (e.coords) {
    hit = { lat: String(e.coords.lat), lon: String(e.coords.lng), category: '', type: '', address: {}, extratags: {}, display_name: e.name };
  } else {
    // The heading the place was listed under tells us roughly where it must be. A hit far outside that
    // area is a same-named place somewhere else (a different Springfield) and is rejected.
    const area = await areaInfo(e);
    const pick = (list) => (list ?? []).find((h) => !area || km(area.center, { lat: Number(h.lat), lng: Number(h.lon) }) <= area.limit) ?? null;
    hit = pick(await nominatim(e.q, cc));
    if (!hit && e.q !== e.name) hit = pick(await nominatim(e.name, cc));
    if (!hit) hit = pick(await nominatim(e.q, ''));
    // OpenStreetMap often names things differently ("Saimaa", not "Lake Saimaa"): try simpler wordings.
    if (!hit) {
      for (const v of variants(e)) {
        hit = pick(await nominatim(v, cc));
        if (hit) break;
      }
    }
    // Last resort: pin the area the list put it under, and say so.
    if (!hit && area) {
      hit = area.hit;
      e.approx = true;
      e.note = [e.note, `Exact spot not found: the pin marks ${e.region}.`].filter(Boolean).join(' ');
    }
  }
  if (!hit) return { ...e, status: 'not-found' };

  const pt = { lat: Number(hit.lat), lng: Number(hit.lon) };
  const ex = hit.extratags ?? {};
  let wiki = null;
  // 1) wikipedia tag from OSM
  let title = null;
  if (ex.wikipedia) {
    const [lang, ...t] = ex.wikipedia.split(':');
    if (lang === 'en') title = t.join(':');
  }
  if (!title && ex.wikidata) title = await wikidataEnTitle(ex.wikidata);
  const tryTitle = async (t) => {
    const s = await wikiSummary(t);
    if (!s || s.type === 'disambiguation' || !s.extract) return null;
    if (s.coordinates) {
      const d = km(pt, { lat: s.coordinates.lat, lng: s.coordinates.lon });
      if (d > 60) return null;
    }
    return s;
  };
  if (title) wiki = await tryTitle(title);
  // 2) guess the article from our own search names
  if (!wiki) {
    const guesses = [e.q, e.name.replace(/\s*\(.*?\)/g, '').split(',')[0].trim(), `${e.q} ${e.country}`];
    for (const g of [...new Set(guesses)]) {
      const s = await tryTitle(g);
      if (s && (s.coordinates || e.approx === false)) { wiki = s; break; }
    }
  }
  const addr = hit.address ?? {};
  const city = addr.city || addr.town || addr.village || addr.municipality || addr.hamlet || addr.suburb || addr.county || '';
  const district = addr.state_district || addr.county || addr.city_district || '';
  const kinds = classify(`${e.name} ${e.aliases.join(' ')}`, hit.category, hit.type, wiki?.description, hit.addresstype);
  const place = {
    id: `${e.iso.toLowerCase()}-${slug(e.name).slice(0, 60)}`,
    name: e.name,
    iso: e.iso,
    country: e.country,
    region: titleCase(e.region) === e.region ? e.region : e.region,
    city: clean(city),
    district: clean(district),
    state: clean(addr.state || ''),
    lat: Number(pt.lat.toFixed(6)),
    lng: Number(pt.lng.toFixed(6)),
    kinds,
    category: CATEGORY_OF(kinds),
    typicalMinutes: MINUTES(kinds),
    blurb: shortExtract(wiki?.extract) || '',
    wikiTitle: wiki?.titles?.canonical?.replace(/_/g, ' ') ?? undefined,
    sourceUrl: wiki?.content_urls?.desktop?.page,
    photoUrl: bigThumb(wiki?.thumbnail?.source),
    photoCredit: wiki?.thumbnail ? 'Wikimedia Commons' : undefined,
    aliases: e.aliases.length ? e.aliases : undefined,
    note: e.note,
    approx: e.approx || undefined,
    osm: hit.osm_type ? `${hit.osm_type}/${hit.osm_id}` : undefined,
    desc: wiki?.description,
  };
  process.stdout.write(`[${i + 1}/${n}] ${e.name} → ${place.lat},${place.lng} ${wiki ? '📖' : '  '} ${place.photoUrl ? '🖼' : ' '} [${kinds.join(',')}]\n`);
  return place;
}

const { entries, unresolved } = parse();
const todo = entries.slice(0, LIMIT);
const out = [], missing = [];
for (let i = 0; i < todo.length; i++) {
  const r = await resolve(todo[i], i, todo.length);
  if (r.status === 'not-found') { missing.push({ name: r.name, country: r.country, q: r.q }); process.stdout.write(`[${i + 1}/${todo.length}] ${r.name} ✗ not found\n`); }
  else out.push(r);
}

// Resolve duplicate ids.
const seen = new Map();
for (const p of out) {
  const n = (seen.get(p.id) ?? 0) + 1;
  seen.set(p.id, n);
  if (n > 1) p.id = `${p.id}-${n}`;
}

fs.writeFileSync(OUT, JSON.stringify(out));
fs.writeFileSync(REPORT, JSON.stringify({
  total: entries.length, resolved: out.length, withPhoto: out.filter((p) => p.photoUrl).length, withBlurb: out.filter((p) => p.blurb).length,
  approx: out.filter((p) => p.approx).map((p) => p.name), notFound: missing, unresolved,
}, null, 2));
console.log(`\nDone: ${out.length}/${entries.length} resolved, ${out.filter((p) => p.photoUrl).length} with photos, ${out.filter((p) => p.blurb).length} with descriptions.`);
