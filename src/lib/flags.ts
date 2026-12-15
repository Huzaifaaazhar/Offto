/**
 * Country flags as emoji. Works offline and costs nothing; every flag is a pair of regional
 * indicator symbols, or a tag sequence for the UK nations.
 */
const tag = (s: string) =>
  String.fromCodePoint(0x1f3f4) + [...s].map((c) => String.fromCodePoint(0xe0000 + c.charCodeAt(0))).join('') + String.fromCodePoint(0xe007f);

const SPECIAL: Record<string, string> = {
  'GB-ENG': tag('gbeng'),
  'GB-SCT': tag('gbsct'),
  'GB-WLS': tag('gbwls'),
  'GB-NIR': '🇬🇧', // Northern Ireland has no emoji flag of its own
};

export function flagEmoji(iso?: string): string {
  if (!iso) return '🌍';
  const code = iso.toUpperCase();
  if (SPECIAL[code]) return SPECIAL[code];
  if (!/^[A-Z]{2}$/.test(code)) return '🌍';
  return String.fromCodePoint(...[...code].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

/** "🇪🇪 Tallinn, Estonia" for rows and headers. Skips the city when it just repeats the country. */
export function whereLine(p: { city?: string; country?: string; iso?: string }, withFlag = true): string {
  const city = p.city && p.city !== p.country ? p.city : '';
  const text = [city, p.country].filter(Boolean).join(', ');
  return withFlag && p.iso ? `${flagEmoji(p.iso)} ${text}`.trim() : text;
}
