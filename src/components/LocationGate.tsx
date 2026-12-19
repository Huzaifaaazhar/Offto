import React, { useEffect, useRef } from 'react';
import { Linking, Platform, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { hit, radius, space, useTheme } from '@/theme';
import { useGeo } from '@/hooks/useGeo';
import { useUI } from '@/store/ui';
import { gateFor } from '@/lib/nearby';
import { Bot } from './Bot';
import { Button, Text } from './ui';

/**
 * The map page needs your location: it shows the places and things to do around you. Until location is allowed this page
 * covers the map, so there is nothing to look at but one question and one button (Hick's law, Fitts's law).
 * The system's own prompt is shown the first time the Explore tab opens. If it was refused and the system will not ask again,
 * the button opens Settings. The tab bar stays reachable, so leaving is always possible.
 */
export function LocationGate() {
  const { c } = useTheme();
  const tab = useUI((s) => s.tab);
  const status = useGeo((s) => s.status);
  const canAskAgain = useGeo((s) => s.canAskAgain);
  const request = useGeo((s) => s.request);
  const asked = useRef(false);

  // First time the Explore tab is on screen: look at the permission, and if the system has not been asked yet, ask now.
  useEffect(() => {
    if (tab !== 1 || asked.current) return;
    asked.current = true;
    (async () => {
      await useGeo.getState().check();
      if (useGeo.getState().status === 'idle') await useGeo.getState().request();
    })();
  }, [tab]);

  const gate = gateFor(status, canAskAgain);
  if (gate === 'open') return null;

  const web = Platform.OS === 'web';
  const settings = gate === 'settings';
  const title = settings ? 'Location is turned off' : 'Allow location to see the map';
  const body = settings
    ? web
      ? 'Allow location for this site with the lock icon in your browser’s address bar, then tap Try again.'
      : 'Turn location on for Offto in Settings, then come back to the map.'
    : 'Offto shows the places and things to do around you. Pinch to zoom out and it shows more. Your location stays on this phone.';
  const label = gate === 'asking' ? 'Waiting for your answer…' : settings ? (web ? 'Try again' : 'Open settings') : 'Allow location';
  const act = () => {
    if (gate === 'asking') return;
    if (settings && !web) { Linking.openSettings().catch(() => {}); return; }
    request();
  };

  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 60, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.xl }]} accessibilityViewIsModal={false}>
      <View style={{ alignItems: 'center', gap: space.lg, maxWidth: 340 }}>
        <Bot size={112} />
        <View style={{ width: 52, height: 52, borderRadius: radius.pill, backgroundColor: c.accentSoft, alignItems: 'center', justifyContent: 'center', marginTop: -space.sm }}>
          <Ionicons name={settings ? 'location-outline' : 'navigate'} size={26} color={c.accentInk} />
        </View>
        <View style={{ gap: space.sm, alignItems: 'center' }}>
          <Text variant="title" style={{ textAlign: 'center' }}>{title}</Text>
          <Text variant="body" muted style={{ textAlign: 'center' }}>{body}</Text>
        </View>
        <Button label={label} onPress={act} disabled={gate === 'asking'} full style={{ minHeight: hit.primary }} />
      </View>
    </View>
  );
}
