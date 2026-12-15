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
  accent: string; // brand + wishlist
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

export const light: Palette = {
  bg: '#F3EEE3',
  surface: '#FBF8F1',
  surfaceAlt: '#E9E2D3',
  border: '#D9D0BE',
  text: '#17130E',
  textMuted: '#675E50',
  textFaint: '#9A907F',
  accent: '#E1431B',
  accentSoft: '#F5DACD',
  onAccent: '#FFFFFF',
  visited: '#1E6A53',
  visitedSoft: '#D3E5DA',
  favorite: '#B8325A',
  favoriteSoft: '#F1D5DD',
  warning: '#B06A05',
  scrim: 'rgba(23,19,14,0.55)',
  shadow: '#2A1F10',
  tabBar: 'rgba(243,238,227,0.94)',
  pill: '#1B1712',
  onPill: '#F3EEE3',
  onPillMuted: 'rgba(243,238,227,0.56)',
};

export const dark: Palette = {
  bg: '#0F0E0C',
  surface: '#191814',
  surfaceAlt: '#24221D',
  border: '#34312A',
  text: '#F3EEE3',
  textMuted: '#AAA290',
  textFaint: '#706A5B',
  accent: '#FF6A3D',
  accentSoft: '#38201A',
  onAccent: '#1A0C08',
  visited: '#5BD1A0',
  visitedSoft: '#15302A',
  favorite: '#FF7396',
  favoriteSoft: '#3B1B26',
  warning: '#F2A93B',
  scrim: 'rgba(0,0,0,0.64)',
  shadow: '#000000',
  tabBar: 'rgba(15,14,12,0.94)',
  pill: '#2A2721',
  onPill: '#F3EEE3',
  onPillMuted: 'rgba(243,238,227,0.5)',
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 14, lg: 20, xl: 28, pill: 999 } as const;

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

/** Font families. Loaded once in the root layout; the names match the useFonts keys. */
export const fonts = {
  serif: 'InstrumentSerif_400Regular',
  serifItalic: 'InstrumentSerif_400Regular_Italic',
  mono: 'DMMono_500Medium',
  sans400: 'DMSans_400Regular',
  sans500: 'DMSans_500Medium',
  sans600: 'DMSans_600SemiBold',
  sans700: 'DMSans_700Bold',
} as const;

/** Custom fonts ship one file per weight, so a fontWeight in a style is turned into the right family. */
export function resolveFontFamily(family: string | undefined, weight: string | number | undefined) {
  if (!family) return undefined;
  if (!family.startsWith('DMSans')) return family;
  const w = Number(weight ?? 400) || (weight === 'bold' ? 700 : 400);
  return w >= 700 ? fonts.sans700 : w >= 600 ? fonts.sans600 : w >= 500 ? fonts.sans500 : fonts.sans400;
}

/** Serif for voice (titles, place names), sans for reading, mono for the small print on a ticket. */
export const type = {
  display: { fontFamily: fonts.serif, fontSize: 46, lineHeight: 48, letterSpacing: -0.9 },
  title: { fontFamily: fonts.serif, fontSize: 28, lineHeight: 32, letterSpacing: -0.4 },
  serifSm: { fontFamily: fonts.serif, fontSize: 21, lineHeight: 24, letterSpacing: -0.2 },
  heading: { fontFamily: fonts.sans600, fontSize: 16, lineHeight: 21, letterSpacing: -0.1 },
  body: { fontFamily: fonts.sans400, fontSize: 15, lineHeight: 22 },
  bodyStrong: { fontFamily: fonts.sans600, fontSize: 15, lineHeight: 22 },
  small: { fontFamily: fonts.sans500, fontSize: 13, lineHeight: 18 },
  tiny: { fontFamily: fonts.mono, fontSize: 10.5, lineHeight: 14, letterSpacing: 0.9 },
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
