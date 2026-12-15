import React, { useState } from 'react';
import { Linking, ScrollView, View, useWindowDimensions } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { radius, space, useTheme } from '@/theme';
import { useApp } from '@/store';
import { useUI } from '@/store/ui';
import { EMPTY_MARK, bestMonthLabelIndexes, monthVotes, ratingOf } from '@/store/selectors';
import { fmtDuration } from '@/lib/format';
import { CATEGORY, PlaceArt } from '@/components/PlaceArt';
import { MarkBar } from '@/components/MarkButtons';
import { BestTimeChart } from '@/components/BestTimeChart';
import { PostCard } from '@/components/PostCard';
import { monthRanges } from '@/components/PlacePreview';
import { Stars } from '@/components/forms';
import { MaskReveal } from '@/components/motion';
import { Button, Card, EmptyState, IconButton, Segmented, Text } from '@/components/ui';

type Filter = 'all' | 'tip' | 'timing' | 'review';

export default function PlacePage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const win = useWindowDimensions();
  const place = useApp((s) => s.places[id]);
  const posts = useApp((s) => s.posts);
  const saves = useApp((s) => s.saves);
  const mark = useApp((s) => s.marks[id]) ?? EMPTY_MARK;
  const openCompose = useUI((s) => s.openCompose);
  const openAddToTrip = useUI((s) => s.openAddToTrip);
  const [filter, setFilter] = useState<Filter>('all');

  if (!place) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg, justifyContent: 'center' }}>
        <EmptyState icon="alert-circle-outline" title="Place not found" body="It may have been removed." action="Go back" onAction={() => router.back()} />
      </View>
    );
  }

  const mine = posts.filter((p) => p.placeId === id);
  const votes = monthVotes(place, posts);
  const best = bestMonthLabelIndexes(votes);
  const rating = ratingOf(id, posts);
  const shown = mine.filter((p) => (filter === 'all' ? p.type !== 'best_time' : p.type === filter));
  const reels = saves.filter((s) => s.placeId === id);
  const heroH = 340;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView showsVerticalScrollIndicator={false} bounces alwaysBounceVertical overScrollMode="always" contentContainerStyle={{ paddingBottom: 140 }}>
        <MaskReveal mode="wipe" duration={420}>
          <PlaceArt place={place} style={{ width: win.width, height: heroH }} iconSize={96}>
            <LinearGradient colors={['rgba(0,0,0,0.35)', 'transparent', 'rgba(0,0,0,0.65)']} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
            <View style={{ position: 'absolute', left: space.lg, right: space.lg, bottom: space.xl, gap: 4 }}>
              <Text variant="tiny" color="rgba(255,255,255,0.85)">{CATEGORY[place.category].label.toUpperCase()}</Text>
              <MaskReveal mode="rise" delay={260}>
                <Text variant="display" color="#fff" numberOfLines={2} style={{ maxWidth: win.width - 2 * space.lg }}>{place.name}</Text>
              </MaskReveal>
              <Text variant="body" color="rgba(255,255,255,0.9)">{[place.city, place.country].filter(Boolean).join(', ')}</Text>
            </View>
          </PlaceArt>
        </MaskReveal>

        <View style={{ padding: space.lg, gap: space.xl }}>
          <MarkBar placeId={id} name={place.name} />

          {place.photos && place.photos.length > 1 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} bounces contentContainerStyle={{ gap: space.sm }} style={{ marginHorizontal: -space.lg }}>
              <View style={{ width: space.lg - space.sm }} />
              {place.photos.map((u) => (
                <Image key={u} source={{ uri: u }} style={{ width: 160, height: 120, borderRadius: radius.md }} contentFit="cover" transition={200} />
              ))}
              <View style={{ width: space.lg }} />
            </ScrollView>
          )}

          <View style={{ gap: space.sm }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
              <Fact icon="time-outline" text={`Allow ${fmtDuration(place.typicalMinutes)}`} />
              {place.priceLevel !== undefined && <Fact icon="cash-outline" text={place.priceLevel === 0 ? 'Free' : '$'.repeat(place.priceLevel)} />}
              {place.hours ? <Fact icon="calendar-outline" text={place.hours} /> : null}
            </View>
            {place.blurb ? <Text variant="body" muted>{place.blurb}</Text> : null}
            <View style={{ flexDirection: 'row', gap: space.xl, marginTop: space.sm }}>
              {place.googleRating ? (
                <View>
                  <Text variant="tiny" faint>GOOGLE</Text>
                  <Text variant="title">{place.googleRating.toFixed(1)} <Text variant="small" faint>({place.googleRatingCount?.toLocaleString('en-US')})</Text></Text>
                </View>
              ) : null}
              <View>
                <Text variant="tiny" faint>OFFTO TRAVELLERS</Text>
                {rating ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Text variant="title">{rating.avg.toFixed(1)}</Text>
                    <Stars value={rating.avg} size={16} />
                    <Text variant="small" faint>({rating.count})</Text>
                  </View>
                ) : (
                  <Text variant="small" muted>No reviews yet</Text>
                )}
              </View>
            </View>
          </View>

          <Card style={{ padding: space.lg, gap: space.md }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View>
                <Text variant="small" muted>Best time to visit</Text>
                <Text variant="title">{monthRanges(best)}</Text>
              </View>
              <Button label="Add yours" size="md" kind="soft" icon="add" onPress={() => openCompose(id)} />
            </View>
            <BestTimeChart votes={votes} />
            <Text variant="tiny" faint>BASED ON {votes.reduce((a, b) => a + (b > 0 ? 1 : 0), 0) ? `${place.bestMonths.length ? 'GUIDE + ' : ''}${mine.filter((p) => p.type === 'best_time').length} TRAVELLER VOTES` : 'NO VOTES YET'}</Text>
          </Card>

          {reels.length > 0 && (
            <View style={{ gap: space.sm }}>
              <Text variant="heading">Your reels here</Text>
              {reels.map((r) => (
                <Card key={r.id} style={{ flexDirection: 'row', alignItems: 'center', padding: space.md, gap: space.md }}>
                  <Ionicons name={r.platform === 'instagram' ? 'logo-instagram' : r.platform === 'tiktok' ? 'logo-tiktok' : r.platform === 'youtube' ? 'logo-youtube' : 'link'} size={22} color={c.accent} />
                  <Text variant="small" muted numberOfLines={1} style={{ flex: 1 }}>{r.url.replace(/^https?:\/\/(www\.)?/, '')}</Text>
                  <IconButton name="open-outline" label="Open reel" onPress={() => Linking.openURL(r.url)} />
                </Card>
              ))}
            </View>
          )}

          <View style={{ gap: space.md }}>
            <Text variant="title">From travellers</Text>
            <Segmented
              value={filter} onChange={setFilter}
              options={[{ value: 'all', label: 'All' }, { value: 'tip', label: 'Tips' }, { value: 'timing', label: 'Timing' }, { value: 'review', label: 'Reviews' }]}
            />
            {shown.map((p) => <PostCard key={p.id} post={p} showPlace={false} />)}
            {shown.length === 0 && (
              <Card><EmptyState icon="chatbubble-ellipses-outline" title="Be the first" body="Share a tip, the best timing, or a review. It helps the next person who saves this place." action="Write a post" onAction={() => openCompose(id)} /></Card>
            )}
          </View>
        </View>
      </ScrollView>

      <View style={{ position: 'absolute', top: insets.top + space.sm, left: space.sm }}>
        <IconButton name="chevron-back" label="Back" onPress={() => router.back()} style={{ backgroundColor: 'rgba(255,255,255,0.92)' }} />
      </View>

      {/* Primary actions pinned at the bottom edge, inside the thumb zone. */}
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', gap: space.sm, padding: space.lg, paddingBottom: insets.bottom + space.md, backgroundColor: c.tabBar, borderTopWidth: 0.5, borderTopColor: c.border }}>
        <Button label="Add to trip" kind="soft" icon="map-outline" onPress={() => openAddToTrip(id)} style={{ flex: 1 }} />
        <Button label="Write a post" icon="create-outline" onPress={() => openCompose(id)} style={{ flex: 1.2 }} />
      </View>
      {void mark}
    </View>
  );
}

function Fact({ icon, text }: { icon: React.ComponentProps<typeof Ionicons>['name']; text: string }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: c.surfaceAlt, paddingHorizontal: 12, height: 34, borderRadius: radius.pill }}>
      <Ionicons name={icon} size={14} color={c.textMuted} />
      <Text variant="small">{text}</Text>
    </View>
  );
}
