import React, { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { Icon } from '@/components/Icon';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { useTheme } from '@/theme';
import { Text } from './ui';
import type { RouteMapProps } from './routeTypes';
import { HAS_NATIVE_MAP } from '@/lib/nativeMaps';
import { RouteMap as FallbackRouteMap } from './RouteMap.web';

/** Native route map: the pins in order joined by a line, fuel stops marked apart from the path. */
function NativeRouteMap({ path, fuel, height }: RouteMapProps) {
  const { c, mode } = useTheme();
  const ref = useRef<MapView>(null);
  const all = [...path, ...fuel];
  useEffect(() => {
    if (all.length > 1) ref.current?.fitToCoordinates(all.map((p) => ({ latitude: p.lat, longitude: p.lng })), { edgePadding: { top: 50, left: 50, right: 50, bottom: 50 }, animated: false });
  }, [all.length]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <View style={{ height, borderRadius: 20, overflow: 'hidden' }}>
      <MapView
        ref={ref} style={{ flex: 1 }} userInterfaceStyle={mode}
        initialRegion={all[0] ? { latitude: all[0].lat, longitude: all[0].lng, latitudeDelta: 0.5, longitudeDelta: 0.5 } : undefined}
        toolbarEnabled={false}
      >
        {path.length > 1 && <Polyline coordinates={path.map((p) => ({ latitude: p.lat, longitude: p.lng }))} strokeColor={c.accent} strokeWidth={4} />}
        {path.map((p, i) => (
          <Marker key={p.id} coordinate={{ latitude: p.lat, longitude: p.lng }} anchor={{ x: 0.5, y: 0.5 }} title={p.label ?? `Pin ${i + 1}`}>
            <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: i === 0 || i === path.length - 1 ? c.text : c.accent, borderWidth: 2, borderColor: c.surface, alignItems: 'center', justifyContent: 'center' }}>
              <Text variant="tiny" color={i === 0 || i === path.length - 1 ? c.bg : c.onAccent} style={{ fontWeight: '800' }}>{i + 1}</Text>
            </View>
          </Marker>
        ))}
        {fuel.map((p) => (
          <Marker key={p.id} coordinate={{ latitude: p.lat, longitude: p.lng }} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false} title={p.label ?? 'Fuel stop'}>
            <View style={{ width: 26, height: 26, borderRadius: 8, backgroundColor: c.surface, borderWidth: 2, borderColor: c.accent, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="color-fill-outline" size={14} color={c.accent} />
            </View>
          </Marker>
        ))}
      </MapView>
    </View>
  );
}

/** The real map where it can be drawn; otherwise the plain route canvas (see nativeMaps.ts). */
export function RouteMap(props: RouteMapProps) {
  return HAS_NATIVE_MAP ? <NativeRouteMap {...props} /> : <FallbackRouteMap {...props} />;
}
