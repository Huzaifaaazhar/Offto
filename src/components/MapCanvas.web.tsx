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
  const proj = (lat: number, lng: number) => ({
    x: ((lng + 180) / 360) * size.w,
    y: ((90 - lat) / 180) * (size.h - bottomInset) * 0.9 + 20,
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
