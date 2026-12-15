import React, { useRef } from 'react';
import { View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import type { Place } from '@/data/types';
import { radius, space, useTheme } from '@/theme';
import { useUI } from '@/store/ui';
import { fmtDistance } from '@/lib/format';
import { whereLine } from '@/lib/flags';
import { CATEGORY, PlaceArt } from './PlaceArt';
import { MarkButton } from './MarkButtons';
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

export function PlaceRow({ place, distanceKm, beforeOpen }: { place: Place; distanceKm?: number; beforeOpen?: () => void }) {
  const { c } = useTheme();
  const { ref, press } = useExpandFrom(place.id, radius.lg, beforeOpen);
  return (
    <View
      ref={ref}
      collapsable={false}
      style={{ backgroundColor: c.surface, borderRadius: radius.lg, borderWidth: 0.5, borderColor: c.border, overflow: 'hidden' }}
    >
      <Tap
        onPress={press}
        scaleTo={0.985}
        accessibilityRole="button"
        accessibilityLabel={`${place.name}, ${whereLine(place, false)}`}
        style={{ flexDirection: 'row', alignItems: 'center', padding: space.sm, gap: space.md }}
      >
        <PlaceArt place={place} style={{ width: 72, height: 72, borderRadius: radius.md }} iconSize={28} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="heading" numberOfLines={1}>{place.name}</Text>
          <Text variant="small" muted numberOfLines={1}>
            {whereLine(place)}
            {distanceKm !== undefined ? `  ·  ${fmtDistance(distanceKm)} away` : ''}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 }}>
            <Text variant="tiny" faint>{CATEGORY[place.category].label.toUpperCase()}</Text>
            {isBestNow(place) && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: c.visitedSoft, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 }}>
                <Ionicons name="sunny" size={10} color={c.visited} />
                <Text variant="tiny" color={c.visited}>BEST NOW</Text>
              </View>
            )}
          </View>
        </View>
        <MarkButton placeId={place.id} kind="wishlist" compact name={place.name} />
      </Tap>
    </View>
  );
}

export function PlaceTile({ place, width = 220, height = 280 }: { place: Place; width?: number; height?: number }) {
  const { ref, press } = useExpandFrom(place.id, radius.xl);
  return (
    <View ref={ref} collapsable={false} style={{ width, height, borderRadius: radius.xl, overflow: 'hidden' }}>
      <Tap onPress={press} scaleTo={0.98} accessibilityRole="button" accessibilityLabel={`${place.name}, ${whereLine(place, false)}`} style={{ width, height }}>
        <PlaceArt place={place} style={{ width, height }} iconSize={64} />
        <LinearGradient colors={['transparent', 'rgba(0,0,0,0.7)']} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: height * 0.6 }} />
        <View style={{ position: 'absolute', left: space.lg, right: 64, bottom: space.lg, gap: 2 }}>
          <Text variant="heading" color="#fff" numberOfLines={2}>{place.name}</Text>
          <Text variant="small" color="rgba(255,255,255,0.85)" numberOfLines={1}>{whereLine(place)}</Text>
        </View>
      </Tap>
      <View style={{ position: 'absolute', right: space.sm, bottom: space.sm }}>
        <MarkButton placeId={place.id} kind="wishlist" compact name={place.name} />
      </View>
    </View>
  );
}
