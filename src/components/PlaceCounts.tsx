import React, { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { radius, space, useTheme } from '@/theme';
import { useApp } from '@/store';
import { EMPTY_MARK } from '@/store/selectors';
import { compactCount, placeCounts } from '@/lib/crowd';
import { Text } from './ui';

/** The count nudges up and settles when it changes, so a tap on Visited or Wishlist is felt on the number too. */
function Count({ value, color }: { value: number; color: string }) {
  const s = useSharedValue(1);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    s.value = withSequence(withTiming(1.22, { duration: 110 }), withTiming(1, { duration: 200 }));
  }, [value, s]);
  const st = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return <Animated.View style={st}><Text variant="title" color={color}>{compactCount(value)}</Text></Animated.View>;
}

function CountItem({ icon, label, value, color }: { icon: React.ComponentProps<typeof Ionicons>['name']; label: string; value: number; color: string }) {
  const { c } = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={`${value} ${value === 1 ? 'traveller has' : 'travellers have'} ${label}`}
      style={{ flex: 1, backgroundColor: c.surfaceAlt, borderRadius: radius.md, paddingVertical: space.md, paddingHorizontal: space.md, gap: 2 }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Ionicons name={icon} size={14} color={color} />
        <Text variant="tiny" faint>{label.toUpperCase()}</Text>
      </View>
      <View style={{ alignItems: 'flex-start' }}><Count value={value} color={c.text} /></View>
    </View>
  );
}

/** Two numbers on the place page: travellers who visited, and travellers who wishlisted. */
export function PlaceCountsRow({ placeId }: { placeId: string }) {
  const { c } = useTheme();
  const mark = useApp((s) => s.marks[placeId]) ?? EMPTY_MARK;
  const n = placeCounts(placeId, mark);
  return (
    <View style={{ flexDirection: 'row', gap: space.sm }}>
      <CountItem icon="checkmark-circle" label="visited" value={n.visited} color={c.visited} />
      <CountItem icon="heart" label="wishlisted" value={n.wishlisted} color={c.accent} />
    </View>
  );
}

/** A quiet one-line version for list rows and tiles. Shows nothing until somebody has marked the place. */
export function CountsLine({ placeId, light }: { placeId: string; light?: boolean }) {
  const { c } = useTheme();
  const mark = useApp((s) => s.marks[placeId]);
  const n = placeCounts(placeId, mark);
  if (!n.visited && !n.wishlisted) return null;
  const col = light ? 'rgba(255,255,255,0.86)' : c.textMuted;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      {n.visited > 0 && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
          <Ionicons name="checkmark-circle" size={12} color={light ? '#9fe3b8' : c.visited} />
          <Text variant="tiny" color={col}>{compactCount(n.visited)}</Text>
        </View>
      )}
      {n.wishlisted > 0 && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
          <Ionicons name="heart" size={11} color={light ? '#ffb199' : c.accent} />
          <Text variant="tiny" color={col}>{compactCount(n.wishlisted)}</Text>
        </View>
      )}
    </View>
  );
}
