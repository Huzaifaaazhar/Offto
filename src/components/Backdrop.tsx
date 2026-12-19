import React, { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { backdropStops } from '@/lib/placeTheme';
import { useTheme } from '@/theme';

/**
 * The page behind everything: a light blue lifted at the top fading into a second, deeper blue at the bottom, with two soft,
 * slow-looking glows of lavender and white that give it a liquid, glassy feel. It is one static drawing, so it costs nothing
 * while scrolling, and cards (frosted glass or lavender surfaces) sit on top of it. On a place page it takes the photo's tint.
 */
export function Backdrop() {
  const { c, mode } = useTheme();
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const s = backdropStops(c.bg, mode);
  const dark = mode === 'dark';
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 100">
        <Defs>
          <LinearGradient id={`${id}p`} x1="0.15" y1="0" x2="0.85" y2="1">
            <Stop offset="0" stopColor={s.lift} />
            <Stop offset="0.5" stopColor={c.bg} />
            <Stop offset="1" stopColor={s.deep} />
          </LinearGradient>
          <RadialGradient id={`${id}a`} cx="0.5" cy="0.5" rx="0.5" ry="0.5">
            <Stop offset="0" stopColor={s.glow} stopOpacity={dark ? 0.3 : 0.7} />
            <Stop offset="1" stopColor={s.glow} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id={`${id}b`} cx="0.5" cy="0.5" rx="0.5" ry="0.5">
            <Stop offset="0" stopColor={dark ? '#4B63C8' : '#FFFFFF'} stopOpacity={dark ? 0.22 : 0.45} />
            <Stop offset="1" stopColor={dark ? '#4B63C8' : '#FFFFFF'} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100" height="100" fill={`url(#${id}p)`} />
        <Rect x="30" y="-22" width="90" height="70" fill={`url(#${id}a)`} />
        <Rect x="-40" y="52" width="95" height="62" fill={`url(#${id}b)`} />
      </Svg>
    </View>
  );
}
