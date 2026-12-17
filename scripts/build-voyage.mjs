#!/usr/bin/env node
/**
 * Adds practical travel listings to src/data/voyage.json: things to see and do, places to eat, drink and sleep,
 * each with an exact pin, an address, opening hours, price, phone and website where the guide has them.
 *
 *   1. Wikidata               the best-documented destinations that have a Wikivoyage guide
 *   2. Wikivoyage (CC BY-SA)  the listings in each guide ({{see}}, {{do}}, {{eat}}, {{drink}}, {{sleep}})
 *   3. Photos                 Wikimedia Commons near the pin, then Openverse (Flickr and others), CC BY / CC BY-SA / CC0 / public domain
 *                             only, and only when the photo's own title names the place. No match, no photo: never a guess.
 *
 * A listing is kept only with a name, a valid pin and a real description. Places already in the app are skipped.
 * Each stage caches in scripts/.cache, so re-runs only fetch what is missing.
 * Usage: node scripts/build-voyage.mjs [--stage dest|pages|photos|build|all] [--dest N]
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const CACHE = path.join(here, '.cache');
fs.mkdirSync(CACHE, { recursive: true });
const OUT = path.join(here, '../src/data/voyage.json');
const UA = 'PlaceDataBuilder/1.0';
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > -1 ? process.argv[i + 1] : d; };
const STAGE = arg('--stage', 'all');
const NDEST = Number(arg('--dest', 450));
const want = (s) => STAGE === 'all' || STAGE === s;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const readJSON = (f, d) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : d);
const wait = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

function curl(url, params, { accept = 'application/json', tries = 40 } = {}) {
  // Wikimedia answers "429 too many requests" with a Retry-After header; we wait exactly that long (plus a second)
  // and try again, so a slow shared connection costs time but never loses a batch.
  for (let i = 0; i < tries; i++) {
    const args = ['-s', '-m', '90', '-A', UA, '-H', `Accept: ${accept}`, '-D', '-', '-w', '\n%{http_code}', '-G', url];
    for (const [k, v] of Object.entries(params)) args.push('--data-urlencode', `${k}=${v}`);
    const r = spawnSync('curl', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    const out = r.stdout ?? '';
    const code = Number(out.slice(out.lastIndexOf('\n') + 1));
    const split = out.lastIndexOf('\r\n\r\n');
    const head = split > -1 ? out.slice(0, split) : '';
    const body = split > -1 ? out.slice(split + 4, out.lastIndexOf('\n')) : '';
    if (code === 200) { try { return JSON.parse(body); } catch { /* fall through and retry */ } }
    const ra = Number(/retry-after:\s*(\d+)/i.exec(head.split(/\r\n\r\n/).pop() ?? '')?.[1]);
    const wait = code === 429 ? (Number.isFinite(ra) ? ra + 1 : 15) * 1000 : 4000 * Math.min(i + 1, 5);
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, wait);
  }
  return null;
}

/* ------------------------------ 1. destinations ------------------------------ */

const destFile = path.join(CACHE, 'voyage-dest.json');
async function stageDest() {
  if (fs.existsSync(destFile)) return;
  const q = `SELECT ?item ?itemLabel ?sl ?vtitle ?iso ?countryLabel WHERE {
    ?item wikibase:sitelinks ?sl. FILTER(?sl >= 30)
    ?v schema:about ?item; schema:isPartOf <https://en.wikivoyage.org/>; schema:name ?vtitle.
    ?item wdt:P625 ?c.
    ?item wdt:P31/wdt:P279* wd:Q515.
    OPTIONAL { ?item wdt:P17 ?country. OPTIONAL { ?country wdt:P297 ?iso. } }
    SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
  } ORDER BY DESC(?sl) LIMIT ${NDEST * 2}`;
  const j = curl('https://query.wikidata.org/sparql', { query: q, format: 'json' }, { accept: 'application/sparql-results+json' });
  const seen = new Set();
  const rows = (j?.results?.bindings ?? []).map((b) => ({ qid: b.item.value.split('/').pop(), label: b.itemLabel?.value, sl: Number(b.sl.value), title: b.vtitle.value, iso: b.iso?.value, country: b.countryLabel?.value }))
    .filter((r) => r.iso && r.country && !seen.has(r.qid) && seen.add(r.qid)).slice(0, NDEST);
  fs.writeFileSync(destFile, JSON.stringify(rows));
  console.log(`destinations: ${rows.length}`);
}

