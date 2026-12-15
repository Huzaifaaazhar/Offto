import React, { useMemo } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { radius, space, useTheme } from '@/theme';
import { useApp } from '@/store';
import { useUI } from '@/store/ui';
import { useGeo } from '@/hooks/useGeo';
import { distanceKm } from '@/lib/format';
import { flagEmoji } from '@/lib/flags';
import { KIND_BY_KEY } from '@/lib/kinds';
import { buildFacets } from '@/lib/search';
import { HScroll, Screen } from '@/components/Screen';
import { PlaceRow, PlaceTile } from '@/components/PlaceCard';
import { PostCard } from '@/components/PostCard';
import { Button, Card, EmptyState, SectionHeader, Tap, Text } from '@/components/ui';
import { useStagger } from '@/components/motion';
import Animated from 'react-native-reanimated';

const Reveal = ({ i, children }: { i: number; children: React.ReactNode }) => {
  const s = useStagger(i);
  return <Animated.View style={s}>{children}</Animated.View>;
};

export default function Feed() {
  const { c } = useTheme();
  const places = useApp((s) => s.places);
  const marks = useApp((s) => s.marks);
  const saves = useApp((s) => s.saves);
  const posts = useApp((s) => s.posts);
  const openSave = useUI((s) => s.openSave);
  const setIntent = useUI((s) => s.setExploreIntent);
  const geo = useGeo();

  const all = useMemo(() => Object.values(places), [places]);
  const wishlist = useMemo(
    () => all.filter((p) => marks[p.id]?.wishlist).sort((a, b) => (marks[b.id]?.updatedAt ?? 0) - (marks[a.id]?.updatedAt ?? 0)),
    [all, marks],
  );
  const facets = useMemo(() => buildFacets(all), [all]);
  const topCountries = useMemo(() => [...facets.countries].sort((a, b) => b.count - a.count).slice(0, 14), [facets]);
  const goExplore = (intent: NonNullable<ReturnType<typeof useUI.getState>['exploreIntent']>) => {
    setIntent(intent);
    router.navigate('/explore');
  };
  const month = new Date().getMonth() + 1;
  const goodNow = useMemo(() => all.filter((p) => p.bestMonths.includes(month) && !marks[p.id]?.visited), [all, marks, month]);
  const waitingReels = saves.filter((s) => !s.placeId).length;
  const near = useMemo(() => {
    if (!geo.pos) return [];
    return wishlist
      .map((p) => ({ p, d: distanceKm(geo.pos!, p) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, 3);
  }, [wishlist, geo.pos]);

  let i = 0;
  return (
    <Screen title="Offto" subtitle="Your saved places, ready to go.">
      {/* Doherty + frequency of use: the thing you came to do is the first thing on the page. */}
      {wishlist.length === 0 && (
        <Reveal i={i++}>
          <View style={{ paddingHorizontal: space.lg, marginBottom: space.xl }}>
            <Card>
              <EmptyState
                icon="bookmark-outline" title="Nothing waiting yet"
                body="Save a reel link, pick the place, and it lives on your map instead of rotting in your saves."
                action="Save your first place" onAction={() => openSave()}
              />
            </Card>
          </View>
        </Reveal>
      )}

      {waitingReels > 0 && (
        <Reveal i={i++}>
          <View style={{ paddingHorizontal: space.lg, marginBottom: space.xl }}>
            <Tap
              onPress={() => router.push('/you')}
              style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: c.accentSoft, borderRadius: radius.lg, padding: space.lg, minHeight: 72 }}
            >
              <Ionicons name="film" size={26} color={c.accent} />
              <View style={{ flex: 1 }}>
                <Text variant="heading">{waitingReels} {waitingReels === 1 ? 'reel needs' : 'reels need'} a place</Text>
                <Text variant="small" muted>Link them so you can find them on the map.</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={c.accent} />
            </Tap>
          </View>
        </Reveal>
      )}

      {wishlist.length > 0 && (
        <Reveal i={i++}>
          <View style={{ marginBottom: space.xl }}>
            <SectionHeader title="Waiting for you" action="See all" onAction={() => router.push('/you')} />
            <HScroll>{wishlist.slice(0, 8).map((p) => <PlaceTile key={p.id} place={p} />)}</HScroll>
          </View>
        </Reveal>
      )}

      <Reveal i={i++}>
        <View style={{ marginBottom: space.xl }}>
          <SectionHeader title="Near you" />
          <View style={{ paddingHorizontal: space.lg, gap: space.sm }}>
          {near.length > 0 ? (
            near.map(({ p, d }) => <PlaceRow key={p.id} place={p} distanceKm={d} />)
          ) : (
            <Button
              label={geo.status === 'asking' ? 'Finding you…' : geo.status === 'denied' ? 'Location is off. Allow it in Settings' : 'Show saved places near me'}
              icon="navigate" kind="soft" onPress={() => geo.request()} full
            />
          )}
          </View>
        </View>
      </Reveal>

      {facets.countries.length > 0 && (
        <Reveal i={i++}>
          <View style={{ marginBottom: space.xl }}>
            <SectionHeader title="Browse by country" action="Map" onAction={() => goExplore({})} />
            <HScroll gap={space.sm}>
              {topCountries.map((x) => (
                <Tap
                  key={x.iso} onPress={() => goExplore({ iso: [x.iso] })} accessibilityLabel={`${x.name}, ${x.count} places`}
                  style={{ height: 52, paddingHorizontal: space.lg, borderRadius: radius.pill, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: c.surface, borderWidth: 0.5, borderColor: c.border }}
                >
                  <Text variant="title">{flagEmoji(x.iso)}</Text>
                  <Text variant="bodyStrong">{x.name}</Text>
                  <Text variant="small" faint>{x.count}</Text>
                </Tap>
              ))}
            </HScroll>
          </View>
        </Reveal>
      )}

      {facets.kinds.length > 0 && (
        <Reveal i={i++}>
          <View style={{ marginBottom: space.xl }}>
            <SectionHeader title="Find by what you love" />
            <View style={{ paddingHorizontal: space.lg, flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
              {facets.kinds.slice(0, 8).map((k) => (
                <Tap
                  key={k.key} onPress={() => goExplore({ kinds: [k.key] })} accessibilityLabel={`${KIND_BY_KEY[k.key]?.label}, ${k.count} places`}
                  style={{ height: 44, paddingHorizontal: space.lg, borderRadius: radius.pill, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: c.accentSoft }}
                >
                  <Ionicons name={KIND_BY_KEY[k.key]?.icon ?? 'location-outline'} size={16} color={c.accent} />
                  <Text variant="small" color={c.accent} style={{ fontWeight: '700' }}>{KIND_BY_KEY[k.key]?.label ?? k.key}</Text>
                </Tap>
              ))}
            </View>
          </View>
        </Reveal>
      )}

      {goodNow.length > 0 && (
        <Reveal i={i++}>
          <View style={{ marginBottom: space.xl }}>
            <SectionHeader title="Best this month" />
            <HScroll>{goodNow.slice(0, 8).map((p) => <PlaceTile key={p.id} place={p} width={180} height={230} />)}</HScroll>
          </View>
        </Reveal>
      )}

      <Reveal i={i++}>
        <View>
          <SectionHeader title="From travellers" />
          <View style={{ paddingHorizontal: space.lg, gap: space.md }}>
            {posts.slice(0, 12).map((p) => <PostCard key={p.id} post={p} />)}
            {posts.length === 0 && <Text variant="body" muted>No posts yet. Open a place and share what you know.</Text>}
          </View>
        </View>
      </Reveal>
    </Screen>
  );
}
