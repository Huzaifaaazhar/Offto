import React from 'react';
import { View } from 'react-native';
import Animated, { interpolate, useAnimatedStyle } from 'react-native-reanimated';
import { hit, useTheme } from '@/theme';
import { drawerP, setDrawer } from '@/lib/chrome';
import { Tap } from '@/components/ui';

/** Two uneven lines, not the stock three. The short one slides out to match the long one as the drawer opens. */
export function MenuButton({ color, center }: { color?: string; center?: boolean }) {
  const { c } = useTheme();
  const col = color ?? c.text;
  const short = useAnimatedStyle(() => ({ width: interpolate(drawerP.value, [0, 1], [11, 22]) }));
  return (
    <Tap
      onPress={() => setDrawer(true)}
      accessibilityRole="button"
      accessibilityLabel="Open menu"
      style={{ width: hit.min, height: hit.min, alignItems: center ? 'center' : 'flex-start', justifyContent: 'center', paddingLeft: center ? 0 : 12 }}
    >
      <View style={{ gap: 6 }}>
        <View style={{ width: 22, height: 2, borderRadius: 1, backgroundColor: col }} />
        <Animated.View style={[{ height: 2, borderRadius: 1, backgroundColor: col }, short]} />
      </View>
    </Tap>
  );
}
