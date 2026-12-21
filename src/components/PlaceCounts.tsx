import React, { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { Icon, type IconName } from '@/components/Icon';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { radius, useTheme } from '@/theme';
import { useApp } from '@/store';
import { EMPTY_MARK } from '@/store/selectors';
import { compactCount, placeCounts } from '@/lib/crowd';
import { Text } from './ui';
import { RollNumber } from './micro';

/** The count nudges up and settles when it changes, so a tap on Visited or Wishlist is felt on the number too. */
function Count({ value, color }: { value: number; color: string }) {
  const s = useSharedValue(1);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    s.value = withSequence(withTiming(1.22, { duration: 110 }), withTiming(1, { duration: 200 }));
  }, [value, s]);
  const st = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return <Animated.View style={st}><RollNumber text={compactCount(value)} variant="small" color={color} /></Animated.View>;
}

function Signal({ icon, label, value, tint }: { icon: IconName; label: string; value: number; tint: string }) {
  const { c } = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={`${value} ${value === 1 ? 'traveller has' : 'travellers have'} ${label}`}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 4, height: 34, minWidth: 34, paddingHorizontal: 12, justifyContent: 'center', borderRadius: radius.pill, backgroundColor: c.surfaceAlt }}
    >
      <Icon name={icon} size={14} color={tint} />
      <Count value={value} color={c.text} />
    </View>
  );
}

/** Two small round signals, sized to sit in the row of facts: travellers who visited, and who wishlisted. */
export function PlaceCountsRow({ placeId }: { placeId: string }) {
  const { c } = useTheme();
  const mark = useApp((s) => s.marks[placeId]) ?? EMPTY_MARK;
  const n = placeCounts(placeId, mark);
  return (
    <>
      <Signal icon="checkmark-circle" label="visited" value={n.visited} tint={c.visited} />
      <Signal icon="heart" label="wishlisted" value={n.wishlisted} tint={c.accentInk} />
    </>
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
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      {n.visited > 0 && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Icon name="checkmark-circle" size={12} color={light ? '#F2F0EC' : c.visited} />
          <Text variant="tiny" color={col}>{compactCount(n.visited)}</Text>
        </View>
      )}
      {n.wishlisted > 0 && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Icon name="heart" size={11} color={light ? '#F2F0EC' : c.accentInk} />
          <Text variant="tiny" color={col}>{compactCount(n.wishlisted)}</Text>
        </View>
      )}
    </View>
  );
}
