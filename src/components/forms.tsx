import React, { useState } from 'react';
import { Linking, View } from 'react-native';
import { hit, radius, space, useTheme } from '@/theme';
import { COMMON_CURRENCIES, MONTHS, addDaysISO, fmtDay, fmtTime, isoToDmy, mapsPinUrl, normCurrency, parseDmy, parseLatLng, todayISO } from '@/lib/format';
import type { Pin, Place, Split } from '@/data/types';
import { newRow, minutesNow, type PinRow } from '@/lib/ride';
import { norm } from '@/lib/search';
import { ME } from '@/store/selectors';
import { useGeo } from '@/hooks/useGeo';
import { CrossfadeIcon } from './motion';
import { Button, Card, Chip, IconButton, Input, Tap, Text } from './ui';

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: space.sm }}>
      <Text variant="tiny" faint>{label}</Text>
      {children}
    </View>
  );
}

/** Big − / + targets with the value between them. Used for time, duration, days. */
export function Stepper({
  value, onChange, step, format, min = 0, max = Infinity,
}: { value: number; onChange: (v: number) => void; step: number; format: (v: number) => string; min?: number; max?: number }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: c.surfaceAlt, borderRadius: radius.pill, padding: 4 }}>
      <IconButton name="remove" label="Decrease" onPress={() => onChange(Math.max(min, value - step))} tone="filled" style={{ backgroundColor: c.surface }} />
      <View style={{ flex: 1, alignItems: 'center' }}>
        <Text variant="heading">{format(value)}</Text>
      </View>
      <IconButton name="add" label="Increase" onPress={() => onChange(Math.min(max, value + step))} tone="filled" style={{ backgroundColor: c.surface }} />
    </View>
  );
}

export function MonthGrid({ value, onChange }: { value: number[]; onChange: (v: number[]) => void }) {
  const { c } = useTheme();
  const toggle = (m: number) => onChange(value.includes(m) ? value.filter((x) => x !== m) : [...value, m].sort((a, b) => a - b));
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
      {MONTHS.map((label, i) => {
        const on = value.includes(i + 1);
        return (
          <Tap
            key={label} onPress={() => toggle(i + 1)} accessibilityState={{ selected: on }}
            style={{ width: '23%', height: hit.min, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.accent : c.surfaceAlt }}
          >
            <Text variant="small" color={on ? c.onAccent : c.text} style={{ fontWeight: '700' }}>{label}</Text>
          </Tap>
        );
      })}
    </View>
  );
}

export function Stars({ value, onChange, size = 30 }: { value: number; onChange?: (v: number) => void; size?: number }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 2 }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Tap key={n} onPress={onChange ? () => onChange(n) : undefined} minSize={!!onChange} accessibilityRole={onChange ? 'button' : undefined} accessibilityLabel={onChange ? `${n} ${n === 1 ? 'star' : 'stars'}` : undefined} style={{ width: onChange ? hit.min : size, height: onChange ? hit.min : size, alignItems: 'center', justifyContent: 'center' }}>
          <CrossfadeIcon name={n <= Math.round(value) ? 'star' : 'star-outline'} size={size} color={n <= Math.round(value) ? c.accentInk : c.textFaint} />
        </Tap>
      ))}
    </View>
  );
}

/* ----------------------------- Currency and price ---------------------------- */

