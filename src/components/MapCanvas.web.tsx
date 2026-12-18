import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { Text, Tap } from './ui';
import { useTheme } from '@/theme';
import type { MapCanvasProps } from './mapTypes';
import { LinearGradient } from 'expo-linear-gradient';
import { boundsOf, clusterByGrid, mergeClose } from '@/lib/cluster';

const CELL_PX = 52; // pins closer than this (on screen) are merged into one numbered bubble

/**
 * Web preview map: react-native-maps is native-only, so on web we plot pins on a plain
 * equirectangular canvas. Nearby pins are grouped into numbered bubbles; tap a bubble to zoom into it.
 * The native app uses the real map (see MapCanvas.tsx), with the same grouping.
 */
export function MapCanvas({ places, stateOf, selectedId, onPressPlace, bottomInset }: MapCanvasProps) {
  const { c, mode } = useTheme();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [zoom, setZoom] = useState<ReturnType<typeof boundsOf> | null>(null);

  // Reset the zoom whenever the set of places changes (a new search or filter).
  const key = `${places.length}:${places[0]?.id}:${places[places.length - 1]?.id}`;
  useEffect(() => { setZoom(null); }, [key]);

  const fit = useMemo(() => {
    if (zoom) return zoom;
    if (!places.length) return { minLat: -60, maxLat: 80, minLng: -180, maxLng: 180 };
    return boundsOf(places, 0.15, 0.6);
  }, [places, zoom]);

  const mapH = Math.max(size.h - bottomInset, 120);
  const spanLat = fit.maxLat - fit.minLat, spanLng = fit.maxLng - fit.minLng;
  const proj = (lat: number, lng: number) => ({
    x: ((lng - fit.minLng) / spanLng) * size.w,
    y: ((fit.maxLat - lat) / spanLat) * mapH * 0.9 + 60,
  });

  const clusters = useMemo(() => {
    if (!size.w) return [];
    const inView = places.filter((p) => p.lat >= fit.minLat && p.lat <= fit.maxLat && p.lng >= fit.minLng && p.lng <= fit.maxLng);
    const cellLat = (CELL_PX / (mapH * 0.9)) * spanLat, cellLng = (CELL_PX / size.w) * spanLng;
    return mergeClose(clusterByGrid(inView, cellLat, cellLng), cellLat, cellLng);
  }, [places, fit, size.w, mapH, spanLat, spanLng]);
  const showLabels = clusters.length <= 14;

  return (
    <View style={{ flex: 1 }} onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      <LinearGradient
        colors={mode === 'light' ? ['#9CBCEB', '#D8D6F4'] : ['#121C3E', '#1F1F52']}
        style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}
      />
      {[0.2, 0.4, 0.6, 0.8].map((f) => (
        <View key={f} style={{ position: 'absolute', left: 0, right: 0, top: f * size.h, height: 1, backgroundColor: c.border, opacity: 0.6 }} />
      ))}
      {[0.2, 0.4, 0.6, 0.8].map((f) => (
        <View key={f} style={{ position: 'absolute', top: 0, bottom: 0, left: f * size.w, width: 1, backgroundColor: c.border, opacity: 0.6 }} />
      ))}
      {clusters.map((cl) => {
        const { x, y } = proj(cl.lat, cl.lng);
        if (cl.items.length > 1) {
          const n = cl.items.length;
          const d = n < 10 ? 38 : n < 100 ? 46 : 54;
          const saved = cl.items.some((p) => stateOf(p.id) !== 'none');
          return (
            <Tap
              key={`c${cl.items[0].id}:${n}`}
              onPress={() => setZoom(boundsOf(cl.items, 0.35, 0.3))}
              accessibilityLabel={`${n} places, zoom in`}
              style={{ position: 'absolute', left: x - d / 2, top: y - d / 2, width: d, height: d, borderRadius: d / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: c.text, borderWidth: 3, borderColor: saved ? c.accentInk : c.surface }}
            >
              <Text variant="small" color={c.bg} style={{ fontWeight: '800' }}>{n}</Text>
            </Tap>
          );
        }
        const p = cl.items[0];
        const st = stateOf(p.id);
        const color = st === 'wishlist' ? c.accent : st === 'visited' ? c.visited : c.textFaint;
        return (
          <Tap key={p.id} onPress={() => onPressPlace(p.id)} style={{ position: 'absolute', left: x - 22, top: y - 22, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel={p.name}>
            <View style={{ width: selectedId === p.id ? 22 : 16, height: selectedId === p.id ? 22 : 16, borderRadius: 11, backgroundColor: color, borderWidth: 3, borderColor: c.surface }} />
            {(showLabels || selectedId === p.id) && <Text variant="tiny" muted style={{ position: 'absolute', top: 36, left: -28, width: 100, textAlign: 'center' }} numberOfLines={1}>{p.name}</Text>}
          </Tap>
        );
      })}
      {zoom && (
        <Tap onPress={() => setZoom(null)} accessibilityLabel="Show all places" style={{ position: 'absolute', right: 16, top: 112, paddingHorizontal: 16, minHeight: 44, borderRadius: 22, backgroundColor: c.surface, justifyContent: 'center', borderWidth: 1, borderColor: c.border }}>
          <Text variant="small" style={{ fontWeight: '700' }}>Show all</Text>
        </Tap>
      )}
    </View>
  );
}
