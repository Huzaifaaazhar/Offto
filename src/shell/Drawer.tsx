import React, { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { cancelAnimation, interpolate, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemeOverride, dark, radius, space, useTheme } from '@/theme';
import { useApp } from '@/store';
import { useUI } from '@/store/ui';
import { useSettings } from '@/store/settings';
import { CurrencyField } from '@/components/forms';
import { hasGoogle } from '@/lib/places';
import { router } from 'expo-router';
import { Icon } from '@/components/Icon';
import { APP_VERSION, LEGAL } from '@/config/legal';
import { drawerP, setDrawer } from '@/lib/chrome';
import { exportBackup, importBackup } from '@/lib/backup';
import { Button, Input, Segmented, Tap, Text, Toggle } from '@/components/ui';
import { Note } from '@/components/Note';
import { DRAWER_FRACTION } from './Pager';

/**
 * The push-over drawer. The whole app slides aside and shrinks back like a card on a table,
 * and the drawer is revealed underneath it instead of floating on top. It is always ink-dark,
 * which makes the pushed app read clearly as the thing in front.
 */
export function DrawerContent() {
  const win = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(drawerP.value, [0, 0.6, 1], [0, 0.5, 1]),
    transform: [{ translateX: interpolate(drawerP.value, [0, 1], [-48, 0]) }],
  }));
  return (
    <ThemeOverride palette={dark} mode="dark">
      <View style={[StyleSheet.absoluteFill, { backgroundColor: dark.bg }]}>
        <Animated.View style={[{ width: win.width * DRAWER_FRACTION, flex: 1, paddingTop: insets.top + space.lg }, style]}>
          <Inner />
        </Animated.View>
      </View>
    </ThemeOverride>
  );
}

