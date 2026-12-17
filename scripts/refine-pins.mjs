// Tries to replace a guessed pin with a same-named OpenStreetMap feature close to it.
// It only writes a report (REPORT path, argv[2]); nothing in the catalog changes until the report is reviewed.
// Rules: the name must match, it must be within MAX_KM of the current pin, and a boundary or a town centre
// is never accepted for a venue. Anything doubtful is left flagged as approximate.
import fs from 'node:fs';

const cat = JSON.parse(fs.readFileSync('src/data/catalog.json', 'utf8'));
const out = process.argv[2];
const UA = 'PlaceDataBuilder/1.0';
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\b(the|and|of|de|di|la|le)\b/g, ' ').replace(/\s+/g, ' ').trim();
const km = (a, b) => { const r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r; const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const first = (n) => n.split(/\s+[—–-]\s+|,\s*|\s*\(/)[0];

const todo = cat.filter((p) => p.approx || !p.osm);
const res = [];
for (const p of todo) {
  const name = first(p.name);
  const where = [p.city || p.district, p.state, p.country].filter((v, i, a) => v && a.indexOf(v) === i).join(' ');
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&namedetails=1&q=${encodeURIComponent(`${name} ${where}`)}`;
  let hits = [];
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' } });
    if (r.status === 429) { await sleep(8000); }
    hits = r.ok ? await r.json() : [];
  } catch { /* network hiccup: leave the place flagged */ }
  const maxKm = p.osm ? 12 : 30;
  const townish = (p.kinds || []).some((k) => /village|town|city|island|region/.test(k));
  const cands = hits.map((h) => {
    const hn = h.namedetails?.name || h.name || '';
    const same = norm(hn) === norm(name) || (norm(name).length >= 5 && (norm(hn).includes(norm(name)) || norm(name).includes(norm(hn))) && norm(hn).length >= 5);
    const d = km(p, { lat: +h.lat, lng: +h.lon });
    const admin = h.category === 'boundary' || (h.category === 'place' && !townish);
    return { name: hn, osm: `${h.osm_type}/${h.osm_id}`, lat: +h.lat, lng: +h.lon, cls: `${h.category}/${h.type}`, km: +d.toFixed(2), same, admin };
  });
  const ok = cands.filter((c) => c.same && !c.admin && c.km <= maxKm).sort((a, b) => a.km - b.km)[0];
  res.push({ id: p.id, name: p.name, approx: !!p.approx, had: { lat: p.lat, lng: p.lng, osm: p.osm }, pick: ok || null, seen: cands.slice(0, 3) });
  process.stdout.write(ok ? '+' : '.');
  await sleep(1150);
}
fs.writeFileSync(out, JSON.stringify(res, null, 1));
console.log(`\n${res.filter((r) => r.pick).length}/${res.length} have a same-named feature nearby`);
