import React, { useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import Animated, {
  Extrapolation, interpolate, runOnJS, useAnimatedReaction, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { hit, radius, space, useTheme } from '@/theme';
import { useApp } from '@/store';
import { useSettings } from '@/store/settings';
import { INTRO, ONBOARDING_PAGES, TASTE_KINDS, tasteSuggestions } from '@/lib/onboarding';
import { KIND_BY_KEY } from '@/lib/kinds';
import { whereLine } from '@/lib/flags';
import { tick as haptic } from '@/lib/haptics';
import type { Place } from '@/data/types';
import { Bot } from './Bot';
import { PlaceArt } from './PlaceArt';
import { PulseRing, ease, usePulse } from './motion';
import { Button, Chip, Tap, Text } from './ui';

/**
 * First launch: a few full screens, the way most apps greet you. Swipe or tap Next. Otto explains the app in four short screens,
 * then asks what you love and which places you dream of. All of it is optional: Skip is on every screen, and the dream places you
 * tap are added to your wishlist right away, so there is nothing to confirm. "Done" drops you into the app.
 * Motion follows the rest of the app: the pages slide with your finger and resist at the ends, Otto hops and the dots stretch as the
 * page changes, the text fades as its page leaves, and Done pulses to confirm.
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
  const [kinds, setKinds] = useState<string[]>([]);
  const W = win.width;
  const last = page === ONBOARDING_PAGES - 1;

  const onScroll = useAnimatedScrollHandler((e) => { x.value = e.contentOffset.x; });
  useAnimatedReaction(() => Math.round(x.value / Math.max(W, 1)), (p, prev) => { if (p !== prev) runOnJS(setPage)(p); }, [W]);

  const goTo = (i: number) => scroller.current?.scrollTo({ x: i * W, animated: true });
  const finish = () => {
    setInterests(kinds);
    out.value = withTiming(0, { duration: 220, easing: ease });
    setTimeout(() => setOnboarded(true), 230);
  };
  const next = () => {
    haptic();
    if (last) { pulse.fire(); setTimeout(finish, 180); return; }
    goTo(page + 1);
  };

  // Otto stays put while the pages slide. He fades out as the taste screen arrives, where a small Otto sits beside its title.
  const bot = useAnimatedStyle(() => ({
    opacity: interpolate(x.value, [(INTRO.length - 1) * W, INTRO.length * W - W * 0.25], [1, 0], Extrapolation.CLAMP),
  }));
  const frame = useAnimatedStyle(() => ({ opacity: out.value, transform: [{ scale: interpolate(out.value, [0, 1], [1.03, 1]) }] }));

  return (
    <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: c.bg }, frame]}>
      <View style={{ height: insets.top + space.sm }} />
      <View style={{ height: hit.min, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.md }}>
        <Tap onPress={() => goTo(page - 1)} accessibilityLabel="Back" disabled={page === 0} style={{ width: hit.min, height: hit.min, alignItems: 'center', justifyContent: 'center', opacity: page === 0 ? 0 : 1 }}>
          <Ionicons name="chevron-back" size={24} color={c.text} />
        </Tap>
        <Tap onPress={finish} accessibilityRole="button" accessibilityLabel="Skip" style={{ minHeight: hit.min, paddingHorizontal: space.lg, alignItems: 'center', justifyContent: 'center' }}>
          <Text variant="bodyStrong" muted>Skip</Text>
        </Tap>
      </View>

      <View style={{ flex: 1 }}>
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, right: 0, top: space.md, alignItems: 'center' }, bot]}>
          <Bot size={Math.min(212, win.height * 0.25)} hop={page} />
        </Animated.View>

        <Animated.ScrollView
          ref={scroller}
          horizontal pagingEnabled bounces showsHorizontalScrollIndicator={false}
          onScroll={onScroll} scrollEventThrottle={16}
          keyboardShouldPersistTaps="handled"
          style={{ flex: 1 }}
        >
          {INTRO.map((s, i) => (
            <IntroPage key={s.title} i={i} W={W} x={x} step={s} top={Math.min(212, win.height * 0.25) * 1.12 + space.xl} />
          ))}
          <TastePage W={W} x={x} i={INTRO.length} kinds={kinds} setKinds={setKinds} />
        </Animated.ScrollView>
      </View>

      <View style={{ paddingHorizontal: space.xl, paddingBottom: insets.bottom + space.lg, paddingTop: space.md, gap: space.lg }}>
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
          {Array.from({ length: ONBOARDING_PAGES }).map((_, i) => <Dot key={i} i={i} W={W} x={x} />)}
        </View>
        <View>
          <Button label={last ? 'Done' : 'Next'} icon={last ? 'checkmark' : undefined} onPress={next} full />
          <PulseRing trigger={pulse.tick} color={c.accentInk} radius={radius.pill} />
        </View>
      </View>
    </Animated.View>
  );
}

function Dot({ i, W, x }: { i: number; W: number; x: { value: number } }) {
  const { c } = useTheme();
  const st = useAnimatedStyle(() => {
    const near = Math.max(0, 1 - Math.abs(x.value / Math.max(W, 1) - i));
    return { width: 8 + 16 * near, backgroundColor: near > 0.5 ? c.accentInk : c.border };
  });
  return <Animated.View style={[{ height: 8, borderRadius: 4 }, st]} />;
}

/** Each page fades and slides a little as it leaves, so the text and the pictures move at different speeds as you swipe. */
function usePageStyle(i: number, W: number, x: { value: number }) {
  return useAnimatedStyle(() => {
    const d = (x.value - i * W) / Math.max(W, 1);
    return { opacity: interpolate(Math.abs(d), [0, 0.7], [1, 0], Extrapolation.CLAMP), transform: [{ translateX: -d * 38 }] };
  });
}

function IntroPage({ i, W, x, step, top }: { i: number; W: number; x: { value: number }; step: (typeof INTRO)[number]; top: number }) {
  const { c } = useTheme();
  const st = usePageStyle(i, W, x);
  return (
    <View style={{ width: W, paddingHorizontal: space.xl, paddingTop: top }}>
      <Animated.View style={[{ gap: space.md, alignItems: 'center' }, st]}>
        <Text variant="display" style={{ textAlign: 'center' }}>{step.title}</Text>
        <Text variant="body" muted style={{ textAlign: 'center', maxWidth: 340 }}>{step.body}</Text>
        {step.items.length > 0 && (
          <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.md, alignSelf: 'stretch', maxWidth: 380 }}>
            {step.items.map((it) => (
              <View key={it.label} style={{ flex: 1, alignItems: 'center', gap: 8, backgroundColor: c.surface, borderRadius: radius.lg, paddingVertical: space.lg, paddingHorizontal: 4 }}>
                <Ionicons name={it.icon} size={26} color={c.accentInk} />
                <Text variant="small" style={{ textAlign: 'center', fontWeight: '700' }}>{it.label}</Text>
              </View>
            ))}
          </View>
        )}
      </Animated.View>
    </View>
  );
}

