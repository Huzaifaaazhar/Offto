import React, { useState } from 'react';
import { Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { space, useTheme } from '@/theme';
import { useApp } from '@/store';
import { useUI } from '@/store/ui';
import { useSettings } from '@/store/settings';
import { CurrencyField } from '@/components/forms';
import { hasGoogle } from '@/lib/places';
import { Icon } from '@/components/Icon';
import { APP_VERSION, LEGAL } from '@/config/legal';
import { exportBackup, importBackup } from '@/lib/backup';
import { Button, Input, Segmented, Tap, Text, Toggle } from '@/components/ui';
import { Note } from '@/components/Note';

/** Everything you can set: how the app looks, your data (backup, restore, import), the tour, the legal pages and a reset. */
export function SettingsContent() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const places = useApp((s) => s.places);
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
    <ScrollView contentContainerStyle={{ paddingTop: insets.top + 64, paddingHorizontal: space.xl, paddingBottom: insets.bottom + 60, gap: space.xl }} showsVerticalScrollIndicator={false} bounces>
      <View style={{ gap: 2 }}>
        <Text variant="display">Settings</Text>
        <Note size={24}>your travel journal</Note>
      </View>

      {/* Three groups, so settings are found by what they are for (Hick's law): how it looks and feels, what it holds, and the rest. */}
      <View style={{ gap: space.md }}>
        <Text variant="serifSm">Look and feel</Text>
        <Segmented value={theme} onChange={setTheme} options={[{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }, { value: 'system', label: 'Auto' }]} />
        <Toggle label="Page-turn sound" hint="Paper sound on page turns" value={pageSound} onChange={setPageSound} />
        <View style={{ gap: space.xs }}>
          <Text variant="small" muted>Currency for new trips</Text>
          <CurrencyField value={currency} onChange={setCurrency} />
        </View>
      </View>

      <View style={{ gap: space.md }}>
        <Text variant="serifSm">Your data</Text>
        <Button label={busy === 'save' ? 'Backing up…' : 'Back up'} icon="cloud-upload-outline" size="md" onPress={doBackup} loading={busy === 'save'} disabled={busy === 'restore'} full />
        <Button label={busy === 'restore' ? 'Restoring…' : 'Restore'} icon="cloud-download-outline" kind="soft" size="md" onPress={doRestore} loading={busy === 'restore'} disabled={busy === 'save'} full />
        <Text variant="small" faint>
          {lastBackupAt ? `Last backup ${new Date(lastBackupAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}. ` : 'No backup yet. '}
          {Platform.OS === 'web' ? 'It downloads as a file.' : 'Choose Google Drive in the share sheet.'}
        </Text>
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
          <Button label="Import places" icon="download-outline" kind="soft" size="md" onPress={() => setImporting(true)} full />
        )}
        <Text variant="small" faint>{`${all.length} places in the app${hasGoogle ? ', with live Google details' : ''}.`}</Text>
      </View>

      <View style={{ gap: space.sm }}>
        <Text variant="serifSm">Help and about</Text>
        <Tap onPress={() => { router.back(); setTimeout(() => { useUI.getState().setFullTour(true); useSettings.getState().setOnboarded(false); }, 320); }}
          accessibilityRole="button" accessibilityLabel="Take the tour again"
          style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 48 }}>
          <Icon name="happy-outline" size={20} color={c.textMuted} />
          <Text variant="body" style={{ flex: 1 }}>Take the tour again</Text>
          <Icon name="chevron-forward" size={16} color={c.textFaint} />
        </Tap>
        {([['privacy', 'Privacy policy', 'shield-checkmark-outline'], ['terms', 'Terms', 'document-text-outline']] as const).map(([doc, label, icon]) => (
          <Tap key={doc} onPress={() => router.push({ pathname: '/legal/[doc]', params: { doc } })}
            accessibilityRole="button" accessibilityLabel={label}
            style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 48 }}>
            <Icon name={icon} size={20} color={c.textMuted} />
            <Text variant="body" style={{ flex: 1 }}>{label}</Text>
            <Icon name="chevron-forward" size={16} color={c.textFaint} />
          </Tap>
        ))}
        <Text variant="small" faint>{`Version ${APP_VERSION}, terms ${LEGAL.version}`}</Text>
      </View>

      <View style={{ gap: space.sm }}>
        {confirmReset ? (
          <Button label="Tap again to erase" kind="danger" size="md" onPress={() => { resetAll(); setConfirmReset(false); router.back(); toast('All data reset'); }} full />
        ) : (
          <Button label="Reset app data" kind="ghost" size="md" onPress={() => setConfirmReset(true)} full />
        )}
      </View>
    </ScrollView>
  );
}
