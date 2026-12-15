import React, { useEffect, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  cancelAnimation, interpolate, useAnimatedStyle, useDerivedValue, useSharedValue, withSpring, withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { motion, radius, useTheme } from '@/theme';
import type { Rect } from '@/store/ui';
import { Scrim, ease, easeExit, rubberBand } from './motion';

/**
 * "Expand the same element so the eye never loses it."
 *
 * The panel starts exactly on top of the thing that was tapped (same position, size and corner
 * radius) and grows into the full panel. Content is laid out at its final size and uncovered by
 * the growing clip, so it is revealed with a mask, not faded in somewhere else. Everything else
 * is dimmed by the scrim to stage the focus. Dragging down dismisses it, and pulling up past the
 * top rubber-bands.
 */
export function ExpandPanel({
  open, origin, originRadius = radius.lg, target, onRequestClose, onClosed, children, dragToClose = true, bg,
}: {
  open: boolean; origin: Rect; originRadius?: number; target?: Rect;
  onRequestClose: () => void; onClosed: () => void; children: React.ReactNode; dragToClose?: boolean; bg?: string;
}) {
  const { c } = useTheme();
  const win = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [mounted, setMounted] = useState(false);
  const p = useSharedValue(0);
  const drag = useSharedValue(0);

  const t: Rect = target ?? {
    x: 10, y: insets.top + 8, width: win.width - 20, height: win.height - insets.top - insets.bottom - 16,
  };

  useEffect(() => {
    if (open) {
      setMounted(true);
      drag.value = 0;
      p.value = withTiming(1, { duration: motion.slow, easing: ease });
    } else if (mounted) {
      p.value = withTiming(0, { duration: Math.round(motion.slow * motion.exit), easing: easeExit }, (done) => {
        if (done) { scheduleOnRN(setMounted, false); scheduleOnRN(onClosed); }
      });
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const pan = usePanGesture({
    enabled: dragToClose,
    activeOffsetY: [-12, 12],
    failOffsetX: [-24, 24],
    onBegin: () => { 'worklet'; cancelAnimation(drag); },
    onUpdate: (e) => {
      'worklet';
      drag.value = e.translationY < 0 ? -rubberBand(-e.translationY, 260, 0.5) : e.translationY * 0.9;
    },
    onDeactivate: (e) => {
      'worklet';
      if (e.translationY > 110 || e.velocityY > 900) {
        scheduleOnRN(onRequestClose);
      } else {
        drag.value = withSpring(0, { damping: 18, stiffness: 220 });
      }
    },
  });

  const panel = useAnimatedStyle(() => {
    const k = p.value;
    return {
      left: interpolate(k, [0, 1], [origin.x, t.x]),
      top: interpolate(k, [0, 1], [origin.y, t.y]) + drag.value,
      width: interpolate(k, [0, 1], [origin.width, t.width]),
      height: interpolate(k, [0, 1], [origin.height, t.height]),
      borderRadius: interpolate(k, [0, 1], [originRadius, radius.xl]),
    };
  });
  const content = useAnimatedStyle(() => ({
    opacity: interpolate(p.value, [0.15, 0.55], [0, 1], 'clamp'),
  }));
  const scrimP = useDerivedValue(() => p.value * interpolate(drag.value, [0, 300], [1, 0.4], 'clamp'));

  if (!mounted && !open) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Scrim progress={scrimP} color={c.scrim} onPress={onRequestClose} />
      <GestureDetector gesture={pan}>
        <Animated.View
          style={[
            { position: 'absolute', overflow: 'hidden', backgroundColor: bg ?? c.bg,
              shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 30, shadowOffset: { width: 0, height: 12 }, elevation: 12 },
            panel,
          ]}
        >
          <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: t.width, height: t.height }, content]}>
            {children}
          </Animated.View>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

