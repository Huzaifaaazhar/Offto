import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { radius, space, useTheme } from '@/theme';
import { useUI } from '@/store/ui';
import { Text } from './ui';
import { ease } from './motion';

/** Small, non-blocking confirmation that sits above the tab bar. Auto-dismisses. */
export function ToastHost() {
  const { c, mode } = useTheme();
  const insets = useSafeAreaInsets();
  const toast = useUI((s) => s.toast);
  const [text, setText] = useState('');
  const p = useSharedValue(0);

  useEffect(() => {
    if (!toast) return;
    setText(toast.text);
    p.value = 0;
    p.value = withTiming(1, { duration: 180, easing: ease }, () => {
      p.value = withDelay(1500, withTiming(0, { duration: 220 }));
    });
  }, [toast?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const style = useAnimatedStyle(() => ({ opacity: p.value, transform: [{ translateY: (1 - p.value) * 14 }] }));
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { justifyContent: 'flex-end', alignItems: 'center', paddingBottom: insets.bottom + 96 }]}>
      <Animated.View
        style={[
          { backgroundColor: mode === 'light' ? '#16130F' : '#F4F1EC', paddingHorizontal: space.lg, minHeight: 44, borderRadius: radius.pill, justifyContent: 'center', maxWidth: '90%' },
          style,
        ]}
      >
        <Text variant="small" color={mode === 'light' ? '#fff' : '#16130F'} numberOfLines={1}>{text}</Text>
      </Animated.View>
    </View>
  );
}
