// Adds hand-written places from scripts/source/added-places.json to src/data/catalog.json.
// Safe to re-run: an entry with the same id is replaced. Category and typical time come from the kinds.
// Every entry needs a photo (the app has no place without an image), so entries without one are refused.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const CATALOG = path.join(here, '../src/data/catalog.json');
const SOURCE = path.join(here, 'source/added-places.json');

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
const MINUTES = (kinds) => (kinds.some((k) => ['national park', 'mountain', 'trail', 'volcano', 'island'].includes(k)) ? 240 : kinds.some((k) => ['valley', 'lake', 'castle', 'museum'].includes(k)) ? 120 : 90);

const catalog = JSON.parse(fs.readFileSync(CATALOG, 'utf8'));
const places = Array.isArray(catalog) ? catalog : catalog.places;
const added = JSON.parse(fs.readFileSync(SOURCE, 'utf8'));
for (const a of added) {
  if (!a.photoUrl) throw new Error(`${a.name}: no photo, so it is not added`);
  const row = { ...a, category: CATEGORY_OF(a.kinds), typicalMinutes: MINUTES(a.kinds) };
  const i = places.findIndex((p) => p.id === a.id);
  if (i >= 0) places[i] = { ...places[i], ...row };
  else places.push(row);
  console.log(i >= 0 ? 'updated' : 'added', a.id);
}
fs.writeFileSync(CATALOG, JSON.stringify(Array.isArray(catalog) ? places : { ...catalog, places }));
