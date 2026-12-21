import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import MapView, { Marker, type Region } from 'react-native-maps';
import { useTheme } from '@/theme';
import { Text } from './ui';
import { PinDot } from './PinDot';
import { boundsOf, clusterByGrid, mergeClose } from '@/lib/cluster';
import { boundsAround } from '@/lib/nearby';
import type { MapCanvasProps } from './mapTypes';
import { HAS_NATIVE_MAP } from '@/lib/nativeMaps';
import { MapCanvas as FallbackMapCanvas } from './MapCanvas.web';

/**
 * Native map. Pin colour = your relationship to the place: wishlist, visited, or not saved.
 * Pins that would overlap at the current zoom are grouped into a numbered bubble; tap one to zoom in.
 */
function NativeMapCanvas({ places, stateOf, selectedId, onPressPlace, bottomInset, focus, home, fitHome, recenterKey = 0 }: MapCanvasProps) {
  const { c, mode } = useTheme();
  const ref = useRef<MapView>(null);
  const [region, setRegion] = useState<Region | null>(null);

  // Open on the traveller's own surroundings. A search or a filter fits the results instead.
  const lookHome = !!home && !!fitHome;
  const viewKey = lookHome ? `home:${home!.lat.toFixed(2)},${home!.lng.toFixed(2)},${home!.radiusKm}:${recenterKey}` : `fit:${places.length}`;
  useEffect(() => {
    if (lookHome && home) {
      const b = boundsAround(home, home.radiusKm);
      ref.current?.animateToRegion({ latitude: home.lat, longitude: home.lng, latitudeDelta: b.maxLat - b.minLat, longitudeDelta: b.maxLng - b.minLng }, 500);
    } else if (places.length > 1) {
      ref.current?.fitToCoordinates(places.map((p) => ({ latitude: p.lat, longitude: p.lng })), {
        edgePadding: { top: 120, left: 40, right: 40, bottom: bottomInset + 40 }, animated: true,
      });
    }
  }, [viewKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (focus) ref.current?.animateToRegion({ latitude: focus.lat, longitude: focus.lng, latitudeDelta: 8, longitudeDelta: 8 }, 400);
  }, [focus]);

  // A grid of roughly 6 x 9 cells over the visible area (about a thumb wide each).
  const clusters = useMemo(() => {
    if (!region) return places.map((p) => ({ lat: p.lat, lng: p.lng, items: [p] }));
    const padLat = region.latitudeDelta * 0.2, padLng = region.longitudeDelta * 0.2;
    const inView = places.filter((p) => Math.abs(p.lat - region.latitude) <= region.latitudeDelta / 2 + padLat && Math.abs(p.lng - region.longitude) <= region.longitudeDelta / 2 + padLng);
    const cellLat = region.latitudeDelta / 9, cellLng = region.longitudeDelta / 6;
    return mergeClose(clusterByGrid(inView, cellLat, cellLng), cellLat, cellLng);
  }, [places, region]);

  return (
    <MapView
      ref={ref}
      style={{ flex: 1 }}
      userInterfaceStyle={mode}
      showsUserLocation
      showsCompass={false}
      toolbarEnabled={false}
      mapPadding={{ top: 80, left: 0, right: 0, bottom: bottomInset }}
      onRegionChangeComplete={setRegion}
    >
      {clusters.map((cl) => {
        if (cl.items.length > 1) {
          const n = cl.items.length;
          const d = n < 10 ? 38 : n < 100 ? 46 : 54;
          const saved = cl.items.some((p) => stateOf(p.id) !== 'none');
          return (
            <Marker
              key={`c${cl.items[0].id}:${n}`}
              coordinate={{ latitude: cl.lat, longitude: cl.lng }}
              anchor={{ x: 0.5, y: 0.5 }}
              onPress={() => {
                const b = boundsOf(cl.items, 0.35, 0.3);
                ref.current?.animateToRegion({ latitude: (b.minLat + b.maxLat) / 2, longitude: (b.minLng + b.maxLng) / 2, latitudeDelta: b.maxLat - b.minLat, longitudeDelta: b.maxLng - b.minLng }, 450);
              }}
            >
              <View style={{ width: d, height: d, borderRadius: d / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: c.text, borderWidth: 3, borderColor: saved ? c.accentInk : c.surface }}>
                <Text variant="small" color={c.bg} style={{ fontWeight: '800' }}>{n}</Text>
              </View>
            </Marker>
          );
        }
        const p = cl.items[0];
        const st = stateOf(p.id);
        return (
          <Marker
            key={p.id}
            coordinate={{ latitude: p.lat, longitude: p.lng }}
            anchor={{ x: 0.5, y: 0.5 }}
            tracksViewChanges={false}
            title={p.name}
            description={p.city}
            opacity={selectedId && selectedId !== p.id ? 0.7 : 1}
            onPress={() => onPressPlace(p.id)}
          >
            <PinDot state={st} selected={selectedId === p.id} />
          </Marker>
        );
      })}
    </MapView>
  );
}

/** The real map where it can be drawn; otherwise the pin canvas, so a build without a Maps key still opens Explore. */
export function MapCanvas(props: MapCanvasProps) {
  return HAS_NATIVE_MAP ? <NativeMapCanvas {...props} /> : <FallbackMapCanvas {...props} />;
}
