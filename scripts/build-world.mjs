#!/usr/bin/env node
/**
 * Builds src/data/world.json: well-known places from around the world, from openly licensed data only.
 *
 *   1. Wikidata (CC0)            which places, exact coordinates, country, how well documented (sitelinks)
 *   2. English Wikipedia (CC BY-SA)  a short description and the lead photo of each article
 *   3. Wikimedia Commons         the licence and author of each photo, so every photo can be credited
 *
 * A place is kept only if it has a real article (description) and no copyright problem with its photo:
 * a photo is used only when Commons says it is CC BY, CC BY-SA, CC0 or public domain, and is not flagged non-free.
 * Places already in the curated catalog are skipped. Nothing here uses Google.
 *
 * Every stage caches in scripts/.cache, so a re-run only fetches what is missing.
 * Usage: node scripts/build-world.mjs [--stage wd|wiki|img|build|all]
 * Network calls go through curl so the machine's proxy settings are honoured.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const CACHE = path.join(here, '.cache');
fs.mkdirSync(CACHE, { recursive: true });
const OUT = path.join(here, '../src/data/world.json');
const CATALOG = path.join(here, '../src/data/catalog.json');
const UA = 'PlaceDataBuilder/1.0';
const stageArg = process.argv.indexOf('--stage');
const STAGE = stageArg > -1 ? process.argv[stageArg + 1] : 'all';
const want = (s) => STAGE === 'all' || STAGE === s;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const readJSON = (f, d) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : d);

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

/* ------------------------------ what to collect ------------------------------ */
// [kind, class ids (Wikidata), how many (top by sitelinks), minimum sitelinks, the pin is the middle of an area]
const CLASSES = [
  ['castle', ['Q23413', 'Q1785071'], 260, 18, false],
  ['palace', ['Q16560'], 160, 20, false],
  ['museum', ['Q33506', 'Q207694', 'Q2087181'], 260, 25, false],
  ['church', ['Q2977', 'Q16970', 'Q163687', 'Q160742'], 300, 22, false],
  ['temple', ['Q32815', 'Q44539', 'Q842402', 'Q845945', 'Q44613', 'Q34627'], 260, 20, false],
  ['national park', ['Q46169', 'Q179049'], 260, 14, true],
  ['waterfall', ['Q34038'], 160, 12, false],
  ['lake', ['Q23397'], 120, 25, true],
  ['mountain', ['Q8502'], 160, 35, false],
  ['volcano', ['Q8072'], 70, 25, false],
  ['glacier', ['Q35666'], 40, 20, true],
  ['canyon', ['Q150784'], 40, 14, true],
  ['cave', ['Q35509'], 70, 12, false],
  ['beach', ['Q40080'], 110, 10, false],
  ['island', ['Q23442'], 160, 40, true],
  ['hot spring', ['Q177380'], 50, 8, false],
  ['desert', ['Q8514'], 40, 25, true],
  ['valley', ['Q39816'], 50, 20, true],
  ['bridge', ['Q12280'], 110, 25, false],
  ['landmark', ['Q12518', 'Q11303', 'Q39715'], 130, 25, false],
  ['landmark', ['Q4989906', 'Q179700'], 130, 25, false],
  ['ruins', ['Q839954', 'Q109607', 'Q12516'], 280, 22, false],
  ['theme park', ['Q194195', 'Q43501'], 90, 15, false],
  ['park', ['Q167346', 'Q22698', 'Q1107656'], 120, 22, true],
  ['street', ['Q174782'], 80, 25, false],
  ['market', ['Q330284'], 40, 15, false],
  ['library', ['Q7075'], 40, 25, false],
];
// Class → kind, for places that come in through the World Heritage list rather than a class query above.
const KIND_OF_CLASS = Object.fromEntries(CLASSES.flatMap(([kind, ids]) => ids.map((id) => [id, kind])));
const AREA_KINDS = new Set(CLASSES.filter((c) => c[4]).map((c) => c[0]).concat(['old town']));

