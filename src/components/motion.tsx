import React, { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  type SharedValue,
  Easing, interpolate, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle, Defs, Mask, Rect } from 'react-native-svg';
import { motion } from '@/theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

/** Blur style that works on web (CSS string) and Android (RN filter array). iOS ignores it and falls back to scale + fade. */
export const blurStyle = (px: number): any =>
  Platform.OS === 'web' ? { filter: `blur(${px}px)` } : Platform.OS === 'android' ? { filter: [{ blur: px }] } : {};

/** Arriving: starts fast, slows into place (slow in, slow out: the slow-out half). */
export const ease = Easing.bezier(0.2, 0.8, 0.2, 1);
/** Leaving: starts slow, speeds up and is gone. Exits use this at 70% of the enter time. */
export const easeExit = Easing.bezier(0.4, 0, 1, 1);
/** Travelling from A to B: eases out of A and into B, so both ends are slow (slow in, slow out). */
export const easeMove = Easing.bezier(0.65, 0, 0.35, 1);

/**
 * Springs by how heavy the thing is. `settle` is for big surfaces and never overshoots;
 * `follow` overshoots once and settles (follow through); `bouncy` is for small, light objects (exaggeration).
 */
export const springs = {
  settle: { damping: 24, stiffness: 240 },
  follow: { damping: 12, stiffness: 260, mass: 0.8 },
  bouncy: { damping: 7, stiffness: 320, mass: 0.7 },
} as const;

/* -------------------------------------------------------------------------- */
/* Crossfade icons with a blur                                                */
/* -------------------------------------------------------------------------- */

/**
 * Swapping an icon never "pops". The old glyph fades and blurs out while the new one
 * fades and sharpens in, in the same spot, so the eye keeps tracking one object.
 */
export function CrossfadeIcon({
  name, size = 24, color, style,
}: { name: IconName; size?: number; color: string; style?: StyleProp<ViewStyle> }) {
  const [prev, setPrev] = useState<IconName | null>(null);
  const [cur, setCur] = useState<IconName>(name);
  const p = useSharedValue(1);

  useEffect(() => {
    if (name === cur) return;
    setPrev(cur);
    setCur(name);
    p.value = 0;
    p.value = withTiming(1, { duration: motion.base, easing: ease });
    const t = setTimeout(() => setPrev(null), motion.base + 40);
    return () => clearTimeout(t);
  }, [name]); // eslint-disable-line react-hooks/exhaustive-deps

  const inStyle = useAnimatedStyle(() => ({
    opacity: p.value,
    transform: [{ scale: interpolate(p.value, [0, 1], [0.6, 1]) }],
    ...blurStyle(interpolate(p.value, [0, 1], [6, 0])),
  }));
  const outStyle = useAnimatedStyle(() => ({
    opacity: 1 - p.value,
    transform: [{ scale: interpolate(p.value, [0, 1], [1, 1.35]) }],
    ...blurStyle(interpolate(p.value, [0, 1], [0, 6])),
  }));

  return (
    <View style={[{ width: size, height: size }, style]}>
      {prev && (
        <Animated.View style={[StyleSheet.absoluteFill, outStyle]} pointerEvents="none">
          <Ionicons name={prev} size={size} color={color} />
        </Animated.View>
      )}
      <Animated.View style={[StyleSheet.absoluteFill, inStyle]}>
        <Ionicons name={cur} size={size} color={color} />
      </Animated.View>
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Pulse to confirm success                                                   */
/* -------------------------------------------------------------------------- */

/** Call `fire()` when an action succeeds. The ring expands from the element and the element bumps once. */
export function usePulse() {
  const [tick, setTick] = useState(0);
  return { tick, fire: () => setTick((t) => t + 1) };
}

export function PulseRing({
  trigger, color, radius = 999, style,
}: { trigger: number; color: string; radius?: number; style?: StyleProp<ViewStyle> }) {
  const p = useSharedValue(0);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    p.value = 0;
    p.value = withTiming(1, { duration: 520, easing: Easing.out(Easing.cubic) });
  }, [trigger]); // eslint-disable-line react-hooks/exhaustive-deps
  const ring = useAnimatedStyle(() => ({
    opacity: interpolate(p.value, [0, 0.15, 1], [0, 0.55, 0]),
    transform: [{ scale: interpolate(p.value, [0, 1], [1, 1.7]) }],
  }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { borderRadius: radius, borderWidth: 2, borderColor: color }, ring, style]}
    />
  );
}

/**
 * Squash and stretch for the element itself, in step with the ring. The press already squashed it (anticipation);
 * on success it stretches tall, lands squashed wide, then springs back past rest and settles (follow through).
 * `k` exaggerates it (a favourite heart is bigger than a wishlist bar); `wobble` adds a tilt in degrees.
 * Volume is kept: wider means shorter, so it feels like a soft object, not a resizing rectangle.
 */
