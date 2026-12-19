import { whereLine } from '@/lib/flags';
import { warmPalette } from '@/lib/palettes';
import React, { useEffect, useState } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { innerRadius, radius, space, useTheme } from '@/theme';
import { useApp } from '@/store';
import { useUI, type Rect } from '@/store/ui';
import { bestMonthLabelIndexes, monthVotes } from '@/store/selectors';
import { MONTHS, timeAgo } from '@/lib/format';
import { ExpandPanel } from './ExpandPanel';
import { PlaceArt } from './PlaceArt';
import { PlaceActions } from './MarkButtons';
import { BestTimeChart } from './BestTimeChart';
import { Button, IconButton, Text } from './ui';
import { MaskReveal } from './motion';

/** Compact label for a set of month indexes: "Apr–Jun, Sep–Oct". */
export function monthRanges(idx: number[]): string {
  if (!idx.length) return 'No votes yet';
  const out: string[] = [];
  let start = idx[0], prev = idx[0];
  for (let i = 1; i <= idx.length; i++) {
    const cur = idx[i];
    if (cur !== prev + 1) {
      out.push(start === prev ? MONTHS[start] : `${MONTHS[start]}–${MONTHS[prev]}`);
      start = cur;
    }
    prev = cur;
  }
  return out.join(', ');
}

/** The place card grows into this panel. "Open full page" is the single primary action. */
export function PlacePreviewHost() {
  const preview = useUI((s) => s.preview);
  const close = useUI((s) => s.closePreview);
  const [shown, setShown] = useState<{ placeId: string; origin: Rect } | null>(null);
  useEffect(() => { if (preview) setShown(preview); }, [preview]);
  const win = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { c } = useTheme();
  if (!shown) return null;
  const target: Rect = { x: 10, y: insets.top + 10, width: win.width - 20, height: win.height - insets.top - insets.bottom - 90 };
  return (
    <ExpandPanel
      open={!!preview} origin={shown.origin} originRadius={radius.lg} target={target}
      onRequestClose={close} onClosed={() => setShown(null)} bg={c.bg}
    >
      <PreviewContent placeId={shown.placeId} width={target.width} height={target.height} />
    </ExpandPanel>
  );
}

function PreviewContent({ placeId, width, height }: { placeId: string; width: number; height: number }) {
  const { c } = useTheme();
  const place = useApp((s) => s.places[placeId]);
  const posts = useApp((s) => s.posts);
  const close = useUI((s) => s.closePreview);
  const openAddToTrip = useUI((s) => s.openAddToTrip);
  // The preview is the step before the full page, so the page's colours are read while it is open.
  const photoRef = place?.photoUrl;
  useEffect(() => { warmPalette(photoRef); }, [photoRef]);
  if (!place) return null;

  const votes = monthVotes(place, posts);
  const best = bestMonthLabelIndexes(votes);
  const latest = posts.find((p) => p.placeId === placeId && (p.type === 'tip' || p.type === 'timing'));

  const openFull = () => {
    close();
    setTimeout(() => router.push({ pathname: '/place/[id]', params: { id: placeId } }), 120);
  };
  const addToTrip = () => { close(); setTimeout(() => openAddToTrip(placeId), 200); };

  return (
    <View style={{ width, height }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 96 }} bounces>
        <PlaceArt place={place} style={{ width, height: 230 }} iconSize={72}>
          <View style={{ position: 'absolute', top: space.md, right: space.md }}>
            <IconButton name="close" label="Close" color="#111114" onPress={close} tone="filled" corner={innerRadius(radius.xl, space.md)} style={{ backgroundColor: 'rgba(255,255,255,0.9)' }} />
          </View>
        </PlaceArt>
        <View style={{ padding: space.xl, gap: space.lg }}>
          <View style={{ gap: 4 }}>
            <MaskReveal mode="rise" delay={80}>
              <Text variant="display" numberOfLines={2}>{place.name}</Text>
            </MaskReveal>
            <Text variant="body" muted>{whereLine(place)}</Text>
          </View>
          <PlaceActions placeId={placeId} name={place.name} />
          {place.blurb ? <Text variant="body" muted>{place.blurb}</Text> : null}
          <View style={{ gap: space.sm, backgroundColor: c.surface, padding: space.lg, borderRadius: radius.lg }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Ionicons name="calendar-outline" size={16} color={c.textMuted} />
              <Text variant="small" muted>Best time to visit</Text>
            </View>
            <Text variant="heading">{monthRanges(best)}</Text>
            <BestTimeChart votes={votes} />
          </View>
          {latest && (
            <View style={{ backgroundColor: c.surface, padding: space.lg, borderRadius: radius.lg, gap: 4 }}>
              <Text variant="tiny" faint>{latest.type === 'timing' ? 'Timing' : 'Tip'} from {latest.author}, {timeAgo(latest.createdAt)}</Text>
              <Text variant="body">{latest.body}</Text>
            </View>
          )}
        </View>
      </ScrollView>
      {/* Primary actions pinned to the thumb zone (Fitts's law). */}
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: space.lg, flexDirection: 'row', gap: space.sm, backgroundColor: c.bg }}>
        <Button label="Add to trip" kind="soft" icon="map-outline" onPress={addToTrip} style={{ flex: 1 }} corner={innerRadius(radius.xl, space.lg)} />
        <Button label="Open page" onPress={openFull} style={{ flex: 1.2 }} corner={innerRadius(radius.xl, space.lg)} />
      </View>
    </View>
  );
}
