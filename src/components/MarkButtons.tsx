import React from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { hit, radius, space, useTheme } from '@/theme';
import { useApp } from '@/store';
import { EMPTY_MARK } from '@/store/selectors';
import { useUI } from '@/store/ui';
import { success } from '@/lib/haptics';
import { Tap, Text } from './ui';
import { CrossfadeIcon, PulseRing, useBump, usePulse } from './motion';

type Kind = 'wishlist' | 'visited' | 'favorite';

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
  const on = mark[kind];

  const cfg = {
    wishlist: { off: 'bookmark-outline', on: 'bookmark', label: 'Wishlist', tint: c.accent, soft: c.accentSoft, msg: ['Added to wishlist', 'Removed from wishlist'] },
    visited: { off: 'checkmark-circle-outline', on: 'checkmark-circle', label: 'Visited', tint: c.visited, soft: c.visitedSoft, msg: ['Marked as visited', 'Unmarked as visited'] },
    favorite: { off: 'heart-outline', on: 'heart', label: 'Favorite', tint: c.favorite, soft: c.favoriteSoft, msg: ['Added to favorites', 'Removed from favorites'] },
  }[kind] as { off: any; on: any; label: string; tint: string; soft: string; msg: [string, string] };

  const press = () => {
    const next = toggle(placeId);
    if (next) { fire(); bump(); success(); }
    toast(`${next ? cfg.msg[0] : cfg.msg[1]}${name ? ` · ${name}` : ''}`);
  };

  const size = compact ? hit.min : hit.primary;
  return (
    <Animated.View style={style}>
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

/** Full-size trio used on the place page: the three states of the "IMDb" layer. */
export function MarkBar({ placeId, name }: { placeId: string; name?: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: space.sm }}>
      <View style={{ flex: 1.15 }}><FillWidth><MarkButton placeId={placeId} kind="wishlist" name={name} /></FillWidth></View>
      <View style={{ flex: 1 }}><FillWidth><MarkButton placeId={placeId} kind="visited" name={name} /></FillWidth></View>
      <MarkButton placeId={placeId} kind="favorite" compact name={name} />
    </View>
  );
}

const FillWidth = ({ children }: { children: React.ReactNode }) => <View style={{ alignSelf: 'stretch' }}>{children}</View>;
