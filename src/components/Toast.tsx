import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { elevation, radius, space, useTheme } from '@/theme';
import { useUI } from '@/store/ui';
import { Text } from './ui';
import { easeExit, springs } from './motion';
import { Glass } from './Glass';

/** Small, non-blocking confirmation that sits above the tab bar. Auto-dismisses. */
export function ToastHost() {
  const { mode } = useTheme();
  const insets = useSafeAreaInsets();
  const toast = useUI((s) => s.toast);
  const [text, setText] = useState('');
  const p = useSharedValue(0);
  const y = useSharedValue(0);

  useEffect(() => {
    if (!toast) return;
    setText(toast.text);
    // Enters with a spring that rises past its resting place and settles (follow through); leaves faster than it came (ease-in).
    p.value = withTiming(1, { duration: 120 }, () => {
      p.value = withDelay(1500, withTiming(0, { duration: 150, easing: easeExit }));
    });
    y.value = 26;
    y.value = withSpring(0, springs.follow);
  }, [toast?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const style = useAnimatedStyle(() => ({ opacity: p.value, transform: [{ translateY: y.value + interpolate(p.value, [0, 1], [10, 0]) }] }));
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { justifyContent: 'flex-end', alignItems: 'center', paddingBottom: insets.bottom + 96 }]}>
      <Animated.View
        style={[
          { ...elevation(3, mode === 'dark'), overflow: 'hidden', paddingHorizontal: space.lg, minHeight: 44, borderRadius: radius.pill, justifyContent: 'center', maxWidth: '90%' },
          style,
        ]}
      >
        <Glass tone={mode === 'light' ? 'dark' : 'light'} />
        <Text variant="small" color={mode === 'light' ? '#F2F0EC' : '#141414'} numberOfLines={1}>{text}</Text>
      </Animated.View>
    </View>
  );
}
