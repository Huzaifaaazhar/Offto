import React from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Extrapolation, interpolate, interpolateColor, useAnimatedProps, useAnimatedStyle, type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export type TabKind = 'feed' | 'explore' | 'trips' | 'you';

/**
 * Hand-drawn 24px line icons. Each one has a still outline and one "detail" that moves when the tab
 * becomes active: the door pops, the compass needle swings, the pin drops, the head lifts.
 * `a` is 0..1 and follows the pager's live position, so the icon animates while you swipe, not after.
 */
export function TabIcon({
  kind, a, size = 24, off, on,
}: { kind: TabKind; a: SharedValue<number>; size?: number; off: string; on: string }) {
  const stroke = useAnimatedProps(() => ({ stroke: interpolateColor(a.value, [0, 1], [off, on]) }));
  const fill = useAnimatedProps(() => ({ fill: interpolateColor(a.value, [0, 1], [off, on]) }));

  const base = useAnimatedStyle(() => ({ transform: [{ scale: interpolate(a.value, [0, 1], [1, 1.06], Extrapolation.CLAMP) }] }));
  const detail = useAnimatedStyle(() => {
    const t = a.value;
    switch (kind) {
      case 'feed': return { transform: [{ translateY: interpolate(t, [0, 0.55, 1], [0, 1.6, 0]) }, { scaleY: interpolate(t, [0, 1], [1, 1.12]) }] };
      case 'explore': return { transform: [{ rotate: `${interpolate(t, [0, 1], [-70, 0])}deg` }] };
      case 'trips': return { transform: [{ translateY: interpolate(t, [0, 0.45, 1], [0, -3.2, 0]) }] };
      default: return { transform: [{ translateY: interpolate(t, [0, 0.5, 1], [0, -2.2, -0.4]) }, { scale: interpolate(t, [0, 1], [1, 1.1]) }] };
    }
  });

  const p = { strokeWidth: 1.7, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
  return (
    <View style={{ width: size, height: size }}>
      <Animated.View style={[StyleSheet.absoluteFill, base]}>
        <Svg width={size} height={size} viewBox="0 0 24 24">
          {kind === 'feed' && <AnimatedPath d="M3.5 11 12 3.8 20.5 11M5.6 9.6V20h12.8V9.6" {...p} animatedProps={stroke} />}
          {kind === 'explore' && <AnimatedCircle cx="12" cy="12" r="9" {...p} animatedProps={stroke} />}
          {kind === 'trips' && <AnimatedPath d="M3.5 6.8 9 4.6l6 2.2 5.5-2.2v12.6L15 19.4l-6-2.2-5.5 2.2z" {...p} animatedProps={stroke} />}
          {kind === 'you' && <AnimatedPath d="M5 20.2c.6-3.6 3.4-5.7 7-5.7s6.4 2.1 7 5.7" {...p} animatedProps={stroke} />}
        </Svg>
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, detail]}>
        <Svg width={size} height={size} viewBox="0 0 24 24">
          {kind === 'feed' && <AnimatedPath d="M10 20v-4.6h4V20" {...p} animatedProps={stroke} />}
          {kind === 'explore' && <AnimatedPath d="m15.6 8.4-2 5.2-5.2 2 2-5.2z" {...p} animatedProps={stroke} />}
          {kind === 'trips' && <AnimatedPath d="M9 4.6v12.6M15 6.8v12.6" {...p} animatedProps={stroke} />}
          {kind === 'you' && <AnimatedCircle cx="12" cy="8.2" r="3.5" {...p} animatedProps={stroke} />}
          {kind === 'explore' && <AnimatedCircle cx="12" cy="12" r="1.05" stroke="none" animatedProps={fill} />}
        </Svg>
      </Animated.View>
    </View>
  );
}
