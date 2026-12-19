import React, { useEffect, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { radius, space, useTheme } from '@/theme';
import { useUI } from '@/store/ui';
import { useSettings } from '@/store/settings';
import { useSettingsHydrated } from '@/hooks/useHydrated';
import { Scrim, ease } from './motion';
import { Text } from './ui';

/**
 * First run only. Dims everything except the "+" button so there is exactly one thing to look at
 * (stage the focus, dim the rest), then gets out of the way on the first tap.
 */
export function Coachmark() {
  const { c } = useTheme();
  const win = useWindowDimensions();
  const fab = useUI((s) => s.fabRect);
  const seenCoach = useSettings((s) => s.seenCoach);
  const onboarded = useSettings((s) => s.onboarded);
  // The first-run screens come first and already point at the + button, so this hint only follows them if they were never needed.
  const seen = seenCoach || !onboarded;
  const hydrated = useSettingsHydrated();
  const setSeen = useSettings((s) => s.setSeenCoach);
  const anyOpen = useUI((s) => s.save.open || !!s.preview);
  const [show, setShow] = useState(false);
  const p = useSharedValue(0);

  useEffect(() => {
    if (!fab || seen || !hydrated) return;
    const t = setTimeout(() => setShow(true), 900);
    return () => clearTimeout(t);
  }, [fab, seen, hydrated]);

  useEffect(() => {
    if (show) p.value = withTiming(1, { duration: 280, easing: ease });
  }, [show]); // eslint-disable-line react-hooks/exhaustive-deps

  const dismiss = () => {
    p.value = withTiming(0, { duration: 180 }, () => {});
    setTimeout(() => { setShow(false); setSeen(); }, 190);
  };
  const bubble = useAnimatedStyle(() => ({ opacity: p.value, transform: [{ translateY: (1 - p.value) * 12 }] }));

  if (!show || !fab || seen || anyOpen) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Scrim progress={p} color={c.scrim} onPress={dismiss} hole={{ x: fab.x, y: fab.y, width: fab.width, height: fab.height, radius: fab.width / 2 }} />
      <Animated.View
        pointerEvents="none"
        style={[{ position: 'absolute', left: space.xl, right: space.xl, top: fab.y - 138, alignItems: 'center' }, bubble]}
      >
        <View style={{ backgroundColor: c.surface, padding: space.lg, borderRadius: radius.lg, gap: 4, maxWidth: 320 }}>
          <Text variant="heading">Saved a reel lately?</Text>
          <Text variant="body" muted>Tap + to turn it into a place on your map. That&apos;s the whole idea.</Text>
        </View>
        <View style={{ width: 14, height: 14, backgroundColor: c.surface, transform: [{ rotate: '45deg' }], marginTop: -7 }} />
      </Animated.View>
      {void win}
    </View>
  );
}

