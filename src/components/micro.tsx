import React, { useEffect, useRef } from 'react';
import { StyleSheet, View, type StyleProp, type TextStyle } from 'react-native';
import Animated, {
  Easing, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withSpring, withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { type } from '@/theme';
import { Text } from './ui';
import { wobblePath } from '@/lib/inkPath';

/**
 * Small, deliberate responses to a tap. Each one is a thing a person notices only because it is missing when it is not there.
 * They are shared so a new screen asks for the response instead of drawing its own.
 */

/* ------------------------------------------------------------------ letter roll */

type Variant = keyof typeof type;

function Digit({ d, lh, delay, variant, color, style }: { d: number; lh: number; delay: number; variant: Variant; color?: string; style?: StyleProp<TextStyle> }) {
  const reduce = useReducedMotion();
  const y = useSharedValue(-d * lh);
  const first = useRef(true);
  useEffect(() => {
    if (first.current || reduce) { first.current = false; y.value = -d * lh; return; }
    // Slow in, slow out; the digit that changes least significant first moves first, like the wheels of an odometer.
    y.value = withDelay(delay, withTiming(-d * lh, { duration: 320, easing: Easing.bezier(0.45, 0, 0.2, 1) }));
  }, [d, lh, delay, reduce, y]);
  const st = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return (
    <View style={{ height: lh, overflow: 'hidden' }}>
      {/* The current digit, invisible, gives the column its width. */}
      <Text variant={variant} color={color} style={[style, { opacity: 0, height: lh }]}>{d}</Text>
      <Animated.View style={[{ position: 'absolute', left: 0, top: 0 }, st]}>
        {Array.from({ length: 10 }, (_, i) => <Text key={i} variant={variant} color={color} style={[style, { height: lh }]}>{i}</Text>)}
      </Animated.View>
    </View>
  );
}

/**
 * A number whose digits roll to the new value, like an odometer, instead of swapping. Letters and punctuation ("1.2k") hold still.
 * It does not roll on first show, only when the value changes, so a list of counts does not spin as it appears.
 */
export function RollNumber({ text, variant = 'small', color, style, lineHeight }: {
  text: string; variant?: Variant; color?: string; style?: StyleProp<TextStyle>; lineHeight?: number;
}) {
  const base = type[variant] as { lineHeight: number };
  const lh = lineHeight ?? base.lineHeight;
  const chars = [...text];
  return (
    <View accessible accessibilityLabel={text} style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
      {chars.map((ch, i) => {
        const fromRight = chars.length - 1 - i;
        return /\d/.test(ch)
          ? <Digit key={`d${fromRight}`} d={Number(ch)} lh={lh} delay={fromRight * 40} variant={variant} color={color} style={style} />
          : <Text key={`c${fromRight}`} variant={variant} color={color} style={[style, { height: lh }]}>{ch}</Text>;
      })}
    </View>
  );
}

/* ------------------------------------------------------------------ viewfinder */

const BRACKET = 22;

/**
 * Four corner brackets, like a camera finding focus. They start wide of the photo, snap in to frame it, hold for a moment and let go.
 * Lay it over a photo and bump `trigger` to play it. It ignores touches.
 */
export function Viewfinder({ trigger, color = '#FFFFFF', inset = 12 }: { trigger: number; color?: string; inset?: number }) {
  const reduce = useReducedMotion();
  const o = useSharedValue(0);
  const g = useSharedValue(inset + 18);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (reduce) return;
    g.value = inset + 18;
    g.value = withSpring(inset, { damping: 13, stiffness: 320, mass: 0.7 });
    o.value = withSequence(withTiming(1, { duration: 80 }), withDelay(440, withTiming(0, { duration: 240 })));
  }, [trigger, reduce, inset, g, o]);
  const corner = (pos: 'tl' | 'tr' | 'bl' | 'br') => {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    return useAnimatedStyle(() => {
      const d = g.value;
      return {
        opacity: o.value,
        ...(pos[0] === 't' ? { top: d } : { bottom: d }),
        ...(pos[1] === 'l' ? { left: d } : { right: d }),
      };
    });
  };
  const sides = (pos: string) => ({
    [pos[0] === 't' ? 'borderTopWidth' : 'borderBottomWidth']: 3,
    [pos[1] === 'l' ? 'borderLeftWidth' : 'borderRightWidth']: 3,
    [`border${pos[0] === 't' ? 'Top' : 'Bottom'}${pos[1] === 'l' ? 'Left' : 'Right'}Radius`]: 7,
  });
  const base = { position: 'absolute' as const, width: BRACKET, height: BRACKET, borderColor: color };
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {(['tl', 'tr', 'bl', 'br'] as const).map((p) => <Animated.View key={p} style={[base, sides(p), corner(p)]} />)}
    </View>
  );
}

/* ------------------------------------------------------------------ pen underline */

const AnimatedPath = Animated.createAnimatedComponent(Path);
const PEN = 'M2 7 C 18 2, 34 10, 52 5 S 84 4, 98 6';
const PEN_LEN = 110;

/**
 * A line drawn under a word as if with a pen: it runs out from the left when the word becomes the chosen one, and pulls back when it is
 * not. Place it inside a relatively positioned label; it sits under the text and never takes a touch.
 */
export function PenUnderline({ active, color, seed = 3 }: { active: boolean; color: string; seed?: number }) {
  const reduce = useReducedMotion();
  const p = useSharedValue(active ? 1 : 0);
  useEffect(() => {
    p.value = reduce ? (active ? 1 : 0) : withTiming(active ? 1 : 0, { duration: active ? 260 : 150, easing: active ? Easing.out(Easing.cubic) : Easing.in(Easing.cubic) });
  }, [active, reduce, p]);
  const props = useAnimatedProps(() => ({ strokeDashoffset: PEN_LEN * (1 - p.value), strokeOpacity: p.value > 0 ? 1 : 0 }));
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: -4, right: -4, bottom: -5, height: 10 }}>
      <Svg width="100%" height="10" viewBox="0 0 100 10" preserveAspectRatio="none">
        <AnimatedPath d={wobblePath(PEN, seed, 1.2)} fill="none" stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeDasharray={[PEN_LEN, PEN_LEN]} animatedProps={props} />
      </Svg>
    </View>
  );
}

/* ------------------------------------------------------------------ arrow relay */

/**
 * An arrow that hands over to the next one: on press the arrow slides out to the right and a fresh one slides in from the left, so the
 * button seems to pass you onwards. `play` is bumped by the caller; the clip keeps both arrows inside the circle.
 */
export function ArrowRelay({ play, size = 18, color, render }: { play: number; size?: number; color: string; render: (size: number, color: string) => React.ReactNode }) {
  const reduce = useReducedMotion();
  const go = useSharedValue(0);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (reduce) return;
    go.value = 0;
    go.value = withTiming(1, { duration: 260, easing: Easing.bezier(0.45, 0, 0.2, 1) });
  }, [play, reduce, go]);
  const out = useAnimatedStyle(() => ({ transform: [{ translateX: go.value * size * 1.8 }], opacity: 1 - go.value }));
  const inn = useAnimatedStyle(() => ({ transform: [{ translateX: (go.value - 1) * size * 1.8 }], opacity: go.value }));
  return (
    <View style={{ width: size, height: size, overflow: 'hidden' }}>
      <Animated.View style={[{ position: 'absolute' }, out]}>{render(size, color)}</Animated.View>
      <Animated.View style={[{ position: 'absolute' }, inn]}>{render(size, color)}</Animated.View>
    </View>
  );
}
