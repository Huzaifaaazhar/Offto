import { dark, light, type Palette } from '@/theme';
import { contrast, derivePlaceTheme } from '@/lib/placeTheme';
import type { Four } from '@/lib/imageColors';

const pairs = (p: Palette): [string, number][] => [
  ['text on bg', contrast(p.text, p.bg)],
  ['text on surface', contrast(p.text, p.surface)],
  ['muted on bg', contrast(p.textMuted, p.bg)],
  ['muted on surface', contrast(p.textMuted, p.surface)],
  ['accentInk on bg', contrast(p.accentInk, p.bg)],
  ['accentInk on surface', contrast(p.accentInk, p.surface)],
  ['visited on bg', contrast(p.visited, p.bg)],
  ['text on pill', contrast(p.onPill, p.pill)],
];

describe('palette', () => {
  test.each([['light', light], ['dark', dark]] as const)('base %s palette reads', (_n, p) => {
    for (const [what, ratio] of pairs(p)) expect({ what, ok: ratio >= 4.5 }).toEqual({ what, ok: true });
    expect(contrast(p.onAccent, p.accent)).toBeGreaterThanOrEqual(4.5);
  });

  test('text is black in light mode and white in dark mode, not tinted', () => {
    const spread = (hex: string) => { const v = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)); return Math.max(...v) - Math.min(...v); };
    for (const hex of [light.text, light.textMuted, light.textFaint, dark.text, dark.textMuted, dark.onPill, light.onPill]) expect(spread(hex)).toBeLessThanOrEqual(24);
    expect(parseInt(light.text.slice(1, 3), 16)).toBeLessThan(40);
    expect(parseInt(dark.text.slice(1, 3), 16)).toBeGreaterThan(230);
  });

  test('the app is warm paper and ink: every base colour is only gently tinted, and never pure white or pure black', () => {
    const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    for (const p of [light, dark]) {
      for (const hex of [p.bg, p.surface, p.surfaceAlt, p.border, p.accent, p.pill]) {
        const v = rgb(hex);
        expect(Math.max(...v) - Math.min(...v)).toBeLessThanOrEqual(32); // paper and ink have a warmth, not a hue
        expect(['#FFFFFF', '#000000']).not.toContain(hex.toUpperCase());
      }
      for (const hex of [p.text, p.onPill]) expect(['#FFFFFF', '#000000']).not.toContain(hex.toUpperCase());
    }
    // Warm, not cold: red is never below blue.
    for (const hex of [light.bg, light.surface, dark.bg, dark.surface]) { const [r, , b] = rgb(hex); expect(r).toBeGreaterThanOrEqual(b); }
    // Light mode is light and dark mode is dark, and the page is never the brightest thing on it.
    expect(rgb(light.bg)[0]).toBeGreaterThan(230);
    expect(rgb(dark.bg)[0]).toBeLessThan(34);
    expect(rgb(light.surface)[0]).toBeGreaterThanOrEqual(rgb(light.bg)[0]);
    expect(rgb(dark.surface)[0]).toBeGreaterThanOrEqual(rgb(dark.bg)[0]);
  });

  const photos: Four[] = [
    ['#1F6F8B', '#E8B54D', '#0C2A38', '#CFE6EF'], // blue sea
    ['#4F7A3A', '#D9A441', '#1B2E14', '#DDE9CF'], // green
    ['#B4452A', '#F0B35A', '#35120B', '#F3D9CB'], // red desert
    ['#8E8E8E', '#C7B79A', '#2A2A2A', '#EDEDED'], // grey
  ];
  test.each(photos.flatMap((p) => (['light', 'dark'] as const).map((m) => [p[0], m, p] as const)))('place theme from %s in %s mode keeps the base and reads', (_c, mode, four) => {
    const { palette } = derivePlaceTheme(four, 'nature', mode);
    for (const [what, ratio] of pairs(palette).slice(0, 6)) expect({ what, ok: ratio >= 4.5 }).toEqual({ what, ok: true });
    expect(palette.text).toBe((mode === 'dark' ? dark : light).text);
  });

  test('a place page takes its colour from the photo: a blue photo and a red photo give different pages', () => {
    const hue = (hex: string) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255); const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (!d) return 0; const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return Math.round(((h * 60) + 360) % 360); };
    const blue = derivePlaceTheme(photos[0], 'nature', 'light').palette, red = derivePlaceTheme(photos[2], 'nature', 'light').palette;
    expect(blue.bg).not.toBe(red.bg);
    expect(blue.accent).not.toBe(red.accent);
    expect(Math.abs(hue(blue.accent) - hue(red.accent))).toBeGreaterThan(40);
  });
});
