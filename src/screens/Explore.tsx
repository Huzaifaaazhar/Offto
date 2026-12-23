import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/Icon';
import { space, useTheme } from '@/theme';
import { useApp } from '@/store';
import { useUI } from '@/store/ui';
import { searchPlaces, type Interpretation } from '@/lib/search';
import { discover } from '@/lib/discover';
import { KIND_BY_KEY } from '@/lib/kinds';
import { flagEmoji } from '@/lib/flags';
import { MapCanvas } from '@/components/MapCanvas';
import { SnapSheet } from '@/components/SnapSheet';
import { PlaceRow } from '@/components/PlaceCard';
import { FilterSheet, NO_FILTERS, filterCount, type Filters } from '@/components/FilterSheet';
import { Chip, EmptyState, Skeleton, Tap, Text } from '@/components/ui';
import { LocationGate } from '@/components/LocationGate';
import { useGeo } from '@/hooks/useGeo';
import { aroundRadiusKm, fmtRadius, nearestPlaces } from '@/lib/nearby';
import { pillHidden } from '@/lib/chrome';
import { useKeyboardHeight } from '@/hooks/useKeyboard';
import { CrossfadeIcon, Stagger, ease } from '@/components/motion';
import type { Place } from '@/data/types';

type Mode = 'all' | 'wishlist' | 'visited';

/**
 * The map page. Nothing of the map is drawn until location is allowed: until then this page is a single question
 * (see LocationGate). Once allowed it opens on the traveller's surroundings.
 */
export default function Explore() {
  const status = useGeo((s) => s.status);
  const manual = useGeo((s) => s.manual);
  // The map opens when location is allowed, or when a city or place was searched for instead.
  return status === 'granted' || manual ? <ExploreMap /> : <LocationGate />;
}

