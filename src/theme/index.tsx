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
};

export const light: Palette = {
  bg: '#FAF7F2',
  surface: '#FFFFFF',
  surfaceAlt: '#F1ECE4',
  border: '#E8E1D6',
  text: '#16130F',
  textMuted: '#6B6359',
  textFaint: '#A39A8D',
  accent: '#E8553A',
  accentSoft: '#FDE9E4',
  onAccent: '#FFFFFF',
  visited: '#1C8F6B',
  visitedSoft: '#DDF3EA',
  favorite: '#D93B5A',
  favoriteSoft: '#FBE3E8',
  warning: '#C97A06',
  scrim: 'rgba(22,19,15,0.52)',
  shadow: '#2A1F10',
  tabBar: 'rgba(255,255,255,0.96)',
};

export const dark: Palette = {
  bg: '#0E1012',
  surface: '#171A1D',
  surfaceAlt: '#20252A',
  border: '#2A3036',
  text: '#F4F1EC',
  textMuted: '#A7AEB5',
  textFaint: '#6D757D',
  accent: '#FF7B5C',
  accentSoft: '#3A211B',
  onAccent: '#1A0C08',
  visited: '#3DD3A0',
  visitedSoft: '#12302A',
  favorite: '#FF6B87',
  favoriteSoft: '#3B1B24',
  warning: '#F2A93B',
  scrim: 'rgba(0,0,0,0.62)',
  shadow: '#000000',
  tabBar: 'rgba(23,26,29,0.96)',
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 10, md: 16, lg: 22, xl: 30, pill: 999 } as const;

/** Fitts's law: nothing tappable is smaller than this. Primary actions are bigger. */
export const hit = { min: 48, primary: 56 } as const;

/**
 * Doherty threshold: every animation finishes well inside 400ms so the UI always
 * feels like it responds as fast as the user thinks.
 */
export const motion = { fast: 140, base: 220, slow: 320 } as const;

export const type = {
  display: { fontSize: 32, lineHeight: 36, fontWeight: '800' as const, letterSpacing: -0.8 },
  title: { fontSize: 22, lineHeight: 28, fontWeight: '700' as const, letterSpacing: -0.4 },
  heading: { fontSize: 17, lineHeight: 22, fontWeight: '700' as const, letterSpacing: -0.2 },
  body: { fontSize: 15, lineHeight: 22, fontWeight: '400' as const },
  bodyStrong: { fontSize: 15, lineHeight: 22, fontWeight: '600' as const },
  small: { fontSize: 13, lineHeight: 18, fontWeight: '500' as const },
  tiny: { fontSize: 11, lineHeight: 14, fontWeight: '600' as const, letterSpacing: 0.4 },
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