/** A few common currencies, the one in use, and "Other" for any 3-letter code. */
export function CurrencyField({ value, onChange, also = [] }: { value: string; onChange: (c: string) => void; also?: string[] }) {
  const common = COMMON_CURRENCIES.map((c) => c.code);
  const shown = [...new Set([...common, ...also, value])].filter(Boolean);
  const [other, setOther] = useState(false);
  const [text, setText] = useState('');
  return (
    <View style={{ gap: space.sm }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {shown.map((code) => <Chip key={code} label={code} active={value === code} onPress={() => { setOther(false); onChange(code); }} />)}
        <Chip label="Other" icon="add" active={other} onPress={() => setOther((v) => !v)} />
      </View>
      {other && (
        <Input
          value={text} onChangeText={(s) => { const n = normCurrency(s); setText(n); if (n.length === 3) onChange(n); }}
          placeholder="Any 3-letter code, e.g. JPY, THB, TRY" autoCapitalize="characters" autoCorrect={false} maxLength={3} autoFocus
        />
      )}
    </View>
  );
}

/** A price and the currency it is in. The currency does not have to be the trip's. */
export function PriceField({
  label = 'Price', amount, onAmount, currency, onCurrency, tripCurrency, also,
}: { label?: string; amount: string; onAmount: (v: string) => void; currency: string; onCurrency: (c: string) => void; tripCurrency: string; also?: string[] }) {
  return (
    <Field label={label}>
      <Input value={amount} onChangeText={onAmount} placeholder="0" keyboardType="decimal-pad" />
      <CurrencyField value={currency} onChange={onCurrency} also={also} />
      {currency !== tripCurrency && (
        <Text variant="tiny" faint>In {currency}. SET THE RATE TO {tripCurrency} ON THE TRIP PAGE TO COUNT IT IN THE TOTAL.</Text>
      )}
    </Field>
  );
}

/* ----------------------------- Optional time and date ---------------------------- */

const QUICK_TIMES = [{ l: 'Morning', m: 9 * 60 }, { l: 'Noon', m: 12 * 60 }, { l: 'Afternoon', m: 15 * 60 }, { l: 'Evening', m: 19 * 60 }];

/** A time of day that can be left out. */
export function OptionalTime({ label, value, onChange, fallback = 9 * 60 }: { label: string; value: number | undefined; onChange: (v: number | undefined) => void; fallback?: number }) {
  return (
    <Field label={`${label} ${value === undefined ? '(not set)' : fmtTime(value)}`}>
      <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
        <Chip label="No time" active={value === undefined} onPress={() => onChange(undefined)} />
        {QUICK_TIMES.map((q) => <Chip key={q.l} label={q.l} active={value === q.m} onPress={() => onChange(q.m)} />)}
      </View>
      {value !== undefined && <Stepper value={value} onChange={onChange} step={15} format={fmtTime} min={0} max={23 * 60 + 45} />}
      {value === undefined && <Tap onPress={() => onChange(fallback)} style={{ minHeight: 44, justifyContent: 'center' }}><Text variant="small" faint>Or set an exact time</Text></Tap>}
    </Field>
  );
}

/** A date that can be left out, moved a day at a time. The quick chip jumps to `anchor` plus `chipOffset` days. */
/**
 * A date typed as day/month/year, for dates far from today (a trip last year). It adds the slashes as you type, shows the day it
 * means ("Thu 14 Mar 2024") once it is a real date, and says so when it is not. Numbers only, so the phone shows its number pad.
 */
export function DateTyped({ value, onChange }: { value: string | undefined; onChange: (v: string | undefined) => void }) {
  const { c } = useTheme();
  const [text, setText] = useState(value ? isoToDmy(value) : '');
  const set = (raw: string) => {
    const d = raw.replace(/\D/g, '').slice(0, 8);
    const t = d.length > 4 ? `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}` : d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
    setText(t);
    onChange(parseDmy(t));
  };
  const iso = parseDmy(text);
  return (
    <View style={{ gap: 4 }}>
      <Input value={text} onChangeText={set} placeholder="DD/MM/YYYY" keyboardType="number-pad" maxLength={10} accessibilityLabel="Date as day, month, year" />
      {text.length === 10 && !iso
        ? <Text variant="small" color={c.warning}>That is not a real date.</Text>
        : iso ? <Text variant="small" muted>{fmtDay(iso)}</Text> : null}
    </View>
  );
}

export function OptionalDate({
  label, value, onChange, anchor, anchorLabel = 'Today', chipOffset = 0, typed,
}: { label: string; value: string | undefined; onChange: (v: string | undefined) => void; anchor?: string; anchorLabel?: string; chipOffset?: number; /** Type the date instead of stepping days, for dates far from today. */ typed?: boolean }) {
  const base = anchor ?? todayISO();
  const quick = addDaysISO(base, chipOffset);
  const offset = value ? Math.round((new Date(value + 'T00:00:00').getTime() - new Date(quick + 'T00:00:00').getTime()) / 86400000) : 0;
  return (
    <Field label={`${label} ${value ? fmtDay(value) : '(not set)'}`}>
      <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
        <Chip label="Not set" active={!value} onPress={() => onChange(undefined)} />
        <Chip label={anchorLabel} active={value === quick} onPress={() => onChange(quick)} />
      </View>
      {value && !typed && <Stepper value={offset} onChange={(n) => onChange(addDaysISO(quick, n))} step={1} format={() => fmtDay(value)} min={-3650} max={3650} />}
      {typed && <DateTyped value={value} onChange={(v) => v && onChange(v)} />}
    </Field>
  );
}

/** A pin for a place that is not in the catalog: paste coordinates from any map, or use where you are now. */
export function PinField({ value, onChange, query }: { value: Pin | undefined; onChange: (p: Pin | undefined) => void; query?: string }) {
  const { c } = useTheme();
  const [text, setText] = useState(value ? `${value.lat.toFixed(5)}, ${value.lng.toFixed(5)}` : '');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const set = (s: string) => {
    setText(s); setMsg('');
    const p = parseLatLng(s);
    onChange(p ? { ...p, label: value?.label } : s.trim() ? value : undefined);
  };
  const here = async () => {
    setBusy(true); setMsg('');
    await useGeo.getState().request();
    const pos = useGeo.getState().pos;
    setBusy(false);
    if (!pos) { setMsg('Location is off. Paste coordinates instead.'); return; }
    setText(`${pos.lat.toFixed(5)}, ${pos.lng.toFixed(5)}`);
    onChange({ lat: pos.lat, lng: pos.lng, label: value?.label });
  };
  const ok = !!parseLatLng(text);
  return (
    <Field label="Pin">
      <Input value={text} onChangeText={set} placeholder="Paste coordinates, e.g. 31.5204, 74.3587" autoCapitalize="none" autoCorrect={false} />
      <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
        <Button label={busy ? 'Finding you…' : 'Use my location'} icon="locate" kind="soft" size="md" onPress={here} loading={busy} />
        {query ? <Button label="Find on a map" icon="map-outline" kind="ghost" size="md" onPress={() => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`)} /> : null}
        {ok && <Button label="Check pin" icon="open-outline" kind="ghost" size="md" onPress={() => Linking.openURL(mapsPinUrl(parseLatLng(text)!))} />}
      </View>
      {msg ? <Text variant="tiny" color={c.warning}>{msg}</Text> : null}
    </Field>
  );
}

/* ------------------------------ Sharing a cost with friends ------------------------------ */

/**
 * "Paid by" and "split between". Off by default: most costs are just yours. Only shown when the trip has friends on it.
 * The split is even; if you need an uneven one, add the unequal part as its own expense.
 */
export function SplitField({ people, value, onChange }: { people: string[]; value: Split | undefined; onChange: (v: Split | undefined) => void }) {
  if (!people.length) return null;
  const all = [ME, ...people];
  const among = value?.among ?? [];
  const toggle = (p: string) => {
    if (!value) return;
    const next = among.includes(p) ? among.filter((x) => x !== p) : [...among, p];
    if (next.length) onChange({ ...value, among: next });
  };
  return (
    <Field label={value ? `Shared with ${among.length} ${among.length === 1 ? 'person' : 'people'}` : 'Shared with friends?'}>
      <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
        <Chip label="Just mine" active={!value} onPress={() => onChange(undefined)} />
        <Chip label="Split it" icon="people-outline" active={!!value} onPress={() => onChange(value ?? { paidBy: ME, among: all })} />
      </View>
      {value && (
        <>
          <Text variant="tiny" faint>Paid by</Text>
          <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
            {all.map((p) => <Chip key={p} label={p} active={value.paidBy === p} onPress={() => onChange({ ...value, paidBy: p })} />)}
          </View>
          <Text variant="tiny" faint>Split evenly between</Text>
          <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
            {all.map((p) => <Chip key={p} label={p} active={among.includes(p)} onPress={() => toggle(p)} />)}
          </View>
        </>
      )}
    </Field>
  );
}

/* ------------------------------ Pins along a road trip ------------------------------ */

/**
 * The pins of a road trip, in order. Each has a name and coordinates (typed, pasted from a map link, taken from where you
 * are now, or from a place already in Offto). Rows can be moved, so a forgotten stop can be slotted in.
 */
export function PinsField({ rows, onChange, places }: { rows: PinRow[]; onChange: (r: PinRow[]) => void; places: Record<string, Place> }) {
  const { c } = useTheme();
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const set = (id: string, patch: Partial<PinRow>) => onChange(rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= rows.length) return;
    const next = [...rows];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  const here = async (id?: string) => {
    setBusy(id ?? 'new'); setMsg('');
    await useGeo.getState().request();
    const pos = useGeo.getState().pos;
    setBusy(null);
    if (!pos) { setMsg('Location is off. Paste coordinates or a Google Maps link instead.'); return; }
    const text = `${pos.lat.toFixed(5)}, ${pos.lng.toFixed(5)}`;
    if (id) set(id, { text }); else onChange([...rows, newRow({ text, at: minutesNow() })]);
  };
  const valid = rows.filter((r) => parseLatLng(r.text)).length;
  return (
    <Field label={`Pins along the way${rows.length ? ` (${valid} on the map)` : ''}`}>
      {rows.map((r, i) => {
        const ok = !!parseLatLng(r.text);
        const q = norm(r.label);
        const hits = !ok && q.length >= 3 ? Object.values(places).filter((p) => norm(p.name).includes(q)).slice(0, 3) : [];
        return (
          <Card key={r.id} style={{ padding: space.md, gap: space.sm }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
              <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: ok ? c.accent : c.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
                <Text variant="tiny" color={ok ? c.onAccent : c.textMuted} style={{ fontWeight: '800' }}>{i + 1}</Text>
              </View>
              <Input value={r.label} onChangeText={(v) => set(r.id, { label: v })} placeholder={i === 0 ? 'Where you set off' : 'Name this stop, e.g. Lunch in Murree'} style={{ flex: 1 }} />
            </View>
            <Input value={r.text} onChangeText={(v) => set(r.id, { text: v })} placeholder="Coordinates or a Google Maps link" autoCapitalize="none" autoCorrect={false} />
            {hits.length > 0 && (
              <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
                {hits.map((p) => <Chip key={p.id} label={p.name} icon="location-outline" onPress={() => set(r.id, { label: p.name, text: `${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}` })} />)}
              </View>
            )}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
              <Button label={busy === r.id ? 'Finding you…' : 'Here'} icon="locate" kind="soft" size="md" onPress={() => here(r.id)} loading={busy === r.id} disabled={busy !== null && busy !== r.id} />
              {r.at !== undefined && <Text variant="tiny" faint>{fmtTime(r.at)}</Text>}
              {r.text.trim() && !ok && <Text variant="tiny" color={c.warning}>Not read yet</Text>}
              <View style={{ flex: 1 }} />
              <IconButton name="arrow-up" label={`Move pin ${i + 1} up`} onPress={() => move(i, -1)} size={18} />
              <IconButton name="arrow-down" label={`Move pin ${i + 1} down`} onPress={() => move(i, 1)} size={18} />
              <IconButton name="trash-outline" label={`Remove pin ${i + 1}`} onPress={() => onChange(rows.filter((x) => x.id !== r.id))} size={18} />
            </View>
          </Card>
        );
      })}
      <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
        <Button label="Add a pin" icon="add" kind="soft" size="md" onPress={() => onChange([...rows, newRow()])} />
        <Button label={busy === 'new' ? 'Finding you…' : 'Pin where I am now'} icon="navigate-outline" kind="soft" size="md" onPress={() => here()} loading={busy === 'new'} disabled={busy !== null && busy !== 'new'} />
      </View>
      {msg ? <Text variant="tiny" color={c.warning}>{msg}</Text> : null}
      <Text variant="tiny" faint>Pins in order draw the route. Add as many as you like. A pin without readable coordinates is not saved.</Text>
    </Field>
  );
}