function TastePage({ i, W, x, kinds, setKinds }: { i: number; W: number; x: { value: number }; kinds: string[]; setKinds: (k: string[]) => void }) {
  const { c } = useTheme();
  const st = usePageStyle(i, W, x);
  const places = useApp((s) => s.places);
  const marks = useApp((s) => s.marks);
  const toggleWishlist = useApp((s) => s.toggleWishlist);
  const [query, setQuery] = useState('');
  const all = useMemo(() => Object.values(places), [places]);
  const shown = useMemo(() => tasteSuggestions(all, kinds, query, 8), [all, kinds, query]);
  const added = Object.values(marks).filter((m) => m.wishlist).length;
  const tileW = (W - space.xl * 2 - space.sm) / 2;

  return (
    <View style={{ width: W }}>
      <Animated.View style={[{ flex: 1 }, st]}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: space.xl, gap: space.lg }} showsVerticalScrollIndicator={false} nestedScrollEnabled>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <Bot size={72} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="title">What do you love?</Text>
              <Text variant="small" muted>Tap what you like and the places you dream of. Both are optional.</Text>
            </View>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }} keyboardShouldPersistTaps="handled">
            {TASTE_KINDS.map((k) => (
              <Chip key={k} label={KIND_BY_KEY[k]?.label ?? k} icon={KIND_BY_KEY[k]?.icon} active={kinds.includes(k)} onPress={() => setKinds(kinds.includes(k) ? kinds.filter((x2) => x2 !== k) : [...kinds, k])} />
            ))}
          </ScrollView>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: space.lg, height: 52, backgroundColor: c.surface, borderRadius: 26, borderWidth: StyleSheet.hairlineWidth, borderColor: c.border }}>
            <Ionicons name="search" size={20} color={c.textMuted} />
            <TextInput
              value={query} onChangeText={setQuery} placeholder="Search a dream place" placeholderTextColor={c.textFaint}
              autoCorrect={false} returnKeyType="search" accessibilityLabel="Search a dream place"
              style={[{ flex: 1, height: 52, color: c.text, fontSize: 15, fontFamily: 'Figtree_400Regular' }, ({ outlineStyle: 'none' } as any)]}
            />
            {query ? (
              <Tap onPress={() => setQuery('')} accessibilityLabel="Clear search" style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="close-circle" size={20} color={c.textFaint} />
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

function DreamTile({ place, width, on, onToggle }: { place: Place; width: number; on: boolean; onToggle: () => void }) {
  const { c } = useTheme();
  const pulse = usePulse();
  return (
    <View style={{ width, height: width * 1.05 }}>
      <Tap
        onPress={() => { haptic(); pulse.fire(); onToggle(); }} scaleTo={0.97}
        accessibilityRole="button" accessibilityState={{ selected: on }}
        accessibilityLabel={`${place.name}, ${whereLine(place, false)}. ${on ? 'On your wishlist' : 'Add to your wishlist'}`}
        style={{ width, height: width * 1.05, borderRadius: radius.lg, overflow: 'hidden', borderWidth: on ? 3 : 0, borderColor: c.accentInk, backgroundColor: c.surfaceAlt }}
      >
        <PlaceArt place={place} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 10, paddingVertical: 10, backgroundColor: 'rgba(15,23,48,0.62)' }}>
          <Text variant="small" color="#FFFFFF" style={{ fontWeight: '800' }} numberOfLines={2}>{place.name}</Text>
        </View>
        <View style={{ position: 'absolute', top: 8, right: 8, width: 30, height: 30, borderRadius: 15, backgroundColor: on ? c.accent : 'rgba(255,255,255,0.85)', alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name={on ? 'heart' : 'heart-outline'} size={17} color={on ? c.onAccent : '#111114'} />
        </View>
      </Tap>
      <PulseRing trigger={pulse.tick} color={c.accentInk} radius={radius.lg} />
    </View>
  );
}