function ExploreMap() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const restBottom = insets.bottom + 12 + 64 + 10;
  const places = useApp((s) => s.places);
  const marks = useApp((s) => s.marks);
  const upsertPlace = useApp((s) => s.upsertPlace);
  const intent = useUI((s) => s.exploreIntent);
  const setIntent = useUI((s) => s.setExploreIntent);

  const [mode, setMode] = useState<Mode>('all');
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [filterOpen, setFilterOpen] = useState(false);
  const [snap, setSnap] = useState(1);
  const [selected, setSelected] = useState<string | null>(null);
  const [h, setH] = useState(0);
  const [live, setLive] = useState<Place[]>([]);
  const [liveBusy, setLiveBusy] = useState(false);
  const [recenter, setRecenter] = useState(0);
  const phonePos = useGeo((s) => s.pos);
  const manual = useGeo((s) => s.manual);
  const setManual = useGeo((s) => s.setManual);
  const geoStatus = useGeo((s) => s.status);
  // A searched city wins over where the phone is: the traveller asked to look there.
  const geoPos = manual ?? phonePos;
  const located = !!geoPos && (!!manual || geoStatus === 'granted');
  const setCitySearch = useUI((s) => s.setCitySearch);
  const here = manual ? manual.name : 'you';

  // Feed chips ("Scotland", "Castles") land here with an intent; apply it once.
  useEffect(() => {
    if (!intent) return;
    setFilters({ iso: intent.iso ?? [], region: intent.region, kinds: intent.kinds ?? [] });
    setQuery(intent.query ?? '');
    setMode('all');
    setSnap(2);
    setIntent(null);
  }, [intent, setIntent]);

  // "Find a place" in the + menu lands here and puts the cursor in the bottom search.
  const searchFocus = useUI((s) => s.searchFocus);
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  useEffect(() => {
    if (!searchFocus) return;
    const t = setTimeout(() => inputRef.current?.focus(), 380);
    return () => clearTimeout(t);
  }, [searchFocus]);

  // Search lives at the bottom, in thumb reach. Focusing it hides the pill and docks the bar above the keyboard.
  const focusP = useSharedValue(0);
  const kb = useKeyboardHeight();
  const barStyle = useAnimatedStyle(() => ({ bottom: interpolate(focusP.value, [0, 1], [restBottom, insets.bottom + 10]) + kb.value * focusP.value - (kb.value > 0 ? insets.bottom * focusP.value : 0) }));
  const [focused, setFocused] = useState(false);
  const onFocus = () => { setFocused(true); focusP.value = withTiming(1, { duration: 240, easing: ease }); pillHidden.value = withTiming(1, { duration: 200 }); setSnap(2); };
  const onBlur = () => { setFocused(false); focusP.value = withTiming(0, { duration: 220, easing: ease }); pillHidden.value = withTiming(0, { duration: 240 }); if (!query.trim()) setSnap((v) => (v === 2 ? 1 : v)); };
  useEffect(() => () => { pillHidden.value = 0; }, []);

  const all = useMemo(() => Object.values(places), [places]);
  const base = useMemo(() => (mode === 'all' ? all : all.filter((p) => marks[p.id]?.[mode])), [all, marks, mode]);
  // With no search and no filters the map shows the hand-picked places and anything you saved. Thousands of worldwide places
  // would bury them and slow the map; they appear as soon as you search or filter.
  const browse = useMemo(() => base.filter((p) => p.pool !== 'world' || marks[p.id]?.wishlist || marks[p.id]?.visited), [base, marks]);

  const isDefault = !query.trim() && filterCount(filters) === 0;
  // Once location is allowed, the map holds every place so zooming out finds more. Before that, only the hand-picked ones.
  const compute = (f: Filters) => {
    const active = filterCount(f) > 0;
    if (!query.trim() && !active) return { results: located ? base : browse, interpreted: { kinds: [], where: [], free: '' } as Interpretation };
    if (!query.trim()) {
      // filters only: run the engine with an empty query so the same matching applies
      return searchPlaces('', base, { iso: f.iso, region: f.region, kinds: f.kinds });
    }
    return searchPlaces(query, base, { iso: f.iso, region: f.region, kinds: f.kinds });
  };
  const { results: local, interpreted } = useMemo(() => compute(filters), [base, browse, query, filters, located]); // eslint-disable-line react-hooks/exhaustive-deps

  // The list shows what is nearest; the map holds everything, and zooming out reveals it.
  const aroundKm = useMemo(() => (located ? aroundRadiusKm(base, geoPos!) : 0), [located, base, geoPos]);
  const nearList = useMemo(() => (located && isDefault ? nearestPlaces(local, geoPos!, 60) : null), [located, isDefault, local, geoPos]);
  const kmById = useMemo(() => (nearList ? Object.fromEntries(nearList.map((x) => [x.place.id, x.km])) : null), [nearList]);

  // Reach past the catalog once typing settles: Google when a key is set, OpenStreetMap otherwise.
  const seq = useRef(0);
  useEffect(() => {
    setLive([]);
    const text = query.trim();
    if (mode !== 'all' || text.length < 3) { setLiveBusy(false); return; }
    const mine = ++seq.current;
    const ctl = new AbortController();
    setLiveBusy(true);
    const t = setTimeout(() => {
      discover(text, all, ctl.signal)
        .then((r) => { if (seq.current === mine) setLive(r); })
        .catch(() => {})
        .finally(() => { if (seq.current === mine) setLiveBusy(false); });
    }, 650);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [query, mode, all]);

  const shownLocal = useMemo(() => {
    const list = nearList ? nearList.map((x) => x.place) : local;
    return selected ? [...list.filter((p) => p.id === selected), ...list.filter((p) => p.id !== selected)] : list;
  }, [local, nearList, selected]);
  const mapPlaces = useMemo(() => [...local, ...live], [local, live]);
  const stateOf = (id: string) => (marks[id]?.visited ? 'visited' : marks[id]?.wishlist ? 'wishlist' : 'none');
  const heights = h ? [restBottom + 52 + 74, Math.round(h * 0.5), Math.round(h * 0.86)] : [restBottom + 126, 300, 500];
  const nFilters = filterCount(filters);

  const chips: { key: string; label: string; onRemove: () => void }[] = [
    ...filters.iso.map((iso) => ({ key: `iso-${iso}`, label: `${flagEmoji(iso)} ${all.find((p) => p.iso === iso)?.country ?? iso}`, onRemove: () => setFilters((f) => ({ ...f, iso: f.iso.filter((x) => x !== iso), region: undefined })) })),
    ...(filters.region ? [{ key: 'region', label: filters.region, onRemove: () => setFilters((f) => ({ ...f, region: undefined })) }] : []),
    ...filters.kinds.map((k) => ({ key: `k-${k}`, label: KIND_BY_KEY[k]?.label ?? k, onRemove: () => setFilters((f) => ({ ...f, kinds: f.kinds.filter((x) => x !== k) })) })),
  ];

  // A boolean, not the length: a number 0 inside JSX is drawn as a stray "0".
  const understood = !!query.trim() && interpreted.kinds.length + interpreted.where.length > 0;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }} onLayout={(e) => setH(e.nativeEvent.layout.height)}>
      <MapCanvas
        places={mapPlaces}
        stateOf={stateOf}
        selectedId={selected}
        bottomInset={heights[1]}
        onPressPlace={(id) => { setSelected(id); setSnap(1); }}
        home={located ? { lat: geoPos!.lat, lng: geoPos!.lng, radiusKm: aroundKm } : null}
        fitHome={isDefault}
        recenterKey={recenter}
      />
      {/* Few controls on the map (Hick's law): the menu and the three lists. Search and Filters live at the bottom, in thumb reach. */}
      <View style={{ position: 'absolute', top: insets.top + space.sm, left: space.md, right: space.lg, flexDirection: 'row', gap: space.sm, alignItems: 'center' }}>
        <Tap onPress={() => setCitySearch(true)} accessibilityRole="button" accessibilityLabel="Search a city or place"
          style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth, borderColor: c.border }}>
          <Icon name="search" size={22} color={c.text} />
        </Tap>
        <Chip label="All" active={mode === 'all'} onPress={() => setMode('all')} />
        <Chip label="Wishlist" icon="bookmark" active={mode === 'wishlist'} onPress={() => setMode('wishlist')} />
        <Chip label="Visited" icon="checkmark-circle" active={mode === 'visited'} onPress={() => setMode('visited')} tint={c.visited} />
      </View>

      {h > 0 && (
        <SnapSheet
          heights={heights} index={snap} onIndexChange={setSnap} containerHeight={h}
          header={
            <View style={{ gap: space.sm }}>
              <Text variant="note" faint style={{ fontSize: 22, lineHeight: 25 }}>
                {nearList
                  ? `around ${here}, about ${fmtRadius(aroundKm)}. zoom out for more`
                  : `${shownLocal.length} ${shownLocal.length === 1 ? 'place' : 'places'}${mode !== 'all' ? `, ${mode}` : ''}`}
              </Text>
              {(chips.length > 0 || understood) && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm, alignItems: 'center' }} keyboardShouldPersistTaps="handled">
                  {understood ? (
                    <Text variant="tiny" faint>Showing</Text>
                  ) : null}
                  {interpreted.kinds.map((k) => (
                    <View key={`q-${k}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: c.accentSoft, paddingHorizontal: 12, height: 32, borderRadius: 16 }}>
                      <Icon name={KIND_BY_KEY[k]?.icon ?? 'location-outline'} size={14} color={c.accentInk} />
                      <Text variant="small" color={c.accentInk} style={{ fontWeight: '700' }}>{KIND_BY_KEY[k]?.label ?? k}</Text>
                    </View>
                  ))}
                  {interpreted.where.map((w) => (
                    <View key={`w-${w}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: c.visitedSoft, paddingHorizontal: 12, height: 32, borderRadius: 16 }}>
                      <Icon name="location" size={14} color={c.visited} />
                      <Text variant="small" color={c.visited} style={{ fontWeight: '700' }}>{w}</Text>
                    </View>
                  ))}
                  {chips.map((x) => (
                    <Tap key={x.key} onPress={x.onRemove} accessibilityLabel={`Remove filter ${x.label}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: c.surfaceAlt, paddingHorizontal: 12, height: 32, borderRadius: 16 }}>
                      <Text variant="small" style={{ fontWeight: '600' }}>{x.label}</Text>
                      <Icon name="close" size={14} color={c.textMuted} />
                    </Tap>
                  ))}
                </ScrollView>
              )}
            </View>
          }
        >
          <FlatList
            data={shownLocal}
            keyExtractor={(p) => p.id}
            renderItem={({ item, index }) => <Stagger i={index < 8 ? index : 0}><PlaceRow place={item} distanceKm={kmById?.[item.id]} /></Stagger>}
            contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: 260, gap: space.sm }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            bounces
            ListEmptyComponent={
              liveBusy || live.length > 0 ? undefined : (
                <EmptyState
                  scene="nearby" tab={1}
                  icon="compass-outline"
                  title={mode === 'all' ? 'No place fits those filters' : `No ${mode} places yet`}
                  body={mode === 'all' ? 'Try fewer filters, or a different spelling.' : 'Tap the bookmark on a place to add it.'}
                />
              )
            }
            ListFooterComponent={
              mode === 'all' && query.trim().length >= 3 ? (
                <View style={{ gap: space.sm, marginTop: space.lg }}>
                  <Text variant="tiny" faint>From the map</Text>
                  {live.map((p) => <PlaceRow key={p.id} place={p} beforeOpen={() => upsertPlace(p)} />)}
                  {liveBusy && <><Skeleton style={{ height: 88 }} /><Skeleton style={{ height: 88 }} /></>}
                  {!liveBusy && live.length === 0 && (
                    <Text variant="small" faint>Nothing more found on the map for “{query.trim()}”.</Text>
                  )}
                </View>
              ) : undefined
            }
          />
        </SnapSheet>
      )}

      <Animated.View style={[{ position: 'absolute', left: space.lg, right: space.lg, height: 52, flexDirection: 'row', gap: space.sm }, barStyle]}>
        <View
          style={{
            flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: space.lg, paddingRight: 8,
            backgroundColor: c.surface, borderRadius: 26, borderWidth: StyleSheet.hairlineWidth, borderColor: c.border,
            shadowColor: '#000', shadowOpacity: 0.16, shadowRadius: 18, shadowOffset: { width: 0, height: 6 }, elevation: 6,
          }}
        >
          <Tap onPress={() => (focused ? inputRef.current?.blur() : inputRef.current?.focus())} accessibilityLabel={focused ? 'Close search' : 'Search'} minSize={false} style={{ width: 28, height: 40, alignItems: 'center', justifyContent: 'center' }}>
            <CrossfadeIcon name={focused ? 'chevron-down' : 'search'} size={20} color={c.textMuted} />
          </Tap>
          <TextInput
            ref={inputRef}
            value={query}
            onChangeText={(t) => { setQuery(t); if (t && snap === 0) setSnap(1); }}
            onFocus={onFocus}
            onBlur={onBlur}
            placeholder="Castles in Scotland, lakes in Skardu…"
            placeholderTextColor={c.textFaint}
            autoCorrect={false}
            returnKeyType="search"
            style={[{ flex: 1, height: 52, color: c.text, fontSize: 15, fontFamily: 'PatrickHand_400Regular' }, ({ outlineStyle: 'none' } as any)]}
            accessibilityLabel="Search places"
          />
          {query ? (
            <Tap onPress={() => setQuery('')} accessibilityLabel="Clear search" style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="close-circle" size={20} color={c.textFaint} />
            </Tap>
          ) : null}
        </View>
        <Tap
          onPress={() => setFilterOpen(true)} accessibilityLabel={nFilters ? `Filters, ${nFilters} on` : 'Filters'}
          style={{ width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: nFilters ? c.accent : c.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: c.border }}
        >
          <Icon name="options-outline" size={22} color={nFilters ? c.onAccent : c.text} />
          {nFilters > 0 && (
            <View style={{ position: 'absolute', top: 6, right: 6, minWidth: 16, height: 16, borderRadius: 8, backgroundColor: c.text, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }}>
              <Text variant="tiny" color={c.bg} style={{ fontSize: 9, lineHeight: 12 }}>{nFilters}</Text>
            </View>
          )}
        </Tap>
      </Animated.View>

      {located && (
        <Tap onPress={() => { setManual(null); setRecenter((n) => n + 1); setSelected(null); }} accessibilityLabel={manual ? 'Back to my location' : 'Centre on my location'}
          style={{ position: 'absolute', right: space.lg, top: insets.top + space.sm + 58, width: 46, height: 46, borderRadius: 23, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth, borderColor: c.border }}>
          <Icon name="locate" size={22} color={c.visited} />
        </Tap>
      )}

      <FilterSheet
        open={filterOpen} onClose={() => setFilterOpen(false)} all={all} value={filters} onChange={setFilters}
        countFor={(f) => compute(f).results.length}
      />
    </View>
  );
}
