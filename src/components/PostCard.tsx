import React from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import type { Post } from '@/data/types';
import { radius, space, useTheme } from '@/theme';
import { useApp } from '@/store';
import { monthRanges } from './PlacePreview';
import { Card, Tap, Text } from './ui';
import { CrossfadeIcon, PulseRing, useBump, usePulse } from './motion';
import Animated from 'react-native-reanimated';
import { success } from '@/lib/haptics';
import { warmPalette } from '@/lib/palettes';
import { timeAgo } from '@/lib/format';
import { whereLine } from '@/lib/flags';
import { Stars } from './forms';

const META = {
  tip: { label: 'Tip', icon: 'bulb' },
  timing: { label: 'Timing', icon: 'time' },
  best_time: { label: 'Best time', icon: 'calendar' },
  review: { label: 'Review', icon: 'star' },
} as const;

export function PostCard({ post, showPlace = true }: { post: Post; showPlace?: boolean }) {
  const { c } = useTheme();
  const place = useApp((s) => s.places[post.placeId]);
  const toggleLike = useApp((s) => s.toggleLike);
  const removePost = useApp((s) => s.removePost);
  const { tick, fire } = usePulse();
  const { style, bump } = useBump();
  const meta = META[post.type];

  return (
    <Card style={{ padding: space.lg, gap: space.sm }}>
      {showPlace && place && (
        <Tap onPress={() => { warmPalette(place.photoUrl); router.push({ pathname: '/place/[id]', params: { id: place.id } }); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Ionicons name="location" size={14} color={c.accent} />
          <Text variant="small" color={c.accent} style={{ fontWeight: '700' }} numberOfLines={1}>{place.name} · {whereLine(place)}</Text>
        </Tap>
      )}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: c.surfaceAlt, paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill }}>
          <Ionicons name={meta.icon as any} size={11} color={c.textMuted} />
          <Text variant="tiny" muted>{meta.label.toUpperCase()}</Text>
        </View>
        {post.type === 'review' && post.rating ? <Stars value={post.rating} size={14} /> : null}
        <Text variant="small" faint>{post.author} · {timeAgo(post.createdAt)}</Text>
      </View>
      {post.type === 'best_time' && post.months?.length ? (
        <Text variant="heading">{monthRanges(post.months.map((m) => m - 1))}</Text>
      ) : null}
      {post.body ? <Text variant="body">{post.body}</Text> : post.type === 'review' ? <Text variant="small" faint>Rated without a comment</Text> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Animated.View style={style}>
          <Tap
            onPress={() => { toggleLike(post.id); if (!post.likedByMe) { fire(); bump(); success(); } }}
            accessibilityLabel={post.likedByMe ? 'Unlike' : 'Like'}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingRight: 12 }}
          >
            <View>
              <CrossfadeIcon name={post.likedByMe ? 'heart' : 'heart-outline'} size={22} color={post.likedByMe ? c.favorite : c.textMuted} />
              <PulseRing trigger={tick} color={c.favorite} />
            </View>
            <Text variant="small" muted>{post.likes}</Text>
          </Tap>
        </Animated.View>
        {post.mine && (
          <Tap onPress={() => removePost(post.id)} accessibilityLabel="Delete post" style={{ minHeight: 44, justifyContent: 'center' }}>
            <Text variant="small" faint>Delete</Text>
          </Tap>
        )}
      </View>
    </Card>
  );
}
