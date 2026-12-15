import React, { useState } from 'react';
import { View } from 'react-native';
import { Text, Tap } from './ui';
import { useTheme } from '@/theme';
import type { MapCanvasProps } from './mapTypes';
import { LinearGradient } from 'expo-linear-gradient';

/**
 * Web preview map: react-native-maps is native-only, so on web we plot pins on a plain
 * equirectangular canvas. The native app uses the real map.
 */
export function MapCanvas({ places, stateOf, selectedId, onPressPlace, bottomInset }: MapCanvasProps) {
  const { c, mode } = useTheme();
  const [size, setSize] = useState({ w: 0, h: 0 });
  // Fit the canvas to the places shown (like the native map does), with padding and a minimum span.
  const lats = places.map((p) => p.lat), lngs = places.map((p) => p.lng);
  const fit = places.length
    ? (() => {
        const pad = 0.15;
        let minLat = Math.min(...lats), maxLat = Math.max(...lats), minLng = Math.min(...lngs), maxLng = Math.max(...lngs);
        const dLat = Math.max(maxLat - minLat, 0.6), dLng = Math.max(maxLng - minLng, 0.6);
        const cLat = (minLat + maxLat) / 2, cLng = (minLng + maxLng) / 2;
        minLat = cLat - dLat * (0.5 + pad); maxLat = cLat + dLat * (0.5 + pad);
        minLng = cLng - dLng * (0.5 + pad); maxLng = cLng + dLng * (0.5 + pad);
        return { minLat, maxLat, minLng, maxLng };
      })()
    : { minLat: -60, maxLat: 80, minLng: -180, maxLng: 180 };
  const mapH = Math.max(size.h - bottomInset, 120);
  const proj = (lat: number, lng: number) => ({
    x: ((lng - fit.minLng) / (fit.maxLng - fit.minLng)) * size.w,
    y: ((fit.maxLat - lat) / (fit.maxLat - fit.minLat)) * mapH * 0.9 + 60,
  });
  return (
    <View style={{ flex: 1 }} onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      <LinearGradient
        colors={mode === 'light' ? ['#DCEBF2', '#EAF2EC'] : ['#12202A', '#141C1A']}
        style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}
      />
      {[0.2, 0.4, 0.6, 0.8].map((f) => (
        <View key={f} style={{ position: 'absolute', left: 0, right: 0, top: f * size.h, height: 1, backgroundColor: c.border, opacity: 0.6 }} />
      ))}
      {[0.2, 0.4, 0.6, 0.8].map((f) => (
        <View key={f} style={{ position: 'absolute', top: 0, bottom: 0, left: f * size.w, width: 1, backgroundColor: c.border, opacity: 0.6 }} />
      ))}
      {size.w > 0 && places.map((p) => {
        const { x, y } = proj(p.lat, p.lng);
        const st = stateOf(p.id);
        const color = st === 'wishlist' ? c.accent : st === 'visited' ? c.visited : c.textFaint;
        return (
          <Tap key={p.id} onPress={() => onPressPlace(p.id)} style={{ position: 'absolute', left: x - 22, top: y - 22, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel={p.name}>
            <View style={{ width: selectedId === p.id ? 22 : 16, height: selectedId === p.id ? 22 : 16, borderRadius: 11, backgroundColor: color, borderWidth: 3, borderColor: c.surface }} />
            <Text variant="tiny" muted style={{ position: 'absolute', top: 36, left: -28, width: 100, textAlign: 'center' }} numberOfLines={1}>{p.name}</Text>
          </Tap>
        );
      })}
    </View>
  );
}
