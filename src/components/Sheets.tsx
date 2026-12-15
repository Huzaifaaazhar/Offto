import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { radius, space, useTheme } from '@/theme';
import { useApp } from '@/store';
import { useUI } from '@/store/ui';
import { useSettings } from '@/store/settings';
import type { PostType, Stop, StopCategory } from '@/data/types';
import { CURRENCIES, addDaysISO, fmtDay, fmtDuration, fmtTime, todayISO, uid } from '@/lib/format';
import { success } from '@/lib/haptics';
import { whereLine } from '@/lib/flags';
import { RubberSheet, SheetFooter } from './RubberSheet';
import { Button, Chip, Input, Tap, Text } from './ui';
import { Field, MonthGrid, Stars, Stepper } from './forms';
import { PulseRing, usePulse } from './motion';

/* ------------------------------ Write a post ------------------------------ */

const POST_TYPES: { value: PostType; label: string; icon: any; hint: string }[] = [
  { value: 'tip', label: 'Tip', icon: 'bulb-outline', hint: 'What would you tell a friend going there?' },
  { value: 'timing', label: 'Timing', icon: 'time-outline', hint: 'Opening hours, crowd-free slots, how long to allow…' },
  { value: 'best_time', label: 'Best time', icon: 'calendar-outline', hint: 'Why these months?' },
];

export function ComposeHost() {
  const compose = useUI((s) => s.compose);
  const close = useUI((s) => s.closeCompose);
  const [shown, setShown] = useState<string | null>(null);
  useEffect(() => { if (compose) setShown(compose.placeId); }, [compose]);
  return (
    <RubberSheet open={!!compose} onClose={close} onClosed={() => setShown(null)} title="Write a post">
      {shown && <ComposeForm key={shown} placeId={shown} />}
    </RubberSheet>
  );
}

function ComposeForm({ placeId }: { placeId: string }) {
  const { c } = useTheme();
  const place = useApp((s) => s.places[placeId]);
  const addPost = useApp((s) => s.addPost);
  const close = useUI((s) => s.closeCompose);
  const toast = useUI((s) => s.showToast);
  const [type, setType] = useState<PostType>('tip');
  const [body, setBody] = useState('');
  const [months, setMonths] = useState<number[]>([]);
  const { tick, fire } = usePulse();

  const ok = body.trim().length > 2 && (type !== 'best_time' || months.length > 0);
  const post = () => {
    addPost({ placeId, type, body: body.trim(), months: type === 'best_time' ? months : undefined });
    fire(); success(); toast('Posted');
    setTimeout(close, 240);
  };

  return (
    <>
      <Text variant="body" muted>for {place?.name}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {POST_TYPES.map((t) => <Chip key={t.value} label={t.label} icon={t.icon} active={type === t.value} onPress={() => setType(t.value)} />)}
      </View>
      {type === 'best_time' && <Field label="Which months?"><MonthGrid value={months} onChange={setMonths} /></Field>}
      <Input
        value={body} onChangeText={setBody} multiline placeholder={POST_TYPES.find((t) => t.value === type)?.hint}
        style={{ minHeight: 110, paddingTop: 14, textAlignVertical: 'top' }}
      />
      <SheetFooter>
        <View>
          <Button label="Post" icon="paper-plane" onPress={post} disabled={!ok} full />
          <PulseRing trigger={tick} color={c.accent} radius={radius.pill} />
        </View>
      </SheetFooter>
    </>
  );
}

/* ------------------------------ Rate a place ------------------------------ */

const RATING_WORDS = ['', 'Not for me', 'Okay', 'Good', 'Great', 'Loved it'];

export function RateHost() {
  const rate = useUI((s) => s.rate);
  const close = useUI((s) => s.closeRate);
  const [shown, setShown] = useState<string | null>(null);
  useEffect(() => { if (rate) setShown(rate.placeId); }, [rate]);
  return (
    <RubberSheet open={!!rate} onClose={close} onClosed={() => setShown(null)} title="Rate this place">
      {shown && <RateForm key={shown} placeId={shown} />}
    </RubberSheet>
  );
}

