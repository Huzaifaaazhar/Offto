// Applies hand-curated data on top of src/data/catalog.json:
//   scripts/source/wiki-titles.json  id -> "Wikipedia title" | { title, pin }   (description + photo from that article)
//   scripts/source/blurbs.json       id -> { text, url, source, kinds, lat, lng, approx, district }
//                                    text/url/source: own-words description and the page it was written from;
//                                    kinds: corrected place kinds (category and typical time are recomputed);
//                                    lat/lng/approx/district: corrected pin, each checked against a geocoder or the source page
// Wikipedia is rate limited, so lookups are spaced out and cached in scripts/.cache.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const CATALOG = path.join(here, '../src/data/catalog.json');
const CACHE = path.join(here, '.cache');
const UA = 'PlaceDataBuilder/1.0';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const clean = (s) => (s ?? '').replace(/\s+/g, ' ').replace(/\s*\([^()]*\/[^()]*\)/g, '').trim();
const shortExtract = (s, max = 320) => {
  const t = clean(s);
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const stop = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '));
  return stop > 120 ? cut.slice(0, stop + 1) : cut.replace(/\s+\S*$/, '') + '…';
};
const bigThumb = (u) => (u ? u.replace(/\/(\d+)px-/, '/960px-') : undefined);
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
  return 90;
};
const km = (a, b) => {
  const R = 6371, rad = (x) => (x * Math.PI) / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};

async function summary(title) {
  const f = path.join(CACHE, 'ov-' + Buffer.from(title).toString('base64url').slice(0, 100) + '.json');
  if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, 'utf8'));
  for (let attempt = 0; attempt < 6; attempt++) {
    await sleep(1300);
    const r = spawnSync('curl', ['-s', '-m', '40', '-A', UA, '-w', '\n%{http_code}', `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}?redirect=true`], { encoding: 'utf8', maxBuffer: 1 << 26 });
    const out = r.stdout ?? '', i = out.lastIndexOf('\n'), code = Number(out.slice(i + 1));
    if (code === 200) { const j = JSON.parse(out.slice(0, i)); fs.writeFileSync(f, JSON.stringify(j)); return j; }
    if (code === 404) { fs.writeFileSync(f, 'null'); return null; }
    await sleep(3000 + attempt * 3000);
  }
  return undefined; // gave up: retried on the next run
}

const raw = JSON.parse(fs.readFileSync(CATALOG, 'utf8'));
const places = Array.isArray(raw) ? raw : raw.places;
const byId = new Map(places.map((p) => [p.id, p]));
const titles = JSON.parse(fs.readFileSync(path.join(here, 'source/wiki-titles.json'), 'utf8'));
const blurbs = JSON.parse(fs.readFileSync(path.join(here, 'source/blurbs.json'), 'utf8'));
const log = [];
const wikiApplied = new Set();

for (const [id, v] of Object.entries(titles)) {
  const p = byId.get(id);
  if (!p) { log.push(`?? no such id ${id}`); continue; }
  const { title, pin } = typeof v === 'string' ? { title: v, pin: false } : v;
  const s = await summary(title);
  if (!s || s.type === 'disambiguation' || !s.extract) { log.push(`✗ ${p.name}: no article "${title}"${s === undefined ? ' (rate limited)' : ''}`); continue; }
  let moved = '';
  if (s.coordinates) {
    const d = km(p, { lat: s.coordinates.lat, lng: s.coordinates.lon });
    if (d > 60) {
      if (pin) { moved = ` pin moved ${Math.round(d)} km`; p.lat = Number(s.coordinates.lat.toFixed(6)); p.lng = Number(s.coordinates.lon.toFixed(6)); delete p.approx; }
      else { log.push(`✗ ${p.name}: "${title}" is ${Math.round(d)} km from our pin, skipped`); continue; }
    }
  }
  p.blurb = shortExtract(s.extract);
  p.blurbSource = 'Wikipedia';
  p.sourceUrl = s.content_urls?.desktop?.page;
  p.wikiTitle = s.titles?.canonical?.replace(/_/g, ' ');
  if (!p.photoUrl && s.thumbnail?.source) { p.photoUrl = bigThumb(s.thumbnail.source); p.photoCredit = 'Wikimedia Commons'; }
  wikiApplied.add(id);
  log.push(`✓ ${p.name} ← ${title}${moved}${p.photoUrl ? ' 🖼' : ''}`);
}

for (const [id, b] of Object.entries(blurbs)) {
  const p = byId.get(id);
  if (!p) { log.push(`?? no such id ${id}`); continue; }
  if (b.text && !wikiApplied.has(id)) { // a matching Wikipedia article wins over our own-words text
    p.blurb = b.text;
    if (b.url) p.sourceUrl = b.url; else delete p.sourceUrl;
    if (b.source) p.blurbSource = b.source; else delete p.blurbSource;
  }
  if (b.lat != null) { p.lat = b.lat; p.lng = b.lng; if (b.approx) p.approx = true; else delete p.approx; }
  if (b.district !== undefined) { if (b.district) p.district = b.district; else delete p.district; }
  if (b.note !== undefined) { if (b.note) p.note = b.note; else delete p.note; }
  if (b.state !== undefined) { if (b.state) p.state = b.state; else delete p.state; }
  if (b.city !== undefined) { if (b.city) p.city = b.city; else delete p.city; }
  if (b.region !== undefined) { if (b.region) p.region = b.region; else delete p.region; }
  if (b.kinds) { p.kinds = b.kinds; p.category = CATEGORY_OF(b.kinds); p.typicalMinutes = MINUTES(b.kinds); }
}

fs.writeFileSync(CATALOG, JSON.stringify(Array.isArray(raw) ? places : { ...raw, places }));
console.log(log.join('\n'));
console.log(`\nwith description: ${places.filter((p) => p.blurb).length}/${places.length}`);
