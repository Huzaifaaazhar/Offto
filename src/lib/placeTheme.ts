import { useEffect, useMemo, useState } from 'react';
import { dark, light, type Palette } from '@/theme';
import { CATEGORY } from '@/components/PlaceArt';
import type { Category } from '@/data/types';
import { cachedPalette, paletteFor } from '@/lib/palettes';
import type { Four } from '@/lib/imageColors';

/**
 * A place page is tinted from its own photo. The four colours (dominant, accent, deep, light) are read from the
 * picture on the device the first time it is needed (see lib/palettes.ts), so there is no colour table to keep in step
 * with the catalog. Places without a usable photo use the colours of their contour art.
 * The result is a full theme Palette, so every card, button, chart and chip inside the page re-colours by itself.
 */

type HSL = { h: number; s: number; l: number };
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgbToHsl([r, g, b]: [number, number, number]): HSL {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min, s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: h / 6, s, l };
}
function hslToHex(h: number, s: number, l: number): string {
  const f = (n: number) => {
    const k = (n + h * 12) % 12, a = s * Math.min(l, 1 - l);
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return '#' + [f(0), f(8), f(4)].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
}
function luminance(hex: string) {
  const [r, g, b] = hexToRgb(hex).map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a: string, b: string) {
  const la = luminance(a), lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
/** Moves a colour's lightness away from the background until it reads at the given contrast. */
function readable(h: number, s: number, l: number, bg: string, min: number, towardDark: boolean) {
  let L = l;
  for (let i = 0; i < 40 && contrast(hslToHex(h, s, L), bg) < min; i++) L = clamp(L + (towardDark ? -0.02 : 0.02), 0.04, 0.96);
  return hslToHex(h, s, L);
}
export const withAlpha = (hex: string, a: number) => { const [r, g, b] = hexToRgb(hex); return `rgba(${r},${g},${b},${a})`; };

export type PlaceTheme = { palette: Palette; /** Dark shade of the photo, for the hero gradient and the collapsed bar. */ shade: string };

function deriveFromPhoto(photoFour: Four | undefined, category: Category, mode: 'light' | 'dark'): PlaceTheme {
  const tone = CATEGORY[category].tone;
  const four: Four = photoFour ?? [tone.bg, tone.line, tone.dBg, tone.bg];
  const dom0 = rgbToHsl(hexToRgb(four[0])), acc = rgbToHsl(hexToRgb(four[1]));
  // A mostly grey or white picture (salt flat, snow, sand) has no hue of its own, so its accent colour leads.
  const dom = dom0.s < 0.18 ? { h: acc.h, s: Math.min(acc.s * 0.7, 0.6), l: dom0.l } : dom0;
  const base = mode === 'dark' ? dark : light;
  // Enough of the picture's hue to be felt, never so much that text or cards turn garish.
  const tint = clamp(dom.s * 0.8, 0.16, 0.55);
  const h = dom.h;
  // The accent follows the picture's main hue, so a sea page is blue and a desert page is red. The picture's own accent only sets how light it is.
  const accH = dom.h;
  const accS = clamp(Math.max(dom.s * 1.15, acc.s * 0.6), 0.45, 0.85);

  if (mode === 'light') {
    const bg = hslToHex(h, tint, 0.915);
    const accent = readable(accH, accS, clamp(acc.l, 0.38, 0.55), bg, 4.5, true);
    const inkS = Math.min(tint, 0.3);
    const pill = hslToHex(h, 0.28, 0.09);
    return {
      shade: hslToHex(h, 0.35, 0.06),
      palette: {
        ...base,
        bg,
        surface: hslToHex(h, tint * 0.8, 0.965),
        surfaceAlt: hslToHex(h, tint, 0.86),
        border: hslToHex(h, tint * 0.9, 0.78),
        text: hslToHex(h, inkS, 0.08),
        textMuted: readable(h, Math.min(tint, 0.18), 0.36, bg, 5.5, true),
        textFaint: readable(h, 0.1, 0.55, bg, 3, true),
        accent,
        accentInk: accent,
        accentSoft: hslToHex(accH, 0.5, 0.88),
        onAccent: contrast('#FBFAF7', accent) >= 4.5 ? '#FBFAF7' : hslToHex(h, 0.3, 0.08),
        scrim: withAlpha(hslToHex(h, 0.3, 0.07), 0.55),
        shadow: hslToHex(h, 0.4, 0.1),
        tabBar: withAlpha(bg, 0.94),
        pill,
        onPill: hslToHex(h, 0.3, 0.93),
        onPillMuted: withAlpha(hslToHex(h, 0.3, 0.93), 0.56),
      },
    };
  }
  const dTint = clamp(dom.s * 0.6, 0.14, 0.45);
  const bg = hslToHex(h, dTint, 0.07);
  const accent = readable(accH, accS, clamp(acc.l + 0.06, 0.55, 0.7), bg, 4.5, false);
  return {
    shade: hslToHex(h, dTint, 0.04),
    palette: {
      ...base,
      bg,
      surface: hslToHex(h, dTint, 0.105),
      surfaceAlt: hslToHex(h, dTint, 0.15),
      border: hslToHex(h, dTint * 0.9, 0.22),
      text: hslToHex(h, 0.15, 0.94),
      textMuted: readable(h, 0.1, 0.7, bg, 6, false),
      textFaint: readable(h, 0.08, 0.5, bg, 3, false),
      accent,
      accentInk: accent,
      accentSoft: hslToHex(accH, 0.4, 0.16),
      onAccent: contrast('#FBFAF7', accent) >= 4.5 ? '#FBFAF7' : hslToHex(h, 0.3, 0.08),
      scrim: withAlpha(hslToHex(h, 0.3, 0.03), 0.64),
      shadow: '#000000',
      tabBar: withAlpha(bg, 0.94),
      pill: hslToHex(h, dTint * 0.8, 0.17),
      onPill: hslToHex(h, 0.15, 0.94),
      onPillMuted: withAlpha(hslToHex(h, 0.15, 0.94), 0.5),
    },
  };
}

/** How long a page waits for its photo's colours before it shows anyway. Past this the colours arrive after the page. */
const WAIT_MS = 350;

/**
 * The colours of a place's main photo. Known colours are returned on the first render; otherwise they are read in
 * the background and `settled` turns true when they arrive, when the photo cannot be read, or after WAIT_MS.
 */
export function usePlacePalette(ref: string | undefined): { four: Four | undefined; settled: boolean } {
  const [, bump] = useState(0);
  const [timedOut, setTimedOut] = useState(false);
  useEffect(() => {
    setTimedOut(false);
    if (!ref || cachedPalette(ref) !== undefined) return;
    let live = true;
    void paletteFor(ref).then(() => { if (live) bump((n) => n + 1); });
    const t = setTimeout(() => { if (live) setTimedOut(true); }, WAIT_MS);
    return () => { live = false; clearTimeout(t); };
  }, [ref]);
  const known = ref ? cachedPalette(ref) : null;
  return { four: known ?? undefined, settled: !ref || known !== undefined || timedOut };
}

export function usePlaceTheme(photoRef: string | undefined, category: Category | undefined, mode: 'light' | 'dark'): { theme: PlaceTheme | null; settled: boolean } {
  const { four, settled } = usePlacePalette(photoRef);
  const theme = useMemo(() => (category ? derivePlaceTheme(four, category, mode) : null), [four, category, mode]);
  return { theme, settled };
}

/** Blends two hex colours; t = 0 gives `a`, t = 1 gives `b`. */
export function mixHex(a: string, b: string, t: number) {
  const [r1, g1, b1] = hexToRgb(a), [r2, g2, b2] = hexToRgb(b);
  const f = (x: number, y: number) => Math.round(x + (y - x) * t).toString(16).padStart(2, '0');
  return ('#' + f(r1, r2) + f(g1, g2) + f(b1, b2)).toUpperCase();
}

/**
 * The app itself is white and black; a place page is the only place colour appears, and it comes from the place's own photo.
 * Surfaces are the base paper (or charcoal) leaned toward the photo's tint, text stays the base ink so it always reads, and the
 * accent, which fills the buttons and marks the saved states, is the photo's own accent colour pushed until it reads on the page.
 */
export function derivePlaceTheme(photoFour: Four | undefined, category: Category, mode: 'light' | 'dark'): PlaceTheme {
  const raw = deriveFromPhoto(photoFour, category, mode);
  const base = mode === 'dark' ? dark : light;
  const r = raw.palette;
  const lean = 0.55;
  const bg = mixHex(base.bg, r.bg, lean);
  const accentHsl = rgbToHsl(hexToRgb(mixHex(base.accentInk, r.accent, 0.85)));
  const accent = readable(accentHsl.h, clamp(accentHsl.s, 0.4, 0.9), accentHsl.l, bg, 4.5, mode === 'light');
  const surface = mixHex(base.surface, r.surface, lean);
  return {
    shade: mixHex(mode === 'dark' ? '#0A0908' : '#1B1A17', raw.shade, 0.6),
    palette: {
      ...r,
      bg,
      surface,
      surfaceAlt: mixHex(base.surfaceAlt, r.surfaceAlt, lean),
      border: mixHex(base.border, r.border, lean),
      text: base.text,
      textMuted: readable(0, 0, mode === 'light' ? 0.28 : 0.75, bg, mode === 'light' ? 5.5 : 6, mode === 'light'),
      textFaint: readable(0, 0, mode === 'light' ? 0.4 : 0.55, bg, 3, mode === 'light'),
      accent,
      accentInk: accent,
      accentSoft: mixHex(base.accentSoft, r.accentSoft, 0.5),
      onAccent: contrast('#FBFAF7', accent) >= 4.5 ? '#FBFAF7' : base.onAccent === '#141414' ? '#141414' : '#171614',
      visited: accent,
      visitedSoft: mixHex(base.visitedSoft, r.accentSoft, 0.5),
      favorite: accent,
      favoriteSoft: mixHex(base.favoriteSoft, r.accentSoft, 0.5),
      tabBar: withAlpha(bg, 0.94),
      pill: mode === 'dark' ? mixHex(base.pill, r.pill, lean) : mixHex(base.pill, surface, 0.5),
      onPill: base.onPill,
      onPillMuted: base.onPillMuted,
      pillActive: base.pillActive,
      pillEdge: base.pillEdge,
    },
  };
}
