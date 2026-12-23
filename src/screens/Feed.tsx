import React, { useMemo, useState } from 'react';
import { displayName } from '@/lib/names';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated from 'react-native-reanimated';
import { Icon } from '@/components/Icon';
import { elevation, hit, innerRadius, radius, space, useTheme } from '@/theme';
import { useApp } from '@/store';
import { useUI } from '@/store/ui';
import { useGeo } from '@/hooks/useGeo';
import { router } from 'expo-router';
import { distanceKm, fmtDuration, fmtTime, todayISO } from '@/lib/format';
import { nextUp } from '@/lib/nextUp';
import { PlaceArt } from '@/components/PlaceArt';
import { flagEmoji } from '@/lib/flags';
import { KIND_BY_KEY } from '@/lib/kinds';
import { buildFacets } from '@/lib/search';
import { HScroll, Screen } from '@/components/Screen';
import { PlaceRow, PlaceTile } from '@/components/PlaceCard';
import { PostCard } from '@/components/PostCard';
import { Button, Chip, IconButton, SectionHeader, Tap, Text } from '@/components/ui';
import { YourPlaces, type YourTab } from '@/components/YourPlaces';
import { DoodleArrow } from '@/components/Doodle';
import { Note } from '@/components/Note';
import { useStagger } from '@/components/motion';

const Reveal = ({ i, children }: { i: number; children: React.ReactNode }) => {
  const s = useStagger(i);
  return <Animated.View style={s}>{children}</Animated.View>;
};

const MONTH = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];

