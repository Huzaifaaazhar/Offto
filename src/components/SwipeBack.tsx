import React from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import Animated, { cancelAnimation, interpolate, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { useTheme } from '@/theme';
import { hLock } from '@/lib/chrome';
import { ease } from './motion';

/**
 * Swipe back from anywhere. Drag the page to the right from any point, not just the screen edge:
 * it follows your finger, the one beneath it brightens, and past a third of the width (or a quick flick) it goes.
 * Vertical scrolling and carousels still win when you move that way first.
 */
export function SwipeBack({ children }: { children: React.ReactNode }) {
  const { c } = useTheme();
  const { width: W } = useWindowDimensions();
  const x = useSharedValue(0);
  const ignore = useSharedValue(0);

  const goBack = () => { if (router.canGoBack()) router.back(); else router.replace('/'); };

  const pan = usePanGesture({
    activeOffsetX: 14,
    failOffsetX: -14,
    failOffsetY: [-16, 16],
    onBegin: () => { 'worklet'; ignore.value = hLock.value; cancelAnimation(x); },
    onUpdate: (e) => {
      'worklet';
      if (ignore.value) return;
      x.value = Math.max(0, e.translationX - 14);
    },
    onDeactivate: (e) => {
      'worklet';
      if (ignore.value) return;
      if (x.value > W * 0.33 || e.velocityX > 700) {
        x.value = withTiming(W, { duration: 200, easing: ease }, (done) => { if (done) scheduleOnRN(goBack); });
      } else {
        x.value = withSpring(0, { damping: 24, stiffness: 280 });
      }
    },
  });

  const page = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }],
    shadowOpacity: interpolate(x.value, [0, 30], [0, 0.28], 'clamp'),
  }));
  const under = useAnimatedStyle(() => ({ opacity: interpolate(x.value, [0, W], [1, 0], 'clamp') }));
  const dim = useAnimatedStyle(() => ({ opacity: interpolate(x.value, [0, W], [0.32, 0], 'clamp') }));

  return (
    <View style={{ flex: 1 }}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: c.bg }, under]}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#000' }, dim]} />
      </Animated.View>
      <GestureDetector gesture={pan} touchAction="pan-y">
        <Animated.View style={[{ flex: 1, backgroundColor: c.bg, shadowColor: '#000', shadowRadius: 22, shadowOffset: { width: -8, height: 0 } }, page]}>
          {children}
        </Animated.View>
      </GestureDetector>
    </View>
  );
}
