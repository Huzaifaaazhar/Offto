import React, { createContext, useContext, useEffect, useMemo } from 'react';
import { useColorScheme } from 'react-native';
import { useSettings } from '@/store/settings';

/**
 * Offto design tokens.
 *
 * Light mode is the default. The user can switch to Dark or System in Settings.
 * Every colour below exists in both palettes so no screen needs mode-specific code.
 */
export type Palette = {
  bg: string;
  surface: string; // cards
  surfaceAlt: string; // inputs, chips
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  accent: string; // brand + wishlist, as a fill
  /** The same peach, deep enough to read as text or an icon on the page. */
  accentInk: string;
  accentSoft: string;
  onAccent: string;
  visited: string;
  visitedSoft: string;
  favorite: string;
  favoriteSoft: string;
  warning: string;
  scrim: string; // dim layer for "stage the focus"
  shadow: string;
  tabBar: string;
  /** Floating pill: ink on paper in light mode, a lifted charcoal in dark. */
  pill: string;
  onPill: string;
  onPillMuted: string;
};

/**
 * The palette is three colours, taken from the reference we were given, and shades of them.
 *  - Powder blue (#8DB9F0) is the main colour: it is the page, lightened a little so small text stays readable.
 *  - Soft lavender white (#E9E8F8) is the second: it is the surface of every card, sheet and field, the way the
 *    reference puts pale lavender panels on a powder-blue sky. Lavender also marks what you have done (visited).
 *  - Warm sunset peach (#F5B69E) is the last: the one warm colour, kept for the `+`, primary actions and "wishlist",
 *    like the warm light in the reference's house, so it stands out (Von Restorff).
 * Text is black in light mode and white in dark mode, never tinted, so it reads cleanly on every colour. The floating pill
 * is a deep indigo, as the reference's buttons are.
 * `accent` is the peach fill. `accentInk` is a deeper peach for text and icons on a pale page.
 */
export const light: Palette = {
  bg: '#ADC9F3',
  surface: '#E9E8F8',
  surfaceAlt: '#D3D9F4',
  border: '#9FB6E4',
  text: '#111114',
  textMuted: '#38383F',
  textFaint: '#52525A',
  accent: '#F5B69E',
  accentInk: '#8C2E10',
  accentSoft: '#FBDCCF',
  onAccent: '#2A1308',
  visited: '#4B3A9E',
  visitedSoft: '#D9D3F6',
  favorite: '#8C2E10',
  favoriteSoft: '#FBDCCF',
  warning: '#7A400A',
  scrim: 'rgba(22,22,64,0.55)',
  shadow: '#1B1E4B',
  tabBar: 'rgba(173,201,243,0.94)',
  pill: '#2B2A6B',
  onPill: '#FFFFFF',
  onPillMuted: 'rgba(255,255,255,0.64)',
};

export const dark: Palette = {
  bg: '#0F1730',
  surface: '#19224A',
  surfaceAlt: '#232E5E',
  border: '#34417A',
  text: '#F6F6F9',
  textMuted: '#BDBFCC',
  textFaint: '#80839A',
  accent: '#F5B69E',
  accentInk: '#F5B69E',
  accentSoft: '#3D2630',
  onAccent: '#2A1308',
  visited: '#C9BEF7',
  visitedSoft: '#2C2660',
  favorite: '#F5B69E',
  favoriteSoft: '#3D2630',
  warning: '#F2B15C',
  scrim: 'rgba(4,6,20,0.68)',
  shadow: '#000000',
  tabBar: 'rgba(15,23,48,0.94)',
  pill: '#2B2A6B',
  onPill: '#FFFFFF',
  onPillMuted: 'rgba(255,255,255,0.54)',
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 14, lg: 20, xl: 28, pill: 999 } as const;

/**
 * Concentric corners. A rounded box inside a padded rounded box shares its centre only if the inner radius is the outer
 * radius minus the gap between them. The floor is half the outer radius, so a deep inset never makes the inner corner
 * look square against a round card.
 */
export const innerRadius = (outer: number, inset: number) => Math.max(outer - inset, outer / 2);

/** Fitts's law: nothing tappable is smaller than this. Primary actions are bigger. */
export const hit = { min: 48, primary: 56 } as const;

