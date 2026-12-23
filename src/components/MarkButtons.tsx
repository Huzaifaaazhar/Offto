import React, { useRef } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { hit, radius, space, useTheme } from '@/theme';
import { useApp } from '@/store';
import { EMPTY_MARK, myReview, ratingOf } from '@/store/selectors';
import { useUI } from '@/store/ui';
import { success } from '@/lib/haptics';
import { Tap, Text } from './ui';
import { CrossfadeIcon, PulseRing, useBump, usePulse } from './motion';

type Kind = 'wishlist' | 'visited' | 'favorite';

/**
 * The tail of a successful mark. Origin awareness: wishlist and favourite fly from the exact button you pressed
 * to the tab that now holds them. Peak-end: marking a place visited throws the passport stamp.
 * Both run after the state is already saved, ignore touches, and never delay the next tap.
 */
function celebrate(
  kind: Kind, ref: React.RefObject<any>,
  ui: { flyFrom: (r: { x: number; y: number; width: number; height: number }, color: string, icon?: 'bookmark' | 'heart' | 'checkmark-circle', toTab?: number) => void; showStamp: (v: { name: string; iso?: string; country?: string; date: string }) => void },
  c: ReturnType<typeof useTheme>['c'], place: { name: string; iso?: string; country?: string },
) {
  if (kind === 'visited') {
    ui.showStamp({ name: place.name, iso: place.iso, country: place.country, date: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).toUpperCase() });
    return;
  }
  ref.current?.measureInWindow((x: number, y: number, width: number, height: number) => {
    if (width) ui.flyFrom({ x, y, width, height }, kind === 'favorite' ? c.favorite : c.accent, kind === 'favorite' ? 'heart' : 'bookmark', 0);
  });
}

/**
 * One tap, instant response. The icon crossfades with a blur, the button bumps once and a ring
 * pulses out of it to confirm success. State is already saved by the time the ring appears.
 */
export function MarkButton({
  placeId, kind, compact, name, corner,
}: { placeId: string; kind: Kind; compact?: boolean; name?: string; corner?: number }) {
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
    wishlist: { off: 'bookmark-outline', on: 'bookmark', label: 'Wishlist', tint: c.accentInk, soft: c.accentSoft, msg: ['Added to wishlist', 'Removed from wishlist'] },
    visited: { off: 'checkmark-circle-outline', on: 'checkmark-circle', label: 'Visited', tint: c.visited, soft: c.visitedSoft, msg: ['Marked as visited', 'Unmarked as visited'] },
    favorite: { off: 'heart-outline', on: 'heart', label: 'Favorite', tint: c.favorite, soft: c.favoriteSoft, msg: ['Added to favorites', 'Removed from favorites'] },
  }[kind] as { off: any; on: any; label: string; tint: string; soft: string; msg: [string, string] };

  const press = () => {
    const next = toggle(placeId);
    if (next) {
      fire(); bump(kind === 'favorite' ? 1.5 : 1, kind === 'favorite' ? 10 : 0); success();
      celebrate(kind, ref, { flyFrom, showStamp }, c, { name: place?.name ?? name ?? '', iso: place?.iso, country: place?.country });
    }
    toast(`${next ? cfg.msg[0] : cfg.msg[1]}${name ? `: ${name}` : ''}`);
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
          height: size, minWidth: size, borderRadius: corner ?? radius.pill, paddingHorizontal: compact ? 0 : space.lg,
          flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
          backgroundColor: on ? cfg.soft : c.surfaceAlt,
        }}
      >
        <View>
          <CrossfadeIcon name={on ? cfg.on : cfg.off} size={compact ? 22 : 24} color={on ? cfg.tint : c.textMuted} />
        </View>
        {!compact && <Text variant="bodyStrong" color={on ? cfg.tint : c.text}>{cfg.label}</Text>}
        <PulseRing trigger={tick} color={cfg.tint} radius={corner} />
      </Tap>
    </Animated.View>
  );
}

/* ------------------------- IMDb-style action block ------------------------ */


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
      celebrate(kind, ref, { flyFrom, showStamp }, c, { name: place?.name ?? name ?? '', iso: place?.iso, country: place?.country });
    }
    toast(`${next ? msg[0] : msg[1]}${name ? `: ${name}` : ''}`);
  };
  return { mark, on: mark[kind], press, tick, style };
}

