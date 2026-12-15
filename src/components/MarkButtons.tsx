import React, { useRef } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { hit, radius, space, useTheme } from '@/theme';
import { useApp } from '@/store';
import { EMPTY_MARK, myReview, ratingOf } from '@/store/selectors';
import { useUI } from '@/store/ui';
import { success } from '@/lib/haptics';
import { Tap, Text } from './ui';
import { Ionicons } from '@expo/vector-icons';
import { CrossfadeIcon, PulseRing, useBump, usePulse } from './motion';

type Kind = 'wishlist' | 'visited' | 'favorite';

/**
 * The tail of a successful mark. Origin awareness: wishlist and favourite fly from the exact button you pressed
 * to the tab that now holds them. Peak-end: marking a place visited throws the passport stamp.
 * Both run after the state is already saved, ignore touches, and never delay the next tap.
 */
function celebrate(
  kind: Kind, ref: React.RefObject<any>,
  ui: { flyFrom: (r: { x: number; y: number; width: number; height: number }, color: string, icon?: 'bookmark' | 'heart' | 'checkmark-circle', toTab?: number) => void; showStamp: (v: { name: string; iso?: string; date: string }) => void },
  c: ReturnType<typeof useTheme>['c'], place: { name: string; iso?: string },
) {
  if (kind === 'visited') {
    ui.showStamp({ name: place.name, iso: place.iso, date: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).toUpperCase() });
    return;
  }
  ref.current?.measureInWindow((x: number, y: number, width: number, height: number) => {
    if (width) ui.flyFrom({ x, y, width, height }, kind === 'favorite' ? c.favorite : c.accent, kind === 'favorite' ? 'heart' : 'bookmark', 3);
  });
}

/**
 * One tap, instant response. The icon crossfades with a blur, the button bumps once and a ring
 * pulses out of it to confirm success. State is already saved by the time the ring appears.
 */
export function MarkButton({
  placeId, kind, compact, name,
}: { placeId: string; kind: Kind; compact?: boolean; name?: string }) {
  const { c } = useTheme();
  const mark = useApp((s) => s.marks[placeId]) ?? EMPTY_MARK;
  const toggle = useApp((s) => (kind === 'wishlist' ? s.toggleWishlist : kind === 'visited' ? s.toggleVisited : s.toggleFavorite));
  const toast = useUI((s) => s.showToast);
  const { tick, fire } = usePulse();
  const { style, bump } = useBump();
  const ref = useRef<any>(null);
  const flyFrom = useUI((s) => s.flyFrom);
  const showStamp = useUI((s) => s.showStamp);
  const place = useApp((s) => s.places[placeId]);
  const on = mark[kind];

  const cfg = {
    wishlist: { off: 'bookmark-outline', on: 'bookmark', label: 'Wishlist', tint: c.accent, soft: c.accentSoft, msg: ['Added to wishlist', 'Removed from wishlist'] },
    visited: { off: 'checkmark-circle-outline', on: 'checkmark-circle', label: 'Visited', tint: c.visited, soft: c.visitedSoft, msg: ['Marked as visited', 'Unmarked as visited'] },
    favorite: { off: 'heart-outline', on: 'heart', label: 'Favorite', tint: c.favorite, soft: c.favoriteSoft, msg: ['Added to favorites', 'Removed from favorites'] },
  }[kind] as { off: any; on: any; label: string; tint: string; soft: string; msg: [string, string] };

  const press = () => {
    const next = toggle(placeId);
    if (next) {
      fire(); bump(kind === 'favorite' ? 1.5 : 1, kind === 'favorite' ? 10 : 0); success();
      celebrate(kind, ref, { flyFrom, showStamp }, c, { name: place?.name ?? name ?? '', iso: place?.iso });
    }
    toast(`${next ? cfg.msg[0] : cfg.msg[1]}${name ? ` · ${name}` : ''}`);
  };

  const size = compact ? hit.min : hit.primary;
  return (
    <Animated.View ref={ref} collapsable={false} style={style}>
      <Tap
        onPress={press}
        accessibilityRole="button"
        accessibilityLabel={`${cfg.label}${on ? ', selected' : ''}`}
        accessibilityState={{ selected: on }}
        style={{
          height: size, minWidth: size, borderRadius: radius.pill, paddingHorizontal: compact ? 0 : space.lg,
          flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
          backgroundColor: on ? cfg.soft : c.surfaceAlt,
        }}
      >
        <View>
          <CrossfadeIcon name={on ? cfg.on : cfg.off} size={compact ? 22 : 24} color={on ? cfg.tint : c.textMuted} />
        </View>
        {!compact && <Text variant="bodyStrong" color={on ? cfg.tint : c.text}>{cfg.label}</Text>}
        <PulseRing trigger={tick} color={cfg.tint} />
      </Tap>
    </Animated.View>
  );
}

