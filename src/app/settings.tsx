import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { space, useTheme } from '@/theme';
import { useApp } from '@/store';
import { useUI } from '@/store/ui';
import { useSettings } from '@/store/settings';
import { CURRENCIES } from '@/lib/format';
import { hasGoogle } from '@/lib/places';
import { Field } from '@/components/forms';
import { MaskReveal } from '@/components/motion';
import { Button, Card, Chip, IconButton, Input, Segmented, Text } from '@/components/ui';

/** Rarely-used controls live here, one tap deeper than the main flows (frequency of use). */
export default function Settings() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const theme = useSettings((s) => s.theme);
  const setTheme = useSettings((s) => s.setTheme);
  const currency = useSettings((s) => s.currency);
  const setCurrency = useSettings((s) => s.setCurrency);
  const clearSamples = useApp((s) => s.clearSamples);
  const importPlaces = useApp((s) => s.importPlaces);
  const resetAll = useApp((s) => s.resetAll);
  const placeCount = useApp((s) => Object.keys(s.places).length);
  const sampleCount = useApp((s) => Object.values(s.places).filter((p) => p.sample).length);
  const toast = useUI((s) => s.showToast);
  const [json, setJson] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const doImport = () => {
    try {
      const parsed = JSON.parse(json);
      const list = Array.isArray(parsed) ? parsed : parsed.places;
      const n = importPlaces(list ?? []);
      toast(n ? `Imported ${n} places` : 'No valid places found');
      if (n) setJson('');
    } catch {
      toast('That is not valid JSON');
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 60 }} showsVerticalScrollIndicator={false} bounces>
        <View style={{ paddingTop: insets.top + space.sm, paddingHorizontal: space.sm }}>
          <IconButton name="chevron-back" label="Back" onPress={() => router.back()} tone="filled" />
        </View>
        <View style={{ paddingHorizontal: space.lg, paddingBottom: space.lg }}>
          <MaskReveal mode="rise"><Text variant="display">Settings</Text></MaskReveal>
        </View>
        <View style={{ paddingHorizontal: space.lg, gap: space.xl }}>
          <Field label="Appearance">
            <Segmented value={theme} onChange={setTheme} options={[{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }, { value: 'system', label: 'System' }]} />
          </Field>

          <Field label="Default currency for new trips">
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
              {CURRENCIES.map((cur) => <Chip key={cur.code} label={cur.code} active={currency === cur.code} onPress={() => setCurrency(cur.code)} />)}
            </View>
          </Field>

          <Field label={`Places in the app (${placeCount})`}>
            <Card style={{ padding: space.lg, gap: space.md }}>
              <Text variant="small" muted>
                Paste a JSON list of places to add them. Format and examples are in docs/PLACES.md.
              </Text>
              <Input value={json} onChangeText={setJson} placeholder='[{"id":"…","name":"…","lat":0,"lng":0}]' multiline autoCapitalize="none" autoCorrect={false}
                style={{ minHeight: 100, paddingTop: 12, textAlignVertical: 'top', fontFamily: 'Courier' }} />
              <Button label="Import places" icon="download-outline" onPress={doImport} disabled={!json.trim()} full />
              {sampleCount > 0 && (
                <Button label={`Remove ${sampleCount} sample places`} kind="soft" size="md" onPress={() => { clearSamples(); toast('Sample data removed'); }} full />
              )}
            </Card>
          </Field>

          <Field label="Google Places">
            <Card style={{ padding: space.lg }}>
              <Text variant="bodyStrong">{hasGoogle ? 'Connected' : 'Not connected'}</Text>
              <Text variant="small" muted>
                {hasGoogle ? 'Search, photos, ratings and hours come from Google.' : 'Set EXPO_PUBLIC_GOOGLE_PLACES_KEY to search any place with real photos, ratings and hours. Until then Offto searches the places above.'}
              </Text>
            </Card>
          </Field>

          <Field label="Danger zone">
            {confirmReset ? (
              <Button label="Tap again to erase everything" kind="danger" onPress={() => { resetAll(); setConfirmReset(false); toast('All data reset'); }} full />
            ) : (
              <Button label="Reset app data" kind="soft" onPress={() => setConfirmReset(true)} full />
            )}
          </Field>
        </View>
      </ScrollView>
    </View>
  );
}
