import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme';
import { boundsOf } from '@/lib/cluster';
import { Text } from './ui';
import type { RouteMapProps } from './routeTypes';

/** Web preview of the route: pins on a plain canvas joined by a line. The phone uses the real map. */
export function RouteMap({ path, fuel, height }: RouteMapProps) {
  const { c, mode } = useTheme();
  const [w, setW] = useState(0);
  const all = [...path, ...fuel];
  const b = useMemo(() => (all.length ? boundsOf(all, 0.18, 0.05) : { minLat: 0, maxLat: 1, minLng: 0, maxLng: 1 }), [all.length, path, fuel]); // eslint-disable-line react-hooks/exhaustive-deps
  // Keep the true proportions: one degree is one unit in both directions after the latitude correction.
  const midLat = (b.minLat + b.maxLat) / 2;
  const kx = Math.cos((midLat * Math.PI) / 180);
  const spanX = (b.maxLng - b.minLng) * kx, spanY = b.maxLat - b.minLat;
  const scale = w && height ? Math.min(w / spanX, height / spanY) : 1;
  const ox = (w - spanX * scale) / 2, oy = (height - spanY * scale) / 2;
  const at = (p: { lat: number; lng: number }) => ({ x: ox + (p.lng - b.minLng) * kx * scale, y: oy + (b.maxLat - p.lat) * scale });
  return (
    <View style={{ height, borderRadius: 20, overflow: 'hidden' }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      <LinearGradient colors={mode === 'light' ? ['#9CBCEB', '#D8D6F4'] : ['#121C3E', '#1F1F52']} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
      {w > 0 && path.slice(1).map((p, i) => {
        const a = at(path[i]), z = at(p);
        const len = Math.hypot(z.x - a.x, z.y - a.y);
        const ang = (Math.atan2(z.y - a.y, z.x - a.x) * 180) / Math.PI;
        return <View key={p.id} style={{ position: 'absolute', left: a.x, top: a.y - 2, width: len, height: 4, borderRadius: 2, backgroundColor: c.accent, transformOrigin: 'left center', transform: [{ rotate: `${ang}deg` }] } as any} />;
      })}
      {w > 0 && path.map((p, i) => {
        const { x, y } = at(p);
        const end = i === 0 || i === path.length - 1;
        return (
          <View key={p.id} style={{ position: 'absolute', left: x - 13, top: y - 13, width: 26, height: 26, borderRadius: 13, backgroundColor: end ? c.text : c.accent, borderWidth: 2, borderColor: c.surface, alignItems: 'center', justifyContent: 'center' }}>
            <Text variant="tiny" color={end ? c.bg : c.onAccent} style={{ fontWeight: '800' }}>{i + 1}</Text>
          </View>
        );
      })}
      {w > 0 && fuel.map((p) => {
        const { x, y } = at(p);
        return (
          <View key={p.id} style={{ position: 'absolute', left: x - 13, top: y - 13, width: 26, height: 26, borderRadius: 8, backgroundColor: '#E8A317', borderWidth: 2, borderColor: c.surface, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="color-fill-outline" size={14} color="#fff" />
          </View>
        );
      })}
    </View>
  );
}