/* ------------------------- IMDb-style action block ------------------------ */

const GOLD = '#F5A524';

function useToggleKind(placeId: string, kind: Kind, ref: React.RefObject<any>, name?: string) {
  const { c } = useTheme();
  const flyFrom = useUI((s) => s.flyFrom);
  const showStamp = useUI((s) => s.showStamp);
  const place = useApp((s) => s.places[placeId]);
  const mark = useApp((s) => s.marks[placeId]) ?? EMPTY_MARK;
  const toggle = useApp((s) => (kind === 'wishlist' ? s.toggleWishlist : kind === 'visited' ? s.toggleVisited : s.toggleFavorite));
  const toast = useUI((s) => s.showToast);
  const { tick, fire } = usePulse();
  const { style, bump } = useBump();
  const msg = {
    wishlist: ['Added to wishlist', 'Removed from wishlist'],
    visited: ['Marked as visited', 'Unmarked as visited'],
    favorite: ['Added to favorites', 'Removed from favorites'],
  }[kind];
  const press = () => {
    const next = toggle(placeId);
    if (next) {
      // Exaggeration: the heart is the smallest target, so it gets the biggest, tilted bump.
      fire(); bump(kind === 'favorite' ? 1.6 : kind === 'visited' ? 1.2 : 1, kind === 'favorite' ? 12 : 0); success();
      celebrate(kind, ref, { flyFrom, showStamp }, c, { name: place?.name ?? name ?? '', iso: place?.iso });
    }
    toast(`${next ? msg[0] : msg[1]}${name ? ` · ${name}` : ''}`);
  };
  return { mark, on: mark[kind], press, tick, style };
}

/**
 * The two big actions on a place page, then a row of numbers.
 *   [ ✓ Added to wishlist ]   outlined, full width, 56pt
 *   [ 👁 Mark as visited   ]   tinted fill, full width, 56pt
 *   ★ 4.6/5      ☆ Rate this      ♡ Favorite
 * Rating a place also marks it visited, so the three states never disagree.
 */
