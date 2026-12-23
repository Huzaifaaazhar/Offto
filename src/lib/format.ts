export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const CURRENCIES = [
  { code: 'USD', sym: '$' },
  { code: 'EUR', sym: '€' },
  { code: 'GBP', sym: '£' },
  { code: 'INR', sym: '₹' },
  { code: 'PKR', sym: 'Rs ' },
  { code: 'AED', sym: 'AED ' },
  { code: 'JPY', sym: '¥' },
  { code: 'CNY', sym: 'CN¥' },
  { code: 'THB', sym: '฿' },
  { code: 'TRY', sym: '₺' },
  { code: 'AUD', sym: 'A$' },
  { code: 'CAD', sym: 'C$' },
  { code: 'CHF', sym: 'CHF ' },
  { code: 'SGD', sym: 'S$' },
  { code: 'MYR', sym: 'RM ' },
  { code: 'KRW', sym: '₩' },
  { code: 'IDR', sym: 'Rp ' },
  { code: 'SAR', sym: 'SAR ' },
  { code: 'EGP', sym: 'E£' },
  { code: 'ZAR', sym: 'R ' },
];

/** The few shown first in every currency picker. Any other 3-letter code can be typed in. */
export const COMMON_CURRENCIES = CURRENCIES.slice(0, 6);

export const symbolFor = (code: string) => CURRENCIES.find((c) => c.code === code)?.sym ?? code + ' ';

/** Whole amounts stay whole; fares like 2.5 keep their decimals. */
export const money = (amount: number, currency: string) => {
  const n = Math.round(amount * 100) / 100;
  const s = Number.isInteger(n)
    ? n.toLocaleString('en-US')
    : n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${symbolFor(currency)}${s}`;
};

/** "1,250.50" or "Rs 1250" → 1250.5 / 1250. Anything that is not a number → 0. */
export const parseAmount = (s: string) => {
  const n = Number(s.replace(/,/g, '').replace(/[^0-9.]/g, ''));
  return Number.isFinite(n) ? n : 0;
};

/** Keep only a 3-letter upper-case code while typing. */
export const normCurrency = (s: string) => s.replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 3);

/** "31.5204, 74.3587" (as copied from a map) → a pin, or null. */
const inRange = (lat: number, lng: number) => lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;

/** Coordinates from text: "31.52, 74.35", or a full Google Maps link that contains them. Short links cannot be read without opening them. */
export const parseLatLng = (s: string): { lat: number; lng: number } | null => {
  if (/https?:\/\//i.test(s)) {
    const pats = [/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/, /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/, /[?&](?:q|query|ll|center|destination)=(-?\d+(?:\.\d+)?)(?:,|%2C)\s*(-?\d+(?:\.\d+)?)/i];
    for (const re of pats) {
      const u = s.match(re);
      if (u && inRange(Number(u[1]), Number(u[2]))) return { lat: Number(u[1]), lng: Number(u[2]) };
    }
    return null;
  }
  const m = s.match(/(-?\d+(?:\.\d+)?)\s*[,; ]\s*(-?\d+(?:\.\d+)?)/);
  if (!m) return null;
  const lat = Number(m[1]);
  const lng = Number(m[2]);
  if (!(lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180)) return null;
  return { lat, lng };
};

/** A Google Maps link for a pin, or for a directions route through several pins. */
export const mapsPinUrl = (p: { lat: number; lng: number }) => `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`;
export const mapsRouteUrl = (pts: { lat: number; lng: number }[]) => {
  const f = (p: { lat: number; lng: number }) => `${p.lat},${p.lng}`;
  const mid = pts.slice(1, -1).map(f).join('|');
  return `https://www.google.com/maps/dir/?api=1&origin=${f(pts[0])}&destination=${f(pts[pts.length - 1])}${mid ? `&waypoints=${encodeURIComponent(mid)}` : ''}`;
};

export const pad = (n: number) => String(n).padStart(2, '0');

/** Minutes after midnight → "09:30" */
export const fmtTime = (mins: number) => {
  const m = ((mins % 1440) + 1440) % 1440;
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
};

export const fmtDuration = (mins: number) => {
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
};

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

export const addDaysISO = (iso: string, n: number) => {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d + n);
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
};

/** "14/03/2024" typed as day, month, year. Returns the ISO date when it is a real one, otherwise undefined. */
export function parseDmy(text: string): string | undefined {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text.trim());
  if (!m) return undefined;
  const d = +m[1], mo = +m[2], y = +m[3];
  if (y < 1900 || y > 2200) return undefined;
  const dt = new Date(y, mo - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return undefined;
  return `${y}-${pad(mo)}-${pad(d)}`;
}

