import { whereLine } from '@/lib/flags';
import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { hit, innerRadius, radius, space, useTheme } from '@/theme';
import { useApp } from '@/store';
import { useUI, type Rect } from '@/store/ui';
import type { Place } from '@/data/types';
import { hasGoogle, searchGoogle, searchLocal, suggestFromCaption } from '@/lib/places';
import { looksLikeLink, platformFromUrl } from '@/lib/format';
import { success } from '@/lib/haptics';
import { ExpandPanel } from './ExpandPanel';
import { Button, Chip, IconButton, Input, Skeleton, Tap, Text } from './ui';
import { PlaceArt } from './PlaceArt';
import { PulseRing, usePulse } from './motion';

const PLATFORM_ICON = { instagram: 'logo-instagram', tiktok: 'logo-tiktok', youtube: 'logo-youtube', other: 'link' } as const;

/**
 * The "+" in the tab bar grows into this panel (same element, same place on screen).
 * Two things only: a link (optional) and a place (required). Everything else has a default.
 */
export function SaveSheetHost() {
  const save = useUI((s) => s.save);
  const closeSave = useUI((s) => s.closeSave);
  const { c } = useTheme();
  const win = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [last, setLast] = useState<Rect>({ x: win.width / 2 - 28, y: win.height - 90, width: 56, height: 56 });
  useEffect(() => { if (save.origin) setLast(save.origin); }, [save.origin]);

  const target: Rect = { x: 10, y: insets.top + 8, width: win.width - 20, height: Math.min(win.height - insets.top - 24, 640) };
  return (
    <ExpandPanel open={save.open} origin={last} originRadius={28} target={target} onRequestClose={closeSave} onClosed={() => {}} bg={c.surface}>
      <SaveForm width={target.width} height={target.height} />
    </ExpandPanel>
  );
}

