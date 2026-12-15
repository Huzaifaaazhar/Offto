// Last resort for places with no photo of their own: the nearest openly licensed Wikimedia Commons
// photo within 10 km of the pin, credited as "photo of the area" so nobody is told it is the place itself.
// Run after fill-photos.mjs: node scripts/fill-area-photos.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';

const here = path.dirname(fileURLToPath(import.meta.url));
const CATALOG = path.join(here, '../src/data/catalog.json');
const CACHE = path.join(here, '.cache');
const rejects = new Set(JSON.parse(fs.readFileSync(path.join(here, 'source/area-rejects.json'), 'utf8')));
const API = 'https://commons.wikimedia.org/w/api.php';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let last = 0;
const strip = (h) => (h || '').replace(/<[^>]*>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();
const OK_LICENSE = /^(cc by(-sa)? [0-9.]+|cc0.*|public domain.*|pd.*)$/i;
const BAD = /(map|logo|flag|coat[ _]of|locator|diagram|stamp|plan[ _]of|poster|screenshot|icon|sign|plaque|memorial|bus|train|railway|station|car[ _]|portrait|interior|menu|people|team|player|crowd|festival|interview|bike|bicycle|truck|van[ _])/i;

async function get(params) {
  const url = `${API}?format=json&origin=*&${new URLSearchParams(params)}`;
  for (let a = 0; a < 6; a++) {
    const w = Math.max(0, 1300 - (Date.now() - last)); if (w) await sleep(w); last = Date.now();
    const res = await fetch(url, { headers: { 'User-Agent': 'PlaceDataBuilder/1.0' } });
    if (res.status === 200) return res.json();
    if (res.status === 429 || res.status >= 500) { await sleep(3000 + a * 3000); continue; }
    return null;
  }
  return undefined;
}

async function area(p) {
  const j = await get({ action: 'query', generator: 'geosearch', ggscoord: `${p.lat}|${p.lng}`, ggsradius: '10000', ggslimit: '40', ggsnamespace: '6', prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiurlwidth: '1200', iiextmetadatafilter: 'LicenseShortName|Artist' });
  if (j === undefined) return undefined;
  const pages = Object.values(j?.query?.pages ?? {}).sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
  for (const pg of pages) {
    const ii = pg.imageinfo?.[0]; if (!ii || ii.mime !== 'image/jpeg' || ii.width < 1000 || ii.height < 600 || ii.width < ii.height) continue;
    const title = pg.title.replace(/^File:/, ''); if (BAD.test(title)) continue;
    const md = ii.extmetadata ?? {}; const lic = strip(md.LicenseShortName?.value); if (!OK_LICENSE.test(lic)) continue;
    const artist = strip(md.Artist?.value).slice(0, 40);
    return { url: ii.thumburl ?? ii.url, page: ii.descriptionurl, title, credit: `Wikimedia Commons${artist ? ` · ${artist}` : ''} · ${lic} · photo of the area` };
  }
  return null;
}

const raw = JSON.parse(fs.readFileSync(CATALOG, 'utf8'));
const places = Array.isArray(raw) ? raw : raw.places;
const log = [];
for (const p of places) {
  if (p.photoUrl || rejects.has(p.id)) continue;
  const f = path.join(CACHE, `ar-${crypto.createHash('md5').update(p.id).digest('hex')}.json`);
  let r;
  if (fs.existsSync(f)) r = JSON.parse(fs.readFileSync(f, 'utf8'));
  else { r = await area(p); if (r !== undefined) fs.writeFileSync(f, JSON.stringify(r)); }
  if (r) { p.photoUrl = r.url; p.photoCredit = r.credit; p.photoPage = r.page; log.push(`✓ ${p.name.slice(0, 50)} ← ${r.title.slice(0, 60)}`); }
  else log.push(`${r === undefined ? '… rate limited' : '✗ none'}: ${p.name.slice(0, 60)}`);
}
fs.writeFileSync(CATALOG, JSON.stringify(Array.isArray(raw) ? places : { ...raw, places }));
console.log(log.join('\n'));
console.log(`\nwith photo: ${places.filter((p) => p.photoUrl).length}/${places.length}`);
