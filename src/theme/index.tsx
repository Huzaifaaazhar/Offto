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
  /** The one strong fill: the `+`, primary buttons, a switched-on state. Ink in light mode, soft white in dark mode. */
  accent: string;
  /** The same colour as text or an icon on the page. */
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
  /** Floating pill: soft white paper in light mode, a lifted charcoal in dark. */
  pill: string;
  onPill: string;
  onPillMuted: string;
  /** The capsule behind the current tab, and the hairline around the pill. */
  pillActive: string;
  pillEdge: string;
};

/**
 * Warm paper and ink, like a traveller's notebook. The light page is a cream (#F3EEE3), the cards sit on it a shade lighter
 * (#FBF8F0), and the text is a near-black brown ink, never pure black. Dark mode is the same notebook by lamplight: a deep warm
 * charcoal page, lifted cards, and cream ink. The only colour in the app comes from the place itself: a place page takes its tint
 * and its accent from the colours of its own photo (see lib/placeTheme.ts).
 * `accent` is the strong fill (ink in light, cream in dark); `onAccent` is the text on it.
 */
export const light: Palette = {
  bg: '#F3EEE3',
  surface: '#FBF8F0',
  surfaceAlt: '#ECE6D8',
  border: '#DDD5C4',
  text: '#1B1916',
  textMuted: '#4E483F',
  textFaint: '#6D665B',
  accent: '#1B1916',
  accentInk: '#1B1916',
  accentSoft: '#E6DFCF',
  onAccent: '#FBF8F0',
  visited: '#1B1916',
  visitedSoft: '#E6DFCF',
  favorite: '#1B1916',
  favoriteSoft: '#E6DFCF',
  warning: '#8A4B00',
  scrim: 'rgba(27,25,22,0.5)',
  shadow: '#2A2318',
  tabBar: 'rgba(243,238,227,0.94)',
  pill: '#FBF8F0',
  onPill: '#1B1916',
  onPillMuted: 'rgba(27,25,22,0.52)',
  pillActive: '#ECE6D8',
  pillEdge: 'rgba(27,25,22,0.08)',
};

export const dark: Palette = {
  bg: '#171512',
  surface: '#211E1A',
  surfaceAlt: '#2D2924',
  border: '#3A352E',
  text: '#EFE8DA',
  textMuted: '#BDB5A6',
  textFaint: '#A39B8D',
  accent: '#EFE8DA',
  accentInk: '#EFE8DA',
  accentSoft: '#2F2B25',
  onAccent: '#171512',
  visited: '#EFE8DA',
  visitedSoft: '#2F2B25',
  favorite: '#EFE8DA',
  favoriteSoft: '#2F2B25',
  warning: '#E3A650',
  scrim: 'rgba(0,0,0,0.62)',
  shadow: '#000000',
  tabBar: 'rgba(23,21,18,0.94)',
  pill: '#2A2622',
  onPill: '#EFE8DA',
  onPillMuted: 'rgba(239,232,218,0.58)',
  pillActive: 'rgba(239,232,218,0.14)',
  pillEdge: 'rgba(239,232,218,0.1)',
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
 * Type, as a traveller's notebook. Three hands:
 * - Fraunces, a soft serif with some ink in it, for titles and the names of places and trips.
 * - Patrick Hand, a neat handwriting, for everything you read and every label.
 * - Caveat, a quick pen, for the margin notes ("next up", "best time to go", the time beside a stop).
 * Patrick Hand has one weight and a small x-height, so its sizes run about a fifth larger than a sans would, and emphasis comes
 * from colour and from the serif, not from bolding.
 */
export const fonts = {
  extra: 'Fraunces_800ExtraBold',
  bold: 'Fraunces_700Bold',
  semi: 'PatrickHand_400Regular',
  medium: 'PatrickHand_400Regular',
  regular: 'PatrickHand_400Regular',
  mono: 'PatrickHand_400Regular',
  italic: 'Fraunces_600SemiBold_Italic',
  note: 'Caveat_500Medium',
  noteBold: 'Caveat_700Bold',
} as const;

const SERIF_BY_WEIGHT: Record<number, string> = { 600: 'Fraunces_600SemiBold', 700: fonts.bold, 800: fonts.extra, 900: fonts.extra };

/**
 * Custom fonts ship one file per weight and style, so a fontWeight or fontStyle in a style is turned into the right family.
 * The serif has a file per weight; the two hands have one weight each, so a weight on them changes nothing.
 */
export function resolveFontFamily(family: string | undefined, weight: string | number | undefined, fontStyle?: string) {
  if (!family) return family;
  if (family.startsWith('Fraunces')) {
    if (fontStyle === 'italic') return fonts.italic;
    if (weight === undefined) return family;
    const w = weight === 'bold' ? 700 : weight === 'normal' ? 400 : Number(weight) || 400;
    return SERIF_BY_WEIGHT[Math.min(900, Math.max(600, Math.round(w / 100) * 100))] ?? family;
  }
  return family;
}

export const type = {
  display: { fontFamily: fonts.extra, fontSize: 40, lineHeight: 43, letterSpacing: -0.9 },
  title: { fontFamily: fonts.extra, fontSize: 26, lineHeight: 30, letterSpacing: -0.4 },
  serifSm: { fontFamily: fonts.bold, fontSize: 19, lineHeight: 24, letterSpacing: -0.1 },
  heading: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 23, letterSpacing: -0.1 },
  body: { fontFamily: fonts.regular, fontSize: 18, lineHeight: 25 },
  bodyStrong: { fontFamily: fonts.regular, fontSize: 18, lineHeight: 25 },
  small: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 21 },
  tiny: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 18 },
  /** Times, airport codes, coordinates. */
  code: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 19, letterSpacing: 0.3 },
  /** A margin note in a quick pen. */
  note: { fontFamily: fonts.note, fontSize: 24, lineHeight: 27 },
  noteLg: { fontFamily: fonts.noteBold, fontSize: 28, lineHeight: 31 },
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