function SaveForm({ width, height }: { width: number; height: number }) {
  const { c } = useTheme();
  const places = useApp((s) => s.places);
  const upsertPlace = useApp((s) => s.upsertPlace);
  const addSave = useApp((s) => s.addSave);
  const linkSave = useApp((s) => s.linkSave);
  const toggleWishlist = useApp((s) => s.toggleWishlist);
  const toggleVisited = useApp((s) => s.toggleVisited);
  const seed = useUI((s) => s.save);
  const closeSave = useUI((s) => s.closeSave);
  const toast = useUI((s) => s.showToast);

  const [url, setUrl] = useState(seed.url ?? '');
  const [caption, setCaption] = useState(seed.caption ?? '');
  const [showCaption, setShowCaption] = useState(!!seed.caption);
  const [query, setQuery] = useState('');
  const [remote, setRemote] = useState<Place[]>([]);
  const [loading, setLoading] = useState(false);
  const [picked, setPicked] = useState<Place | null>(null);
  const [as, setAs] = useState<'wishlist' | 'visited'>('wishlist');
  const { tick, fire } = usePulse();

  const all = useMemo(() => Object.values(places), [places]);
  const local = useMemo(() => (query ? searchLocal(query, all) : suggestFromCaption(caption, all)), [query, caption, all]);

  // Local results show instantly; Google results stream in after (Doherty threshold).
  useEffect(() => {
    if (!hasGoogle || query.trim().length < 2) { setRemote([]); return; }
    const ctl = new AbortController();
    setLoading(true);
    const t = setTimeout(() => {
      searchGoogle(query, ctl.signal).then(setRemote).catch(() => {}).finally(() => setLoading(false));
    }, 250);
    return () => { clearTimeout(t); ctl.abort(); setLoading(false); };
  }, [query]);

  const results = useMemo(() => {
    const ids = new Set(local.map((p) => p.id));
    return [...local, ...remote.filter((p) => !ids.has(p.id))].slice(0, 6);
  }, [local, remote]);

  const paste = async () => {
    try {
      const text = (await Clipboard.getStringAsync()).trim();
      if (text) setUrl(text);
    } catch { /* clipboard permission denied: the field is still editable */ }
  };

  const canSave = !!picked;
  const doSave = () => {
    if (!picked) return;
    upsertPlace(picked);
    if (seed.linkId) linkSave(seed.linkId, picked.id);
    else if (looksLikeLink(url)) addSave({ url, caption: caption || undefined, placeId: picked.id });
    if (as === 'wishlist') toggleWishlist(picked.id); else toggleVisited(picked.id);
    fire(); success();
    toast(`Saved to ${as === 'wishlist' ? 'wishlist' : 'visited'}: ${picked.name}`);
    setTimeout(closeSave, 260); // let the pulse land before the panel closes
  };

  const platform = looksLikeLink(url) ? platformFromUrl(url) : null;

  return (
    <View style={{ width, height, backgroundColor: c.surface }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: space.xl, paddingRight: space.sm, paddingTop: space.md, minHeight: 64 }}>
        <View>
          <Text variant="title">Save a place</Text>
          <Text variant="small" muted>Link is optional. Pick the place.</Text>
        </View>
        <IconButton name="close" label="Close" tone="filled" onPress={closeSave} />
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: space.xl, paddingTop: space.md, gap: space.lg }} showsVerticalScrollIndicator={false}>
        <View style={{ gap: space.sm }}>
          <Text variant="tiny" faint>Reel or video link</Text>
          <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center' }}>
            <View style={{ flex: 1, justifyContent: 'center' }}>
              <Input
                value={url} onChangeText={setUrl} placeholder="Paste an Instagram, TikTok or YouTube link"
                autoCapitalize="none" autoCorrect={false} keyboardType="url" style={{ paddingRight: 44 }}
              />
              {platform && (
                <View style={{ position: 'absolute', right: 14 }}>
                  <Ionicons name={PLATFORM_ICON[platform]} size={20} color={c.accentInk} />
                </View>
              )}
            </View>
            <Button label="Paste" kind="soft" size="md" onPress={paste} />
          </View>
          {showCaption ? (
            <Input value={caption} onChangeText={setCaption} placeholder="Paste the caption: we'll suggest places" multiline style={{ minHeight: 76, paddingTop: 12, textAlignVertical: 'top' }} />
          ) : (
            <Tap onPress={() => setShowCaption(true)} style={{ minHeight: hit.min, justifyContent: 'center' }}>
              <Text variant="small" color={c.accentInk} style={{ fontWeight: '700' }}>+ Paste caption to get suggestions</Text>
            </Tap>
          )}
        </View>

        <View style={{ gap: space.sm }}>
          <Text variant="tiny" faint>Which place?</Text>
          <Input
            value={query} onChangeText={(t) => { setQuery(t); setPicked(null); }}
            placeholder={hasGoogle ? 'Search any place on Google' : 'Search places in Offto'} autoCorrect={false}
          />
          {!query && results.length > 0 && <Text variant="small" muted>{results.length === 1 ? 'The caption mentions this place' : 'The caption mentions these places'}</Text>}
          {!query && results.length === 0 && caption.trim().length > 2 && (
            <Text variant="small" muted>No place in the caption matched. Search for it above, or pick it from the map later.</Text>
          )}
          <View style={{ gap: space.sm }}>
            {results.map((p) => (
              <Tap
                key={p.id} onPress={() => { setPicked(p); setQuery(p.name); }}
                style={{
                  flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.sm, borderRadius: radius.md,
                  backgroundColor: picked?.id === p.id ? c.accentSoft : c.surfaceAlt,
                  borderWidth: picked?.id === p.id ? 1.5 : 0, borderColor: c.accentInk,
                }}
              >
                <PlaceArt place={p} style={{ width: 48, height: 48, borderRadius: innerRadius(radius.md, space.sm) }} iconSize={20} />
                <View style={{ flex: 1 }}>
                  <Text variant="bodyStrong" numberOfLines={1}>{p.name}</Text>
                  <Text variant="small" muted numberOfLines={1}>{whereLine(p)}</Text>
                </View>
                {picked?.id === p.id && <Ionicons name="checkmark-circle" size={22} color={c.accentInk} />}
              </Tap>
            ))}
            {loading && results.length < 3 && <Skeleton style={{ height: 64 }} />}
            {query.trim().length > 1 && !loading && results.length === 0 && (
              <Text variant="small" muted>
                {hasGoogle ? 'No matches. Try a more specific name.' : 'Not in Offto yet. Import your places (docs/PLACES.md) or add a Google Places key to search everywhere.'}
              </Text>
            )}
          </View>
        </View>

        <View style={{ gap: space.sm }}>
          <Text variant="tiny" faint>Save as</Text>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Chip label="Wishlist" icon="bookmark" active={as === 'wishlist'} onPress={() => setAs('wishlist')} />
            <Chip label="Visited" icon="checkmark-circle" active={as === 'visited'} onPress={() => setAs('visited')} tint={c.visited} />
          </View>
        </View>
      </ScrollView>

      <View style={{ padding: space.lg, paddingTop: space.sm }}>
        <View>
          <Button label={picked ? `Save ${picked.name}` : 'Pick a place to save'} icon="bookmark" disabled={!canSave} onPress={doSave} full />
          <PulseRing trigger={tick} color={c.accent} radius={radius.pill} />
        </View>
      </View>
    </View>
  );
}