const SELECT = `SELECT ?item ?itemLabel ?coord ?sl ?title ?iso ?countryLabel ?admLabel ?cls WHERE {`;
const TAIL = `
  ?item wdt:P625 ?coord; wikibase:sitelinks ?sl.
  ?article schema:about ?item; schema:isPartOf <https://en.wikipedia.org/>; schema:name ?title.
  OPTIONAL { ?item wdt:P17 ?country. OPTIONAL { ?country wdt:P297 ?iso. } }
  OPTIONAL { ?item wdt:P131 ?adm. }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
}`;

const rowsFrom = (json) => (json?.results?.bindings ?? []).map((b) => {
  const m = /Point\(([-\d.eE]+) ([-\d.eE]+)\)/.exec(b.coord?.value ?? '');
  return m ? {
    qid: b.item.value.split('/').pop(), label: b.itemLabel?.value, lng: Number(m[1]), lat: Number(m[2]), sl: Number(b.sl.value),
    title: b.title.value, iso: b.iso?.value, country: b.countryLabel?.value, adm: b.admLabel?.value, cls: b.cls?.value?.split('/').pop(),
  } : null;
}).filter(Boolean);

async function stageWikidata() {
  const f = path.join(CACHE, 'world-wd.json');
  const done = readJSON(f, { byClass: {}, unesco: null });
  const save = () => fs.writeFileSync(f, JSON.stringify(done));
  const run = (query) => rowsFrom(curl('https://query.wikidata.org/sparql', { query, format: 'json' }, { accept: 'application/sparql-results+json' }));

  for (const [kind, ids, take, min] of CLASSES) {
    const key = `${kind}:${ids.join(',')}`;
    if (done.byClass[key]) continue;
    const q = `${SELECT} VALUES ?cls { ${ids.map((i) => `wd:${i}`).join(' ')} } ?item wdt:P31 ?cls. FILTER(?sl >= ${min})${TAIL} ORDER BY DESC(?sl) LIMIT ${take * 4}`;
    const rows = run(q);
    done.byClass[key] = { kind, take, rows };
    process.stdout.write(`${kind} ${rows.length} rows\n`);
    save();
    await sleep(2500);
  }
  if (!done.unesco) {
    const q = `${SELECT} ?item wdt:P1435 wd:Q9259. OPTIONAL { ?item wdt:P31 ?cls. } FILTER(?sl >= 6)${TAIL} ORDER BY DESC(?sl) LIMIT 6000`;
    done.unesco = run(q);
    process.stdout.write(`unesco ${done.unesco.length} rows\n`);
    save();
  }
}

/* ------------------------------ Wikipedia: text and lead photo ------------------------------ */

function candidates() {
  const wd = readJSON(path.join(CACHE, 'world-wd.json'), { byClass: {}, unesco: [] });
  const byQid = new Map();
  const add = (r, kind, take, unesco) => {
    const have = byQid.get(r.qid);
    if (!have) byQid.set(r.qid, { ...r, kind, take, unesco: !!unesco, kinds: new Set([kind]) });
    else { have.kinds.add(kind); have.unesco ||= !!unesco; if (!have.adm && r.adm) have.adm = r.adm; if (!have.iso && r.iso) have.iso = r.iso; }
  };
  for (const { kind, take, rows } of Object.values(wd.byClass)) rows.forEach((r) => add(r, kind, take, false));
  const unesco = new Map();
  for (const r of wd.unesco ?? []) {
    const k = r.cls && KIND_OF_CLASS[r.cls];
    const prev = unesco.get(r.qid);
    if (!prev || (k && !prev.k)) unesco.set(r.qid, { r, k });
  }
  for (const { r, k } of unesco.values()) {
    const old = /\b(historic (centre|center|district|town|city)|old (town|city)|medina|ancient city|walled city|historic (areas?|quarter)|city of)\b/i.test(`${r.label} ${r.title}`);
    add(r, old ? 'old town' : k ?? 'landmark', 0, true);
  }
  return [...byQid.values()];
}

