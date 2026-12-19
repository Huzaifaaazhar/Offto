import React, { createContext, useContext, useEffect, useLayoutEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useDerivedValue, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { innerRadius, motion, radius, space, useTheme } from '@/theme';
import { IconButton, Text } from './ui';
import { Scrim, ease, easeExit, rubberBand } from './motion';

const FooterCtx = createContext<(n: React.ReactNode) => void>(() => {});

/** Render inside a sheet to pin its primary action to the bottom edge, in the thumb zone. */
export function SheetFooter({ children }: { children: React.ReactNode }) {
  const set = useContext(FooterCtx);
  useLayoutEffect(() => { set(children); });
  useEffect(() => () => set(null), []); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

/**
 * Bottom sheet used for every quick task (write a post, add a stop, new trip).
 * - Slides up from the thumb zone (Fitts's law) and dims the rest of the app (stage the focus).
 * - Dragging it up past its natural height rubber-bands; dragging down past a threshold dismisses it.
 */
export function RubberSheet({
  open, onClose, onClosed, title, children, maxFraction = 0.88, footer,
}: {
  open: boolean; onClose: () => void; onClosed?: () => void; title: string;
  children: React.ReactNode; maxFraction?: number; footer?: React.ReactNode;
}) {
  const { c } = useTheme();
  const win = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [mounted, setMounted] = useState(false);
  const [dynFooter, setDynFooter] = useState<React.ReactNode>(null);
  const p = useSharedValue(0); // 0 closed → 1 open
  const drag = useSharedValue(0);
  const maxH = win.height * maxFraction;

  useEffect(() => {
    if (open) {
      setMounted(true);
      drag.value = 0;
      p.value = withTiming(1, { duration: motion.slow, easing: ease });
    } else if (mounted) {
      p.value = withTiming(0, { duration: Math.round(motion.slow * motion.exit), easing: easeExit }, (done) => {
        if (done) { scheduleOnRN(setMounted, false); if (onClosed) scheduleOnRN(onClosed); }
      });
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const pan = usePanGesture({
    activeOffsetY: [-8, 8],
    onBegin: () => { 'worklet'; cancelAnimation(drag); },
    onUpdate: (e) => {
      'worklet';
      drag.value = e.translationY < 0 ? -rubberBand(-e.translationY, 200, 0.5) : e.translationY;
    },
    onDeactivate: (e) => {
      'worklet';
      if (e.translationY > 100 || e.velocityY > 800) scheduleOnRN(onClose);
      else drag.value = withSpring(0, { damping: 16, stiffness: 240 });
    },
  });

  const scrimP = useDerivedValue(() => p.value);
  const sheet = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - p.value) * (maxH + 40) + drag.value }],
  }));

  if (!mounted && !open) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Scrim progress={scrimP} color={c.scrim} onPress={onClose} />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1, justifyContent: 'flex-end' }}
        pointerEvents="box-none"
      >
        <Animated.View
          style={[
            {
              maxHeight: maxH + 200, backgroundColor: c.surface, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl,
              // rubber band overshoot is hidden by extending the sheet below the fold
              marginBottom: -200, paddingTop: 0,
            },
            sheet,
          ]}
        >
          <GestureDetector gesture={pan}>
            <View style={{ paddingTop: 10, paddingHorizontal: space.lg }}>
              <View style={{ alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: c.border }} />
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 56 }}>
                <Text variant="title">{title}</Text>
                <IconButton name="close" label="Close" onPress={onClose} tone="filled" corner={innerRadius(radius.xl, space.lg)} />
              </View>
            </View>
          </GestureDetector>
          <FooterCtx.Provider value={setDynFooter}>
          <ScrollView
            style={{ flexShrink: 1 }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: space.lg, gap: space.md }}
            bounces
          >
            {children}
          </ScrollView>
          </FooterCtx.Provider>
          <View style={{ paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: 200 + insets.bottom + space.md, gap: space.sm }}>{footer ?? dynFooter}</View>
        </Animated.View>
      </KeyboardAvoidingView>
    </View>
  );
}