/** The ISO date as it is typed: day/month/year. */
export const isoToDmy = (iso: string) => { const [y, m, d] = iso.split('-'); return `${d}/${m}/${y}`; };

const parts = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return { y, m, d, dt: new Date(y, m - 1, d) }; };
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** "Sat 5 Sep", with the year only when it is not this year ("Sat 5 Sep 2027"). The way people say a date, with no comma. */
export const fmtDay = (iso: string, now: Date = new Date()) => {
  const { y, m, d, dt } = parts(iso);
  const base = `${WEEKDAYS[dt.getDay()]} ${d} ${MONTHS[m - 1]}`;
  return y === now.getFullYear() ? base : `${base} ${y}`;
};

/** "Today", "Tomorrow" or "Yesterday" when that is true, otherwise the date as people say it. */
export const humanDay = (iso: string, now: Date = new Date()) => {
  const diff = nightsBetween(todayOf(now), iso);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  return fmtDay(iso, now);
};

const todayOf = (now: Date) => `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

/** "Sat 5 Sep", or "Day 2" when the trip has no dates yet. */
export const dayLabel = (day: { date?: string }, index: number) => (day.date ? fmtDay(day.date) : `Day ${index + 1}`);

/** "5 to 7 Sep, 3 days", "28 Sep to 2 Oct, 5 days", or just "5 days" without dates. */
export const tripRange = (days: { date?: string }[], now: Date = new Date()) => {
  const first = days[0]?.date;
  const last = days[days.length - 1]?.date;
  const n = `${days.length} ${days.length === 1 ? 'day' : 'days'}`;
  if (!first || !last) return n;
  const a = parts(first);
  const b = parts(last);
  const yr = (p: { y: number }) => (p.y === now.getFullYear() ? '' : ` ${p.y}`);
  if (first === last) return `${a.d} ${MONTHS[a.m - 1]}${yr(a)}, ${n}`;
  if (a.y === b.y && a.m === b.m) return `${a.d} to ${b.d} ${MONTHS[b.m - 1]}${yr(b)}, ${n}`;
  if (a.y === b.y) return `${a.d} ${MONTHS[a.m - 1]} to ${b.d} ${MONTHS[b.m - 1]}${yr(b)}, ${n}`;
  return `${a.d} ${MONTHS[a.m - 1]} ${a.y} to ${b.d} ${MONTHS[b.m - 1]} ${b.y}, ${n}`;
};

/** Nights between two YYYY-MM-DD dates. */
export const nightsBetween = (a: string, b: string) => {
  const [y1, m1, d1] = a.split('-').map(Number);
  const [y2, m2, d2] = b.split('-').map(Number);
  return Math.round((new Date(y2, m2 - 1, d2).getTime() - new Date(y1, m1 - 1, d1).getTime()) / 86400000);
};

export const timeAgo = (ts: number) => {
  const s = Math.max(1, Math.floor((Date.now() - ts) / 1000));
  if (s < 60) return 'just now';
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}d ago`;
  return new Date(ts).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
};

/** Haversine distance in km. */
export const distanceKm = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => {
  const R = 6371;
  const rad = (x: number) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};

export const fmtDistance = (km: number) =>
  km < 1 ? `${Math.round(km * 1000)} m` : km < 10 ? `${km.toFixed(1)} km` : `${Math.round(km).toLocaleString('en-US')} km`;

export const platformFromUrl = (url: string) => {
  const u = url.toLowerCase();
  if (u.includes('instagram.com') || u.includes('instagr.am')) return 'instagram' as const;
  if (u.includes('tiktok.com')) return 'tiktok' as const;
  if (u.includes('youtube.com') || u.includes('youtu.be')) return 'youtube' as const;
  return 'other' as const;
};

export const looksLikeLink = (s: string) => /^https?:\/\/\S+\.\S+/i.test(s.trim());

/** Compact label for a set of month indexes: "Apr–Jun, Sep–Oct". */
export function monthRanges(idx: number[]): string {
  if (!idx.length) return 'No votes yet';
  const out: string[] = [];
  let start = idx[0], prev = idx[0];
  for (let i = 1; i <= idx.length; i++) {
    const cur = idx[i];
    if (cur !== prev + 1) {
      out.push(start === prev ? MONTHS[start] : `${MONTHS[start]}–${MONTHS[prev]}`);
      start = cur;
    }
    prev = cur;
  }
  return out.join(', ');
}

