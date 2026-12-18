import React, { useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import type { Place } from '@/data/types';
import { radius, space, useTheme } from '@/theme';
import { useUI } from '@/store/ui';
import { fmtDistance } from '@/lib/format';
import { whereLine } from '@/lib/flags';
import { KIND_BY_KEY } from '@/lib/kinds';
import { CATEGORY, PlaceArt } from './PlaceArt';
import { MarkButton } from './MarkButtons';
import { CountsLine } from './PlaceCounts';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { tiltX, tiltY, useTiltSource } from '@/lib/tilt';
import { Tap, Text } from './ui';

/** Measures the card on press so the preview can grow out of exactly this element. */
export function useExpandFrom(placeId: string, borderRadius: number, beforeOpen?: () => void) {
  const ref = useRef<any>(null);
  const open = useUI((s) => s.openPreview);
  const press = () => {
    beforeOpen?.();
    ref.current?.measureInWindow((x: number, y: number, width: number, height: number) => {
      open(placeId, { x, y, width, height });
    });
  };
  void borderRadius;
  return { ref, press };
}

const isBestNow = (p: Place) => p.bestMonths.includes(new Date().getMonth() + 1);

const primaryKind = (p: Place) => (p.kinds?.[0] ? (KIND_BY_KEY[p.kinds[0]]?.label ?? p.kinds[0]) : CATEGORY[p.category].label);

/** An editorial list row: no box around it, a hairline under it, the place name set in serif. */
export function PlaceRow({ place, distanceKm, beforeOpen }: { place: Place; distanceKm?: number; beforeOpen?: () => void }) {
  const { c } = useTheme();
  const { ref, press } = useExpandFrom(place.id, radius.lg, beforeOpen);
  return (
    <View ref={ref} collapsable={false} style={{ borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border }}>
      <Tap
        onPress={press}
        scaleTo={0.985}
        accessibilityRole="button"
        accessibilityLabel={`${place.name}, ${whereLine(place, false)}`}
        style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: space.md, gap: space.md }}
      >
        <PlaceArt place={place} style={{ width: 76, height: 76, borderRadius: radius.md }} />
        <View style={{ flex: 1, gap: 3 }}>
          <Text variant="tiny" faint numberOfLines={1}>
            {`${primaryKind(place).toUpperCase()}${distanceKm !== undefined ? `  ·  ${fmtDistance(distanceKm)}` : ''}`}
          </Text>
          <Text variant="serifSm" numberOfLines={2}>{place.name}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text variant="small" muted numberOfLines={1} style={{ flexShrink: 1 }}>{whereLine(place)}</Text>
            {isBestNow(place) && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: c.visited }} />
                <Text variant="tiny" color={c.visited}>BEST NOW</Text>
              </View>
            )}
          </View>
          <CountsLine placeId={place.id} />
        </View>
        <MarkButton placeId={place.id} kind="wishlist" compact name={place.name} />
      </Tap>
    </View>
  );
}

/** A tall, photo-first card. The title sits on the picture; the mono line is the ticket stub. */
export function PlaceTile({ place, width = 220, height = 290 }: { place: Place; width?: number; height?: number }) {
  const { ref, press } = useExpandFrom(place.id, radius.xl);
  useTiltSource();
  // The photo sits a layer behind the frame: tilt the phone and it drifts, like looking through a window. Drawn 8% large so no edge shows.
  const depth = useAnimatedStyle(() => ({ transform: [{ translateX: -tiltX.value * 9 }, { translateY: -tiltY.value * 7 }, { scale: 1.08 }] }));
  return (
    <View ref={ref} collapsable={false} style={{ width, height, borderRadius: radius.lg, overflow: 'hidden' }}>
      <Tap onPress={press} scaleTo={0.98} accessibilityRole="button" accessibilityLabel={`${place.name}, ${whereLine(place, false)}`} style={{ width, height }}>
        <Animated.View style={[{ width, height }, depth]}><PlaceArt place={place} style={{ width, height }} /></Animated.View>
        <LinearGradient colors={['rgba(0,0,0,0.38)', 'transparent']} style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 80 }} />
        <LinearGradient colors={['transparent', 'rgba(8,6,3,0.82)']} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: height * 0.62 }} />
        <View style={{ position: 'absolute', left: space.md, top: space.md, right: space.md }}>
          <Text variant="tiny" color="rgba(255,255,255,0.92)" numberOfLines={1}>{`${primaryKind(place).toUpperCase()}`}</Text>
        </View>
        <View style={{ position: 'absolute', left: space.md, right: 58, bottom: space.md, gap: 3 }}>
          <Text variant="title" color="#fff" numberOfLines={3} style={{ fontSize: width > 200 ? 28 : 24, lineHeight: width > 200 ? 30 : 26 }}>{place.name}</Text>
          <Text variant="small" color="rgba(255,255,255,0.86)" numberOfLines={1}>{whereLine(place)}</Text>
          <CountsLine placeId={place.id} light />
        </View>
      </Tap>
      <View style={{ position: 'absolute', right: space.sm, bottom: space.sm }}>
        <MarkButton placeId={place.id} kind="wishlist" compact name={place.name} />
      </View>
    </View>
  );
}
