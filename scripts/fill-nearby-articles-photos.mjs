// For places still without a photo: the lead image of the nearest Wikipedia article (within 10 km),
// kept only if the file lives on Wikimedia Commons with an open licence. Credited as "photo of <article>".
// Run after fill-area-photos.mjs: node scripts/fill-nearby-articles-photos.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';

const here = path.dirname(fileURLToPath(import.meta.url));
const CATALOG = path.join(here, '../src/data/catalog.json');
const CACHE = path.join(here, '.cache');
const rejects = new Set(JSON.parse(fs.readFileSync(path.join(here, 'source/article-rejects.json'), 'utf8')));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let last = 0;
const strip = (h) => (h || '').replace(/<[^>]*>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();
const OK_LICENSE = /^(cc by(-sa)? [0-9.]+|cc0.*|public domain.*|pd.*)$/i;

async function get(base, params) {
  const url = `${base}?format=json&origin=*&${new URLSearchParams(params)}`;
  for (let a = 0; a < 6; a++) {
    const w = Math.max(0, 1300 - (Date.now() - last)); if (w) await sleep(w); last = Date.now();
    const res = await fetch(url, { headers: { 'User-Agent': 'PlaceDataBuilder/1.0' } });
    if (res.status === 200) return res.json();
    if (res.status === 429 || res.status >= 500) { await sleep(3000 + a * 3000); continue; }
    return null;
  }
  return undefined;
}

async function nearby(p) {
  const j = await get('https://en.wikipedia.org/w/api.php', { action: 'query', generator: 'geosearch', ggscoord: `${p.lat}|${p.lng}`, ggsradius: '10000', ggslimit: '25', prop: 'pageimages', piprop: 'thumbnail|name', pithumbsize: '1200' });
  if (j === undefined) return undefined;
  const arts = Object.values(j?.query?.pages ?? {}).sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
    .filter((a) => a.pageimage && /\.jpe?g$/i.test(a.pageimage) && (a.thumbnail?.width ?? 0) >= 900 && !/(map|logo|flag|locator|diagram|seal|coat)/i.test(a.pageimage)).slice(0, 6);
  if (!arts.length) return null;
  const c = await get('https://commons.wikimedia.org/w/api.php', { action: 'query', prop: 'imageinfo', iiprop: 'extmetadata', iiextmetadatafilter: 'LicenseShortName|Artist', titles: arts.map((a) => `File:${a.pageimage}`).join('|') });
  if (c === undefined) return undefined;
  const info = new Map(Object.values(c?.query?.pages ?? {}).map((pg) => [pg.title.replace(/^File:/, '').replace(/_/g, ' '), pg.imageinfo?.[0]?.extmetadata]));
  for (const a of arts) {
    const md = info.get(a.pageimage.replace(/_/g, ' ')); if (!md) continue;
    const lic = strip(md.LicenseShortName?.value); if (!OK_LICENSE.test(lic)) continue;
    const artist = strip(md.Artist?.value).slice(0, 40);
    return { url: a.thumbnail.source, article: a.title, file: a.pageimage, credit: `Wikimedia Commons · ${artist ? `${artist} · ` : ''}${lic} · photo of ${a.title}` };
  }
  return null;
}

const raw = JSON.parse(fs.readFileSync(CATALOG, 'utf8'));
const places = Array.isArray(raw) ? raw : raw.places;
const log = [];
for (const p of places) {
  if (p.photoUrl || rejects.has(p.id)) continue;
  const f = path.join(CACHE, `na-${crypto.createHash('md5').update(p.id).digest('hex')}.json`);
  let r;
  if (fs.existsSync(f)) r = JSON.parse(fs.readFileSync(f, 'utf8'));
  else { r = await nearby(p); if (r !== undefined) fs.writeFileSync(f, JSON.stringify(r)); }
  if (r) { p.photoUrl = r.url; p.photoCredit = r.credit; log.push(`✓ ${p.name.slice(0, 40)} ← ${r.article} (${r.file.slice(0, 40)})`); }
  else log.push(`${r === undefined ? '… rate limited' : '✗ none'}: ${p.name.slice(0, 60)}`);
}
fs.writeFileSync(CATALOG, JSON.stringify(Array.isArray(raw) ? places : { ...raw, places }));
console.log(log.join('\n'));
console.log(`\nwith photo: ${places.filter((p) => p.photoUrl).length}/${places.length}`);
