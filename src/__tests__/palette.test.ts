import { dark, light, type Palette } from '@/theme';
import { backdropStops, contrast, derivePlaceTheme } from '@/lib/placeTheme';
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

  test('the three base colours are powder blue, soft lavender and warm peach', () => {
    const hue = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
      const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
      const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
      return Math.round(((h * 60) + 360) % 360);
    };
    expect(hue(light.bg)).toBeGreaterThan(205); expect(hue(light.bg)).toBeLessThan(225); // powder blue (#8DB9F0 is 213)
    expect(light.surface).toBe('#E9E8F8'); // soft lavender white
    expect(light.accent).toBe('#F5B69E'); // warm sunset peach
    expect(hue(light.visitedSoft)).toBeGreaterThan(245); expect(hue(light.visitedSoft)).toBeLessThan(275); // lavender
    expect(hue(light.accent)).toBeGreaterThan(10); expect(hue(light.accent)).toBeLessThan(25); // peach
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
    expect(palette.visited).toBe((mode === 'dark' ? dark : light).visited);
  });
});

describe('backdrop gradient', () => {
  test.each([['light', light], ['dark', dark]] as const)('text still reads on every stop of the %s gradient', (mode, p) => {
    const s = backdropStops(p.bg, mode);
    for (const stop of [s.lift, p.bg, s.deep]) {
      expect({ stop, ok: contrast(p.text, stop) >= 4.5 }).toEqual({ stop, ok: true });
      expect({ stop, ok: contrast(p.textMuted, stop) >= 4.5 }).toEqual({ stop, ok: true });
      expect({ stop, ok: contrast(p.accentInk, stop) >= 4.5 }).toEqual({ stop, ok: true });
    }
  });

  test('the second blue is deeper than the page and the lift is lighter, and neither leaves the blue family', () => {
    const lum = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).reduce((a, b) => a + b, 0);
    const s = backdropStops(light.bg, 'light');
    expect(lum(s.lift)).toBeGreaterThan(lum(light.bg));
    expect(lum(s.deep)).toBeLessThan(lum(light.bg));
    const [r, , b] = [1, 3, 5].map((i) => parseInt(s.deep.slice(i, i + 2), 16));
    expect(b).toBeGreaterThan(r + 40);
  });
});
