import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import Svg, { Circle, Path } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme';
import type { Category, Place } from '@/data/types';
import { photoSource } from '@/data/localPhotos';

type Tone = { bg: string; line: string; dBg: string; dLine: string };

export const CATEGORY: Record<Category, { label: string; icon: React.ComponentProps<typeof Ionicons>['name']; tone: Tone }> = {
  landmark: { label: 'Landmark', icon: 'business-outline', tone: { bg: '#E3C7A5', line: '#9A6238', dBg: '#2B2118', dLine: '#8A5E3A' } },
  nature: { label: 'Nature', icon: 'leaf-outline', tone: { bg: '#BCCDB0', line: '#41694D', dBg: '#17221B', dLine: '#4D7A5B' } },
  food: { label: 'Food', icon: 'restaurant-outline', tone: { bg: '#EBBFA2', line: '#A4502C', dBg: '#2E1C15', dLine: '#A8583A' } },
  beach: { label: 'Beach', icon: 'sunny-outline', tone: { bg: '#B4D2D4', line: '#2F6E7A', dBg: '#14262A', dLine: '#3C8493' } },
  culture: { label: 'Culture', icon: 'color-palette-outline', tone: { bg: '#D2BFD4', line: '#6B4A78', dBg: '#241B29', dLine: '#7E5C8E' } },
  stay: { label: 'Stay', icon: 'bed-outline', tone: { bg: '#C8D2BF', line: '#4F6A56', dBg: '#1A211C', dLine: '#587862' } },
  adventure: { label: 'Adventure', icon: 'trail-sign-outline', tone: { bg: '#E4B2A8', line: '#8F3B39', dBg: '#2C1818', dLine: '#A24A47' } },
};

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function rng(seed: number) {
  let a = seed || 1;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const cache = new Map<string, { d: string[]; cx: number; cy: number }>();
/** A map's worth of contour lines, different for every place but always the same for the same place. */
function contours(id: string) {
  const hit = cache.get(id);
  if (hit) return hit;
  const r = rng(hash(id));
  const cx = 34 + r() * 32, cy = 34 + r() * 32;
  const ph = [r() * 6.28, r() * 6.28, r() * 6.28], am = [0.1 + r() * 0.1, 0.05 + r() * 0.08, 0.03 + r() * 0.05];
  const squash = 0.75 + r() * 0.5, tilt = r() * 3.14;
  const rings = 11, N = 44, d: string[] = [];
  for (let k = 0; k < rings; k++) {
    const base = 5 + k * 6.6;
    const pts: string[] = [];
    for (let i = 0; i <= N; i++) {
      const t = (i / N) * Math.PI * 2;
      const wob = 1 + am[0] * Math.sin(2 * t + ph[0] + k * 0.18) + am[1] * Math.sin(3 * t + ph[1] - k * 0.12) + am[2] * Math.sin(5 * t + ph[2]);
      const rr = base * wob;
      const x = Math.cos(t) * rr, y = Math.sin(t) * rr * squash;
      const rx = x * Math.cos(tilt) - y * Math.sin(tilt), ry = x * Math.sin(tilt) + y * Math.cos(tilt);
      pts.push(`${(cx + rx).toFixed(1)} ${(cy + ry).toFixed(1)}`);
    }
    d.push(`M${pts.join('L')}Z`);
  }
  const out = { d, cx, cy };
  if (cache.size > 600) cache.clear();
  cache.set(id, out);
  return out;
}

/** Small list thumbnails ask Wikimedia for a 330 px copy (about 6x smaller than the 960 px hero). */
const STEP = /\/(960|1280)px-/;
export function thumbUri(uri: string, width: number | undefined): string {
  return width !== undefined && width <= 120 && uri.includes('/thumb/') ? uri.replace(STEP, '/330px-') : uri;
}

const RETRY_MS = [1500, 4000, 9000, 20000];

/**
 * Photo that retries. Wikimedia sometimes answers a burst of image requests with "429 too many requests";
 * without a retry the photo would stay blank until the screen is reopened. Each retry remounts the image
 * after a growing delay, and a place whose photo never loads keeps its contour art.
 */
function Photo({ uri }: { uri: string }) {
  const [attempt, setAttempt] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  useEffect(() => { setAttempt(0); }, [uri]);
  return (
    <Image
      key={attempt}
      source={photoSource(uri)}
      style={StyleSheet.absoluteFill}
      contentFit="cover"
      transition={220}
      cachePolicy="memory-disk"
      onError={() => {
        if (typeof photoSource(uri) === 'number' || attempt >= RETRY_MS.length) return;
        timer.current = setTimeout(() => setAttempt((a) => a + 1), RETRY_MS[attempt] + Math.random() * 800);
      }}
    />
  );
}

/**
 * Visual for a place. A real photo when we have one; otherwise a contour map drawn from the
 * place's id, so every place without a photo still looks like itself instead of a stock icon on a gradient.
 */
export const PlaceArt = React.memo(function PlaceArt({
  place, style, children,
}: { place: Pick<Place, 'photoUrl' | 'category'> & { id?: string }; style?: StyleProp<ViewStyle>; iconSize?: number; children?: React.ReactNode }) {
  const { mode } = useTheme();
  const tone = CATEGORY[place.category].tone;
  const art = useMemo(() => contours(place.id ?? place.category), [place.id, place.category]);
  const dark = mode === 'dark';
  const w = StyleSheet.flatten(style)?.width;
  const uri = place.photoUrl ? thumbUri(place.photoUrl, typeof w === 'number' ? w : undefined) : null;
  return (
    <View style={[{ overflow: 'hidden', backgroundColor: dark ? tone.dBg : tone.bg }, style]}>
      <Svg style={StyleSheet.absoluteFill} viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">
        {art.d.map((d, i) => (
          <Path key={i} d={d} fill="none" stroke={dark ? tone.dLine : tone.line} strokeWidth={i % 5 === 0 ? 0.55 : 0.28} opacity={dark ? 0.9 : 0.75} />
        ))}
        <Circle cx={art.cx} cy={art.cy} r={0.9} fill={dark ? tone.dLine : tone.line} />
      </Svg>
      {uri ? <Photo uri={uri} /> : null}
      {children}
    </View>
  );
});