export function PlaceActions({ placeId, name }: { placeId: string; name?: string }) {
  const { c } = useTheme();
  // Each button keeps its own ref so a flight or stamp can start from the exact element that was pressed.
  const wishRef = useRef<any>(null);
  const seenRef = useRef<any>(null);
  const favRef = useRef<any>(null);
  const wish = useToggleKind(placeId, 'wishlist', wishRef, name);
  const seen = useToggleKind(placeId, 'visited', seenRef, name);
  const fav = useToggleKind(placeId, 'favorite', favRef, name);
  const posts = useApp((s) => s.posts);
  const openRate = useUI((s) => s.openRate);
  const avg = ratingOf(placeId, posts);
  const mine = myReview(placeId, posts);

  const visitedOn = seen.mark.visited && seen.mark.visitedAt
    ? new Date(seen.mark.visitedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
    : '';

  return (
    <View style={{ gap: space.sm }}>
      <Animated.View ref={wishRef} collapsable={false} style={wish.style}>
        <Tap
          onPress={wish.press}
          accessibilityRole="button"
          accessibilityLabel={wish.on ? 'On your wishlist, tap to remove' : 'Add to wishlist'}
          accessibilityState={{ selected: wish.on }}
          style={{
            minHeight: hit.primary + 8, borderRadius: radius.md, borderWidth: 1.5, borderColor: wish.on ? c.accent : c.border,
            backgroundColor: wish.on ? c.accentSoft : 'transparent', paddingHorizontal: space.lg, paddingVertical: 10,
            flexDirection: 'row', alignItems: 'center', gap: space.lg,
          }}
        >
          <CrossfadeIcon name={wish.on ? 'checkmark' : 'bookmark-outline'} size={28} color={wish.on ? c.accent : c.textMuted} />
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong" color={wish.on ? c.accent : c.text}>{wish.on ? 'Added to wishlist' : 'Add to wishlist'}</Text>
            <Text variant="small" muted>{wish.on ? 'Saved for your next trip' : 'Keep it for when you go'}</Text>
          </View>
          <PulseRing trigger={wish.tick} color={c.accent} radius={radius.md} />
        </Tap>
      </Animated.View>

      <Animated.View ref={seenRef} collapsable={false} style={seen.style}>
        <Tap
          onPress={seen.press}
          accessibilityRole="button"
          accessibilityLabel={seen.on ? 'Visited, tap to undo' : 'Mark as visited'}
          accessibilityState={{ selected: seen.on }}
          style={{
            height: hit.primary, borderRadius: radius.md, backgroundColor: seen.on ? c.visitedSoft : c.surfaceAlt,
            paddingHorizontal: space.lg, flexDirection: 'row', alignItems: 'center', gap: space.lg,
          }}
        >
          <CrossfadeIcon name={seen.on ? 'checkmark-circle' : 'eye-outline'} size={28} color={c.visited} />
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong" color={c.visited}>{seen.on ? 'Visited' : 'Mark as visited'}</Text>
            {seen.on && visitedOn ? <Text variant="small" muted>on {visitedOn}</Text> : null}
          </View>
          <PulseRing trigger={seen.tick} color={c.visited} radius={radius.md} />
        </Tap>
      </Animated.View>

      <View style={{ flexDirection: 'row', alignItems: 'stretch', borderTopWidth: 0.5, borderTopColor: c.border, marginTop: space.sm, paddingTop: space.md }}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, minHeight: 88 }} accessible accessibilityLabel={avg ? `Traveller rating ${avg.avg.toFixed(1)} out of 5` : 'No ratings yet'}>
          <Ionicons name="star" size={28} color={GOLD} />
          {avg ? (
            <>
              <Text variant="title">{avg.avg.toFixed(1)}<Text variant="small" muted>/5</Text></Text>
              <Text variant="small" faint>{avg.count} {avg.count === 1 ? 'rating' : 'ratings'}</Text>
            </>
          ) : (
            <>
              <Text variant="title" faint>–</Text>
              <Text variant="small" faint>No ratings yet</Text>
            </>
          )}
        </View>

        <Tap
          onPress={() => openRate(placeId)} accessibilityRole="button"
          accessibilityLabel={mine ? `Your rating ${mine.rating} out of 5, tap to change` : 'Rate this place'}
          style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, minHeight: 88 }}
        >
          <CrossfadeIcon name={mine ? 'star' : 'star-outline'} size={28} color={mine ? c.accent : c.accent} />
          {mine ? (
            <>
              <Text variant="title" color={c.accent}>{mine.rating}<Text variant="small" color={c.accent}>/5</Text></Text>
              <Text variant="small" color={c.accent} style={{ fontWeight: '700' }}>Your rating</Text>
            </>
          ) : (
            <Text variant="bodyStrong" color={c.accent} style={{ marginTop: 6 }}>Rate this</Text>
          )}
        </Tap>

        <Animated.View ref={favRef} collapsable={false} style={[{ flex: 1 }, fav.style]}>
          <Tap
            onPress={fav.press} accessibilityRole="button" accessibilityState={{ selected: fav.on }}
            accessibilityLabel={fav.on ? 'Favorite, tap to remove' : 'Add to favorites'}
            style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, minHeight: 88 }}
          >
            <CrossfadeIcon name={fav.on ? 'heart' : 'heart-outline'} size={28} color={fav.on ? c.favorite : c.textMuted} />
            <Text variant="bodyStrong" color={fav.on ? c.favorite : c.text} style={{ marginTop: 6 }}>{fav.on ? 'Favorite' : 'Favorite'}</Text>
            <PulseRing trigger={fav.tick} color={c.favorite} radius={radius.md} />
          </Tap>
        </Animated.View>
      </View>
    </View>
  );
}
