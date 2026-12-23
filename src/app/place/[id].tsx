import React, { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { displayName } from '@/lib/names';
import { Linking, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { Extrapolation, interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { router, useLocalSearchParams } from 'expo-router';
import { Image } from 'expo-image';
import { Icon, type IconName } from '@/components/Icon';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemeOverride, innerRadius, radius, space, useTheme } from '@/theme';
import { usePlaceTheme } from '@/lib/placeTheme';
import { useApp } from '@/store';
import { useUI } from '@/store/ui';
import { EMPTY_MARK, bestMonthLabelIndexes, monthVotes } from '@/store/selectors';
import { fmtDuration, monthRanges } from '@/lib/format';
import { whereLine } from '@/lib/flags';
import { KIND_BY_KEY } from '@/lib/kinds';
import { enrich } from '@/lib/discover';
import { googleDirectionsUrl, googleMapsUrl } from '@/lib/places';
import { PlaceArt } from '@/components/PlaceArt';
import { PlaceActions } from '@/components/MarkButtons';
import { DotLoader } from '@/components/DotLoader';
import { PlaceCountsRow } from '@/components/PlaceCounts';
import { Glass } from '@/components/Glass';
import { tiltX, tiltY, useTiltSource } from '@/lib/tilt';
import { FixPinSheet } from '@/components/FixPinSheet';
import { BestTimeChart } from '@/components/BestTimeChart';
import { PostCard } from '@/components/PostCard';
import { MaskReveal } from '@/components/motion';
import { PlaceStamp } from '@/components/CountryStamp';
import { SwipeBack, useTurnHold } from '@/components/SwipeBack';
import { carouselLock } from '@/lib/chrome';
import { Button, Card, EmptyState, IconButton, Segmented, Tap, Text } from '@/components/ui';
import { RubberSheet } from '@/components/RubberSheet';
import { photoSource } from '@/data/localPhotos';

/** The floating action bar is 52pt buttons with 6pt of padding, so it is 64pt tall and its corner is half of that. */
const ACTION_BAR_R = 32;

type Filter = 'all' | 'tip' | 'timing' | 'review';

export default function PlacePage() {
  return <SwipeBack><PlaceThemed /></SwipeBack>;
}

/** Tints the whole page from the place's own photo: background, cards, accent, buttons and the action pill. */
function PlaceThemed() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { mode, c } = useTheme();
  const place = useApp((s) => s.places[id]);
  const { theme, settled } = usePlaceTheme(place?.photoUrl, place?.category, mode);
  // The leaf waits for the page's colours, so the page that turns down is the finished one.
  useTurnHold(!settled);
  // The page is mounted at once so its photos start loading, but stays invisible until its colours are known (or 350 ms pass), then fades in.
  const reveal = useSharedValue(settled ? 1 : 0);
  useEffect(() => { if (settled) reveal.value = withTiming(1, { duration: 220 }); }, [settled, reveal]);
  const fade = useAnimatedStyle(() => ({ opacity: reveal.value }));
  const bg = theme?.palette.bg;
  useEffect(() => {
    // The browser's own background shows behind the rubber band, so it follows the place too.
    if (typeof document === 'undefined' || !bg) return;
    document.documentElement.style.backgroundColor = bg;
    document.body.style.backgroundColor = bg;
    return () => { document.documentElement.style.backgroundColor = c.bg; document.body.style.backgroundColor = c.bg; };
  }, [bg, c.bg]);
  // A page that is ready within a blink never shows the loader; one that takes longer shows it on the page colour until it fades in.
  const [slow, setSlow] = useState(false);
  useEffect(() => { if (settled) { setSlow(false); return; } const t = setTimeout(() => setSlow(true), 140); return () => clearTimeout(t); }, [settled]);
  const waiting = !settled && slow;
  if (!theme) return <PlaceBody shade="#121110" />;
  return (
    <ThemeOverride palette={theme.palette} mode={mode}>
      {waiting && (
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', backgroundColor: c.bg }]}><DotLoader size={44} /></View>
      )}
      <Animated.View style={[{ flex: 1 }, fade]}><PlaceBody shade={theme.shade} /></Animated.View>
    </ThemeOverride>
  );
}

function PlaceBody({ shade }: { shade: string }) {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const win = useWindowDimensions();
  const place = useApp((s) => s.places[id]);
  const [pinOpen, setPinOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [creditsOpen, setCreditsOpen] = useState(false);
  const posts = useApp((s) => s.posts);
  const saves = useApp((s) => s.saves);
  const mark = useApp((s) => s.marks[id]) ?? EMPTY_MARK;
  const openCompose = useUI((s) => s.openCompose);
  const openAddToTrip = useUI((s) => s.openAddToTrip);
  const patchPlace = useApp((s) => s.patchPlace);
  const [filter, setFilter] = useState<Filter>('all');
  useTiltSource();
  const y = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler({ onScroll: (e) => { y.value = e.contentOffset.y; } });
  const heroH = 400;
  const barH = insets.top + 56;
  const heroStyle = useAnimatedStyle(() => ({
    // Shrink on scroll: the hero collapses into a slim bar. Pulled past the top it stretches instead (rubber band).
    height: interpolate(y.value, [-200, 0, heroH - barH], [heroH + 200, heroH, barH], Extrapolation.CLAMP),
    borderBottomLeftRadius: interpolate(y.value, [0, heroH - barH], [30, 0], Extrapolation.CLAMP),
    borderBottomRightRadius: interpolate(y.value, [0, heroH - barH], [30, 0], Extrapolation.CLAMP),
  }));
  // Spatial depth: the photo is the far layer and the title the near one. Tilting the phone slides them against each other,
  // opposite ways, so the title seems to hover in front of the picture. The photo is drawn 10% large so its edges never show.
  const heroImg = useAnimatedStyle(() => ({
    transform: [
      { translateX: -tiltX.value * 16 }, { translateY: interpolate(y.value, [0, heroH], [0, -heroH * 0.18], Extrapolation.CLAMP) - tiltY.value * 12 },
      { scale: interpolate(y.value, [-200, 0], [1.25, 1], Extrapolation.CLAMP) * 1.1 },
    ],
  }));
  const bigTitle = useAnimatedStyle(() => ({
    opacity: interpolate(y.value, [0, (heroH - barH) * 0.55], [1, 0], Extrapolation.CLAMP),
    transform: [{ translateX: tiltX.value * 9 }, { translateY: interpolate(y.value, [0, heroH - barH], [0, -30], Extrapolation.CLAMP) + tiltY.value * 6 }],
  }));
  const barTitle = useAnimatedStyle(() => ({
    opacity: interpolate(y.value, [heroH - barH - 50, heroH - barH - 6], [0, 1], Extrapolation.CLAMP),
    transform: [{ translateY: interpolate(y.value, [heroH - barH - 50, heroH - barH - 6], [10, 0], Extrapolation.CLAMP) }],
  }));
  const stampFade = useAnimatedStyle(() => ({ opacity: interpolate(y.value, [0, (heroH - barH) * 0.4], [1, 0], Extrapolation.CLAMP) }));
  const veil = useAnimatedStyle(() => ({ opacity: interpolate(y.value, [heroH * 0.35, heroH - barH], [0, 0.55], Extrapolation.CLAMP) }));


  // Places found on the map arrive without a description or photo; fetch them from Wikipedia once.
  useEffect(() => {
    if (!place || place.source === 'catalog' || place.blurb || !place.wikipedia) return;
    const ctl = new AbortController();
    enrich(place, ctl.signal).then((patch) => { if (patch) patchPlace(place.id, patch); });
    return () => ctl.abort();
  }, [place?.id]); // eslint-disable-line react-hooks/exhaustive-deps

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
  const shown = mine.filter((p) => (filter === 'all' ? p.type !== 'best_time' : p.type === filter));
  const reels = saves.filter((s) => s.placeId === id);
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      
      <Animated.ScrollView
        onScroll={onScroll} scrollEventThrottle={16}
        showsVerticalScrollIndicator={false} bounces alwaysBounceVertical overScrollMode="always"
        contentContainerStyle={{ paddingTop: heroH, paddingBottom: 150 }}
      >
        <View style={{ minHeight: win.height }}>
        <View style={{ padding: space.lg, gap: space.xl }}>
          <PlaceActions placeId={id} name={place.name} />

          {place.photos && place.photos.length > 1 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} bounces {...carouselLock} contentContainerStyle={{ gap: space.sm }} style={{ marginHorizontal: -space.lg }}>
              <View style={{ width: space.lg - space.sm }} />
              {place.photos.map((u) => (
                <Image key={u} source={photoSource(u)} style={{ width: 160, height: 120, borderRadius: radius.md }} contentFit="cover" transition={200} />
              ))}
              <View style={{ width: space.lg }} />
            </ScrollView>
          )}

          <View style={{ gap: space.sm }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
              <Fact icon="time-outline" text={`Allow ${fmtDuration(place.typicalMinutes)}`} />
              {place.priceLevel !== undefined && <Fact icon="cash-outline" text={place.priceLevel === 0 ? 'Free' : '$'.repeat(place.priceLevel)} />}
              <PlaceCountsRow placeId={place.id} />
            </View>
            {place.blurb ? <Text variant="body" muted>{place.blurb}</Text> : null}
            {((place.kinds && place.kinds.length > 0) || place.unesco) && (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
                {place.unesco && (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: c.accent, paddingHorizontal: 12, height: 28, borderRadius: radius.pill }}>
                    <Icon name="ribbon-outline" size={13} color={c.onAccent} />
                    <Text variant="tiny" color={c.onAccent}>UNESCO world heritage</Text>
                  </View>
                )}
                {(place.kinds ?? []).map((k) => (
                  <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, borderColor: c.accentInk, paddingHorizontal: 12, height: 28, borderRadius: radius.pill }}>
                    <Icon name={KIND_BY_KEY[k]?.icon ?? 'location-outline'} size={13} color={c.accentInk} />
                    <Text variant="tiny" color={c.accentInk}>{(KIND_BY_KEY[k]?.label ?? k)}</Text>
                  </View>
                ))}
              </View>
            )}
            {place.note ? (
              <View style={{ flexDirection: 'row', gap: space.sm, backgroundColor: c.surfaceAlt, padding: space.md, borderRadius: radius.md }}>
                <Icon name="information-circle-outline" size={18} color={c.textMuted} />
                <Text variant="small" muted style={{ flex: 1 }}>{place.note}</Text>
              </View>
            ) : null}
            <View style={{ flexDirection: 'row', gap: space.xl, marginTop: space.sm }}>
              {place.googleRating ? (
                <View>
                  <Text variant="tiny" faint>Google</Text>
                  <Text variant="title">{place.googleRating.toFixed(1)} <Text variant="small" faint>({place.googleRatingCount?.toLocaleString('en-US')})</Text></Text>
                </View>
              ) : null}
            </View>
          </View>

          {(place.address || place.hours || place.priceNote || place.phone || place.website) && (
            <Card flat style={{ paddingVertical: space.lg, gap: space.md }}>
              <Text variant="small" muted>Good to know</Text>
              {place.address ? <Detail icon="location-outline" text={place.address} /> : null}
              {place.hours ? <Detail icon="time-outline" text={place.hours} /> : null}
              {place.priceNote ? <Detail icon="cash-outline" text={place.priceNote} /> : null}
              {place.phone ? <Detail icon="call-outline" text={place.phone} onPress={() => Linking.openURL(`tel:${place.phone!.replace(/[^+\d]/g, '')}`)} /> : null}
              {place.website ? <Detail icon="globe-outline" text={place.website.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')} onPress={() => Linking.openURL(place.website!)} /> : null}
            </Card>
          )}

          <Card flat style={{ paddingVertical: space.lg, gap: space.md }}>
            <View style={{ gap: 4 }}>
              <Text variant="small" muted>Location</Text>
              <Text variant="bodyStrong">{[place.district, place.region, place.state].filter((x, i, a) => x && a.indexOf(x) === i).join(', ') || whereLine(place, false)}</Text>
              <Text variant="small" faint>{place.lat.toFixed(5)}, {place.lng.toFixed(5)}{place.pinSource === 'you' ? ', pin set by you' : place.approx ? ', approximate pin' : ''}</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <Button label="Open map" icon="location" kind="soft" size="md" onPress={() => Linking.openURL(googleMapsUrl(place))} style={{ flex: 1 }} />
              <Button label="Directions" icon="navigate" kind="soft" size="md" onPress={() => Linking.openURL(googleDirectionsUrl(place))} style={{ flex: 1 }} />
            </View>
          </Card>

          {best.length > 0 ? (
            <Card flat style={{ paddingVertical: space.lg, gap: space.md }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <View>
                  <Text variant="note" faint>best time to go</Text>
                  <Text variant="title">{monthRanges(best)}</Text>
                </View>
                <Button label="Add yours" size="md" kind="soft" icon="add" onPress={() => openCompose(id)} />
              </View>
              <BestTimeChart votes={votes} />
              <Text variant="tiny" faint>{`Based on ${place.bestMonths.length ? 'guide + ' : ''}${mine.filter((p) => p.type === 'best_time').length} traveller votes`}</Text>
            </Card>
          ) : (
            <Tap onPress={() => openCompose(id)} accessibilityRole="button" accessibilityLabel="Add the best time to go" style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 44 }}>
              <Icon name="calendar-outline" size={18} color={c.textMuted} />
              <Text variant="body" muted style={{ flex: 1 }}>Know the best time to go? Add it</Text>
              <Icon name="add" size={18} color={c.textMuted} />
            </Tap>
          )}

          {reels.length > 0 && (
            <View style={{ gap: space.sm }}>
              <Text variant="heading">Your reels here</Text>
              {reels.map((r) => (
                <Card key={r.id} style={{ flexDirection: 'row', alignItems: 'center', padding: space.md, gap: space.md }}>
                  <Icon name={r.platform === 'instagram' ? 'logo-instagram' : r.platform === 'tiktok' ? 'logo-tiktok' : r.platform === 'youtube' ? 'logo-youtube' : 'link'} size={22} color={c.accentInk} />
                  <Text variant="small" muted numberOfLines={1} style={{ flex: 1 }}>{r.url.replace(/^https?:\/\/(www\.)?/, '')}</Text>
                  <IconButton name="open-outline" label="Open reel" onPress={() => Linking.openURL(r.url)} />
                </Card>
              ))}
            </View>
          )}

          {mine.length > 0 ? (
            <View style={{ gap: space.md }}>
              <Text variant="title">From travellers</Text>
              <Segmented
                value={filter} onChange={setFilter}
                options={[{ value: 'all', label: 'All' }, { value: 'tip', label: 'Tips' }, { value: 'timing', label: 'Timing' }, { value: 'review', label: 'Reviews' }]}
              />
              {shown.map((p) => <PostCard key={p.id} post={p} showPlace={false} />)}
              {shown.length === 0 && <Text variant="body" muted>Nothing under this filter yet.</Text>}
            </View>
          ) : (
            <Tap onPress={() => openCompose(id)} accessibilityRole="button" accessibilityLabel="Be the first to share something about this place" style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 44 }}>
              <Icon name="chatbubble-ellipses-outline" size={18} color={c.textMuted} />
              <Text variant="body" muted style={{ flex: 1 }}>Be the first to share a tip or a review</Text>
              <Icon name="add" size={18} color={c.textMuted} />
            </Tap>
          )}

          {(place.sourceUrl || place.photoCredit) && (
            <View style={{ gap: space.sm }}>
              <Tap onPress={() => setCreditsOpen((v) => !v)} accessibilityRole="button" accessibilityLabel="Credits" style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 36 }}>
                <Icon name="information-circle-outline" size={15} color={c.textFaint} />
                <Text variant="tiny" faint>Credits</Text>
                <Icon name={creditsOpen ? 'chevron-up' : 'chevron-down'} size={12} color={c.textFaint} />
              </Tap>
              {creditsOpen && (
                <View style={{ gap: 8 }}>
                  {place.sourceUrl ? (
                    <Tap onPress={() => Linking.openURL(place.sourceUrl!)} minSize={false}>
                      <Text variant="tiny" faint>{`Description: ${(place.blurbSource ?? 'Wikipedia')} (CC BY-SA)`}</Text>
                    </Tap>
                  ) : null}
                  {place.photoCredit ? (
                    <Tap onPress={place.photoPage ? () => Linking.openURL(place.photoPage!) : undefined} minSize={false}>
                      <Text variant="tiny" faint>{`Photo: ${place.photoCredit}`}</Text>
                    </Tap>
                  ) : null}
                </View>
              )}
            </View>
          )}

        </View>
        </View>
      </Animated.ScrollView>

      <Animated.View style={[{ position: 'absolute', left: 0, right: 0, top: 0, overflow: 'hidden' }, heroStyle]}>
        <Animated.View style={[{ position: 'absolute', left: 0, right: 0, top: 0, height: heroH }, heroImg]}>
          <PlaceArt place={place} style={{ width: win.width, height: heroH }} />
        </Animated.View>
        {/* A flat scrim, not a gradient: it holds the white title and the back button legible on any photo. */}
        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.32)' }]} pointerEvents="none" />
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: shade }, veil]} />
        <Animated.View style={[{ position: 'absolute', left: space.lg, right: space.lg, bottom: space.xl + 24, gap: 8 }, bigTitle]} pointerEvents="none">
          <MaskReveal mode="rise" delay={160}>
            <Text variant="display" color="#fff" numberOfLines={2} style={{ maxWidth: win.width - 2 * space.lg }}>{displayName(place)}</Text>
          </MaskReveal>
          <Text variant="body" color="rgba(255,255,255,0.9)">{whereLine(place)}</Text>
        </Animated.View>
        {place.iso ? (
          <Animated.View pointerEvents="none" style={[{ position: 'absolute', right: space.md, top: insets.top + 54 }, stampFade]}>
            <PlaceStamp iso={place.iso} country={place.country} visited={mark.visited} visitedAt={mark.visitedAt} color="#FBF8F0" />
          </Animated.View>
        ) : null}
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 64, right: 64, bottom: 0, height: 56, alignItems: 'center', justifyContent: 'center' }, barTitle]}>
          <Text variant="serifSm" color="#fff" numberOfLines={1}>{displayName(place)}</Text>
        </Animated.View>
      </Animated.View>


      <View style={{ position: 'absolute', top: insets.top + space.sm, left: space.sm }}>
        <View style={{ borderRadius: 24, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.5)' }}>
          <Glass tone="light" />
          <IconButton name="chevron-back" label="Back" color="#111114" onPress={() => router.back()} />
        </View>
      </View>
      <View style={{ position: 'absolute', top: insets.top + space.sm, right: space.sm }}>
        <View style={{ borderRadius: 24, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.5)' }}>
          <Glass tone="light" />
          <IconButton name="ellipsis-horizontal" label="More" color="#111114" onPress={() => setMoreOpen(true)} />
        </View>
      </View>

      {/* Primary actions float at the bottom edge, in the thumb zone, in the same ink pill as the tab bar. */}
      <View pointerEvents="box-none" style={{ position: 'absolute', left: space.lg, right: space.lg, bottom: insets.bottom + 12 }}>
        <View style={{ flexDirection: 'row', gap: 8, padding: 8, borderRadius: ACTION_BAR_R, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.14)', shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 22, shadowOffset: { width: 0, height: 10 } }}>
          <Glass tone="dark" intensity={55} />
          <Tap onPress={() => openAddToTrip(id)} accessibilityRole="button" accessibilityLabel="Add to trip" style={{ flex: 1, height: 52, borderRadius: innerRadius(ACTION_BAR_R, 6), flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            <Icon name="map-outline" size={20} color={c.onPill} />
            <Text variant="bodyStrong" color={c.onPill}>Add to trip</Text>
          </Tap>
          <Tap onPress={() => openCompose(id)} accessibilityRole="button" accessibilityLabel="Write a post" style={{ flex: 1.2, height: 52, borderRadius: innerRadius(ACTION_BAR_R, 6), flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: c.accent }}>
            <Icon name="create-outline" size={20} color={c.onAccent} />
            <Text variant="bodyStrong" color={c.onAccent}>Write a post</Text>
          </Tap>
        </View>
      </View>
      {/* The hero is a dark-scrimmed photo, so the clock and battery are white while this page is open. */}
      <StatusBar style="light" />
      <RubberSheet open={moreOpen} onClose={() => setMoreOpen(false)} title="More" maxFraction={0.5}>
        <Tap
          onPress={() => { setMoreOpen(false); setTimeout(() => setPinOpen(true), 260); }}
          accessibilityRole="button" accessibilityLabel={place.pinSource === 'you' || !place.approx ? 'Fix this pin' : 'Set the exact pin'}
          style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 56 }}
        >
          <Icon name="pin-outline" size={22} color={c.text} />
          <Text variant="body" style={{ flex: 1 }}>{place.pinSource === 'you' || !place.approx ? 'Fix this pin' : 'Set the exact pin'}</Text>
        </Tap>
      </RubberSheet>
      <FixPinSheet placeId={id} open={pinOpen} onClose={() => setPinOpen(false)} />
      {void mark}
    </View>
  );
}

function Detail({ icon, text, onPress }: { icon: IconName; text: string; onPress?: () => void }) {
  const { c } = useTheme();
  const row = (
    <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' }}>
      <Icon name={icon} size={16} color={onPress ? c.accentInk : c.textMuted} style={{ marginTop: 2 }} />
      <Text variant="body" color={onPress ? c.accentInk : undefined} style={{ flex: 1 }}>{text}</Text>
    </View>
  );
  return onPress ? <Tap onPress={onPress} minSize={false} accessibilityRole="link">{row}</Tap> : row;
}

function Fact({ icon, text }: { icon: IconName; text: string }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: StyleSheet.hairlineWidth, borderColor: c.border, paddingHorizontal: 12, height: 34, borderRadius: radius.pill }}>
      <Icon name={icon} size={14} color={c.textMuted} />
      <Text variant="small">{text}</Text>
    </View>
  );
}