const wikiFile = path.join(CACHE, 'world-wiki.json');
async function stageWiki() {
  const have = readJSON(wikiFile, {});
  // most widely documented places first, so a partial run is already the most useful one
  const best = new Map();
  for (const c of candidates()) best.set(c.title, Math.max(best.get(c.title) ?? 0, c.unesco ? 1000 + c.sl : c.sl));
  const titles = [...best.entries()].sort((x, y) => y[1] - x[1]).map(([t]) => t).filter((t) => !(t in have));
  console.log(`wikipedia: ${titles.length} articles to fetch`);
  for (let i = 0; i < titles.length; i += 20) {
    const batch = titles.slice(i, i + 20);
    const j = curl('https://en.wikipedia.org/w/api.php', {
      action: 'query', format: 'json', formatversion: '2', redirects: '1', prop: 'extracts|pageimages|pageprops',
      exintro: '1', explaintext: '1', exsentences: '4', exlimit: '20', piprop: 'thumbnail|name', pithumbsize: '960', ppprop: 'disambiguation',
      titles: batch.join('|'),
    });
    if (!j?.query) { console.log('batch failed', i); await sleep(5000); continue; }
    const norm = new Map((j.query.normalized ?? []).map((n) => [n.from, n.to]));
    const redir = new Map((j.query.redirects ?? []).map((n) => [n.from, n.to]));
    const pages = new Map((j.query.pages ?? []).map((p) => [p.title, p]));
    for (const t of batch) {
      let x = norm.get(t) ?? t; x = redir.get(x) ?? x;
      const p = pages.get(x);
      have[t] = p && !p.missing ? {
        title: p.title, extract: p.extract ?? '', thumb: p.thumbnail?.source, file: p.pageimage, disambig: p.pageprops && 'disambiguation' in p.pageprops,
      } : { missing: true };
    }
    fs.writeFileSync(wikiFile, JSON.stringify(have));
    process.stdout.write(`  ${Math.min(i + 20, titles.length)}/${titles.length}\n`);
    await sleep(1500);
  }
  fs.writeFileSync(wikiFile, JSON.stringify(have));
}

/* ------------------------------ Commons: licence of each photo ------------------------------ */

const imgFile = path.join(CACHE, 'world-img.json');
const stripHtml = (s) => (s ?? '').replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
async function stageImages() {
  const wiki = readJSON(wikiFile, {});
  const have = readJSON(imgFile, {});
  const files = [...new Set(Object.values(wiki).map((w) => w.file).filter(Boolean))].filter((f) => !(f in have));
  console.log(`commons: ${files.length} photos to check`);
  for (let i = 0; i < files.length; i += 40) {
    const batch = files.slice(i, i + 40);
    const j = curl('https://commons.wikimedia.org/w/api.php', {
      action: 'query', format: 'json', formatversion: '2', prop: 'imageinfo', iiprop: 'extmetadata|mime|size',
      iiextmetadatafilter: 'LicenseShortName|Artist|NonFree|Restrictions|AttributionRequired',
      titles: batch.map((f) => `File:${f}`).join('|'),
    });
    if (!j?.query) { console.log('batch failed', i); await sleep(5000); continue; }
    const norm = new Map((j.query.normalized ?? []).map((n) => [n.from, n.to]));
    const pages = new Map((j.query.pages ?? []).map((p) => [p.title, p]));
    for (const f of batch) {
      const p = pages.get(norm.get(`File:${f}`) ?? `File:${f}`);
      const ii = p?.imageinfo?.[0];
      if (!p || p.missing || !ii) { have[f] = { ok: false, why: 'not on Commons' }; continue; }
      const m = ii.extmetadata ?? {};
      const lic = stripHtml(m.LicenseShortName?.value);
      const free = /^(CC BY(-SA)?( \d(\.\d)?)?|CC0|Public domain|PD|CC BY(-SA)? \d(\.\d)? (Generic|Unported|IGO))/i.test(lic) || /^(CC[- ]BY|CC0|Public domain|PD)/i.test(lic);
      const nonfree = /true|yes/i.test(stripHtml(m.NonFree?.value));
      const okMime = /^image\/(jpeg|png|webp)$/.test(ii.mime ?? '');
      have[f] = { ok: free && !nonfree && okMime && (ii.width ?? 0) >= 500, lic, author: stripHtml(m.Artist?.value).slice(0, 70), why: !free ? `licence ${lic}` : nonfree ? 'non-free' : !okMime ? ii.mime : (ii.width ?? 0) < 500 ? 'small' : '' };
    }
    if ((i / 40) % 10 === 0) { fs.writeFileSync(imgFile, JSON.stringify(have)); process.stdout.write(`  ${Math.min(i + 40, files.length)}/${files.length}\n`); }
    await sleep(700);
  }
  fs.writeFileSync(imgFile, JSON.stringify(have));
}

