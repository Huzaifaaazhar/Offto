import React, { useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import Animated, {
  Extrapolation, interpolate, runOnJS, useAnimatedReaction, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/Icon';
import { hit, space, useTheme } from '@/theme';
import { useApp } from '@/store';
import { useSettings } from '@/store/settings';
import { useUI } from '@/store/ui';
import { INTRO, TASTE_KINDS, tasteSuggestions } from '@/lib/onboarding';
import { KIND_BY_KEY } from '@/lib/kinds';
import { whereLine } from '@/lib/flags';
import { tick as haptic } from '@/lib/haptics';
import type { Place } from '@/data/types';
import { PlaceArt } from './PlaceArt';
import { CrossfadeIcon, PulseRing, ease, usePulse } from './motion';
import { MotionScene } from './graphics';
import { LAUNCH_CLEAR_MS, launchPending } from './LaunchMark';
import { Tap, Text } from './ui';

/**
 * First launch: a few full screens, the way most apps greet you. Swipe, or tap the arrow. Four short screens say what the app does,
 * then one asks what you love and which places you dream of. All of it is optional: Skip is on every screen, and the dream places you tap
 * are added to your wishlist right away, so there is nothing to confirm. The check on the last screen drops you into the app.
 * There are no buttons with a fill, only icons and the dots: the dots show how many screens there are and which one you are on.
 * Motion follows the rest of the app: the pages slide with your finger and resist at the ends, the dots stretch as the page changes,
 * each page fades as it leaves, the arrow turns into a check with a blur crossfade on the last page, and the check pulses to confirm.
 */
export function Onboarding() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const win = useWindowDimensions();
  const setOnboarded = useSettings((s) => s.setOnboarded);
  const setInterests = useSettings((s) => s.setInterests);
  const scroller = useRef<Animated.ScrollView>(null);
  const x = useSharedValue(0);
  const out = useSharedValue(1);
  const pulse = usePulse();
  const [page, setPage] = useState(0);
  // The pages are as tall as the space between Skip and the dots, so their content is centred there instead of sitting at the top.
  const [H, setH] = useState(0);
  const [kinds, setKinds] = useState<string[]>([]);
  const W = win.width;
  // First launch is one screen, the one that asks what you love. The whole tour (four short screens, then this one) is a choice under Settings.
  const fullTour = useUI((s) => s.fullTour);
  const setFullTour = useUI((s) => s.setFullTour);
  const intro = fullTour ? INTRO : [];
  const pages = intro.length + 1;
  const last = page === pages - 1;

  const onScroll = useAnimatedScrollHandler((e) => { x.value = e.contentOffset.x; });
  useAnimatedReaction(() => Math.round(x.value / Math.max(W, 1)), (p, prev) => { if (p !== prev) runOnJS(setPage)(p); }, [W]);

  const goTo = (i: number) => scroller.current?.scrollTo({ x: i * W, animated: true });
  const finish = () => {
    setInterests(kinds);
    setFullTour(false);
    out.value = withTiming(0, { duration: 220, easing: ease });
    setTimeout(() => setOnboarded(true), 230);
  };
  const next = () => {
    haptic();
    if (last) { pulse.fire(); setTimeout(finish, 180); return; }
    goTo(page + 1);
  };

  const frame = useAnimatedStyle(() => ({ opacity: out.value, transform: [{ scale: interpolate(out.value, [0, 1], [1.03, 1]) }] }));

  return (
    <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: c.bg }, frame]}>
      
      <View style={{ height: insets.top + space.sm }} />
      <View style={{ height: hit.min, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', paddingHorizontal: space.md }}>
        <Tap onPress={finish} accessibilityRole="button" accessibilityLabel="Skip" style={{ minHeight: hit.min, paddingHorizontal: space.lg, alignItems: 'center', justifyContent: 'center' }}>
          <Text variant="bodyStrong" muted>Skip</Text>
        </Tap>
      </View>

      <Animated.ScrollView
        ref={scroller}
        horizontal pagingEnabled bounces showsHorizontalScrollIndicator={false}
        onScroll={onScroll} scrollEventThrottle={16}
        onLayout={(e) => setH(e.nativeEvent.layout.height)}
        keyboardShouldPersistTaps="handled"
        style={{ flex: 1 }}
      >
        {intro.map((s, i) => <IntroPage key={s.title} i={i} W={W} H={H} x={x} step={s} active={page === i} />)}
        <TastePage W={W} H={H} x={x} i={intro.length} kinds={kinds} setKinds={setKinds} />
      </Animated.ScrollView>

      <View style={{ height: hit.primary, marginBottom: insets.bottom + space.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.md }}>
        <Tap onPress={() => goTo(page - 1)} accessibilityLabel="Back" disabled={page === 0} style={{ width: hit.primary, height: hit.primary, alignItems: 'center', justifyContent: 'center', opacity: page === 0 ? 0 : 1 }} importantForAccessibility={page === 0 ? 'no-hide-descendants' : 'auto'}>
          <Icon name="chevron-back" size={28} color={c.text} />
        </Tap>
        {pages > 1 ? (
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }} accessibilityLabel={`Screen ${page + 1} of ${pages}`}>
            {Array.from({ length: pages }).map((_, i) => <Dot key={i} i={i} W={W} x={x} />)}
          </View>
        ) : <View />}
        <Tap onPress={next} accessibilityRole="button" accessibilityLabel={last ? 'Done' : 'Next'} style={{ width: hit.primary, height: hit.primary, alignItems: 'center', justifyContent: 'center' }}>
          <CrossfadeIcon name={last ? 'checkmark' : 'chevron-forward'} size={30} color={c.accentInk} />
          <PulseRing trigger={pulse.tick} color={c.accentInk} radius={hit.primary / 2} />
        </Tap>
      </View>
    </Animated.View>
  );
}

