#!/usr/bin/env node
/**
 * Finds a photo for every world place that has none yet, and records it in scripts/.cache/world-rescue.json
 * (build-world.mjs merges that file and drops any place that still has no photo).
 *
 * Search order, stopping at the first photo that is freely licensed and large enough:
 *   1. the photo Wikidata lists for the place (P18)
 *   2. other photos used in the place's own Wikipedia article
 *   3. Commons photos geotagged at the pin whose title names the place
 *   4. Openverse (openly licensed photos from Flickr, museums and others) whose title names the place
 * Only CC BY, CC BY-SA, CC0 and public domain photos are accepted; every photo carries a credit.
 * Usage: node scripts/rescue-photos.mjs   (resumable; input is world.json built with KEEP_NO_PHOTO=1)
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const CACHE = path.join(here, '.cache');
// RESCUE_INPUT / RESCUE_OUT / RESCUE_STATE let fix-bad-photos.mjs run the same search over places that have a map, flag or logo as their photo.
const WORLD = process.env.RESCUE_INPUT ?? path.join(here, '../src/data/world.json');
const OUTF = process.env.RESCUE_OUT ?? path.join(CACHE, 'world-rescue.json');
const STATE = process.env.RESCUE_STATE ?? path.join(CACHE, 'rescue-state.json');
const UA = 'PlaceDataBuilder/1.0';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const readJSON = (f, d) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : d);
const save = (f, o) => fs.writeFileSync(f, JSON.stringify(o));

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

const stripHtml = (s) => (s ?? '').replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/\s+/g, ' ').trim();
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const words = (s) => norm(s).split(' ').filter((w) => w.length >= 4 && !/^(the|and|national|park|church|temple|museum|castle|palace|lake|mountain|river|island|square|garden|gardens|cathedral|monastery|mosque|ruins|old|town|city)$/.test(w));
const namedBy = (title, name) => { const t = norm(title); const w = words(name); return w.length > 0 && (w.every((x) => t.includes(x)) || (w.length > 1 && w.filter((x) => t.includes(x)).length >= Math.ceil(w.length * 0.6))); };
const FREE = /^(CC BY(-SA)?|CC0|Public domain|PD)/i;
const NOISE = /(\.svg|\.gif|\.ogg|\.webm|\.pdf|\.tiff?|flag[_ ]of|coat[_ ]of|locator|location[_ ]map|map[_ .]|blank|logo|icon|symbol|commons-|wikisource|wikimedia|question_book|ambox|edit-|crystal|nuvola|padlock|increase|decrease|steady|red[_ ]pog|stub|disambig|portal|wiktionary|folder|speaker|mapa|karte|plan[_ .]|diagram|\bseal\b|emblem|signature|autograph|\\bmap\\b|maps|satellite|\\biss\\d|modis|nasa|outline|names|schematic|illustration|collage|stamp|portrait|batch|panoramio_\\(\\d+\\)|louvre_ao|tablet|cuneiform|papier|sketch|engraving|lithograph|painting|drawing|poster|banner|cover|minnikhanov|riot|louvre_ao|british_?museum|sentinel|_lrg|osm|openstreetmap|satellit|clay_|pottery|jars|bill_of_sale|woman_head|keramik|figure_\\d|fig\\d|manuscript|bust|folio|page_\\d|vol_\\d|btv1b|gallica|aerial_view_of_the_map)/i;

const places = readJSON(WORLD, []).filter((p) => !p.photoUrl);
const state = readJSON(STATE, { p18: {}, art: {}, gone: {}, info: {}, geo: {}, ov: {} });
const out = readJSON(OUTF, {});
console.log('places without a photo:', places.length, '| already rescued:', Object.keys(out).length);

async function stageP18() {
  const todo = places.filter((p) => !(p.wikidata in state.p18));
  for (let i = 0; i < todo.length; i += 100) {
    const b = todo.slice(i, i + 100);
    const q = `SELECT ?item ?img WHERE { VALUES ?item { ${b.map((p) => `wd:${p.wikidata}`).join(' ')} } ?item wdt:P18 ?img. }`;
    const j = curl('https://query.wikidata.org/sparql', { query: q, format: 'json' }, { accept: 'application/sparql-results+json', tries: 6 });
    if (!j) continue;
    for (const p of b) state.p18[p.wikidata] = [];
    for (const r of j.results.bindings) {
      const q2 = r.item.value.split('/').pop();
      const f = decodeURIComponent(r.img.value.split('/Special:FilePath/').pop()).replace(/_/g, ' ');
      state.p18[q2].push(f);
    }
    save(STATE, state); console.log('p18', Math.min(i + 100, todo.length), '/', todo.length);
    await sleep(1500);
  }
}

async function stageArticles() {
  const todo = places.filter((p) => !(p.wikiTitle in state.art));
  for (let i = 0; i < todo.length; i += 20) {
    const b = todo.slice(i, i + 20);
    const j = curl('https://en.wikipedia.org/w/api.php', { action: 'query', format: 'json', formatversion: '2', redirects: '1', prop: 'images', imlimit: '500', titles: b.map((p) => p.wikiTitle).join('|') });
    if (!j?.query) continue;
    const norm1 = new Map((j.query.normalized ?? []).map((n) => [n.from, n.to]));
    const redir = new Map((j.query.redirects ?? []).map((n) => [n.from, n.to]));
    const pages = new Map((j.query.pages ?? []).map((pg) => [pg.title, pg]));
    for (const p of b) {
      let t = norm1.get(p.wikiTitle) ?? p.wikiTitle; t = redir.get(t) ?? t;
      state.art[p.wikiTitle] = (pages.get(t)?.images ?? []).map((x) => x.title.replace(/^File:/, '')).filter((f) => !NOISE.test(f) && /\.(jpe?g|png|webp)$/i.test(f));
    }
    save(STATE, state); console.log('articles', Math.min(i + 20, todo.length), '/', todo.length);
    await sleep(1500);
  }
}

// Commons licence + a 960 px thumbnail for each candidate file, 40 at a time.
async function checkFiles(files) {
  const todo = [...new Set(files)].filter((f) => !(f in state.info));
  for (let i = 0; i < todo.length; i += 40) {
    const b = todo.slice(i, i + 40);
    const j = curl('https://commons.wikimedia.org/w/api.php', {
      action: 'query', format: 'json', formatversion: '2', prop: 'imageinfo', iiprop: 'extmetadata|mime|size|url', iiurlwidth: '960',
      iiextmetadatafilter: 'LicenseShortName|Artist|NonFree', titles: b.map((f) => `File:${f}`).join('|'),
    });
    if (!j?.query) continue;
    const n1 = new Map((j.query.normalized ?? []).map((n) => [n.from, n.to]));
    const pages = new Map((j.query.pages ?? []).map((pg) => [pg.title, pg]));
    for (const f of b) {
      const ii = pages.get(n1.get(`File:${f}`) ?? `File:${f}`)?.imageinfo?.[0];
      if (!ii) { state.info[f] = { ok: false }; continue; }
      const m = ii.extmetadata ?? {};
      const lic = stripHtml(m.LicenseShortName?.value);
      const ok = FREE.test(lic) && !/true|yes/i.test(stripHtml(m.NonFree?.value)) && /^image\/(jpeg|png|webp)$/.test(ii.mime ?? '') && (ii.width ?? 0) >= 500 && (ii.height ?? 0) >= 320;
      state.info[f] = { ok, lic, author: stripHtml(m.Artist?.value).slice(0, 70), thumb: ii.thumburl ?? ii.url };
    }
    save(STATE, state); console.log('check', Math.min(i + 40, todo.length), '/', todo.length);
    await sleep(1500);
  }
}

const okFile = (f) => !NOISE.test(f) && /\.(jpe?g|webp)$/i.test(f);
const take = (p, files) => {
  for (const f of files) {
    if (!okFile(f)) continue;
    const i = state.info[f];
    if (i?.ok) { out[p.id] = { photoUrl: i.thumb, photoCredit: ['Wikimedia Commons', i.author, i.lic].filter(Boolean).join(' · '), photoPage: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(f.replace(/ /g, '_'))}` }; return true; }
  }
  return false;
};
const rankByName = (p, files) => [...files].sort((a, b) => Number(namedBy(b, p.name)) - Number(namedBy(a, p.name)));

async function stageGeo(list) {
  for (const p of list) {
    if (p.id in state.geo) continue;
    const radius = p.approx ? 5000 : 600;
    const j = curl('https://commons.wikimedia.org/w/api.php', { action: 'query', format: 'json', formatversion: '2', list: 'geosearch', gscoord: `${p.lat}|${p.lng}`, gsradius: String(radius), gsnamespace: '6', gslimit: '30' });
    state.geo[p.id] = (j?.query?.geosearch ?? []).map((g) => g.title.replace(/^File:/, '')).filter((f) => !NOISE.test(f) && /\.(jpe?g|png|webp)$/i.test(f) && namedBy(f, p.name)).slice(0, 4);
    if (Object.keys(state.geo).length % 15 === 0) { save(STATE, state); console.log('geo', Object.keys(state.geo).length); }
    await sleep(1200);
  }
  save(STATE, state);
}

async function stageOpenverse(list) {
  for (const p of list) {
    if (p.id in state.ov) continue;
    const j = curl('https://api.openverse.org/v1/images/', { q: `${p.name} ${p.country}`, license_type: 'commercial,modification', page_size: '12', mature: 'false' }, { tries: 3 });
    let hit = null;
    for (const r of j?.results ?? []) {
      if (!r.url || !/^https:\/\//.test(r.url) || /nc|nd/.test(r.license ?? '') || (r.width ?? 0) < 700 || (r.height ?? 0) < 400 || !namedBy(r.title ?? '', p.name)) continue;
      const lic = r.license === 'cc0' ? 'CC0' : r.license === 'pdm' ? 'Public domain' : `CC ${String(r.license).toUpperCase()} ${r.license_version ?? ''}`.trim();
      hit = { photoUrl: r.url, photoCredit: [r.source ?? 'Openverse', stripHtml(r.creator ?? '').slice(0, 70), lic].filter(Boolean).join(' · '), photoPage: r.foreign_landing_url };
      break;
    }
    state.ov[p.id] = hit ?? { none: true };
    if (hit) out[p.id] = hit;
    if (Object.keys(state.ov).length % 15 === 0) { save(STATE, state); save(OUTF, out); console.log('openverse', Object.keys(state.ov).length); }
    await sleep(2500);
  }
  save(STATE, state); save(OUTF, out);
}

await stageP18();
await stageArticles();
const named = (p, f) => namedBy(f, p.name) || namedBy(f, p.wikiTitle ?? '');
const cand = (p) => [...(state.p18[p.wikidata] ?? []).filter(okFile), ...(state.art[p.wikiTitle] ?? []).filter((f) => named(p, f)).slice(0, 5)];
await checkFiles(places.flatMap(cand));
for (const p of places) if (!(p.id in out)) take(p, cand(p));
save(OUTF, out);
console.log('after Wikidata + article photos:', Object.keys(out).length, 'rescued;', places.filter((p) => !(p.id in out)).length, 'left');

let left = places.filter((p) => !(p.id in out));
await stageGeo(left);
await checkFiles(left.flatMap((p) => state.geo[p.id] ?? []));
for (const p of left) take(p, state.geo[p.id] ?? []);
save(OUTF, out);
console.log('after Commons geosearch:', Object.keys(out).length, 'rescued;', places.filter((p) => !(p.id in out)).length, 'left');

left = places.filter((p) => !(p.id in out));
if (!process.env.SKIP_OPENVERSE) await stageOpenverse(left);
console.log('after Openverse:', Object.keys(out).length, 'rescued;', places.filter((p) => !(p.id in out)).length, 'still without a photo');

// 5. Last resort: search Commons files by the place's name (title must name it), then check the licence as above.
async function stageCommonsSearch(list) {
  state.cs = state.cs ?? {};
  for (const p of list) {
    if (p.id in state.cs) continue;
    const j = curl('https://commons.wikimedia.org/w/api.php', { action: 'query', format: 'json', formatversion: '2', list: 'search', srnamespace: '6', srsearch: `${p.name} ${p.country}`, srlimit: '20' });
    state.cs[p.id] = (j?.query?.search ?? []).map((g) => g.title.replace(/^File:/, '')).filter((f) => !NOISE.test(f) && /\.(jpe?g|png|webp)$/i.test(f) && namedBy(f, p.name)).slice(0, 5);
    await sleep(1200);
  }
  save(STATE, state);
}
left = places.filter((p) => !(p.id in out));
await stageCommonsSearch(left);
await checkFiles(left.flatMap((p) => state.cs[p.id] ?? []));
for (const p of left) take(p, state.cs[p.id] ?? []);
save(OUTF, out);
console.log('after Commons name search:', Object.keys(out).length, 'rescued;', places.filter((p) => !(p.id in out)).length, 'still without a photo');

// 6. The place's own Commons category (Wikidata P373): any free photo filed there is a photo of the place.
async function stageCategory(list) {
  state.cat = state.cat ?? {};
  const todo = list.filter((p) => !(p.id in state.cat));
  if (todo.length) {
    const q = `SELECT ?item ?cat WHERE { VALUES ?item { ${todo.map((p) => `wd:${p.wikidata}`).join(' ')} } ?item wdt:P373 ?cat. }`;
    const j = curl('https://query.wikidata.org/sparql', { query: q, format: 'json' }, { accept: 'application/sparql-results+json', tries: 4 });
    const cats = new Map((j?.results?.bindings ?? []).map((r) => [r.item.value.split('/').pop(), r.cat.value]));
    for (const p of todo) {
      const cat = cats.get(p.wikidata);
      let files = [];
      if (cat) {
        const m = curl('https://commons.wikimedia.org/w/api.php', { action: 'query', format: 'json', formatversion: '2', list: 'categorymembers', cmtitle: `Category:${cat}`, cmtype: 'file', cmlimit: '30' });
        files = (m?.query?.categorymembers ?? []).map((g) => g.title.replace(/^File:/, '')).filter((f) => !NOISE.test(f) && /\.(jpe?g|png|webp)$/i.test(f)).slice(0, 8);
        await sleep(1200);
      }
      state.cat[p.id] = files;
    }
    save(STATE, state);
  }
}
left = places.filter((p) => !(p.id in out));
await stageCategory(left);
await checkFiles(left.flatMap((p) => state.cat[p.id] ?? []));
for (const p of left) take(p, rankByName(p, state.cat[p.id] ?? []));
save(OUTF, out);
console.log('after Commons category:', Object.keys(out).length, 'rescued;', places.filter((p) => !(p.id in out)).length, 'still without a photo');
