import React, { useEffect } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, cancelAnimation, makeMutable, useAnimatedStyle, useReducedMotion, withRepeat, withTiming } from 'react-native-reanimated';
import { useTheme } from '@/theme';
import { CELLS, CYCLE_MS, GRID, LOOP_CYCLES, dotLayout, gateOpacity } from '@/lib/dotLoader';

/**
 * One clock for every loader on screen. Loaders that are visible together stay in step, and only one animation runs however many there
 * are. It starts when the first loader mounts and stops when the last one leaves, so nothing runs while nothing is loading.
 */
const clock = makeMutable(0);
let users = 0;
function useClock() {
  useEffect(() => {
    if (users++ === 0) clock.value = withRepeat(withTiming(1, { duration: CYCLE_MS * LOOP_CYCLES, easing: Easing.linear }), -1, false);
    return () => { if (--users === 0) cancelAnimation(clock); };
  }, []);
}

function Dot({ row, col, d, still, color }: { row: number; col: number; d: number; still: boolean; color: string }) {
  const style = useAnimatedStyle(() => ({ opacity: gateOpacity(row, col, still ? 0 : clock.value) }));
  return <Animated.View style={[{ width: d, height: d, borderRadius: d / 2, backgroundColor: color }, style]} />;
}

/**
 * The app's loader and loading animation: a circle of 21 dots that light up in turning petals. It is used for everything that waits: a photo
 * that has not arrived, a search, a backup, a button that is working, a screen that is getting ready. Ported to React Native from the "Gate
 * Shift" loader of the Dot Matrix project (see docs/THIRD_PARTY.md). With reduce motion switched on it holds one still frame.
 */
export function DotLoader({ size = 36, color, label = 'Loading', style }: { size?: number; color?: string; label?: string; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  const reduced = useReducedMotion();
  useClock();
  const { dot, gap } = dotLayout(size);
  const fill = color ?? c.text;
  return (
    <View
      accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityLiveRegion="polite"
      style={[{ width: size, height: size, alignItems: 'center', justifyContent: 'center', gap }, style]}
    >
      {Array.from({ length: GRID }, (_, row) => (
        <View key={row} style={{ flexDirection: 'row', gap }}>
          {Array.from({ length: GRID }, (_, col) => {
            const lit = CELLS.some((cell) => cell.row === row && cell.col === col);
            return lit
              ? <Dot key={col} row={row} col={col} d={dot} still={reduced} color={fill} />
              : <View key={col} style={{ width: dot, height: dot }} />;
          })}
        </View>
      ))}
    </View>
  );
}