export default function Feed() {
  const { c, mode } = useTheme();
  const win = useWindowDimensions();
  const places = useApp((s) => s.places);
  const marks = useApp((s) => s.marks);
  const saves = useApp((s) => s.saves);
  const trips = useApp((s) => s.trips);
  const posts = useApp((s) => s.posts);
  const setIntent = useUI((s) => s.setExploreIntent);
  const setTab = useUI((s) => s.setTab);
  const focusSearch = useUI((s) => s.focusSearch);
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
    setTab(1);
  };
  const month = new Date().getMonth() + 1;
  const goodNow = useMemo(() => all.filter((p) => p.bestMonths.includes(month) && !marks[p.id]?.visited && p.photoUrl), [all, marks, month]);
  const waitingReels = saves.filter((s) => !s.placeId).length;
  const near = useMemo(() => {
    if (!geo.pos) return [];
    return wishlist.map((p) => ({ p, d: distanceKm(geo.pos!, p) })).sort((a, b) => a.d - b.d).slice(0, 3);
  }, [wishlist, geo.pos]);

  const upNext = useMemo(() => nextUp(trips, todayISO()), [trips]);
  const hero = goodNow[Math.floor((new Date().getDate() * 7) % Math.max(1, goodNow.length))];
  const monthName = MONTH[month - 1].charAt(0) + MONTH[month - 1].slice(1).toLowerCase();

  // Ideas for you: one place for everything to browse, a chip each. A chip with nothing behind it is not shown.
  const ideaChips = [
    goodNow.length > 0 && { key: 'now' as const, label: `Best in ${monthName}`, icon: 'sunny-outline' as const },
    { key: 'near' as const, label: 'Near you', icon: 'navigate-outline' as const },
    facets.countries.length > 0 && { key: 'countries' as const, label: 'Countries', icon: 'flag-outline' as const },
    facets.kinds.length > 0 && { key: 'love' as const, label: 'What you love', icon: 'heart-outline' as const },
    posts.length > 0 && { key: 'posts' as const, label: 'From travellers', icon: 'chatbubble-outline' as const },
  ].filter(Boolean) as { key: 'now' | 'near' | 'countries' | 'love' | 'posts'; label: string; icon: any }[];
  const [idea, setIdea] = useState<'now' | 'near' | 'countries' | 'love' | 'posts'>(ideaChips[0].key);
  const [yourTab, setYourTab] = useState<YourTab>('wishlist');
  const ideaNow = ideaChips.some((x) => x.key === idea) ? idea : ideaChips[0].key;
  let i = 0;
  return (
    <Screen
      title="Where to" titleItalic="next?" doodle={<DoodleArrow style={{ position: 'absolute', right: 14, top: -22 }} />}
      right={<IconButton name="settings" label="Settings" onPress={() => router.push('/settings')} />}
    >
      <Reveal i={i++}>
        <View style={{ paddingHorizontal: space.lg, marginBottom: space.xl }}>
          <Tap
            onPress={focusSearch} accessibilityRole="search" accessibilityLabel="Search places, countries and things to do" scaleTo={0.985}
            style={{
              height: hit.primary, borderRadius: radius.pill, backgroundColor: c.surface, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm,
              borderWidth: StyleSheet.hairlineWidth, borderColor: c.border, ...elevation(2, mode === 'dark'),
            }}
          >
            <Icon name="search" size={20} color={c.text} />
            <Text variant="bodyStrong">Search places and things to do</Text>
          </Tap>
        </View>
      </Reveal>
      {upNext && (
        <Reveal i={i++}>
          <View style={{ paddingHorizontal: space.lg, marginBottom: space.xl }}>
            <Tap
              onPress={() => router.push({ pathname: '/trip/[id]', params: { id: upNext.trip.id } })}
              scaleTo={0.985} accessibilityRole="button"
              accessibilityLabel={upNext.stop ? `Next on ${upNext.trip.title}: ${upNext.stop.title}` : `Today on ${upNext.trip.title} is finished`}
              style={{ backgroundColor: c.accent, borderRadius: radius.lg, padding: space.lg, gap: space.md, ...elevation(3, mode === 'dark') }}
            >
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <Text variant="small" color={c.onAccent} style={{ opacity: 0.72, flex: 1 }} numberOfLines={1}>{`${upNext.trip.title}, day ${upNext.dayNumber}`}</Text>
                <Note tilt={-3} color={mode === 'dark' ? '#8A5A38' : '#F3C9A8'} faint={false}>next up</Note>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                {upNext.stop?.placeId && places[upNext.stop.placeId] ? (
                  <PlaceArt place={places[upNext.stop.placeId]} style={{ width: 64, height: 64, borderRadius: innerRadius(radius.lg, space.lg) }} />
                ) : null}
                <View style={{ flex: 1, gap: 4 }}>
                  <Text variant="title" color={c.onAccent} numberOfLines={2}>{upNext.stop ? upNext.stop.title : 'Today is done'}</Text>
                  <Text variant="small" color={c.onAccent} style={{ opacity: 0.78 }}>
                    {upNext.stop
                      ? `${upNext.stop.start !== undefined ? `At ${fmtTime(upNext.stop.start)}` : 'No time set'}${upNext.stop.durationMin ? `, about ${fmtDuration(upNext.stop.durationMin)}` : ''}`
                      : 'Everything planned for today is ticked off or skipped.'}
                  </Text>
                </View>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                <View style={{ flexDirection: 'row', gap: 4 }}>
                  {Array.from({ length: Math.min(upNext.total, 10) }, (_, k) => (
                    <View key={k} style={{ width: 14, height: 4, borderRadius: 2, backgroundColor: c.onAccent, opacity: k < Math.round((upNext.done / Math.max(1, upNext.total)) * Math.min(upNext.total, 10)) ? 0.95 : 0.28 }} />
                  ))}
                </View>
                <Text variant="small" color={c.onAccent} style={{ opacity: 0.78 }}>{`${upNext.done} of ${upNext.total} done today`}</Text>
              </View>
            </Tap>
          </View>
        </Reveal>
      )}
      <Reveal i={i++}>
        <View style={{ marginBottom: space.xl }}>
          <YourPlaces tab={yourTab} onTab={setYourTab} />
        </View>
      </Reveal>

      {waitingReels > 0 && yourTab !== 'reels' && (
        <Reveal i={i++}>
          <View style={{ paddingHorizontal: space.lg, marginBottom: space.xl }}>
            <Tap
              onPress={() => setYourTab('reels')}
              accessibilityRole="button" accessibilityLabel={`${waitingReels} reels waiting for a place`}
              style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, borderRadius: radius.lg, padding: space.lg, minHeight: 72, backgroundColor: c.accent }}
            >
              <Text variant="display" color={c.onAccent} style={{ fontSize: 44, lineHeight: 46 }}>{waitingReels}</Text>
              <View style={{ flex: 1 }}>
                <Text variant="tiny" color={c.onAccent} style={{ opacity: 0.8 }}>{waitingReels === 1 ? 'Reel' : 'Reels'} waiting</Text>
                <Text variant="bodyStrong" color={c.onAccent}>Give {waitingReels === 1 ? 'it' : 'them'} a place so you can find {waitingReels === 1 ? 'it' : 'them'} on the map.</Text>
              </View>
            </Tap>
          </View>
        </Reveal>
      )}

      <Reveal i={i++}>
        <View style={{ marginBottom: space.xl }}>
          <SectionHeader title="Ideas for you" />
          <HScroll gap={space.sm}>
            {ideaChips.map((x) => <Chip key={x.key} label={x.label} icon={x.icon} active={ideaNow === x.key} onPress={() => setIdea(x.key)} />)}
          </HScroll>
          <View style={{ marginTop: space.lg }}>
            {ideaNow === 'now' && (
              <View style={{ gap: space.lg }}>
                {hero && <View style={{ paddingHorizontal: space.lg }}><PlaceTile place={hero} width={win.width - space.lg * 2} /></View>}
                {goodNow.length > 1 && <HScroll>{goodNow.filter((p) => p.id !== hero?.id).slice(0, 8).map((p) => <PlaceTile key={p.id} place={p} width={176} />)}</HScroll>}
              </View>
            )}
            {ideaNow === 'near' && (
              <View style={{ paddingHorizontal: space.lg }}>
                {near.length > 0 ? (
                  near.map(({ p, d }) => <PlaceRow key={p.id} place={p} distanceKm={d} />)
                ) : (
                  <Button
                    label={geo.status === 'asking' ? 'Finding you…' : geo.status === 'denied' ? 'Location is off. Allow it in Settings' : 'Show saved places near me'}
                    icon="navigate" kind="soft" onPress={() => geo.request()} full
                  />
                )}
              </View>
            )}
            {ideaNow === 'countries' && (
              <HScroll gap={0}>
                {topCountries.map((x) => (
                  <Tap
                    key={x.iso} onPress={() => goExplore({ iso: [x.iso] })} accessibilityLabel={`${x.name}, ${x.count} places`}
                    style={{ paddingRight: space.lg, marginRight: space.lg, borderRightWidth: StyleSheet.hairlineWidth, borderRightColor: c.border, flexDirection: 'row', alignItems: 'center', gap: 8, height: 56 }}
                  >
                    <Text variant="title" style={{ fontSize: 30, lineHeight: 34 }}>{flagEmoji(x.iso)}</Text>
                    <View>
                      <Text variant="serifSm" numberOfLines={2}>{displayName(x)}</Text>
                      <Text variant="tiny" faint>{`${x.count} places`}</Text>
                    </View>
                  </Tap>
                ))}
              </HScroll>
            )}
            {ideaNow === 'love' && (
              <View style={{ paddingHorizontal: space.lg, flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
                {facets.kinds.slice(0, 8).map((k) => (
                  <Tap
                    key={k.key} onPress={() => goExplore({ kinds: [k.key] })} accessibilityLabel={`${KIND_BY_KEY[k.key]?.label}, ${k.count} places`}
                    style={{ height: 44, paddingHorizontal: space.lg, borderRadius: radius.pill, flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: c.text }}
                  >
                    <Icon name={KIND_BY_KEY[k.key]?.icon ?? 'location-outline'} size={16} color={c.text} />
                    <Text variant="small" style={{ fontWeight: '600' }}>{KIND_BY_KEY[k.key]?.label ?? k.key}</Text>
                  </Tap>
                ))}
              </View>
            )}
            {ideaNow === 'posts' && (
              <View style={{ paddingHorizontal: space.lg, gap: space.md }}>
                {posts.slice(0, 12).map((p) => <PostCard key={p.id} post={p} />)}
              </View>
            )}
          </View>
        </View>
      </Reveal>
    </Screen>
  );
}
