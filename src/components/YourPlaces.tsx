import React, { useMemo } from 'react';
import { RollNumber } from '@/components/micro';
import { displayName } from '@/lib/names';
import { Linking, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { innerRadius, radius, space, useTheme } from '@/theme';
import { useApp } from '@/store';
import { useUI } from '@/store/ui';
import { PlaceRow } from '@/components/PlaceCard';
import { Button, Card, EmptyState, IconButton, Segmented, Text } from '@/components/ui';
import { PopNumber, Stagger } from '@/components/motion';
import { timeAgo } from '@/lib/format';

export type YourTab = 'wishlist' | 'visited' | 'reels';
export type Tab = YourTab;
const PLATFORM = { instagram: 'logo-instagram', tiktok: 'logo-tiktok', youtube: 'logo-youtube', other: 'link' } as const;

/** What you keep: the three numbers, then your wishlist, your visited places and your saved reels. Lives on Home. */
export function YourPlaces({ tab, onTab }: { tab: Tab; onTab: (t: Tab) => void }) {
  const { c } = useTheme();
  const places = useApp((s) => s.places);
  const marks = useApp((s) => s.marks);
  const saves = useApp((s) => s.saves);
  const removeSave = useApp((s) => s.removeSave);
  const openSave = useUI((s) => s.openSave);

  const byRecent = (k: 'wishlist' | 'visited') =>
    Object.values(places).filter((p) => marks[p.id]?.[k]).sort((a, b) => (marks[b.id]?.updatedAt ?? 0) - (marks[a.id]?.updatedAt ?? 0));
  const wishlist = useMemo(() => byRecent('wishlist'), [places, marks]); // eslint-disable-line react-hooks/exhaustive-deps
  const visited = useMemo(() => byRecent('visited'), [places, marks]); // eslint-disable-line react-hooks/exhaustive-deps
  const countries = new Set(visited.map((p) => p.iso ?? p.country).filter(Boolean)).size;

  return (
    <>
      <View style={{ paddingHorizontal: space.lg, gap: space.lg }}>
        <View style={{ flexDirection: 'row' }}>
          {[
            // Von Restorff: of the three numbers only the one that is the point of the passport (places you have
            // actually been) is coloured, so the eye lands on it first; the other two are plain ink.
            { n: visited.length, l: 'Visited', col: c.visited },
            { n: countries, l: 'Countries', col: c.text },
            { n: wishlist.length, l: 'Wishlist', col: c.text },
          ].map((s, i) => (
            <View key={s.l} style={{ flex: 1, paddingVertical: space.lg, alignItems: 'center', borderTopWidth: 0 }}>
              <PopNumber value={s.n}><RollNumber text={String(s.n)} variant="display" color={s.col} style={{ fontSize: 54, lineHeight: 56 }} lineHeight={56} /></PopNumber>
              <Text variant="tiny" faint>{s.l}</Text>
            </View>
          ))}
        </View>

        <Segmented
          value={tab} onChange={onTab}
          options={[
            { value: 'wishlist', label: 'Wishlist', count: wishlist.length },
            { value: 'visited', label: 'Visited', count: visited.length },
            { value: 'reels', label: 'Reels', count: saves.length },
          ]}
        />

        {tab !== 'reels' && (
          <View style={{ gap: space.sm }}>
            {(tab === 'wishlist' ? wishlist : visited).map((p, i) => <Stagger key={`${tab}-${p.id}`} i={i}><PlaceRow place={p} /></Stagger>)}
            {(tab === 'wishlist' ? wishlist : visited).length === 0 && (
              <Card>
                <EmptyState
                  scene="pin" tab={0}
                  icon={tab === 'wishlist' ? 'bookmark-outline' : 'checkmark-circle-outline'}
                  title={tab === 'wishlist' ? 'Nothing on your wishlist yet' : 'You have not marked a visit yet'}
                  body={tab === 'wishlist' ? 'Tap the bookmark on any place, or hit + to save one from a reel.' : 'Mark places as visited and they show up here, with your country count.'}
                  action={tab === 'wishlist' ? 'Save a place' : undefined} onAction={() => openSave()}
                />
              </Card>
            )}
          </View>
        )}

        {tab === 'reels' && (
          <View style={{ gap: space.sm }}>
            {saves.map((r) => {
              const p = r.placeId ? places[r.placeId] : undefined;
              return (
                <Card key={r.id} style={{ padding: space.md, gap: space.sm }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                    <View style={{ width: 44, height: 44, borderRadius: innerRadius(radius.lg, space.md), backgroundColor: c.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
                      <Icon name={PLATFORM[r.platform]} size={22} color={c.text} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text variant="bodyStrong" numberOfLines={2}>{p ? displayName(p) : 'No place linked'}</Text>
                      <Text variant="small" muted numberOfLines={1}>{r.url.replace(/^https?:\/\/(www\.)?/, '')}</Text>
                      <Text variant="tiny" faint>{timeAgo(r.createdAt)}</Text>
                    </View>
                    <IconButton name="open-outline" label="Open reel" onPress={() => Linking.openURL(r.url)} tone="filled" corner={innerRadius(radius.lg, space.md)} />
                  </View>
                  <View style={{ flexDirection: 'row', gap: space.sm }}>
                    {!p && <Button label="Link a place" size="md" icon="location" onPress={() => openSave(undefined, { url: r.url, caption: r.caption, linkId: r.id })} style={{ flex: 1 }} corner={innerRadius(radius.lg, space.md)} />}
                    <Button label="Remove" size="md" kind="soft" onPress={() => removeSave(r.id)} style={{ flex: p ? 1 : 0.6 }} corner={innerRadius(radius.lg, space.md)} />
                  </View>
                </Card>
              );
            })}
            {saves.length === 0 && (
              <Card>
                <EmptyState scene="reel" tab={0} icon="film-outline" title="No reels saved" body="Reels you save are kept here, tied to their place." action="Save a reel" onAction={() => openSave()} />
              </Card>
            )}
          </View>
        )}
      </View>
    </>
  );
}
