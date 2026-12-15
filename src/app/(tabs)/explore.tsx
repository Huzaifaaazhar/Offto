import React, { useMemo, useState } from 'react';
import { FlatList, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { space, useTheme } from '@/theme';
import { useApp } from '@/store';
import { searchLocal } from '@/lib/places';
import { MapCanvas } from '@/components/MapCanvas';
import { SnapSheet } from '@/components/SnapSheet';
import { PlaceRow } from '@/components/PlaceCard';
import { Chip, EmptyState, Input, Text } from '@/components/ui';
import type { Place } from '@/data/types';

type Filter = 'all' | 'wishlist' | 'visited';

export default function Explore() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const places = useApp((s) => s.places);
  const marks = useApp((s) => s.marks);
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [snap, setSnap] = useState(1);
  const [selected, setSelected] = useState<string | null>(null);
  const [h, setH] = useState(0);

  const list = useMemo(() => {
    let l: Place[] = Object.values(places);
    if (filter !== 'all') l = l.filter((p) => marks[p.id]?.[filter]);
    if (query.trim()) {
      const hit = new Set(searchLocal(query, l, 20).map((p) => p.id));
      l = l.filter((p) => hit.has(p.id));
    }
    return selected ? [...l.filter((p) => p.id === selected), ...l.filter((p) => p.id !== selected)] : l;
  }, [places, marks, filter, query, selected]);

  const stateOf = (id: string) => (marks[id]?.visited ? 'visited' : marks[id]?.wishlist ? 'wishlist' : 'none');
  const heights = h ? [150, Math.round(h * 0.5), Math.round(h * 0.86)] : [150, 300, 500];

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }} onLayout={(e) => setH(e.nativeEvent.layout.height)}>
      <MapCanvas
        places={list}
        stateOf={stateOf}
        selectedId={selected}
        bottomInset={heights[1]}
        onPressPlace={(id) => { setSelected(id); setSnap(1); }}
      />
      {/* Only three filters (Hick's law). */}
      <View style={{ position: 'absolute', top: insets.top + space.md, left: space.lg, right: space.lg, flexDirection: 'row', gap: space.sm }}>
        <Chip label="All" active={filter === 'all'} onPress={() => setFilter('all')} />
        <Chip label="Wishlist" icon="bookmark" active={filter === 'wishlist'} onPress={() => setFilter('wishlist')} />
        <Chip label="Visited" icon="checkmark-circle" active={filter === 'visited'} onPress={() => setFilter('visited')} tint={c.visited} />
      </View>
      {h > 0 && (
        <SnapSheet
          heights={heights} index={snap} onIndexChange={setSnap} containerHeight={h}
          header={
            <Input
              value={query} onChangeText={(t) => { setQuery(t); if (t && snap === 0) setSnap(1); }}
              placeholder="Search places, cities, countries" autoCorrect={false}
            />
          }
        >
          <FlatList
            data={list}
            keyExtractor={(p) => p.id}
            renderItem={({ item }) => <PlaceRow place={item} />}
            contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: 260, gap: space.sm }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            bounces
            ListEmptyComponent={
              <EmptyState icon="compass-outline" title={filter === 'all' ? 'No places match' : `Nothing in ${filter} yet`} body="Tap + to save a place from a reel or search." />
            }
            ListHeaderComponent={<Text variant="small" muted style={{ marginBottom: space.sm }}>{list.length} {list.length === 1 ? 'place' : 'places'}</Text>}
          />
        </SnapSheet>
      )}
    </View>
  );
}
