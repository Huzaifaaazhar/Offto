/**
 * The name a place wears in a title. Catalog names sometimes carry the area on the end ("Bran Castle, Bran, Brașov County"), which
 * the line under the title already says. This drops the tail pieces that only repeat the place's own city, district, state or country,
 * so a title is the thing's name and nothing else. The full name stays in the data, in search and in shared text.
 */
const GENERIC = /\b(district|county|province|region|state|city|governorate|prefecture)\b/g;
const norm = (s?: string) => (s ?? '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, '').replace(GENERIC, '').replace(/\s+/g, ' ').trim();

export function displayName(p: { name: string; city?: string; district?: string; state?: string; country?: string; region?: string }): string {
  if (!p.name.includes(',')) return p.name;
  const parts = p.name.split(',').map((s) => s.trim()).filter(Boolean);
  const where = new Set([p.city, p.district, p.state, p.country, p.region].map(norm).filter(Boolean));
  const kept = [parts[0], ...parts.slice(1).filter((s) => !where.has(norm(s)))];
  return kept.join(', ');
}
