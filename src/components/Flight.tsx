import { contrast } from '@/lib/placeTheme';
import React, { useEffect, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing, interpolate, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CountryStamp } from './CountryStamp';
import { Icon } from '@/components/Icon';
import { radius, useTheme } from '@/theme';
import { useUI, type Rect } from '@/store/ui';
import { bumpTab } from '@/lib/chrome';
import { thud } from '@/lib/haptics';
import { Text } from './ui';
import { easeExit, easeMove, springs } from './motion';

/* -------------------------------------------------------------------------- */
/* Flight: the thing you saved travels to where it now lives                  */
/* -------------------------------------------------------------------------- */

const DOT = 30;
const FLIGHT_MS = 440; // under the 400ms response budget plus the tab's own pop; the state itself changed at the tap

/**
 * Origin awareness + arcs + follow through + secondary action, in one move. When you save a place, a dot leaves the
 * exact button you pressed, travels along an arc (it rises first, then drops in, so it never moves in a straight line),
 * shrinks as it goes, and lands in the "You" tab, which pops. Nothing waits for it: the wishlist state was already saved.
 */
export function FlightHost() {
  const flight = useUI((s) => s.flight);
  const win = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [cur, setCur] = useState<typeof flight>(null);
  const p = useSharedValue(1);

  useEffect(() => {
    if (!flight) return;
    setCur(flight);
    p.value = 0;
    p.value = withTiming(1, { duration: FLIGHT_MS, easing: easeMove }, (done) => {
      if (done) { scheduleOnRN(bumpTab, flight.toTab); scheduleOnRN(setCur, null); }
    });
  }, [flight?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Where the destination tab is: the pill is centred, 4 equal slots, "+" to its right.
  const PLUS = 62, GAP = 10, SIDE = 16;
  const pillW = win.width - SIDE * 2 - GAP - PLUS;
  const slot = pillW / 4;
  const to = (tab: number) => ({ x: SIDE + slot * (tab + 0.5), y: win.height - insets.bottom - 12 - 32 });

  const style = useAnimatedStyle(() => {
    if (!cur) return { opacity: 0 };
    const t = p.value;
    const from = { x: cur.from.x + cur.from.width / 2, y: cur.from.y + cur.from.height / 2 };
    const end = to(cur.toTab);
    const lift = Math.min(160, Math.abs(end.y - from.y) * 0.45 + 40);
    const x = from.x + (end.x - from.x) * t;
    // The vertical path is the straight line plus a hump, so the flight is an arc and not a diagonal.
    const y = from.y + (end.y - from.y) * t - Math.sin(Math.PI * t) * lift;
    const stretch = interpolate(t, [0, 0.25, 0.8, 1], [1, 1.25, 1.1, 0.6]);
    return {
      opacity: interpolate(t, [0, 0.06, 0.9, 1], [0, 1, 1, 0]),
      transform: [
        { translateX: x - DOT / 2 }, { translateY: y - DOT / 2 },
        { scaleX: interpolate(t, [0, 1], [1, 0.45]) * (2 - stretch) }, { scaleY: interpolate(t, [0, 1], [1, 0.45]) * stretch },
      ],
    };
  });

  if (!cur) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: DOT, height: DOT, borderRadius: DOT / 2, backgroundColor: cur.color, alignItems: 'center', justifyContent: 'center' }, style]}>
        <Icon name={cur.icon} size={16} color={contrast('#FBFAF7', cur.color) >= 4.5 ? '#FBFAF7' : '#141414'} />
      </Animated.View>
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Stamp: the peak of marking a place visited                                 */
/* -------------------------------------------------------------------------- */

/**
 * Peak-end rule: marking a place visited is the emotional high point of the app, so it gets the one big moment.
 * A passport stamp is thrown at the screen (exaggerated: it starts 2.6x too big and a little tilted), lands with a
 * heavy haptic, squashes on impact, springs back past rest and settles, with a shock ring as the secondary action.
 * It ignores touches and the state is already saved, so it never delays anything.
 */
export function StampHost() {
  const stamp = useUI((s) => s.stamp);
  const { c } = useTheme();
  const [cur, setCur] = useState<typeof stamp>(null);
  const s = useSharedValue(1);
  const sx = useSharedValue(1);
  const sy = useSharedValue(1);
  const op = useSharedValue(0);
  const ring = useSharedValue(1);
  const tilt = useSharedValue(-5);

  useEffect(() => {
    if (!stamp) return;
    setCur(stamp);
    const FALL = 200;
    op.value = withSequence(withTiming(1, { duration: 60 }), withDelay(980, withTiming(0, { duration: 300, easing: easeExit })));
    s.value = 2.6;
    s.value = withTiming(1, { duration: FALL, easing: Easing.in(Easing.cubic) });
    tilt.value = -22;
    tilt.value = withTiming(-10, { duration: FALL, easing: Easing.in(Easing.cubic) });
    sx.value = 1; sy.value = 1;
    sx.value = withDelay(FALL, withSequence(withTiming(1.16, { duration: 70 }), withSpring(1, springs.bouncy)));
    sy.value = withDelay(FALL, withSequence(withTiming(0.84, { duration: 70 }), withSpring(1, springs.bouncy)));
    ring.value = 0;
    ring.value = withDelay(FALL, withTiming(1, { duration: 460, easing: Easing.out(Easing.cubic) }));
    const t = setTimeout(thud, FALL);
    const done = setTimeout(() => setCur(null), FALL + 1400);
    return () => { clearTimeout(t); clearTimeout(done); };
  }, [stamp?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const box = useAnimatedStyle(() => ({
    opacity: op.value,
    transform: [{ rotate: `${tilt.value}deg` }, { scale: s.value }, { scaleX: sx.value }, { scaleY: sy.value }],
  }));
  const shock = useAnimatedStyle(() => ({
    opacity: interpolate(ring.value, [0, 0.1, 1], [0, 0.6, 0]),
    transform: [{ scale: interpolate(ring.value, [0, 1], [1, 1.9]) }],
  }));

  if (!cur) return null;
  const ink = c.visited;
  return (
    <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', paddingBottom: 80 }]} pointerEvents="none">
      <Animated.View style={[{ position: 'absolute', width: 196, height: 196, borderRadius: 98, borderWidth: 3, borderColor: ink }, shock]} />
      <Animated.View style={[{ width: 220, height: 220, alignItems: 'center', justifyContent: 'center' }, box]}>
        {cur.iso ? (
          <CountryStamp iso={cur.iso} country={cur.country ?? cur.name} date={cur.date} inked color={ink} size={220} />
        ) : (
          <View style={{ width: 196, height: 196, borderRadius: 98, borderWidth: 4, borderColor: ink, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surface, gap: 2, padding: 10 }}>
            <Icon name="checkmark-circle" size={34} color={ink} />
            <Text variant="tiny" color={ink} style={{ letterSpacing: 3, fontSize: 15 }}>VISITED</Text>
            <Text variant="small" color={ink} numberOfLines={2} style={{ textAlign: 'center', fontWeight: '700', paddingHorizontal: 18 }}>{cur.name}</Text>
            <Text variant="tiny" color={ink}>{cur.date}</Text>
          </View>
        )}
      </Animated.View>
    </View>
  );
}

void radius;
export type { Rect };
