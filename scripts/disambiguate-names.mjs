// Places that share a name in one country (Jantar Mantar, Doge's Palace, Plaza de España) are different places in
// different cities. Give each its city in the name so they can be told apart in search and lists; the plain name stays
// as an alias, so searching "Jantar Mantar" still finds both. Safe to re-run.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const file = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src/data/world.json');
const rows = JSON.parse(fs.readFileSync(file, 'utf8'));
const FIX = {
  'wd-q508634': ['Jantar Mantar', 'Jaipur'],
  'wd-q2045115': ['Jantar Mantar', 'New Delhi'],
  'wd-q189883': ["Doge's Palace", 'Venice'],
  'wd-q2047566': ["Doge's Palace", 'Genoa'],
  'wd-q1326261': ['Plaza de España', 'Madrid'],
  'wd-q956018': ['Plaza de España', 'Seville'],
};
for (const r of rows) {
  const f = FIX[r.id];
  if (!f) continue;
  r.name = `${f[0]}, ${f[1]}`;
  r.city = r.city || f[1];
  r.aliases = [...new Set([...(r.aliases ?? []), f[0]])];
  console.log('renamed', r.id, '->', r.name);
}
fs.writeFileSync(file, JSON.stringify(rows));