function RateForm({ placeId }: { placeId: string }) {
  const { c } = useTheme();
  const place = useApp((s) => s.places[placeId]);
  const existing = useApp((s) => s.posts.find((p) => p.mine && p.type === 'review' && p.placeId === placeId));
  const visited = useApp((s) => !!s.marks[placeId]?.visited);
  const ratePlace = useApp((s) => s.ratePlace);
  const removeRating = useApp((s) => s.removeRating);
  const close = useUI((s) => s.closeRate);
  const toast = useUI((s) => s.showToast);
  const [rating, setRating] = useState(existing?.rating ?? 0);
  const [comment, setComment] = useState(existing?.body ?? '');
  const { tick, fire } = usePulse();

  const save = () => {
    ratePlace(placeId, rating, comment);
    fire(); success();
    toast(`Rated ${rating}/5${visited ? '' : ' · marked as visited'}${place ? ` · ${place.name}` : ''}`);
    setTimeout(close, 240);
  };
  const remove = () => {
    removeRating(placeId);
    toast('Rating removed');
    close();
  };

  return (
    <>
      <Text variant="body" muted>{place?.name}{place ? ` · ${whereLine(place)}` : ''}</Text>
      <View style={{ alignItems: 'center', gap: 4 }}>
        <Stars value={rating} onChange={setRating} size={44} />
        <Text variant="bodyStrong" color={rating ? c.accent : c.textFaint}>{rating ? RATING_WORDS[rating] : 'Tap a star'}</Text>
      </View>
      <Input
        value={comment} onChangeText={setComment} multiline maxLength={600}
        placeholder="What would you tell the next traveller? (optional)"
        style={{ minHeight: 110, paddingTop: 14, textAlignVertical: 'top' }}
      />
      {!visited && <Text variant="small" faint>Rating a place also marks it as visited.</Text>}
      <SheetFooter>
        <View style={{ gap: space.sm }}>
          <View>
            <Button label={existing ? 'Update rating' : 'Save rating'} icon="star" onPress={save} disabled={rating === 0} full />
            <PulseRing trigger={tick} color={c.accent} radius={radius.pill} />
          </View>
          {existing && <Button label="Remove my rating" kind="soft" size="md" onPress={remove} full />}
        </View>
      </SheetFooter>
    </>
  );
}

/* -------------------------------- Stop editor ----------------------------- */

const STOP_CATS: { value: StopCategory; label: string; icon: any }[] = [
  { value: 'sight', label: 'Sight', icon: 'camera-outline' },
  { value: 'food', label: 'Food', icon: 'restaurant-outline' },
  { value: 'stay', label: 'Stay', icon: 'bed-outline' },
  { value: 'transport', label: 'Travel', icon: 'car-outline' },
];
const QUICK_TIMES = [{ l: 'Morning', m: 9 * 60 }, { l: 'Noon', m: 12 * 60 }, { l: 'Afternoon', m: 15 * 60 }, { l: 'Evening', m: 19 * 60 }];

export function StopEditorHost() {
  const ed = useUI((s) => s.stopEditor);
  const close = useUI((s) => s.closeStopEditor);
  const [shown, setShown] = useState<typeof ed>(null);
  useEffect(() => { if (ed) setShown(ed); }, [ed]);
  return (
    <RubberSheet open={!!ed} onClose={close} onClosed={() => setShown(null)} title={shown?.stopId ? 'Edit stop' : 'Add stop'}>
      {shown && <StopForm key={`${shown.dayId}-${shown.stopId ?? 'new'}`} ed={shown} />}
    </RubberSheet>
  );
}