/** One round action with its name underneath, the way a listing page lays out its quick actions. */
function ActionCircle({
  anim, circleRef, icon, label, on, onPress, a11y, tick, tint,
}: {
  anim?: any; circleRef?: React.RefObject<any>; icon: React.ComponentProps<typeof CrossfadeIcon>['name']; label: string; on: boolean;
  onPress: () => void; a11y: string; tick: number; tint?: string;
}) {
  const { c } = useTheme();
  const fill = tint ?? c.accent;
  return (
    <Animated.View ref={circleRef} collapsable={false} style={[{ flex: 1, alignItems: 'center' }, anim]}>
      <Tap onPress={onPress} accessibilityRole="button" accessibilityLabel={a11y} accessibilityState={{ selected: on }} style={{ alignItems: 'center', gap: 8, minWidth: hit.min }}>
        <View style={{ width: hit.primary, height: hit.primary, borderRadius: hit.primary / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? fill : c.surfaceAlt }}>
          <CrossfadeIcon name={icon} size={26} color={on ? c.onAccent : c.text} />
          <PulseRing trigger={tick} color={fill} radius={hit.primary / 2} />
        </View>
        <Text variant="small" style={{ fontWeight: on ? '700' : '500' }} numberOfLines={1}>{label}</Text>
      </Tap>
    </Animated.View>
  );
}

/**
 * The quick actions on a place page: four round buttons with their names under them, then one line of reading.
 *   ( bookmark )  ( tick )  ( star )  ( heart )
 *    Wishlist     Visited    Rate      Favorite
 *   ★ 4.6, 3 ratings
 * Rating a place also marks it visited, so the states never disagree.
 */
export function PlaceActions({ placeId, name }: { placeId: string; name?: string }) {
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
    <View style={{ gap: space.md }}>
      <View style={{ flexDirection: 'row' }}>
        <ActionCircle
          circleRef={wishRef} anim={wish.style} icon={wish.on ? 'bookmark' : 'bookmark-outline'} label={wish.on ? 'Saved' : 'Wishlist'} on={wish.on} tick={wish.tick}
          onPress={wish.press} a11y={wish.on ? 'On your wishlist, tap to remove' : 'Add to wishlist'}
        />
        <ActionCircle
          circleRef={seenRef} anim={seen.style} icon={seen.on ? 'checkmark' : 'eye-outline'} label={seen.on ? 'Visited' : 'Mark visited'} on={seen.on} tick={seen.tick}
          onPress={seen.press} a11y={seen.on ? 'Visited, tap to undo' : 'Mark as visited'}
        />
        <ActionCircle
          icon={mine ? 'star' : 'star-outline'} label={mine ? `${mine.rating} of 5` : 'Rate'} on={!!mine} tick={0}
          onPress={() => openRate(placeId)} a11y={mine ? `Your rating ${mine.rating} out of 5, tap to change` : 'Rate this place'}
        />
        <ActionCircle
          circleRef={favRef} anim={fav.style} icon={fav.on ? 'heart' : 'heart-outline'} label={fav.on ? 'Favorite' : 'Favorite'} on={fav.on} tick={fav.tick}
          onPress={fav.press} a11y={fav.on ? 'Favorite, tap to remove' : 'Add to favorites'}
        />
      </View>
      {/* Nothing to say, nothing shown: the rating line only appears once there is a rating or a visit. */}
      {(avg || visitedOn) && (
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }} accessible accessibilityLabel={avg ? `Traveller rating ${avg.avg.toFixed(1)} out of 5` : `You went on ${visitedOn}`}>
          {avg ? (
            <>
              <Text variant="heading">{`★ ${avg.avg.toFixed(1)}`}</Text>
              <Text variant="small" muted>{`${avg.count} ${avg.count === 1 ? 'rating' : 'ratings'}`}</Text>
            </>
          ) : null}
          {visitedOn ? <Text variant="small" muted>{avg ? `, you went on ${visitedOn}` : `You went on ${visitedOn}`}</Text> : null}
        </View>
      )}
    </View>
  );
}
