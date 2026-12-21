import React, { useEffect, useRef } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path, Text as SvgText } from 'react-native-svg';
import { fonts } from '@/theme';
import { wobblePath } from '@/lib/inkPath';
import { thud } from '@/lib/haptics';

/**
 * A country's rubber stamp, the kind a border officer thumps into a passport. Every country gets its own shape (round, oval, squared,
 * hexagonal) chosen from its code, so France always looks like France, and a double edge drawn with the same wobble as the icons so no
 * stamp is perfectly regular. Inked when you have been there, a faint outline when you have not.
 */

import { stampStyle, type StampShape } from '@/lib/stampStyle';

function outline(shape: StampShape, inset: number): string {
  const a = 4 + inset;
  const b = 116 - inset;
  const mid = 60;
  switch (shape) {
    case 'round':
      return `M ${a} ${mid} A ${mid - a} ${mid - a} 0 1 1 ${b} ${mid} A ${mid - a} ${mid - a} 0 1 1 ${a} ${mid} Z`;
    case 'oval':
      return `M ${a} ${mid} C ${a} ${a + 8} ${a + 22} ${a + 6} ${mid} ${a + 6} C ${b - 22} ${a + 6} ${b} ${a + 8} ${b} ${mid} C ${b} ${b - 8} ${b - 22} ${b - 6} ${mid} ${b - 6} C ${a + 22} ${b - 6} ${a} ${b - 8} ${a} ${mid} Z`;
    case 'square':
      return `M ${a + 9} ${a} L ${b - 9} ${a} Q ${b} ${a} ${b} ${a + 9} L ${b} ${b - 9} Q ${b} ${b} ${b - 9} ${b} L ${a + 9} ${b} Q ${a} ${b} ${a} ${b - 9} L ${a} ${a + 9} Q ${a} ${a} ${a + 9} ${a} Z`;
    case 'hex': {
      const r = mid - a;
      const pts = Array.from({ length: 6 }, (_, i) => {
        const t = (Math.PI / 3) * i - Math.PI / 6;
        return `${(mid + r * Math.cos(t)).toFixed(1)} ${(mid + r * Math.sin(t)).toFixed(1)}`;
      });
      return `M ${pts.join(' L ')} Z`;
    }
  }
}

export function CountryStamp({
  iso, country, date, inked, color, size = 112, style,
}: { iso: string; country: string; date?: string; inked: boolean; color: string; size?: number; style?: StyleProp<ViewStyle> }) {
  const { shape, tilt, seed } = stampStyle(iso);
  const edge = (inset: number, s: number) => wobblePath(outline(shape, inset), seed + s, 1.1);
  const code = iso.includes('-') ? iso.split('-')[0] : iso;
  const name = country.length > 17 ? `${country.slice(0, 16)}.` : country;
  return (
    <View style={[{ width: size, height: size, transform: [{ rotate: `${tilt}deg` }] }, style]} pointerEvents="none">
      <Svg width={size} height={size} viewBox="0 0 120 120" opacity={inked ? 0.92 : 0.5}>
        <Path d={edge(0, 1)} fill="none" stroke={color} strokeWidth={inked ? 3.2 : 2} strokeDasharray={inked ? undefined : '3 6'} strokeLinecap="round" />
        <Path d={edge(7, 2)} fill="none" stroke={color} strokeWidth={1.4} strokeLinecap="round" opacity={inked ? 0.9 : 0} />
        <SvgText x={60} y={inked ? 55 : 60} textAnchor="middle" fontFamily={fonts.extra} fontSize={34} fill={color}>{code}</SvgText>
        <SvgText x={60} y={inked ? 74 : 80} textAnchor="middle" fontFamily={fonts.regular} fontSize={13} fill={color}>{inked ? name : 'not yet'}</SvgText>
        {inked && date ? <SvgText x={60} y={90} textAnchor="middle" fontFamily={fonts.note} fontSize={15} fill={color}>{date}</SvgText> : null}
      </Svg>
    </View>
  );
}

/**
 * The stamp on a place page. When the place flips to visited it comes down onto the page: bigger and tilted at first, then it lands
 * flat, squashing wide on impact and springing back past rest before it settles (squash and stretch, follow through). Reduce motion
 * just shows the inked stamp.
 */
export function PlaceStamp({
  iso, country, visited, visitedAt, color, style,
}: { iso: string; country: string; visited: boolean; visitedAt?: number; color: string; style?: StyleProp<ViewStyle> }) {
  const reduce = useReducedMotion();
  const was = useRef(visited);
  const s = useSharedValue(1);
  const sx = useSharedValue(1);
  const sy = useSharedValue(1);
  const r = useSharedValue(0);

  useEffect(() => {
    if (visited && !was.current && !reduce) {
      // The big "Visited" stamp is still landing on the whole screen; this one follows it onto the page.
      const FALL = 170;
      const wait = 900;
      s.value = 2.1; r.value = -14;
      s.value = withDelay(wait, withTiming(1, { duration: FALL, easing: Easing.in(Easing.cubic) }));
      r.value = withDelay(wait, withTiming(0, { duration: FALL, easing: Easing.in(Easing.cubic) }));
      sx.value = 1; sy.value = 1;
      sx.value = withDelay(wait + FALL, withSequence(withTiming(1.14, { duration: 60 }), withSpring(1, { damping: 7, stiffness: 260 })));
      sy.value = withDelay(wait + FALL, withSequence(withTiming(0.86, { duration: 60 }), withSpring(1, { damping: 7, stiffness: 260 })));
      const t = setTimeout(thud, wait + FALL);
      was.current = visited;
      return () => clearTimeout(t);
    }
    was.current = visited;
  }, [visited, reduce, s, sx, sy, r]);

  const anim = useAnimatedStyle(() => ({ transform: [{ rotate: `${r.value}deg` }, { scale: s.value }, { scaleX: sx.value }, { scaleY: sy.value }] }));
  const date = visitedAt ? new Date(visitedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : undefined;
  return (
    <Animated.View pointerEvents="none" style={[style, anim]}>
      <CountryStamp iso={iso} country={country} date={date} inked={visited} color={color} />
    </Animated.View>
  );
}