/* ------------------------------ assemble ------------------------------ */

const MINUTES = (kinds) => {
  const has = (...k) => k.some((x) => kinds.includes(x));
  if (has('national park', 'mountain', 'trail', 'volcano', 'island')) return 240;
  if (has('theme park')) return 360;
  if (has('city', 'old town', 'town')) return 240;
  if (has('castle', 'palace', 'museum', 'ruins', 'lake', 'valley', 'canyon', 'park')) return 120;
  return 90;
};
const CATEGORY_BY_KIND = {
  castle: 'landmark', palace: 'landmark', 'old town': 'culture', city: 'culture', town: 'culture', village: 'culture',
  lake: 'nature', waterfall: 'nature', canyon: 'nature', glacier: 'nature', volcano: 'adventure', mountain: 'adventure',
  valley: 'nature', pass: 'adventure', beach: 'beach', island: 'beach', 'national park': 'nature', park: 'nature', forest: 'nature',
  desert: 'adventure', cave: 'adventure', 'hot spring': 'nature', temple: 'culture', church: 'culture', museum: 'culture',
  library: 'culture', bridge: 'landmark', viewpoint: 'nature', trail: 'adventure', train: 'adventure', market: 'culture',
  ruins: 'culture', 'theme park': 'adventure', street: 'culture', landmark: 'landmark',
};
const clean = (s) => (s ?? '').replace(/\s+/g, ' ').trim();
const shortExtract = (s, max = 320) => {
  const t = clean(s);
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const stop = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '));
  return stop > 120 ? cut.slice(0, stop + 1) : cut.replace(/\s+\S*$/, '') + '…';
};
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const kmBetween = (a, b) => {
  const r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
};

