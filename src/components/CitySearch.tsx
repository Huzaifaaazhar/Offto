import React, { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { space, useTheme } from '@/theme';
import { useGeo } from '@/hooks/useGeo';
import { useUI } from '@/store/ui';
import { findSpot, type Spot } from '@/lib/discover';
import { Icon } from '@/components/Icon';
import { RubberSheet } from './RubberSheet';
import { Input, Tap, Text } from './ui';

/**
 * Search a city or place and the map opens there. It needs no permission, so the map works with location left off. Results come
 * as you type (after a short pause, so a fast typist does not send a request per letter).
 */
export function CitySearchHost() {
  const open = useUI((s) => s.citySearch);
  const onClose = () => useUI.getState().setCitySearch(false);
  const { c } = useTheme();
  const setManual = useGeo((s) => s.setManual);
  const [q, setQ] = useState('');
  const [found, setFound] = useState<Spot[]>([]);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (q.trim().length < 2) { setFound([]); setDone(false); return; }
    setBusy(true);
    const ctl = new AbortController();
    const t = setTimeout(async () => {
      try { setFound(await findSpot(q, ctl.signal)); setDone(true); } catch { /* a newer search took over */ }
      setBusy(false);
    }, 350);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [q]);

  const pick = (s: Spot) => { setManual({ lat: s.lat, lng: s.lng, name: s.name }); setQ(''); setFound([]); onClose(); };

  return (
    <RubberSheet open={open} onClose={onClose} title="Search a city or place" maxFraction={0.8}>
      <Input value={q} onChangeText={setQ} placeholder="Lisbon, Hunza, Kyoto…" autoFocus={false} autoCorrect={false} returnKeyType="search" accessibilityLabel="City or place" />
      <View style={{ gap: 2 }}>
        {found.map((s) => (
          <Tap key={`${s.lat},${s.lng}`} onPress={() => pick(s)} accessibilityRole="button" accessibilityLabel={`${s.name}, ${s.detail}`} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 56 }}>
            <Icon name="location-outline" size={22} color={c.textMuted} />
            <View style={{ flex: 1 }}>
              <Text variant="bodyStrong" numberOfLines={1}>{s.name}</Text>
              {s.detail ? <Text variant="small" muted numberOfLines={1}>{s.detail}</Text> : null}
            </View>
          </Tap>
        ))}
        {busy && <ActivityIndicator color={c.textMuted} style={{ marginVertical: space.md }} />}
        {done && !busy && found.length === 0 && <Text variant="body" muted>Nothing found. Try the town on its own, or check the spelling.</Text>}
      </View>
    </RubberSheet>
  );
}