function Inner() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const places = useApp((s) => s.places);
  const marks = useApp((s) => s.marks);
  const importPlaces = useApp((s) => s.importPlaces);
  const resetAll = useApp((s) => s.resetAll);
  const theme = useSettings((s) => s.theme);
  const setTheme = useSettings((s) => s.setTheme);
  const currency = useSettings((s) => s.currency);
  const setCurrency = useSettings((s) => s.setCurrency);
  const pageSound = useSettings((s) => s.pageSound);
  const setPageSound = useSettings((s) => s.setPageSound);
  const toast = useUI((s) => s.showToast);
  const [json, setJson] = useState('');
  const [importing, setImporting] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [busy, setBusy] = useState<'save' | 'restore' | null>(null);
  const lastBackupAt = useSettings((s) => s.lastBackupAt);

  const all = Object.values(places);
  const visited = all.filter((p) => marks[p.id]?.visited);
  const countries = new Set(visited.map((p) => p.iso ?? p.country).filter(Boolean)).size;
  const wishlist = all.filter((p) => marks[p.id]?.wishlist).length;

  const doBackup = async () => {
    setBusy('save');
    try {
      const r = await exportBackup();
      toast(r.ok ? `Backup ready: ${r.trips} ${r.trips === 1 ? 'trip' : 'trips'}, ${r.photos} ${r.photos === 1 ? 'photo' : 'photos'}` : 'Sharing is not available on this device');
    } catch {
      toast('Could not make the backup');
    }
    setBusy(null);
  };
  const doRestore = async () => {
    setBusy('restore');
    try {
      const r = await importBackup();
      if (r === null) { /* picker closed */ }
      else if ('error' in r) toast(r.error);
      else toast(`Restored ${r.trips} ${r.trips === 1 ? 'trip' : 'trips'} and ${r.photos} ${r.photos === 1 ? 'photo' : 'photos'}`);
    } catch {
      toast('Could not read that file');
    }
    setBusy(null);
  };

  const doImport = () => {
    try {
      const parsed = JSON.parse(json);
      const list = Array.isArray(parsed) ? parsed : parsed.places;
      const n = importPlaces(list ?? []);
      toast(n ? `Imported ${n} places` : 'No valid places found');
      if (n) { setJson(''); setImporting(false); }
    } catch {
      toast('That is not valid JSON');
    }
  };

  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: insets.bottom + 60, gap: space.xl }} showsVerticalScrollIndicator={false} bounces>
      <View style={{ gap: 2 }}>
        <Text variant="display" style={{ fontSize: 44, lineHeight: 46 }}>Offto</Text>
        <Note size={24}>your travel journal</Note>
      </View>

      <View style={{ flexDirection: 'row', gap: space.lg }}>
        {[{ n: visited.length, l: 'Visited' }, { n: countries, l: 'Countries' }, { n: wishlist, l: 'Wishlist' }].map((s) => (
          <View key={s.l} style={{ gap: 2 }}>
            <Text variant="title" style={{ fontSize: 34, lineHeight: 36 }}>{s.n}</Text>
            <Text variant="tiny" faint>{s.l}</Text>
          </View>
        ))}
      </View>

      <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: c.border }} />

      <View style={{ gap: space.sm }}>
        <Text variant="tiny" faint>Appearance</Text>
        <Segmented value={theme} onChange={setTheme} options={[{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }, { value: 'system', label: 'Auto' }]} />
        <Toggle label="Page-turn sound" hint="A soft paper sound each time a page turns." value={pageSound} onChange={setPageSound} />
      </View>

      <View style={{ gap: space.sm }}>
        <Text variant="tiny" faint>Currency for new trips</Text>
        <CurrencyField value={currency} onChange={setCurrency} />
      </View>

      <View style={{ gap: space.sm }}>
        <Text variant="tiny" faint>Your data</Text>
        <Button label={busy === 'save' ? 'Making your backup…' : 'Back up to Drive or Files'} icon="cloud-upload-outline" size="md" onPress={doBackup} loading={busy === 'save'} disabled={busy === 'restore'} full />
        <Button label={busy === 'restore' ? 'Restoring…' : 'Restore from a backup'} icon="cloud-download-outline" kind="soft" size="md" onPress={doRestore} loading={busy === 'restore'} disabled={busy === 'save'} full />
        <Text variant="small" faint>
          {lastBackupAt ? `Last backup: ${new Date(lastBackupAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}. ` : 'You have not made a backup yet. '}
          {Platform.OS === 'web' ? 'The backup downloads as a file; keep it somewhere safe.' : 'Pick Google Drive in the share sheet. One file holds your trips, flights, fares, notes, reviews, wishlist, visited places and photos. Restoring adds it to what is on this phone and never deletes anything.'}
        </Text>
      </View>

      <View style={{ gap: space.sm }}>
        <Text variant="tiny" faint>{`Places in the app: ${all.length}`}</Text>
        {importing ? (
          <View style={{ gap: space.sm }}>
            <Input value={json} onChangeText={setJson} placeholder='[{"id":"…","name":"…","lat":0,"lng":0}]' multiline autoCapitalize="none" autoCorrect={false}
              style={{ minHeight: 96, paddingTop: 12, textAlignVertical: 'top', fontFamily: 'Courier' }} />
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <Button label="Import" size="md" onPress={doImport} disabled={!json.trim()} style={{ flex: 1 }} />
              <Button label="Cancel" size="md" kind="soft" onPress={() => setImporting(false)} style={{ flex: 1 }} />
            </View>
          </View>
        ) : (
          <Button label="Import places (JSON)" icon="download-outline" kind="soft" size="md" onPress={() => setImporting(true)} full />
        )}
        <Text variant="small" faint>
          {hasGoogle ? 'Search, photos, ratings and hours come from Google.' : 'Add EXPO_PUBLIC_GOOGLE_PLACES_KEY to search any place with live photos, ratings and hours.'}
        </Text>
      </View>

      <View style={{ gap: space.sm }}>
        <Text variant="tiny" faint>About</Text>
        <Tap onPress={() => { setDrawer(false); useSettings.getState().setOnboarded(false); }}
          accessibilityRole="button" accessibilityLabel="Take the tour again"
          style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 48 }}>
          <Icon name="happy-outline" size={20} color={c.textMuted} />
          <Text variant="body" style={{ flex: 1 }}>Take the tour again</Text>
          <Icon name="chevron-forward" size={16} color={c.textFaint} />
        </Tap>
        {([['privacy', 'Privacy policy', 'shield-checkmark-outline'], ['terms', 'Terms and conditions', 'document-text-outline']] as const).map(([doc, label, icon]) => (
          <Tap key={doc} onPress={() => { setDrawer(false); setTimeout(() => router.push({ pathname: '/legal/[doc]', params: { doc } }), 260); }}
            accessibilityRole="button" accessibilityLabel={label}
            style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 48 }}>
            <Icon name={icon} size={20} color={c.textMuted} />
            <Text variant="body" style={{ flex: 1 }}>{label}</Text>
            <Icon name="chevron-forward" size={16} color={c.textFaint} />
          </Tap>
        ))}
        <Text variant="small" faint>{`Offto ${APP_VERSION}, policy and terms version ${LEGAL.version}`}</Text>
      </View>

      <View style={{ gap: space.sm }}>
        {confirmReset ? (
          <Button label="Tap again to erase everything" kind="danger" size="md" onPress={() => { resetAll(); setConfirmReset(false); setDrawer(false); toast('All data reset'); }} full />
        ) : (
          <Button label="Reset app data" kind="ghost" size="md" onPress={() => setConfirmReset(true)} full />
        )}
      </View>
    </ScrollView>
  );
}

