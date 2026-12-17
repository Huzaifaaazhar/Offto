#!/usr/bin/env node
/**
 * Some places got a map, flag, logo or drawing as their photo (Wikipedia's lead image for a region is often one).
 * This finds them, looks for a real photo with rescue-photos.mjs, and swaps it in.
 *
 *   node scripts/fix-bad-photos.mjs prepare   -> writes scripts/.cache/fix-input.json (needs the network for Wikidata ids)
 *   RESCUE_INPUT=scripts/.cache/fix-input.json RESCUE_OUT=scripts/.cache/fix-out.json RESCUE_STATE=scripts/.cache/fix-state.json \
 *     SKIP_OPENVERSE=1 node scripts/rescue-photos.mjs
 *   node scripts/fix-bad-photos.mjs apply     -> swaps found photos in; world places with none are dropped, curated ones are listed
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const CACHE = path.join(here, '.cache');
const CAT = path.join(here, '../src/data/catalog.json');
const WORLD = path.join(here, '../src/data/world.json');
const read = (f, d) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : d);
const UA = 'PlaceDataBuilder/1.0';

/** Anything that is clearly not a photograph of the place. */
export const MAPLIKE = /(flag[_ ]of|coat[_ ]of|locator|location[_ ]map|\bmap\b|map[_ .\-(]|_map|maps|karte|mapa|logo|satellite|topograph|relief|diagram|\bplan\b|plattegrond|outline|sketch|engraving|lithograph|special_marker|emblem|\bseal\b|\.svg|_flag\b|flag\.)/i;
export const fileOf = (u) => decodeURIComponent(u.split('/').pop().split('?')[0]).replace(/^\d+px-/, '');
export const isBad = (p) => {
  if (!p.photoUrl || p.photoUrl.startsWith('local:')) return null;
  const f = fileOf(p.photoUrl);
  if (MAPLIKE.test(f)) return 'map';        // a map, flag, logo or drawing: never acceptable
  if (!/\.(jpe?g|webp)$/i.test(f)) return 'format'; // a png/gif: usually a graphic, sometimes a real photo
  return null;
};

function curl(url, params) {
  for (let i = 0; i < 12; i++) {
    const args = ['-s', '-m', '60', '-A', UA, '-D', '-', '-w', '\n%{http_code}', '-G', url];
    for (const [k, v] of Object.entries(params)) args.push('--data-urlencode', `${k}=${v}`);
    const r = spawnSync('curl', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    const out = r.stdout ?? '';
    const code = Number(out.slice(out.lastIndexOf('\n') + 1));
    const split = out.lastIndexOf('\r\n\r\n');
    if (code === 200) { try { return JSON.parse(out.slice(split + 4, out.lastIndexOf('\n'))); } catch { /* retry */ } }
    const ra = Number(/retry-after:\s*(\d+)/i.exec(out.slice(0, split))?.[1]);
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, (Number.isFinite(ra) ? ra + 1 : 5) * 1000);
  }
  return null;
}

const mode = process.argv[2];
const cat = read(CAT, []);
const world = read(WORLD, []);

if (mode === 'prepare') {
  const items = [...cat.map((p) => ({ ...p, _pool: 'curated' })), ...world.map((p) => ({ ...p, _pool: 'world' }))].filter((p) => isBad(p));
  const need = items.filter((p) => !p.wikidata && p.wikiTitle);
  for (let i = 0; i < need.length; i += 40) {
    const b = need.slice(i, i + 40);
    const j = curl('https://en.wikipedia.org/w/api.php', { action: 'query', format: 'json', formatversion: '2', redirects: '1', prop: 'pageprops', ppprop: 'wikibase_item', titles: b.map((p) => p.wikiTitle).join('|') });
    const byTitle = new Map();
    for (const pg of j?.query?.pages ?? []) byTitle.set(pg.title, pg.pageprops?.wikibase_item);
    const norm = new Map((j?.query?.normalized ?? []).concat(j?.query?.redirects ?? []).map((n) => [n.from, n.to]));
    for (const p of b) { let t = p.wikiTitle; for (let k = 0; k < 3 && norm.has(t); k++) t = norm.get(t); p.wikidata = byTitle.get(t); }
  }
  const input = items.filter((p) => p.wikidata).map((p) => ({ id: p.id, name: p.name, wikidata: p.wikidata, wikiTitle: p.wikiTitle, lat: p.lat, lng: p.lng, country: p.country, approx: p.approx, _pool: p._pool, _kind: isBad(p) }));
  fs.writeFileSync(path.join(CACHE, 'fix-input.json'), JSON.stringify(input));
  console.log('bad photos:', items.length, '| with a Wikidata id:', input.length, '| curated', input.filter((p) => p._pool === 'curated').length, '| map-like', input.filter((p) => p._kind === 'map').length);
} else if (mode === 'apply') {
  const out = read(path.join(CACHE, 'fix-out.json'), {});
  const input = read(path.join(CACHE, 'fix-input.json'), []);
  const kind = new Map(input.map((p) => [p.id, p._kind]));
  const stats = { swapped: 0, droppedWorld: 0, keptFormat: 0, curatedStuck: [] };
  const fix = (arr, pool) => arr.filter((p) => {
    const bad = isBad(p);
    if (!bad) return true;
    const r = out[p.id];
    if (r?.photoUrl && !isBad(r)) { p.photoUrl = r.photoUrl; p.photoCredit = r.photoCredit; if (r.photoPage) p.photoPage = r.photoPage; else delete p.photoPage; stats.swapped++; return true; }
    if (bad === 'format') { stats.keptFormat++; return true; } // a png/gif that is probably still a photo
    if (pool === 'world') { stats.droppedWorld++; return false; }
    stats.curatedStuck.push(`${p.id} | ${fileOf(p.photoUrl).slice(0, 60)}`);
    return true;
  });
  const nc = fix(cat, 'curated'), nw = fix(world, 'world');
  fs.writeFileSync(CAT, JSON.stringify(nc));
  fs.writeFileSync(WORLD, JSON.stringify(nw));
  console.log(JSON.stringify({ ...stats, curatedStuck: undefined }), '\ncurated places still on a map/flag/logo:\n' + stats.curatedStuck.join('\n'));
} else console.log('usage: prepare | apply');