function StopForm({ ed }: { ed: NonNullable<ReturnType<typeof useUI.getState>['stopEditor']> }) {
  const { c } = useTheme();
  const trip = useApp((s) => s.trips.find((t) => t.id === ed.tripId));
  const places = useApp((s) => s.places);
  const saveStop = useApp((s) => s.saveStop);
  const removeStop = useApp((s) => s.removeStop);
  const close = useUI((s) => s.closeStopEditor);
  const toast = useUI((s) => s.showToast);
  const day = trip?.days.find((d) => d.id === ed.dayId);
  const existing = day?.stops.find((s) => s.id === ed.stopId);
  const place = (existing?.placeId ?? ed.placeId) ? places[(existing?.placeId ?? ed.placeId)!] : undefined;

  const lastEnd = day?.stops.length ? Math.max(...day.stops.map((s) => s.start + s.durationMin)) : 9 * 60;
  const [title, setTitle] = useState(existing?.title ?? place?.name ?? '');
  const [start, setStart] = useState(existing?.start ?? Math.min(lastEnd, 22 * 60));
  const [dur, setDur] = useState(existing?.durationMin ?? place?.typicalMinutes ?? 60);
  const [cost, setCost] = useState(existing ? String(existing.cost || '') : '');
  const [cat, setCat] = useState<StopCategory>(existing?.category ?? (place?.category === 'food' ? 'food' : place?.category === 'stay' ? 'stay' : 'sight'));
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const { tick, fire } = usePulse();

  const save = () => {
    const stop: Stop = {
      id: existing?.id ?? uid(), placeId: existing?.placeId ?? ed.placeId, title: title.trim() || 'Untitled stop',
      start, durationMin: dur, cost: Number(cost.replace(/[^0-9.]/g, '')) || 0, category: cat, notes: notes.trim() || undefined,
    };
    saveStop(ed.tripId, ed.dayId, stop);
    fire(); success(); toast(existing ? 'Stop updated' : 'Stop added');
    setTimeout(close, 220);
  };

  return (
    <>
      <Field label="What">
        <Input value={title} onChangeText={setTitle} placeholder="Place or activity" />
      </Field>
      <Field label={`Starts at ${fmtTime(start)}`}>
        <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
          {QUICK_TIMES.map((q) => <Chip key={q.l} label={q.l} active={start === q.m} onPress={() => setStart(q.m)} />)}
        </View>
        <Stepper value={start} onChange={setStart} step={15} format={fmtTime} min={0} max={23 * 60 + 45} />
      </Field>
      <Field label="How long">
        <Stepper value={dur} onChange={setDur} step={15} format={fmtDuration} min={15} max={12 * 60} />
      </Field>
      <Field label={`Cost (${trip?.currency ?? ''})`}>
        <Input value={cost} onChangeText={setCost} placeholder="0" keyboardType="numeric" />
      </Field>
      <Field label="Type">
        <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
          {STOP_CATS.map((k) => <Chip key={k.value} label={k.label} icon={k.icon} active={cat === k.value} onPress={() => setCat(k.value)} />)}
        </View>
      </Field>
      <Field label="Notes">
        <Input value={notes} onChangeText={setNotes} placeholder="Tickets, meeting point, reminders…" multiline style={{ minHeight: 76, paddingTop: 12, textAlignVertical: 'top' }} />
      </Field>
      <SheetFooter>
        <View>
          <Button label={existing ? 'Save changes' : 'Add to day'} onPress={save} full />
          <PulseRing trigger={tick} color={c.accent} radius={radius.pill} />
        </View>
        {existing && (
          <Button label="Remove stop" kind="danger" size="md" onPress={() => { removeStop(ed.tripId, ed.dayId, existing.id); toast('Stop removed'); close(); }} full />
        )}
      </SheetFooter>
    </>
  );
}

/* --------------------------------- New trip ------------------------------- */

export function NewTripHost() {
  const open = useUI((s) => s.newTrip);
  const setOpen = useUI((s) => s.setNewTrip);
  const [mounted, setMounted] = useState(false);
  useEffect(() => { if (open) setMounted(true); }, [open]);
  return (
    <RubberSheet open={open} onClose={() => setOpen(false)} onClosed={() => setMounted(false)} title="New trip">
      {mounted && <NewTripForm />}
    </RubberSheet>
  );
}

function NewTripForm() {
  const { c } = useTheme();
  const createTrip = useApp((s) => s.createTrip);
  const defCurrency = useSettings((s) => s.currency);
  const setOpen = useUI((s) => s.setNewTrip);
  const toast = useUI((s) => s.showToast);
  const [destination, setDestination] = useState('');
  const [title, setTitle] = useState('');
  const [offset, setOffset] = useState(0);
  const [days, setDays] = useState(3);
  const [budget, setBudget] = useState('');
  const [currency, setCurrency] = useState(defCurrency);
  const { tick, fire } = usePulse();
  const startDate = addDaysISO(todayISO(), offset);

  const create = () => {
    const id = createTrip({ title, destination, startDate, dayCount: days, currency, budget: Number(budget.replace(/[^0-9.]/g, '')) || 0 });
    fire(); success(); toast('Trip created');
    setTimeout(() => { setOpen(false); router.push({ pathname: '/trip/[id]', params: { id } }); }, 220);
  };

  return (
    <>
      <Field label="Where to?">
        <Input value={destination} onChangeText={setDestination} placeholder="Kyoto, Hunza, Lisbon…" autoFocus />
      </Field>
      <Field label="Trip name (optional)">
        <Input value={title} onChangeText={setTitle} placeholder={destination ? `Trip to ${destination}` : 'Trip name'} />
      </Field>
      <Field label={`Starts ${fmtDay(startDate)}`}>
        <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
          {[{ l: 'Today', o: 0 }, { l: 'Next week', o: 7 }, { l: 'In a month', o: 30 }].map((o) => (
            <Chip key={o.l} label={o.l} active={offset === o.o} onPress={() => setOffset(o.o)} />
          ))}
        </View>
        <Stepper value={offset} onChange={setOffset} step={1} format={() => fmtDay(startDate)} min={0} />
      </Field>
      <Field label="How many days">
        <Stepper value={days} onChange={setDays} step={1} format={(v) => `${v} ${v === 1 ? 'day' : 'days'}`} min={1} max={30} />
      </Field>
      <Field label="Budget (optional)">
        <Input value={budget} onChangeText={setBudget} placeholder="0" keyboardType="numeric" />
        <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
          {CURRENCIES.map((cur) => <Chip key={cur.code} label={cur.code} active={currency === cur.code} onPress={() => setCurrency(cur.code)} />)}
        </View>
      </Field>
      <SheetFooter>
        <View>
          <Button label="Create trip" icon="airplane" onPress={create} disabled={!destination.trim() && !title.trim()} full />
          <PulseRing trigger={tick} color={c.accent} radius={radius.pill} />
        </View>
      </SheetFooter>
    </>
  );
}