export function useBump() {
  const sx = useSharedValue(1);
  const sy = useSharedValue(1);
  const rot = useSharedValue(0);
  const style = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rot.value}deg` }, { scaleX: sx.value }, { scaleY: sy.value }],
  }));
  const bump = (k = 1, wobble = 0) => {
    sx.value = withSequence(
      withTiming(1 - 0.08 * k, { duration: 80, easing: Easing.out(Easing.quad) }),
      withTiming(1 + 0.1 * k, { duration: 90, easing: Easing.inOut(Easing.quad) }),
      withSpring(1, springs.bouncy),
    );
    sy.value = withSequence(
      withTiming(1 + 0.16 * k, { duration: 80, easing: Easing.out(Easing.quad) }),
      withTiming(1 - 0.1 * k, { duration: 90, easing: Easing.inOut(Easing.quad) }),
      withSpring(1, springs.bouncy),
    );
    if (wobble) rot.value = withSequence(withTiming(wobble, { duration: 90 }), withSpring(0, springs.bouncy));
  };
  return { style, bump };
}

/* -------------------------------------------------------------------------- */
/* Reveal with masks                                                          */
/* -------------------------------------------------------------------------- */

/**
 * Content is uncovered by a clipping mask instead of fading in. The mask grows while the
 * content inside slides the opposite way, so it looks "revealed", not "moved".
 */
export function MaskReveal({
  children, mode = 'rise', delay = 0, duration = motion.slow, style, active = true,
}: {
  /** rise: content slides up inside a fixed mask (titles). wipe: mask grows downward (images). across: mask grows sideways (bars). */
  children: React.ReactNode; mode?: 'rise' | 'wipe' | 'across';
  delay?: number; duration?: number; style?: StyleProp<ViewStyle>; active?: boolean;
}) {
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const p = useSharedValue(active ? 0 : 1);
  const onLayout = (e: LayoutChangeEvent) => {
    // Pages that mount while off-screen report 0x0; wait for a real size.
    const { width, height } = e.nativeEvent.layout;
    if (!size && width > 0 && height > 0) setSize({ w: width, h: height });
  };
  useEffect(() => {
    if (size && active) p.value = withDelay(delay, withTiming(1, { duration, easing: ease }));
  }, [size, active]); // eslint-disable-line react-hooks/exhaustive-deps

  const mask = useAnimatedStyle(() => {
    if (!size) return {};
    if (mode === 'wipe') return { height: size.h * p.value };
    if (mode === 'across') return { width: size.w * p.value };
    return {};
  });
  const inner = useAnimatedStyle(() => {
    if (!size || mode !== 'rise') return {};
    return { transform: [{ translateY: size.h * (1 - p.value) }] };
  });

  // First pass: lay out invisibly so we know the size to mask.
  if (!size) {
    return (
      <View style={[style, { opacity: 0 }]} onLayout={onLayout}>
        {children}
      </View>
    );
  }
  return (
    <Animated.View style={[style, { overflow: 'hidden' }, { width: size.w, height: size.h }, mask]}>
      <Animated.View style={[{ position: 'absolute', top: 0, left: 0, width: size.w, height: size.h }, inner]}>
        {children}
      </Animated.View>
    </Animated.View>
  );
}

/* -------------------------------------------------------------------------- */
/* Stage the focus, dim the rest                                              */
/* -------------------------------------------------------------------------- */

/**
 * Full-screen dim. `progress` (0-1) drives opacity so it tracks the focused element's own
 * animation. An optional `hole` leaves one rectangle undimmed (used by the first-run coachmark).
 */
export function Scrim({
  progress, color, onPress, hole,
}: {
  progress: SharedValue<number>; color: string; onPress?: () => void;
  hole?: { x: number; y: number; width: number; height: number; radius?: number };
}) {
  const style = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, progress.value)) }));
  if (hole) {
    const { x, y, width, height, radius = 28 } = hole;
    const cx = x + width / 2, cy = y + height / 2, r = Math.max(width, height) / 2 + 6;
    return (
      <Animated.View style={[StyleSheet.absoluteFill, style]}>
        <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
          <Defs>
            <Mask id="hole">
              <Rect x="0" y="0" width="100%" height="100%" fill="white" />
              <Circle cx={cx} cy={cy} r={r} fill="black" />
            </Mask>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill={color} mask="url(#hole)" />
        </Svg>
        <Pressable style={StyleSheet.absoluteFill} onPress={onPress} accessibilityLabel="Dismiss" />
        {void radius}
      </Animated.View>
    );
  }
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style, { backgroundColor: color }]}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onPress} accessibilityLabel="Dismiss" />
    </Animated.View>
  );
}

/* -------------------------------------------------------------------------- */
/* Rubber band past the edge                                                  */
/* -------------------------------------------------------------------------- */

/** Maps a raw drag offset past an edge to a damped one: the further you pull, the harder it resists. */
export function rubberBand(offset: number, dimension = 300, c = 0.55) {
  'worklet';
  if (offset <= 0) return offset;
  return (1 - 1 / ((offset * c) / dimension + 1)) * dimension;
}

/**
 * Staggering: items arrive one after another, not all at once, so the eye is led down the list.
 * The step is short (35-45ms) and capped at 8 items, so the last row is never more than ~320ms late.
 */
export function useStagger(i: number, step = 40) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withDelay(Math.min(i, 8) * step, withTiming(1, { duration: motion.base, easing: ease }));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return useAnimatedStyle(() => ({ opacity: p.value, transform: [{ translateY: (1 - p.value) * 14 }] }));
}

export function Stagger({ i, step, children, style }: { i: number; step?: number; children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const s = useStagger(i, step);
  return <Animated.View style={[style, s]}>{children}</Animated.View>;
}

/**
 * A number that pops (squash and stretch) when it changes, so you notice the thing you just did
 * land on the screen where it is counted. It skips the first render.
 */
export function PopNumber({ value, children }: { value: number; children: React.ReactNode }) {
  const { style, bump } = useBump();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    bump(1.4);
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  return <Animated.View style={style}>{children}</Animated.View>;
}
