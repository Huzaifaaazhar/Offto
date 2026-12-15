import React, { useEffect, useRef } from 'react';
import MapView, { Marker } from 'react-native-maps';
import { useTheme } from '@/theme';
import type { MapCanvasProps } from './mapTypes';

/** Native map. Pin colour = your relationship to the place: wishlist, visited, or not saved. */
export function MapCanvas({ places, stateOf, selectedId, onPressPlace, bottomInset, focus }: MapCanvasProps) {
  const { c, mode } = useTheme();
  const ref = useRef<MapView>(null);

  useEffect(() => {
    if (places.length > 1) {
      ref.current?.fitToCoordinates(places.map((p) => ({ latitude: p.lat, longitude: p.lng })), {
        edgePadding: { top: 120, left: 40, right: 40, bottom: bottomInset + 40 }, animated: true,
      });
    }
  }, [places.length]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (focus) ref.current?.animateToRegion({ latitude: focus.lat, longitude: focus.lng, latitudeDelta: 8, longitudeDelta: 8 }, 400);
  }, [focus]);

  return (
    <MapView
      ref={ref}
      style={{ flex: 1 }}
      userInterfaceStyle={mode}
      showsUserLocation
      showsCompass={false}
      toolbarEnabled={false}
      mapPadding={{ top: 80, left: 0, right: 0, bottom: bottomInset }}
    >
      {places.map((p) => {
        const st = stateOf(p.id);
        const color = st === 'wishlist' ? c.accent : st === 'visited' ? c.visited : c.textFaint;
        return (
          <Marker
            key={p.id}
            coordinate={{ latitude: p.lat, longitude: p.lng }}
            pinColor={color}
            title={p.name}
            description={p.city}
            opacity={selectedId && selectedId !== p.id ? 0.7 : 1}
            onPress={() => onPressPlace(p.id)}
          />
        );
      })}
    </MapView>
  );
}