/* ------------------------------- Add to a trip ---------------------------- */

export function AddToTripHost() {
  const st = useUI((s) => s.addToTrip);
  const close = useUI((s) => s.closeAddToTrip);
  const [shown, setShown] = useState<string | null>(null);
  useEffect(() => { if (st) setShown(st.placeId); }, [st]);
  return (
    <RubberSheet open={!!st} onClose={close} onClosed={() => setShown(null)} title="Add to a trip" maxFraction={0.7}>
      {shown && <AddToTripForm placeId={shown} />}
    </RubberSheet>
  );
}

function AddToTripForm({ placeId }: { placeId: string }) {
  const { c } = useTheme();
  const place = useApp((s) => s.places[placeId]);
  const trips = useApp((s) => s.trips);
  const saveStop = useApp((s) => s.saveStop);
  const close = useUI((s) => s.closeAddToTrip);
  const openNew = useUI((s) => s.setNewTrip);
  const toast = useUI((s) => s.showToast);
  const [tripId, setTripId] = useState<string | null>(trips[0]?.id ?? null);
  const trip = trips.find((t) => t.id === tripId);

  const add = (dayId: string) => {
    const day = trip!.days.find((d) => d.id === dayId)!;
    const start = day.stops.length ? Math.min(Math.max(...day.stops.map((s) => s.start + s.durationMin)), 22 * 60) : 9 * 60;
    saveStop(trip!.id, dayId, {
      id: uid(), placeId, title: place.name, start, durationMin: place.typicalMinutes, cost: 0,
      category: place.category === 'food' ? 'food' : place.category === 'stay' ? 'stay' : 'sight',
    });
    success(); toast(`Added to ${trip!.title}`);
    close();
  };

  if (!trips.length) {
    return (
      <View style={{ gap: space.md, alignItems: 'center', paddingVertical: space.lg }}>
        <Text variant="body" muted style={{ textAlign: 'center' }}>You have no trips yet. Create one and {place?.name} goes straight in.</Text>
        <Button label="New trip" icon="add" onPress={() => { close(); setTimeout(() => openNew(true), 250); }} />
      </View>
    );
  }
  return (
    <>
      <Text variant="small" muted>Pick a trip, then tap the day.</Text>
      <View style={{ gap: space.sm }}>
        {trips.slice(0, 4).map((t) => (
          <Tap
            key={t.id} onPress={() => setTripId(t.id)}
            style={{ padding: space.lg, borderRadius: radius.md, backgroundColor: t.id === tripId ? c.accentSoft : c.surfaceAlt, borderWidth: t.id === tripId ? 1.5 : 0, borderColor: c.accent }}
          >
            <Text variant="bodyStrong">{t.title}</Text>
            <Text variant="small" muted>{t.days.length} days · from {fmtDay(t.days[0].date)}</Text>
          </Tap>
        ))}
      </View>
      {trip && (
        <Field label="Which day?">
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {trip.days.map((d, i) => <Chip key={d.id} label={`Day ${i + 1} · ${fmtDay(d.date)}`} onPress={() => add(d.id)} />)}
          </View>
        </Field>
      )}
    </>
  );
}