/**
 * Doherty threshold: every animation finishes well inside 400ms so the UI always
 * feels like it responds as fast as the user thinks.
 */
export const motion = {
  /** Press feedback: the wind-up before a tap lands. */
  tap: 80,
  /** Small things: icons, chips, toggles. */
  fast: 140,
  /** Default: sheets, menus, lists. */
  base: 220,
  /** Big surfaces: expanding panels, pages. */
  slow: 320,
  /** The longest anything the user is waiting on may take. */
  page: 380,
  /** Leaving is faster than arriving: exits run at this share of the enter time. */
  exit: 0.7,
} as const;

/**
 * Solid drawing: one light source (top, slightly left) for the whole app, so every surface
 * casts its shadow the same way and the layers read as real depth. Higher level = closer to the viewer.
 */
export const elevation = (level: 1 | 2 | 3 | 4, dark = false) => ({
  shadowColor: '#000',
  shadowOpacity: (dark ? 0.55 : 0.12) + level * (dark ? 0.04 : 0.03),
  shadowRadius: 4 + level * 6,
  shadowOffset: { width: 0, height: 1 + level * 3 },
  elevation: level * 3,
});

/**
 * Type. One family, Figtree: a friendly humanist-geometric sans with open letters, built to read quickly at a glance,
 * which is what a person needs standing in a street or an airport. Hierarchy comes from weight and size, the way wayfinding
 * signs do it, not from a second decorative face. DM Mono is kept for one job only: times, airport codes and coordinates,
 * the small print of a boarding pass.
 */
export const fonts = {
  extra: 'Figtree_800ExtraBold',
  bold: 'Figtree_700Bold',
  semi: 'Figtree_600SemiBold',
  medium: 'Figtree_500Medium',
  regular: 'Figtree_400Regular',
  mono: 'DMMono_500Medium',
} as const;

const BY_WEIGHT: Record<number, string> = { 400: fonts.regular, 500: fonts.medium, 600: fonts.semi, 700: fonts.bold, 800: fonts.extra, 900: fonts.extra };

/** Custom fonts ship one file per weight, so a fontWeight in a style is turned into the right family. */
export function resolveFontFamily(family: string | undefined, weight: string | number | undefined) {
  if (!family || !family.startsWith('Figtree') || weight === undefined) return family;
  const w = weight === 'bold' ? 700 : weight === 'normal' ? 400 : Number(weight) || 400;
  return BY_WEIGHT[Math.min(900, Math.max(400, Math.round(w / 100) * 100))] ?? family;
}

/** Display and titles are heavy and tightly set, like a sign. Reading text is regular. Small labels are plain sentence case. */
export const type = {
  display: { fontFamily: fonts.extra, fontSize: 38, lineHeight: 41, letterSpacing: -1.1 },
  title: { fontFamily: fonts.extra, fontSize: 24, lineHeight: 28, letterSpacing: -0.5 },
  serifSm: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 23, letterSpacing: -0.2 },
  heading: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 21, letterSpacing: -0.1 },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22 },
  bodyStrong: { fontFamily: fonts.semi, fontSize: 15, lineHeight: 22 },
  small: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18 },
  tiny: { fontFamily: fonts.semi, fontSize: 12, lineHeight: 16, letterSpacing: 0.1 },
  /** Times, airport codes, coordinates. */
  code: { fontFamily: fonts.mono, fontSize: 12, lineHeight: 16 },
};

type Theme = { mode: 'light' | 'dark'; c: Palette };
const ThemeContext = createContext<Theme>({ mode: 'light', c: light });

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const preference = useSettings((s) => s.theme);
  const system = useColorScheme();
  const mode: 'light' | 'dark' =
    preference === 'system' ? (system === 'dark' ? 'dark' : 'light') : preference;
  const value = useMemo<Theme>(() => ({ mode, c: mode === 'dark' ? dark : light }), [mode]);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.style.backgroundColor = value.c.bg;
      document.body.style.backgroundColor = value.c.bg;
    }
  }, [value]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);

/** Re-skins a subtree with another palette (the drawer is always ink-dark). */
export function ThemeOverride({ palette, mode, children }: { palette: Palette; mode: 'light' | 'dark'; children: React.ReactNode }) {
  const value = useMemo<Theme>(() => ({ mode, c: palette }), [palette, mode]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
