import React, { useEffect, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { radius, space, useTheme } from '@/theme';
import { useUI } from '@/store/ui';
import { useSettings } from '@/store/settings';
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
  const seen = useSettings((s) => s.seenCoach);
  const hydrated = useHydrated();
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
          <Text variant="body" muted>Tap + to turn it into a place on your map. That's the whole idea.</Text>
        </View>
        <View style={{ width: 14, height: 14, backgroundColor: c.surface, transform: [{ rotate: '45deg' }], marginTop: -7 }} />
      </Animated.View>
      {void win}
    </View>
  );
}

function useHydrated() {
  const [h, setH] = useState(useSettings.persist.hasHydrated());
  useEffect(() => {
    const unsub = useSettings.persist.onFinishHydration(() => setH(true));
    setH(useSettings.persist.hasHydrated());
    return unsub;
  }, []);
  return h;
}
