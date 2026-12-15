import React, { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { radius, space, useTheme } from '@/theme';
import { rubberBand } from './motion';

/**
 * Persistent bottom sheet that rests at one of several heights.
 * Pull past the smallest or largest height and it resists like a rubber band, then springs back.
 */
export function SnapSheet({
  heights, index, onIndexChange, header, children, containerHeight,
}: {
  heights: number[]; index: number; onIndexChange: (i: number) => void;
  header: React.ReactNode; children: React.ReactNode; containerHeight: number;
}) {
  const { c, mode } = useTheme();
  const top = heights.map((h) => containerHeight - h); // translateY for each snap
  const y = useSharedValue(top[index]);
  const start = useSharedValue(0);

  useEffect(() => { y.value = withSpring(top[index], { damping: 24, stiffness: 240 }); }, [index, containerHeight]); // eslint-disable-line react-hooks/exhaustive-deps

  const pan = usePanGesture({
    activeOffsetY: [-6, 6],
    // Interruptible: a touch freezes a sheet that is still settling, and the drag continues from where it is.
    onBegin: () => { 'worklet'; cancelAnimation(y); },
    onActivate: () => { 'worklet'; start.value = y.value; },
    onUpdate: (e) => {
      'worklet';
      const next = start.value + e.translationY;
      const hi = Math.min(...top); // fully open
      const lo = Math.max(...top); // fully collapsed
      if (next < hi) y.value = hi - rubberBand(hi - next, 180, 0.5);
      else if (next > lo) y.value = lo + rubberBand(next - lo, 120, 0.5);
      else y.value = next;
    },
    onDeactivate: (e) => {
      'worklet';
      const projected = y.value + e.velocityY * 0.12;
      let best = 0, bestD = Infinity;
      for (let i = 0; i < top.length; i++) {
        const d = Math.abs(top[i] - projected);
        if (d < bestD) { bestD = d; best = i; }
      }
      y.value = withSpring(top[best], { damping: 24, stiffness: 240, velocity: e.velocityY });
      scheduleOnRN(onIndexChange, best);
    },
  });
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return (
    <Animated.View
      style={[
        {
          position: 'absolute', left: 0, right: 0, top: 0, height: containerHeight + 200,
          backgroundColor: c.bg, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl,
          shadowColor: '#000', shadowOpacity: mode === 'light' ? 0.14 : 0.5, shadowRadius: 20, shadowOffset: { width: 0, height: -6 }, elevation: 16,
        },
        style,
      ]}
    >
      <GestureDetector gesture={pan}>
        <View style={{ paddingTop: 10, paddingHorizontal: space.lg, paddingBottom: space.sm }}>
          <View style={{ alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: c.border, marginBottom: space.sm }} />
          {header}
        </View>
      </GestureDetector>
      <View style={{ flex: 1 }}>{children}</View>
    </Animated.View>
  );
}