/**
 * Wraps the live app. It slides right and shrinks as the drawer opens, and while it is pushed aside
 * a tap or a left drag anywhere on it brings it back.
 */
export function PushedApp({ children }: { children: React.ReactNode }) {
  const win = useWindowDimensions();
  const { c } = useTheme();
  const W = win.width * DRAWER_FRACTION;
  const [open, setOpen] = useState(false);

  const style = useAnimatedStyle(() => {
    const p = drawerP.value;
    return {
      borderRadius: interpolate(p, [0, 1], [0, 34]),
      // Solid drawing: a little perspective and a turn away from the viewer, so the app reads as a card with
      // thickness sitting on a table, lit from one side (its shadow always falls to the left, like every other surface).
      transform: [{ perspective: 1200 }, { translateX: p * W }, { rotateY: `${interpolate(p, [0, 1], [0, -7])}deg` }, { scale: interpolate(p, [0, 1], [1, 0.9]) }],
    };
  });
  const dim = useAnimatedStyle(() => ({ opacity: interpolate(drawerP.value, [0, 1], [0, 0.35]) }));
  const hitStyle = useAnimatedStyle(() => ({ display: drawerP.value > 0.02 ? 'flex' : 'none' }));

  const pan = usePanGesture({
    activeOffsetX: [-10, 10],
    failOffsetY: [-20, 20],
    onBegin: () => { 'worklet'; cancelAnimation(drawerP); },
    onUpdate: (e) => {
      'worklet';
      drawerP.value = Math.max(0, Math.min(1, 1 + e.translationX / W));
    },
    onDeactivate: (e) => {
      'worklet';
      setDrawerSettle(e.velocityX);
    },
  });
  void open; void setOpen;

  return (
    <Animated.View style={[{ flex: 1, overflow: 'hidden', backgroundColor: c.bg, shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 30, shadowOffset: { width: -10, height: 0 } }, style]}>
      {children}
      <GestureDetector gesture={pan} touchAction="pan-y">
        <Animated.View style={[StyleSheet.absoluteFill, hitStyle]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setDrawer(false)} accessibilityLabel="Close menu" />
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: '#000' }, dim]} />
        </Animated.View>
      </GestureDetector>
    </Animated.View>
  );
}

function setDrawerSettle(vx: number) {
  'worklet';
  const open = drawerP.value > 0.6 && vx > -600;
  drawerP.value = withSpring(open ? 1 : 0, { damping: 26, stiffness: 240, mass: 0.9, velocity: vx / (1000) });
}
void radius;