/* ------------------------------ 2. listings ------------------------------ */

const pagesFile = path.join(CACHE, 'voyage-pages.json');
const TYPES = new Set(['see', 'do', 'eat', 'drink', 'sleep', 'listing', 'buy']);

/** Splits "{{see | a=1 | b=[[x|y]] }}" into its fields without being fooled by pipes inside links or nested templates. */
function templatesIn(text) {
  const out = [];
  for (let i = 0; i < text.length - 1; i++) {
    if (text[i] !== '{' || text[i + 1] !== '{') continue;
    let depth = 0, j = i;
    for (; j < text.length - 1; j++) {
      if (text[j] === '{' && text[j + 1] === '{') { depth++; j++; } else if (text[j] === '}' && text[j + 1] === '}') { depth--; j++; if (depth === 0) break; }
    }
    if (depth !== 0) break;
    const body = text.slice(i + 2, j - 1);
    const parts = []; let cur = ''; let d = 0, l = 0;
    for (let k = 0; k < body.length; k++) {
      const ch = body[k], nx = body[k + 1];
      if (ch === '{' && nx === '{') { d++; cur += '{{'; k++; continue; }
      if (ch === '}' && nx === '}') { d--; cur += '}}'; k++; continue; }
      if (ch === '[' && nx === '[') { l++; cur += '[['; k++; continue; }
      if (ch === ']' && nx === ']') { l--; cur += ']]'; k++; continue; }
      if (ch === '|' && d === 0 && l === 0) { parts.push(cur); cur = ''; continue; }
      cur += ch;
    }
    parts.push(cur);
    const name = parts.shift().trim().toLowerCase();
    if (TYPES.has(name)) {
      const f = { _t: name };
      for (const p of parts) { const e = p.indexOf('='); if (e > 0) f[p.slice(0, e).trim().toLowerCase()] = p.slice(e + 1).trim(); }
      out.push(f);
    }
    i = j;
  }
  return out;
}