function Dot({ i, W, x }: { i: number; W: number; x: { value: number } }) {
  const { c } = useTheme();
  const st = useAnimatedStyle(() => {
    const near = Math.max(0, 1 - Math.abs(x.value / Math.max(W, 1) - i));
    return { width: 8 + 18 * near, backgroundColor: near > 0.5 ? c.text : c.textFaint, opacity: 0.35 + 0.65 * near };
  });
  return <Animated.View style={[{ height: 8, borderRadius: 4 }, st]} />;
}

/** Each page fades and slides a little as it leaves, so the icon, the text and the rest move at different speeds as you swipe. */
function useLayerStyle(i: number, W: number, x: { value: number }, speed: number) {
  return useAnimatedStyle(() => {
    const d = (x.value - i * W) / Math.max(W, 1);
    return { opacity: interpolate(Math.abs(d), [0, 0.7], [1, 0], Extrapolation.CLAMP), transform: [{ translateX: -d * speed }] };
  });
}

function IntroPage({ i, W, H, x, step, active }: { i: number; W: number; H: number; x: { value: number }; step: (typeof INTRO)[number]; active: boolean }) {
  const { c } = useTheme();
  const icon = useLayerStyle(i, W, x, 120);
  const text = useLayerStyle(i, W, x, 40);
  // The first page waits for the launch iris to open, so its drawing is seen from the first stroke and not already finished underneath.
  const [delay] = useState(() => (i === 0 && launchPending() ? LAUNCH_CLEAR_MS : 120));
  return (
    <View style={{ width: W, height: H || undefined, paddingHorizontal: space.xl, justifyContent: 'center', paddingBottom: space.xxl }}>
      <Animated.View style={[{ alignItems: 'center', marginBottom: space.xl }, icon]}>
        <MotionScene kind={step.scene} active={active} size={Math.min(264, W - space.xl * 2)} delay={delay} />
      </Animated.View>
      <Animated.View style={[{ gap: space.md, alignItems: 'center' }, text]}>
        <Text variant="display" style={{ textAlign: 'center' }}>{step.title}</Text>
        <Text variant="body" muted style={{ textAlign: 'center', maxWidth: 340 }}>{step.body}</Text>
        {step.items.length > 0 && (
          <View style={{ flexDirection: 'row', marginTop: space.xl, alignSelf: 'stretch', maxWidth: 380 }}>
            {step.items.map((it) => (
              <View key={it.label} style={{ flex: 1, alignItems: 'center', gap: 8 }}>
                <Icon name={it.icon} size={26} color={c.text} />
                <Text variant="small" style={{ textAlign: 'center', fontWeight: '700' }}>{it.label}</Text>
              </View>
            ))}
          </View>
        )}
      </Animated.View>
    </View>
  );
}

