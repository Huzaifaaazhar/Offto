// Fills in photos for catalog places that have none, using only openly licensed images
// from Wikimedia Commons (CC BY, CC BY-SA, CC0, public domain). No API key needed.
//   1) images taken near the pin whose title/description matches the place name
//   2) a Commons file search for the place name
//   3) nature/beach places only: the closest openly licensed photo within 800 m, labelled "nearby"
// Results are cached in scripts/.cache/ph-*.json. Run: node scripts/fill-photos.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';

const here = path.dirname(fileURLToPath(import.meta.url));
const CATALOG = path.join(here, '../src/data/catalog.json');
const CACHE = path.join(here, '.cache');
fs.mkdirSync(CACHE, { recursive: true });
const UA = 'PlaceDataBuilder/1.0';
const API = 'https://commons.wikimedia.org/w/api.php';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let last = 0;

const norm = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’'`]/g, '');
const STOP = new Set('the and near of de la del da di du des le el al at in on by to for from with without old new town city village castle lake beach park national valley falls fall waterfall bay island islands house garden gardens bridge road street mountain mountains river trail viewpoint point hot springs museum cafe restaurant hotel bar club market lane square church cathedral palace abbey station pass peak hill hills forest reserve trek camp campsite resort spa pool market tower temple shrine lagoon walkway experience mini japanese themed'.split(' '));

const tokensOf = (name) => {
  const head = name.split(/\s[—–-]\s|,|\(/)[0];
  return norm(head).split(/[^a-z0-9]+/).filter((t) => t.length >= 3 && !STOP.has(t));
};

const get = async (params) => {
  const url = `${API}?format=json&origin=*&${new URLSearchParams(params)}`;
  for (let attempt = 0; attempt < 6; attempt++) {
    const wait = Math.max(0, 1300 - (Date.now() - last)); if (wait) await sleep(wait); last = Date.now();
    const res = await fetch(url, { headers: { 'User-Agent': UA } });
    if (res.status === 200) return res.json();
    if (res.status === 429 || res.status >= 500) { await sleep(3000 + attempt * 3000); continue; }
    return null;
  }
  return undefined;
};

const strip = (h) => (h || '').replace(/<[^>]*>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();
const OK_LICENSE = /^(cc by(-sa)? [0-9.]+|cc by(-sa)? [0-9.]+ [a-z]+|cc0.*|public domain.*|pd.*)$/i;
const BAD_NAME = /(map|logo|flag|coat[ _]of|locator|diagram|stamp|plan[ _]of|poster|screenshot|icon|sign)\b/i;

const candidatesFrom = (j) => {
  const pages = Object.values(j?.query?.pages ?? {});
  const out = [];
  for (const pg of pages) {
    const ii = pg.imageinfo?.[0]; if (!ii) continue;
    if (ii.mime !== 'image/jpeg') continue;
    if ((ii.width ?? 0) < 900 || (ii.height ?? 0) < 500) continue;
    const title = pg.title.replace(/^File:/, '');
    if (BAD_NAME.test(title)) continue;
    const md = ii.extmetadata ?? {};
    const lic = strip(md.LicenseShortName?.value);
    if (!OK_LICENSE.test(lic)) continue;
    out.push({
      title, url: ii.thumburl ?? ii.url, page: ii.descriptionurl, w: ii.width, lic,
      artist: strip(md.Artist?.value).slice(0, 40), desc: strip(md.ImageDescription?.value).slice(0, 300),
      dist: pg.coordinates ? undefined : undefined, idx: pg.index ?? 0,
    });
  }
  return out;
};

const IIPROPS = { prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiurlwidth: '1200', iiextmetadatafilter: 'LicenseShortName|Artist|ImageDescription' };

const score = (c, toks) => {
  if (!toks.length) return 0;
  const hay = norm(`${c.title} ${c.desc}`);
  const hit = toks.filter((t) => hay.includes(t)).length;
  return hit / toks.length >= 0.6 ? hit : 0;
};

const credit = (c, nearby) => `Wikimedia Commons${c.artist ? ` · ${c.artist}` : ''} · ${c.lic}${nearby ? ' · taken nearby' : ''}`;

const cacheFile = (id) => path.join(CACHE, `ph-${crypto.createHash('md5').update(id).digest('hex')}.json`);

async function findPhoto(p) {
  const toks = tokensOf(p.name);
  const radius = p.approx ? 5000 : 2500;
  const geo = await get({ action: 'query', generator: 'geosearch', ggscoord: `${p.lat}|${p.lng}`, ggsradius: String(radius), ggslimit: '50', ggsnamespace: '6', ...IIPROPS });
  if (geo === undefined) return undefined;
  const cands = candidatesFrom(geo);
  let best = cands.map((c) => ({ c, s: score(c, toks) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s || b.c.w - a.c.w)[0];
  if (best) return { url: best.c.url, credit: credit(best.c), page: best.c.page, how: 'geo+name' };

  if (toks.length) {
    const q = `${toks.join(' ')}`;
    const srch = await get({ action: 'query', generator: 'search', gsrnamespace: '6', gsrsearch: `${q} ${p.country ?? ''}`.trim(), gsrlimit: '15', ...IIPROPS });
    if (srch === undefined) return undefined;
    const sc = candidatesFrom(srch).map((c) => ({ c, s: toks.filter((t) => norm(c.title).includes(t)).length })).filter((x) => x.s === toks.length).sort((a, b) => b.c.w - a.c.w)[0];
    if (sc) return { url: sc.c.url, credit: credit(sc.c), page: sc.c.page, how: 'search' };
  }

  if ((p.category === 'nature' || p.category === 'beach') && !p.approx) {
    const near = candidatesFrom(await get({ action: 'query', generator: 'geosearch', ggscoord: `${p.lat}|${p.lng}`, ggsradius: '800', ggslimit: '10', ggsnamespace: '6', ...IIPROPS }) ?? {});
    near.sort((a, b) => a.idx - b.idx);
    if (near[0]) return { url: near[0].url, credit: credit(near[0], true), page: near[0].page, how: 'nearby' };
  }
  return null;
}

const raw = JSON.parse(fs.readFileSync(CATALOG, 'utf8'));
const places = Array.isArray(raw) ? raw : raw.places;
const rejects = new Set(JSON.parse(fs.readFileSync(path.join(here, 'source/photo-rejects.json'), 'utf8'))); // matches checked by eye and found wrong
const log = [];
let n = 0, got = 0;
for (const p of places) {
  if (p.photoUrl || rejects.has(p.id)) continue;
  n++;
  const f = cacheFile(p.id);
  let r;
  if (fs.existsSync(f)) r = JSON.parse(fs.readFileSync(f, 'utf8'));
  else { r = await findPhoto(p); if (r !== undefined) fs.writeFileSync(f, JSON.stringify(r)); }
  if (r) { p.photoUrl = r.url; p.photoCredit = r.credit; p.photoPage = r.page; got++; log.push(`✓ [${r.how}] ${p.name.slice(0, 50)} ← ${r.url.split('/').pop().slice(0, 60)}`); }
  else log.push(`${r === undefined ? '… rate limited' : '✗ none'}: ${p.name.slice(0, 60)}`);
  if (n % 10 === 0) console.log(`${n} done, ${got} photos`);
}
fs.writeFileSync(CATALOG, JSON.stringify(Array.isArray(raw) ? places : { ...raw, places }));
console.log(log.join('\n'));
console.log(`\nwith photo: ${places.filter((p) => p.photoUrl).length}/${places.length}`);