const plain = (s) => (s ?? '')
  .replace(/\{\{[^{}]*\}\}/g, ' ').replace(/<ref[^>]*>.*?<\/ref>/gs, ' ').replace(/<[^>]+>/g, ' ')
  .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/\[https?:\/\/\S+\s+([^\]]+)\]/g, '$1').replace(/\[https?:\/\/\S+\]/g, ' ')
  .replace(/'{2,}/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

async function stagePages() {
  const dests = readJSON(destFile, []);
  const have = readJSON(pagesFile, {});
  const get = (title) => {
    const j = curl('https://en.wikivoyage.org/w/api.php', { action: 'parse', page: title, prop: 'wikitext', redirects: '1', format: 'json', formatversion: '2' });
    return j?.parse?.wikitext ?? null;
  };
  let n = 0;
  for (const d of dests) {
    if (have[d.title]) continue;
    const main = get(d.title);
    await sleep(900);
    if (!main) { have[d.title] = { listings: [], subs: [], failed: true }; continue; }
    let listings = templatesIn(main).map((l) => ({ ...l, _src: d.title }));
    // Big cities keep their listings on district pages (Paris/Le Marais). Follow a few when the main page has few.
    const subs = [];
    if (listings.length < 20) {
      const links = [...main.matchAll(/\[\[(?:([^\]|#]+\/[^\]|#]+))(?:\|[^\]]*)?\]\]/g)].map((m) => m[1]).filter((t) => t.startsWith(`${d.title}/`) && !/\/(Understand|Get in|Get around|See|Do|Buy|Eat|Drink|Sleep|Learn|Work|Stay safe|Stay healthy|Connect|Cope|Go next)$/i.test(t));
      for (const t of [...new Set(links)].slice(0, 12)) {
        const w = get(t); await sleep(900);
        if (w) { subs.push(t); listings = listings.concat(templatesIn(w).map((l) => ({ ...l, _src: t }))); }
      }
    }
    have[d.title] = { listings, subs };
    if (++n % 10 === 0) { fs.writeFileSync(pagesFile, JSON.stringify(have)); process.stdout.write(`  pages ${n}/${dests.length}\n`); }
  }
  fs.writeFileSync(pagesFile, JSON.stringify(have));
}

/* ------------------------------ shaping listings ------------------------------ */

const KIND_WORDS = [
  ['museum', /\b(museum|museu|museo|musée|gallery|galerie|galleria)\b/i], ['church', /\b(church|cathedral|basilica|abbey|chapel|igreja|iglesia|chiesa|église|kirche)\b/i],
  ['temple', /\b(temple|shrine|mosque|pagoda|monastery|synagogue)\b/i], ['castle', /\b(castle|fort|fortress|citadel|château|castelo|castillo|schloss)\b/i],
  ['palace', /\b(palace|palacio|palais|palazzo|manor)\b/i], ['park', /\b(park|garden|gardens|jardin|jardim)\b/i], ['market', /\b(market|bazaar|mercado|marché|souk)\b/i],
  ['viewpoint', /\b(viewpoint|lookout|observation|miradouro|mirador|belvedere|view point)\b/i], ['beach', /\b(beach|playa|praia|plage|bay|cove)\b/i],
  ['bridge', /\b(bridge|ponte|puente|pont)\b/i], ['ruins', /\b(ruins|archaeological|roman|ancient|excavation)\b/i], ['street', /\b(square|plaza|piazza|praça|street|avenue|boulevard)\b/i],
  ['theme park', /\b(zoo|aquarium|amusement|theme park|water ?park)\b/i], ['trail', /\b(trail|hike|trek|walk)\b/i], ['library', /\b(library|biblioteca)\b/i],
];
const BAR = /\b(bar|pub|club|brewery|taproom|cocktail|wine bar|nightclub|lounge)\b/i;
const CAFE = /\b(cafe|café|coffee|bakery|tea ?house|patisserie)\b/i;

function kindsOf(l) {
  const hay = `${l.name} ${l.alt ?? ''} ${l.type ?? ''}`;
  if (l._t === 'sleep') return ['hotel'];
  if (l._t === 'eat') return CAFE.test(hay) ? ['cafe'] : ['restaurant'];
  if (l._t === 'drink') return CAFE.test(hay) && !BAR.test(hay) ? ['cafe'] : ['bar'];
  for (const [k, re] of KIND_WORDS) if (re.test(hay)) return [k];
  return ['landmark'];
}
const CATEGORY_BY_KIND = {
  castle: 'landmark', palace: 'landmark', museum: 'culture', church: 'culture', temple: 'culture', park: 'nature', market: 'culture', viewpoint: 'nature',
  beach: 'beach', bridge: 'landmark', ruins: 'culture', street: 'culture', 'theme park': 'adventure', trail: 'adventure', library: 'culture',
  restaurant: 'food', cafe: 'food', bar: 'food', hotel: 'stay', landmark: 'landmark',
};
const MINUTES = (k) => (k === 'restaurant' ? 90 : k === 'bar' ? 90 : k === 'cafe' ? 60 : k === 'hotel' ? 0 : k === 'theme park' ? 300 : k === 'trail' ? 180 : k === 'museum' || k === 'castle' || k === 'palace' ? 120 : 75);
// How many of each type to keep per destination. Wikivoyage lists are alphabetical, so the pick is by how much the guide says and links to.
const CAP = { see: 14, do: 8, eat: 8, drink: 4, sleep: 6, listing: 6, buy: 0 };

const num = (s) => { const v = Number(String(s ?? '').replace(',', '.')); return Number.isFinite(v) && String(s ?? '').trim() !== '' ? v : NaN; };
const clip = (s, max) => (s.length <= max ? s : s.slice(0, max).replace(/\s+\S*$/, '') + '…');
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const kmBetween = (a, b) => {
  const r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
};
const hash = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h.toString(36); };

function listingsFor() {
  const dests = readJSON(destFile, []);
  const pages = readJSON(pagesFile, {});
  const out = [];
  for (const d of dests) {
    const pg = pages[d.title];
    if (!pg || pg.failed) continue;
    const byType = {};
    for (const l of pg.listings) {
      const name = plain(l.name);
      const lat = num(l.lat), lng = num(l.long ?? l.lon ?? l.lng);
      const content = plain(l.content);
      if (!name || name.length < 3 || !(Math.abs(lat) <= 90) || !(Math.abs(lng) <= 180) || (lat === 0 && lng === 0)) continue;
      if (content.length < 50) continue;
      if (/\b(closed|permanently closed|defunct|no longer)\b/i.test(`${content.slice(0, 120)} ${l.status ?? ''}`)) continue;
      (byType[l._t] ??= []).push({ l, name, lat, lng, content });
    }
    for (const [t, arr] of Object.entries(byType)) {
      const cap = CAP[t] ?? 0;
      // Better documented first: has a Wikipedia/Wikidata link, then a longer description.
      arr.sort((a, b) => (Number(!!(b.l.wikidata || b.l.wikipedia)) - Number(!!(a.l.wikidata || a.l.wikipedia))) || b.content.length - a.content.length);
      arr.slice(0, cap).forEach((x) => out.push({ ...x, dest: d }));
    }
  }
  return out;
}

/* ------------------------------ 3. photos ------------------------------ */

const photoFile = path.join(CACHE, 'voyage-photos.json');
const FREE = /^(CC BY(-SA)?|CC0|Public domain|PD|PDM|CC[- ]BY)/i;
const stripHtml = (s) => (s ?? '').replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const words = (s) => norm(s).split(' ').filter((w) => w.length >= 4 && !/^(the|and|restaurant|hotel|museum|church|park|cafe|bar|hostel|national|square)$/.test(w));
const namedBy = (title, name) => { const t = norm(title); const w = words(name); return w.length > 0 && w.every((x) => t.includes(x)) || (w.length > 1 && w.filter((x) => t.includes(x)).length >= Math.ceil(w.length * 0.6)); };

function commonsNear(c) {
  const j = curl('https://commons.wikimedia.org/w/api.php', { action: 'query', format: 'json', formatversion: '2', list: 'geosearch', gscoord: `${c.lat}|${c.lng}`, gsradius: '150', gsnamespace: '6', gslimit: '12' });
  const hits = (j?.query?.geosearch ?? []).filter((g) => /\.(jpe?g|png|webp)$/i.test(g.title) && namedBy(g.title.replace(/^File:/, ''), c.name));
  if (!hits.length) return null;
  const t = hits[0].title;
  const i = curl('https://commons.wikimedia.org/w/api.php', { action: 'query', format: 'json', formatversion: '2', prop: 'imageinfo', iiprop: 'extmetadata|mime|size|url', iiurlwidth: '960', iiextmetadatafilter: 'LicenseShortName|Artist|NonFree', titles: t });
  const ii = i?.query?.pages?.[0]?.imageinfo?.[0];
  if (!ii) return null;
  const m = ii.extmetadata ?? {};
  const lic = stripHtml(m.LicenseShortName?.value);
  if (!FREE.test(lic) || /true|yes/i.test(stripHtml(m.NonFree?.value)) || (ii.width ?? 0) < 500 || !/^image\/(jpeg|png|webp)$/.test(ii.mime ?? '')) return null;
  return { url: ii.thumburl ?? ii.url, credit: ['Wikimedia Commons', stripHtml(m.Artist?.value).slice(0, 70), lic].filter(Boolean).join(' · ') };
}

function openverse(c) {
  const j = curl('https://api.openverse.org/v1/images/', { q: `${c.name} ${c.city}`, license_type: 'commercial,modification', page_size: '8', mature: 'false' });
  for (const r of j?.results ?? []) {
    if (!r.url || !FREE.test(`${r.license === 'cc0' ? 'CC0' : r.license === 'pdm' ? 'PDM' : `CC ${r.license}`}`) || /nc|nd/.test(r.license)) continue;
    if ((r.width ?? 0) < 600 || !namedBy(r.title ?? '', c.name)) continue;
    if (!/^https:\/\//.test(r.url)) continue;
    const lic = r.license === 'cc0' ? 'CC0' : r.license === 'pdm' ? 'Public domain' : `CC ${String(r.license).toUpperCase()} ${r.license_version ?? ''}`.trim();
    return { url: r.url, credit: [r.source ? `${r.source}` : 'Openverse', stripHtml(r.creator ?? '').slice(0, 70), lic].filter(Boolean).join(' · '), page: r.foreign_landing_url };
  }
  return null;
}

async function stagePhotos() {
  const have = readJSON(photoFile, {});
  const all = listingsFor();
  let n = 0;
  for (const x of all) {
    const key = hash(`${x.dest.title}|${x.name}`);
    if (key in have) continue;
    const c = { name: x.name, city: x.dest.label ?? x.dest.title, lat: x.lat, lng: x.lng };
    let r = commonsNear(c); await sleep(400);
    if (!r && ['see', 'do'].includes(x._t ?? x.l._t)) { r = openverse(c); await sleep(500); }
    have[key] = r ?? { none: true };
    if (++n % 25 === 0) { fs.writeFileSync(photoFile, JSON.stringify(have)); process.stdout.write(`  photos ${n}/${all.length}\n`); }
  }
  fs.writeFileSync(photoFile, JSON.stringify(have));
}

/* ------------------------------ assemble ------------------------------ */

function stageBuild() {
  const photos = readJSON(photoFile, {});
  const mine = [...JSON.parse(fs.readFileSync(path.join(here, '../src/data/catalog.json'), 'utf8')), ...JSON.parse(fs.readFileSync(path.join(here, '../src/data/world.json'), 'utf8'))];
  const near = mine.map((p) => ({ n: norm(p.name.split(/\s+[—–-]\s+|,|\(/)[0]), lat: p.lat, lng: p.lng }));
  const stats = { listings: 0, dup: 0, kept: 0, withPhoto: 0 };
  const seen = new Set();
  const out = [];
  const list = listingsFor();
  stats.listings = list.length;
  for (const x of list) {
    const nn = norm(x.name);
    if (near.some((m) => m.n.length > 4 && (m.n === nn || m.n.includes(nn) || nn.includes(m.n)) && kmBetween(m, x) < 5)) { stats.dup++; continue; }
    const id = `wv-${hash(`${x.dest.title}|${x.name}`)}`;
    if (seen.has(id)) continue;
    seen.add(id);
    const kinds = kindsOf({ ...x.l, name: x.name, _t: x.l._t });
    const k = kinds[0];
    const row = {
      id, name: clip(x.name, 80), iso: x.dest.iso, country: x.dest.country, city: x.dest.label ?? x.dest.title,
      lat: Number(x.lat.toFixed(6)), lng: Number(x.lng.toFixed(6)),
      kinds, category: CATEGORY_BY_KIND[k] ?? 'landmark', typicalMinutes: MINUTES(k),
      blurb: clip(x.content, 340),
      sourceUrl: `https://en.wikivoyage.org/wiki/${encodeURIComponent((x.l._src ?? x.dest.title).replace(/ /g, '_'))}`, blurbSource: 'Wikivoyage',
      pool: 'world', rank: Math.round(x.dest.sl / 4),
    };
    const addr = plain(x.l.address), hours = plain(x.l.hours), price = plain(x.l.price), phone = plain(x.l.phone), url = (x.l.url ?? '').trim();
    if (addr) row.address = clip(addr, 140);
    if (hours) row.hours = clip(hours, 120);
    if (price) row.priceNote = clip(price, 120);
    if (phone) row.phone = clip(phone, 40);
    if (/^https?:\/\/[^\s|]+$/.test(url)) row.website = url;
    const ph = photos[hash(`${x.dest.title}|${x.name}`)];
    if (ph?.url) { row.photoUrl = ph.url; row.photoCredit = ph.credit; if (ph.page) row.photoPage = ph.page; stats.withPhoto++; }
    out.push(row);
    stats.kept++;
  }
  fs.writeFileSync(OUT, JSON.stringify(out));
  const kinds = {};
  out.forEach((r) => { kinds[r.kinds[0]] = (kinds[r.kinds[0]] ?? 0) + 1; });
  console.log(JSON.stringify(stats), `\nbytes ${fs.statSync(OUT).size}\nby kind ${JSON.stringify(kinds)}\ncountries ${new Set(out.map((r) => r.iso)).size}`);
}

if (want('dest')) await stageDest();
if (want('pages')) await stagePages();
if (want('photos')) await stagePhotos();
if (want('build')) stageBuild();
