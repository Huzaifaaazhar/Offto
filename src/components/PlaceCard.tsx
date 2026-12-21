import React, { useRef } from 'react';
import { Viewfinder } from './micro';
import { useApp } from '@/store';
import { displayName } from '@/lib/names';
import { View } from 'react-native';
import { Icon } from '@/components/Icon';
import type { Place } from '@/data/types';
import { elevation, innerRadius, radius, space, useTheme } from '@/theme';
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

/** An editorial list row: no box and no line under it, only space between rows. */
export function PlaceRow({ place, distanceKm, beforeOpen }: { place: Place; distanceKm?: number; beforeOpen?: () => void }) {
  const { c } = useTheme();
  const { ref, press } = useExpandFrom(place.id, radius.lg, beforeOpen);
  return (
    <View ref={ref} collapsable={false}>
      <Tap
        onPress={press}
        scaleTo={0.985}
        accessibilityRole="button"
        accessibilityLabel={`${place.name}, ${whereLine(place, false)}`}
        style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: space.md, gap: space.md }}
      >
        <PlaceArt place={place} style={{ width: 76, height: 76, borderRadius: radius.md }} />
        <View style={{ flex: 1, gap: 4 }}>
          <Text variant="heading" numberOfLines={2}>{displayName(place)}</Text>
          <Text variant="small" muted numberOfLines={1}>{`${primaryKind(place)}, ${whereLine(place)}${distanceKm !== undefined ? `, ${fmtDistance(distanceKm)} away` : ''}`}</Text>
          {isBestNow(place) && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Icon name="sunny-outline" size={13} color={c.visited} />
              <Text variant="small" color={c.visited}>Good time to go</Text>
            </View>
          )}
          <CountsLine placeId={place.id} />
        </View>
        <MarkButton placeId={place.id} kind="wishlist" compact name={place.name} />
      </Tap>
    </View>
  );
}

/**
 * A photo card in the way stay and place listings are usually drawn: the picture is the card, rounded, with the save button
 * floating in its corner and a small badge in the other; the name and where it is sit underneath on the page, not on the picture.
 * `height` is the height of the photo.
 */
/** Every photo tile in the app is 4:5, and every thumbnail is a square, so the same place is always cropped the same way. */
export const TILE_RATIO = 1.25;
export function PlaceTile({ place, width = 216, height = Math.round(width * TILE_RATIO) }: { place: Place; width?: number; height?: number }) {
  const { c, mode } = useTheme();
  const { ref, press } = useExpandFrom(place.id, radius.lg);
  useTiltSource();
  // The photo sits a layer behind the frame: tilt the phone and it drifts, like looking through a window. Drawn 8% large so no edge shows.
  const depth = useAnimatedStyle(() => ({ transform: [{ translateX: -tiltX.value * 9 }, { translateY: -tiltY.value * 7 }, { scale: 1.08 }] }));
  const badge = isBestNow(place) ? 'Good time to go' : null;
  // Saving a place frames its photo: four corners snap in like a camera finding focus.
  const saved = useApp((s) => !!s.marks[place.id]?.wishlist);
  const [focus, setFocus] = React.useState(0);
  const wasSaved = React.useRef(saved);
  React.useEffect(() => { if (saved && !wasSaved.current) setFocus((n) => n + 1); wasSaved.current = saved; }, [saved]);
  return (
    <View style={{ width }}>
      <Tap onPress={press} scaleTo={0.98} accessibilityRole="button" accessibilityLabel={`${place.name}, ${whereLine(place, false)}`} style={{ width, gap: space.sm }}>
        <View ref={ref} collapsable={false} style={{ width, height, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: c.surfaceAlt }}>
          <Animated.View style={[{ width, height }, depth]}><PlaceArt place={place} style={{ width, height }} /></Animated.View>
          <Viewfinder trigger={focus} />
          {badge && (
            <View style={{ position: 'absolute', left: space.sm, top: space.sm, height: 28, paddingHorizontal: space.md, borderRadius: radius.pill, backgroundColor: c.surface, justifyContent: 'center', ...elevation(1, mode === 'dark') }}>
              <Text variant="tiny" style={{ fontWeight: '700' }}>{badge}</Text>
            </View>
          )}
        </View>
        <View style={{ gap: 4, paddingRight: space.xs }}>
          <Text variant="bodyStrong" numberOfLines={2}>{displayName(place)}</Text>
          <Text variant="small" muted numberOfLines={1}>{whereLine(place)}</Text>
          <CountsLine placeId={place.id} />
        </View>
      </Tap>
      <View style={{ position: 'absolute', right: space.sm, top: space.sm }}>
        <MarkButton placeId={place.id} kind="wishlist" compact name={place.name} corner={innerRadius(radius.lg, space.sm)} />
      </View>
    </View>
  );
}
