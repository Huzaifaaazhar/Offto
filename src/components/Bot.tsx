import React, { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';

const AnimatedEllipse = Animated.createAnimatedComponent(Ellipse);

/** The palette is fixed: Otto looks the same in light and dark, like a mascot should. */
const INK = '#1B1E4B';
const BODY = '#F4F3FC';
const VISOR = '#8DB9F0';
const PEACH = '#F5B69E';

/**
 * Otto, the guide. A small round robot with a powder-blue visor, peach cheeks and a glowing antenna.
 * He floats, tilts a little, blinks now and then and his antenna pulses. Those are secondary actions: small
 * movements that make him feel alive without taking the eye off what he is saying. With reduce motion on, he holds still.
 * `hop` changes each time he should hop once, which the tutorial does when the step changes (follow through).
 */
export function Bot({ size = 132, hop = 0 }: { size?: number; hop?: number }) {
  const reduce = useReducedMotion();
  const float = useSharedValue(0);
  const blink = useSharedValue(1);
  const glow = useSharedValue(0.4);
  const jump = useSharedValue(0);

  useEffect(() => {
    if (reduce) return;
    float.value = withRepeat(withSequence(withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.quad) }), withTiming(0, { duration: 1400, easing: Easing.inOut(Easing.quad) })), -1);
    blink.value = withRepeat(withSequence(withDelay(2600, withTiming(0.1, { duration: 90 })), withTiming(1, { duration: 120 })), -1);
    glow.value = withRepeat(withSequence(withTiming(1, { duration: 900 }), withTiming(0.35, { duration: 900 })), -1);
  }, [reduce]); // eslint-disable-line react-hooks/exhaustive-deps

  // Anticipation: crouch first, then spring up and settle.
  useEffect(() => {
    if (!hop || reduce) return;
    jump.value = withSequence(
      withTiming(-0.35, { duration: 90, easing: Easing.out(Easing.quad) }),
      withTiming(1, { duration: 170, easing: Easing.out(Easing.cubic) }),
      withTiming(0, { duration: 230, easing: Easing.in(Easing.quad) }),
    );
  }, [hop]); // eslint-disable-line react-hooks/exhaustive-deps

  const bot = useAnimatedStyle(() => ({
    transform: [
      { translateY: -6 * float.value - 16 * jump.value },
      { rotate: `${(float.value - 0.5) * 4}deg` },
      { scaleX: 1 + (jump.value < 0 ? -jump.value * 0.1 : -jump.value * 0.05) },
      { scaleY: 1 + (jump.value < 0 ? jump.value * 0.1 : jump.value * 0.08) },
    ],
  }));
  const shadow = useAnimatedStyle(() => ({ opacity: 0.22 - 0.08 * float.value - 0.06 * Math.max(0, jump.value), transform: [{ scaleX: 1 - 0.16 * float.value - 0.2 * Math.max(0, jump.value) }] }));
  const leftEye = useAnimatedProps(() => ({ ry: 9 * blink.value }));
  const rightEye = useAnimatedProps(() => ({ ry: 9 * blink.value }));
  const bulb = useAnimatedStyle(() => ({ opacity: glow.value * 0.7, transform: [{ scale: 1 + glow.value * 0.9 }] }));

  const k = size / 160;
  return (
    <View style={{ width: size, height: size * 1.06, alignItems: 'center' }} accessibilityLabel="Otto, the Offto guide" accessible>
      <Animated.View style={bot}>
        {/* The antenna's glow is a soft peach disc behind the bulb, so the bulb itself stays crisp on top of it. */}
        <Animated.View
          pointerEvents="none"
          style={[{ position: 'absolute', left: 80 * k - 11 * k, top: 13 * k - 11 * k, width: 22 * k, height: 22 * k, borderRadius: 11 * k, backgroundColor: PEACH }, bulb]}
        />
        <Svg width={size} height={size * 1.06} viewBox="0 0 160 170">
          <Path d="M80 34 L80 18" stroke={INK} strokeWidth={4} strokeLinecap="round" />
          <Circle cx={80} cy={13} r={7} fill={PEACH} stroke={INK} strokeWidth={3} />
          <Rect x={12} y={64} width={14} height={30} rx={7} fill={PEACH} stroke={INK} strokeWidth={3} />
          <Rect x={134} y={64} width={14} height={30} rx={7} fill={PEACH} stroke={INK} strokeWidth={3} />
          <Rect x={52} y={124} width={56} height={34} rx={17} fill={BODY} stroke={INK} strokeWidth={3} />
          <Circle cx={80} cy={141} r={6} fill={PEACH} />
          <Rect x={22} y={32} width={116} height={96} rx={42} fill={BODY} stroke={INK} strokeWidth={3} />
          <Rect x={38} y={50} width={84} height={58} rx={28} fill={VISOR} stroke={INK} strokeWidth={3} />
          <AnimatedEllipse cx={62} cy={78} rx={7.5} ry={9} fill={INK} animatedProps={leftEye} />
          <AnimatedEllipse cx={98} cy={78} rx={7.5} ry={9} fill={INK} animatedProps={rightEye} />
          <Circle cx={64.5} cy={74} r={2.4} fill="#FFFFFF" />
          <Circle cx={100.5} cy={74} r={2.4} fill="#FFFFFF" />
          <Circle cx={48} cy={94} r={6} fill={PEACH} opacity={0.9} />
          <Circle cx={112} cy={94} r={6} fill={PEACH} opacity={0.9} />
          <Path d="M71 92 Q80 101 89 92" stroke={INK} strokeWidth={3.4} strokeLinecap="round" fill="none" />
        </Svg>
      </Animated.View>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', bottom: 0, width: size * 0.5, height: 8, borderRadius: 4, backgroundColor: '#000' }, shadow]} />
    </View>
  );
}