function TastePage({ i, W, H, x, kinds, setKinds }: { i: number; W: number; H: number; x: { value: number }; kinds: string[]; setKinds: (k: string[]) => void }) {
  const { c } = useTheme();
  const st = useLayerStyle(i, W, x, 40);
  const places = useApp((s) => s.places);
  const marks = useApp((s) => s.marks);
  const toggleWishlist = useApp((s) => s.toggleWishlist);
  const [query, setQuery] = useState('');
  const all = useMemo(() => Object.values(places), [places]);
  const shown = useMemo(() => tasteSuggestions(all, kinds, query, 8), [all, kinds, query]);
  const added = Object.values(marks).filter((m) => m.wishlist).length;
  const tileW = (W - space.xl * 2 - space.sm) / 2;

  // As tall as the space between Skip and the arrow. Without a height of its own the page grows to its content, the pager clips it,
  // and the list inside never has anything to scroll.
  return (
    <View style={{ width: W, height: H || undefined }}>
      <Animated.View style={[{ flex: 1 }, st]}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: space.xl, gap: space.lg }} showsVerticalScrollIndicator={false} nestedScrollEnabled>
          <View style={{ gap: 4 }}>
            <Text variant="display">What do you love?</Text>
            <Text variant="body" muted>Tap what you like and the places you dream of. Both are optional.</Text>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.xl }} keyboardShouldPersistTaps="handled">
            {TASTE_KINDS.map((k) => {
              const on = kinds.includes(k);
              return (
                <Tap key={k} onPress={() => setKinds(on ? kinds.filter((x2) => x2 !== k) : [...kinds, k])} accessibilityRole="button" accessibilityState={{ selected: on }}
                  style={{ minHeight: hit.min, alignItems: 'center', justifyContent: 'center', gap: 4, borderBottomWidth: 2, borderBottomColor: on ? c.accentInk : 'transparent' }}>
                  <Icon name={KIND_BY_KEY[k]?.icon ?? 'location-outline'} size={24} color={on ? c.accentInk : c.textMuted} />
                  <Text variant="tiny" color={on ? c.accentInk : c.textMuted} style={{ fontWeight: '700' }}>{KIND_BY_KEY[k]?.label ?? k}</Text>
                </Tap>
              );
            })}
          </ScrollView>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, height: 48, borderBottomWidth: 1.5, borderBottomColor: c.text }}>
            <Icon name="search" size={20} color={c.textMuted} />
            <TextInput
              value={query} onChangeText={setQuery} placeholder="Search a dream place" placeholderTextColor={c.textFaint}
              autoCorrect={false} returnKeyType="search" accessibilityLabel="Search a dream place"
              style={[{ flex: 1, height: 48, color: c.text, fontSize: 16, fontFamily: 'PatrickHand_400Regular' }, ({ outlineStyle: 'none' } as any)]}
            />
            {query ? (
              <Tap onPress={() => setQuery('')} accessibilityLabel="Clear search" style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="close" size={20} color={c.textMuted} />
              </Tap>
            ) : null}
          </View>

          <Text variant="small" muted>
            {added > 0 ? `${added} on your wishlist` : query.trim() ? `Results for “${query.trim()}”` : kinds.length ? 'Places you might love' : 'A few places to start with'}
          </Text>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {shown.map((p) => <DreamTile key={p.id} place={p} width={tileW} on={!!marks[p.id]?.wishlist} onToggle={() => toggleWishlist(p.id)} />)}
            {shown.length === 0 && <Text variant="body" muted>Nothing matches that. Try another word.</Text>}
          </View>
        </ScrollView>
      </Animated.View>
    </View>
  );
}

/** A photo with the name on it. A heart in the corner shows whether it is on your wishlist. Square corners: the picture is the shape. */
function DreamTile({ place, width, on, onToggle }: { place: Place; width: number; on: boolean; onToggle: () => void }) {
  const { c } = useTheme();
  const pulse = usePulse();
  return (
    <View style={{ width, height: width * 1.05 }}>
      <Tap
        onPress={() => { haptic(); pulse.fire(); onToggle(); }} scaleTo={0.97}
        accessibilityRole="button" accessibilityState={{ selected: on }}
        accessibilityLabel={`${place.name}, ${whereLine(place, false)}. ${on ? 'On your wishlist' : 'Add to your wishlist'}`}
        style={{ width, height: width * 1.05, borderRadius: 4, overflow: 'hidden', backgroundColor: c.surfaceAlt }}
      >
        <PlaceArt place={place} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 10, paddingVertical: 10, backgroundColor: 'rgba(15,23,48,0.62)' }}>
          <Text variant="small" color="#FBFAF7" style={{ fontWeight: '800' }} numberOfLines={2}>{place.name}</Text>
        </View>
        <View style={{ position: 'absolute', top: 8, right: 8 }}>
          <CrossfadeIcon name={on ? 'heart' : 'heart-outline'} size={26} color="#FBFAF7" />
        </View>
      </Tap>
      <PulseRing trigger={pulse.tick} color={c.accent} radius={4} />
    </View>
  );
}
