import React, { useEffect, useRef } from 'react';
import { Linking, Platform, StyleSheet, View } from 'react-native';
import { hit, space, useTheme } from '@/theme';
import { useGeo } from '@/hooks/useGeo';
import { useUI } from '@/store/ui';
import { gateFor } from '@/lib/nearby';
import { MotionScene } from './graphics';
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
    : 'Offto shows the places and things to do around you. Pinch to zoom out and it shows more. Your location stays on this phone. Or search a city and look there instead.';
  const label = gate === 'asking' ? 'Waiting for your answer…' : settings ? (web ? 'Try again' : 'Open settings') : 'Allow location';
  const act = () => {
    if (gate === 'asking') return;
    if (settings && !web) { Linking.openSettings().catch(() => {}); return; }
    request();
  };

  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 60, backgroundColor: c.bg, alignItems: 'flex-start', justifyContent: 'center', paddingHorizontal: space.xl }]} accessibilityViewIsModal={false}>
      
      <View style={{ alignItems: 'flex-start', gap: space.lg, maxWidth: 340 }}>
        <MotionScene kind="nearby" active={tab === 1} size={232} delay={150} />
        <View style={{ gap: space.sm, alignItems: 'flex-start' }}>
          <Text variant="title">{title}</Text>
          <Text variant="body" muted>{body}</Text>
        </View>
        <Button label={label} onPress={act} loading={gate === 'asking'} full style={{ minHeight: hit.primary }} />
        <Button label="Search a city or place" icon="search" kind="soft" onPress={() => useUI.getState().setCitySearch(true)} full style={{ minHeight: hit.primary }} />
      </View>
    </View>
  );
}