function stageBuild() {
  const wiki = readJSON(wikiFile, {});
  const img = readJSON(imgFile, {});
  const mine = JSON.parse(fs.readFileSync(CATALOG, 'utf8'));
  const mineTitles = new Set(mine.map((p) => p.wikiTitle).filter(Boolean).map((t) => t.toLowerCase()));
  const mineNames = mine.map((p) => ({ n: norm(p.name.split(/\s+[—–-]\s+|,|\(/)[0]), lat: p.lat, lng: p.lng }));
  const rescue = readJSON(path.join(CACHE, 'world-rescue.json'), {});
  const KEEP_NO_PHOTO = !!process.env.KEEP_NO_PHOTO;
  const dropped = [];
  const stats = { rescued: 0, noPhotoDropped: 0, candidates: 0, noArticle: 0, thin: 0, dup: 0, noCountry: 0, kept: 0, withPhoto: 0, photoRejected: 0, capped: 0 };

  const all = candidates();
  stats.candidates = all.length;
  const perKind = {};
  const out = [];
  const seenTitle = new Set();
  // Most documented first, so a per-kind cap keeps the best-known places.
  for (const c of all.sort((a, b) => b.sl - a.sl)) {
    const w = wiki[c.title];
    if (!w || w.missing || w.disambig) { stats.noArticle++; continue; }
    const text = shortExtract(w.extract);
    if (text.length < 60 || /may refer to|disambiguation/i.test(text)) { stats.thin++; continue; }
    if (!c.iso || !c.country) { stats.noCountry++; continue; }
    const key = w.title.toLowerCase();
    if (seenTitle.has(key) || mineTitles.has(key)) { stats.dup++; continue; }
    const name = (c.label && !/^Q\d+$/.test(c.label) ? c.label : w.title.replace(/\s*\(.*\)$/, '')).trim();
    const nn = norm(name);
    if (mineNames.some((m) => (m.n === nn || m.n.includes(nn) || nn.includes(m.n)) && m.n.length > 4 && kmBetween(m, c) < 8)) { stats.dup++; continue; }
    // Per-kind cap for ordinary places; World Heritage sites are always kept.
    perKind[c.kind] = (perKind[c.kind] ?? 0) + 1;
    if (!c.unesco && perKind[c.kind] > c.take) { stats.capped++; continue; }
    seenTitle.add(key);

    const kinds = [...new Set([c.kind, ...[...c.kinds].filter((k) => k !== c.kind)])];
    const row = {
      id: `wd-${c.qid.toLowerCase()}`, name, iso: c.iso, country: c.country,
      district: c.adm && !/^Q\d+$/.test(c.adm) ? c.adm : undefined,
      lat: Number(c.lat.toFixed(6)), lng: Number(c.lng.toFixed(6)),
      kinds, category: CATEGORY_BY_KIND[c.kind] ?? 'landmark', typicalMinutes: MINUTES(kinds),
      blurb: text, wikiTitle: w.title, sourceUrl: `https://en.wikipedia.org/wiki/${encodeURIComponent(w.title.replace(/ /g, '_'))}`,
      wikidata: c.qid, rank: c.sl, pool: 'world',
    };
    if (AREA_KINDS.has(c.kind)) row.approx = true;
    if (c.unesco) row.unesco = true;
    const im = w.file ? img[w.file] : undefined;
    if (w.thumb && im?.ok) {
      row.photoUrl = w.thumb;
      row.photoCredit = ['Wikimedia Commons', im.author, im.lic].filter(Boolean).join(' · ');
      stats.withPhoto++;
    } else if (w.thumb) stats.photoRejected++;
    const rescued = rescue[row.id];
    if (!row.photoUrl && rescued) { Object.assign(row, rescued); stats.rescued++; stats.withPhoto++; }
    // Every place must have a photo; those that don't are dropped (and listed in the cache for reference).
    if (!row.photoUrl && !KEEP_NO_PHOTO) { stats.noPhotoDropped++; dropped.push({ id: row.id, name: row.name, country: row.country, wikiTitle: row.wikiTitle }); continue; }
    out.push(row);
    stats.kept++;
  }
  out.sort((a, b) => a.country.localeCompare(b.country) || b.rank - a.rank);
  fs.writeFileSync(path.join(CACHE, 'world-dropped.json'), JSON.stringify(dropped));
  fs.writeFileSync(OUT, JSON.stringify(out));
  const kinds = {};
  out.forEach((r) => { kinds[r.kinds[0]] = (kinds[r.kinds[0]] ?? 0) + 1; });
  console.log(JSON.stringify(stats), `\nbytes ${fs.statSync(OUT).size}\nby kind ${JSON.stringify(kinds)}\ncountries ${new Set(out.map((r) => r.iso)).size}`);
}

if (want('wd')) await stageWikidata();
if (want('wiki')) await stageWiki();
if (want('img')) await stageImages();
if (want('build')) stageBuild();
