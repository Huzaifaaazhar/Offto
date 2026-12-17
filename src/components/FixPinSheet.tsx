import React, { useState } from 'react';
import { Linking, View } from 'react-native';
import { radius, space, useTheme } from '@/theme';
import { useApp } from '@/store';
import { useUI } from '@/store/ui';
import { useGeo } from '@/hooks/useGeo';
import { distanceKm, fmtDistance, mapsPinUrl, parseLatLng } from '@/lib/format';
import { success } from '@/lib/haptics';
import { RubberSheet, SheetFooter } from './RubberSheet';
import { Button, Input, Text } from './ui';
import { Field } from './forms';
import { PulseRing, usePulse } from './motion';

/** Lets the traveller put a place's pin exactly where it is: paste coordinates or a Google Maps link, or use their location while standing there. */
export function FixPinSheet({ placeId, open, onClose }: { placeId: string; open: boolean; onClose: () => void }) {
  return (
    <RubberSheet open={open} onClose={onClose} title="Set the exact pin">
      {open ? <Form placeId={placeId} onClose={onClose} /> : null}
    </RubberSheet>
  );
}

function Form({ placeId, onClose }: { placeId: string; onClose: () => void }) {
  const { c } = useTheme();
  const place = useApp((s) => s.places[placeId]);
  const mine = useApp((s) => s.pins[placeId]);
  const setPin = useApp((s) => s.setPin);
  const clearPin = useApp((s) => s.clearPin);
  const toast = useUI((s) => s.showToast);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const { tick, fire } = usePulse();
  if (!place) return null;

  const parsed = parseLatLng(text);
  const moved = parsed ? distanceKm(place, parsed) : undefined;
  const far = moved !== undefined && moved > 25;
  const status = place.pinSource === 'you' ? 'Set by you' : place.approx ? 'Approximate' : 'Matched on OpenStreetMap, not checked at the door';

  const here = async () => {
    setBusy(true); setMsg('');
    await useGeo.getState().request();
    const pos = useGeo.getState().pos;
    setBusy(false);
    if (!pos) { setMsg('Location is off. Paste coordinates or a link instead.'); return; }
    setText(`${pos.lat.toFixed(6)}, ${pos.lng.toFixed(6)}`);
  };
  const save = () => {
    if (!parsed) return;
    setPin(placeId, parsed.lat, parsed.lng);
    fire(); success(); toast('Pin saved');
    setTimeout(onClose, 220);
  };
  const reset = () => { clearPin(placeId); toast('Back to the original pin'); onClose(); };

  return (
    <>
      <Text variant="body" muted>{place.name}</Text>
      <View style={{ gap: 2 }}>
        <Text variant="small" muted>Now: {place.lat.toFixed(6)}, {place.lng.toFixed(6)}</Text>
        <Text variant="tiny" faint>{status.toUpperCase()}</Text>
      </View>
      <Field label="Exact location">
        <Input value={text} onChangeText={(v) => { setText(v); setMsg(''); }} placeholder="Coordinates, or a full Google Maps link" autoCapitalize="none" autoCorrect={false} />
        <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
          <Button label={busy ? 'Finding you…' : 'Use my location'} icon="locate" kind="soft" size="md" onPress={here} disabled={busy} />
          <Button label="Open this place in Maps" icon="map-outline" kind="ghost" size="md" onPress={() => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place.name)}`)} />
          {parsed ? <Button label="Check this pin" icon="open-outline" kind="ghost" size="md" onPress={() => Linking.openURL(mapsPinUrl(parsed))} /> : null}
        </View>
        {text.trim() && !parsed ? (
          <Text variant="tiny" color={c.warning}>{/https?:\/\//i.test(text) ? 'CANNOT READ A SHORT LINK. OPEN IT IN MAPS AND PASTE THE FULL ADDRESS FROM THE BROWSER BAR.' : 'ENTER LATITUDE AND LONGITUDE, E.G. 31.5204, 74.3587'}</Text>
        ) : null}
        {msg ? <Text variant="tiny" color={c.warning}>{msg.toUpperCase()}</Text> : null}
      </Field>
      {parsed && moved !== undefined ? (
        <Text variant="small" color={far ? c.warning : undefined} muted={!far}>
          {moved < 0.01 ? 'Same spot as now.' : `Moves the pin ${fmtDistance(moved)}.`}{far ? ' That is a long way. Check it first.' : ''}
        </Text>
      ) : null}
      <Text variant="small" faint>Use your location only while you are standing at the place. The pin is saved on this phone and goes into your backup.</Text>
      <SheetFooter>
        <View style={{ gap: space.sm }}>
          <View>
            <Button label="Save this pin" icon="pin" onPress={save} disabled={!parsed} full />
            <PulseRing trigger={tick} color={c.accent} radius={radius.pill} />
          </View>
          {mine ? <Button label="Back to the original pin" kind="soft" size="md" onPress={reset} full /> : null}
        </View>
      </SheetFooter>
    </>
  );
}
