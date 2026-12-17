import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { radius, space, useTheme } from '@/theme';
import { useApp } from '@/store';
import { useUI } from '@/store/ui';
import { useSettings } from '@/store/settings';
import type { MoveMode, Pin, Place, PostType, Split, Stop, StopCategory, StopKind } from '@/data/types';
import { addDaysISO, fmtDay, fmtDuration, nightsBetween, parseAmount, todayISO, tripRange, uid } from '@/lib/format';
import { norm } from '@/lib/search';
import { MODES, airport, flightTitle, moveTitle } from '@/lib/tripKinds';
import { myReview } from '@/store/selectors';
import { success } from '@/lib/haptics';
import { whereLine } from '@/lib/flags';
import { forgetPhotos, pickPhotos } from '@/lib/photos';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { RubberSheet, SheetFooter } from './RubberSheet';
import { Button, Chip, Input, Tap, Text } from './ui';
import { CurrencyField, Field, MonthGrid, OptionalDate, OptionalTime, PinField, PriceField, SplitField, Stars, Stepper } from './forms';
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
  { value: 'other', label: 'Other', icon: 'ellipsis-horizontal' },
];

const TITLES: Record<StopKind, string> = { place: 'place', flight: 'flight', stay: 'hotel', move: 'journey' };

export function StopEditorHost() {
  const ed = useUI((s) => s.stopEditor);
  const close = useUI((s) => s.closeStopEditor);
  const trips = useApp((s) => s.trips);
  const [shown, setShown] = useState<typeof ed>(null);
  useEffect(() => { if (ed) setShown(ed); }, [ed]);
  const existing = shown?.stopId ? trips.find((t) => t.id === shown.tripId)?.days.find((d) => d.id === shown.dayId)?.stops.find((s) => s.id === shown.stopId) : undefined;
  const kind: StopKind = existing?.kind ?? shown?.kind ?? 'place';
  return (
    <RubberSheet open={!!ed} onClose={close} onClosed={() => setShown(null)} title={`${shown?.stopId ? 'Edit' : 'Add'} ${TITLES[kind]}`}>
      {shown && <StopForm key={`${shown.dayId}-${shown.stopId ?? 'new'}-${shown.kind ?? ''}`} ed={shown} />}
    </RubberSheet>
  );
}

const nowMs = () => Date.now();

interface Draft {
  title: string; placeId?: string; start?: number; dur: number; amount: string; currency: string; cat: StopCategory;
  notes: string; suggestion: string; pin?: Pin; split?: Split;
  fFrom: string; fTo: string; airline: string; number: string; departs?: number; arrives?: number; nextDay: boolean; connection: boolean; ref: string;
  checkIn?: string; checkOut?: string;
  mode: MoveMode; mFrom: string; mTo: string;
  visited: boolean; actualStart?: number; actualMin: number; rating: number; review: string;
  photos: string[];
  /** Return flight, bought on the same ticket. */
  round: boolean; rDay: string; rLegs: RLeg[];
}

/** One flight on the way back. `from` and `to` stay empty until typed: the first leg then leaves from where the outbound landed, and the last lands where it began. */
interface RLeg { from?: string; to?: string; number: string; departs?: number; arrives?: number; next: boolean }

function PhotoStrip({ photos, onAdd, onRemove, onOpen }: { photos: string[]; onAdd: () => void; onRemove: (u: string) => void; onOpen: (i: number) => void }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
      {photos.map((u, i) => (
        <View key={`${i}-${u.slice(-20)}`} style={{ width: 84, height: 84 }}>
          <Tap onPress={() => onOpen(i)} accessibilityRole="imagebutton" accessibilityLabel={`Open photo ${i + 1}`} style={{ width: 84, height: 84, borderRadius: radius.md, overflow: 'hidden' }}>
            <Image source={{ uri: u }} style={{ width: 84, height: 84 }} contentFit="cover" />
          </Tap>
          <Tap onPress={() => onRemove(u)} accessibilityRole="button" accessibilityLabel={`Remove photo ${i + 1}`} style={{ position: 'absolute', top: -6, right: -6, width: 28, height: 28, borderRadius: 14, backgroundColor: c.text, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="close" size={16} color={c.bg} />
          </Tap>
        </View>
      ))}
      {photos.length < 12 && (
        <Tap onPress={onAdd} accessibilityRole="button" accessibilityLabel="Add photos" style={{ width: 84, height: 84, borderRadius: radius.md, borderWidth: 1, borderStyle: 'dashed', borderColor: c.border, alignItems: 'center', justifyContent: 'center', gap: 2 }}>
          <Ionicons name="image-outline" size={22} color={c.textMuted} />
          <Text variant="tiny" muted>Add</Text>
        </Tap>
      )}
    </View>
  );
}

function StopForm({ ed }: { ed: NonNullable<ReturnType<typeof useUI.getState>['stopEditor']> }) {
  const { c } = useTheme();
  const trip = useApp((s) => s.trips.find((t) => t.id === ed.tripId));
  const places = useApp((s) => s.places);
  const posts = useApp((s) => s.posts);
  const marks = useApp((s) => s.marks);
  const saveStop = useApp((s) => s.saveStop);
  const saveTicket = useApp((s) => s.saveTicket);
  const removeStop = useApp((s) => s.removeStop);
  const ratePlace = useApp((s) => s.ratePlace);
  const toggleVisited = useApp((s) => s.toggleVisited);
  const close = useUI((s) => s.closeStopEditor);
  const toast = useUI((s) => s.showToast);
  const day = trip?.days.find((d) => d.id === ed.dayId);
  const existing = day?.stops.find((s) => s.id === ed.stopId);
  const kind: StopKind = existing?.kind ?? ed.kind ?? 'place';
  const tripCur = trip?.currency ?? 'USD';
  const seed = (existing?.placeId ?? ed.placeId) ? places[(existing?.placeId ?? ed.placeId)!] : undefined;

  const lastEnd = day?.stops.filter((s) => s.start !== undefined).length ? Math.max(...day!.stops.filter((s) => s.start !== undefined).map((s) => s.start! + s.durationMin)) : 9 * 60;
  // The flight just before where a new one goes: it supplies the airport it leaves from, and the ticket a connection belongs to.
  const prevFlight = (() => {
    if (!trip) return undefined;
    let f: Stop | undefined;
    for (const dd of trip.days) {
      if (dd.id === ed.dayId) {
        const stops = ed.afterId ? dd.stops.slice(0, dd.stops.findIndex((s) => s.id === ed.afterId) + 1) : dd.stops;
        stops.forEach((s) => { if (s.kind === 'flight' && s.id !== existing?.id) f = s; });
        break;
      }
      dd.stops.forEach((s) => { if (s.kind === 'flight') f = s; });
    }
    return f;
  })();
  const mine = seed ? myReview(seed.id, posts) : undefined;
  const dayIdx = trip ? trip.days.findIndex((x) => x.id === ed.dayId) : 0;
  // The way back defaults to the last day, or to a new day when this is already the last one.
  const defaultReturnDay = trip && dayIdx >= 0 && dayIdx < trip.days.length - 1 ? trip.days[trip.days.length - 1].id : 'new';
  const ticketLegs = existing?.flight?.ticket && trip ? trip.days.flatMap((x) => x.stops).filter((s) => s.flight?.ticket === existing.flight!.ticket).length : 0;
  // The way back of a ticket carries no price of its own, unless the outbound leg was removed and the price moved here.
  const isBack = existing?.flight?.leg === 'back' && !(existing.cost > 0);

  const [d, setD] = useState<Draft>(() => ({
    title: existing?.title ?? seed?.name ?? '',
    placeId: existing?.placeId ?? ed.placeId,
    start: existing ? existing.start : kind === 'place' && !existing ? Math.min(lastEnd, 22 * 60) : undefined,
    dur: existing?.durationMin ?? (kind === 'move' ? 20 : kind === 'flight' || kind === 'stay' ? 0 : seed?.typicalMinutes ?? 60),
    amount: existing?.cost ? String(existing.cost) : '',
    currency: existing?.currency ?? tripCur,
    cat: existing?.category ?? (seed?.category === 'food' ? 'food' : seed?.category === 'stay' ? 'stay' : 'sight'),
    notes: existing?.notes ?? '', suggestion: existing?.suggestion ?? '', pin: existing?.pin, split: existing?.split,
    fFrom: existing?.flight?.from ?? prevFlight?.flight?.to ?? '', fTo: existing?.flight?.to ?? '',
    airline: existing?.flight?.airline ?? '', number: existing?.flight?.number ?? '',
    departs: existing?.flight?.departs, arrives: existing?.flight?.arrives,
    nextDay: existing?.flight?.nextDay ?? false, connection: existing?.flight?.connection ?? false, ref: existing?.flight?.ref ?? existing?.stay?.ref ?? '',
    checkIn: existing?.stay?.checkIn ?? (kind === 'stay' ? day?.date : undefined), checkOut: existing?.stay?.checkOut,
    mode: existing?.move?.mode ?? 'cab', mFrom: existing?.move?.from ?? ed.from ?? '', mTo: existing?.move?.to ?? ed.to ?? '',
    visited: existing?.visited ?? false, actualStart: existing?.actualStart,
    actualMin: existing?.actualMin ?? existing?.durationMin ?? seed?.typicalMinutes ?? 60,
    rating: mine?.rating ?? existing?.rating ?? 0, review: mine?.body ?? existing?.review ?? '',
    photos: existing?.photos ?? [],
    round: false, rDay: defaultReturnDay, rLegs: [{ number: '', next: false }],
  }));
  const up = (patch: Partial<Draft>) => setD((x) => ({ ...x, ...patch }));
  const upLeg = (i: number, patch: Partial<RLeg>) => setD((x) => ({ ...x, rLegs: x.rLegs.map((l, j) => (j === i ? { ...l, ...patch } : l)) }));
  // Where each return flight really leaves from and lands, with the defaults filled in.
  const legFrom = (i: number): string => (i === 0 ? d.rLegs[0].from ?? d.fTo : legTo(i - 1));
  const legTo = (i: number): string => d.rLegs[i].to ?? (i === d.rLegs.length - 1 ? d.fFrom : '');
  const addLeg = () => setD((x) => {
    const legs = [...x.rLegs];
    legs[legs.length - 1] = { ...legs[legs.length - 1], to: legs[legs.length - 1].to ?? '' };
    return { ...x, rLegs: [...legs, { number: '', next: false }] };
  });
  const removeLeg = (i: number) => setD((x) => {
    const legs = x.rLegs.filter((_, j) => j !== i);
    if (legs.length && i === x.rLegs.length - 1 && legs[legs.length - 1].to === '') legs[legs.length - 1] = { ...legs[legs.length - 1], to: undefined };
    return { ...x, rLegs: legs };
  });
  const { tick, fire } = usePulse();

  const linked = d.placeId ? places[d.placeId] : undefined;
  const matches = useMemo(() => {
    const q = norm(d.title);
    if (d.placeId || q.length < 3 || (kind !== 'place' && kind !== 'stay')) return [];
    return Object.values(places).filter((p) => norm(p.name).includes(q)).slice(0, 4);
  }, [d.title, d.placeId, kind, places]);

  const link = (p: Place) => up({ placeId: p.id, title: p.name, dur: kind === 'place' ? p.typicalMinutes : d.dur, cat: kind === 'stay' ? 'stay' : p.category === 'food' ? 'food' : p.category === 'stay' ? 'stay' : 'sight', pin: undefined });

  const nights = d.checkIn && d.checkOut ? nightsBetween(d.checkIn, d.checkOut) : undefined;
  const flightDur = d.departs !== undefined && d.arrives !== undefined ? (() => { const x = d.arrives + (d.nextDay ? 1440 : 0) - d.departs; return x >= 0 ? x : x + 1440; })() : 0;
  const legsBlocked = kind === 'flight' && d.round && d.rLegs.some((l, i) => i < d.rLegs.length - 1 && !(l.to ?? '').trim());
  const blocked = (kind === 'flight' && !d.fFrom.trim() && !d.fTo.trim()) || legsBlocked;

  const save = () => {
    const cost = parseAmount(d.amount);
    const base: Stop = {
      id: existing?.id ?? uid(), kind, placeId: d.placeId, title: '', start: undefined, durationMin: d.dur, cost,
      currency: d.currency !== tripCur ? d.currency : undefined, category: 'other',
      notes: d.notes.trim() || undefined, suggestion: d.suggestion.trim() || undefined,
      split: cost > 0 && d.split && !(kind === 'flight' && isBack) ? d.split : undefined,
    };
    let stop: Stop;
    if (kind === 'flight') {
      stop = {
        ...base, title: flightTitle(d.fFrom, d.fTo), category: 'transport', start: d.departs, durationMin: flightDur, placeId: undefined,
        flight: {
          from: airport(d.fFrom), to: airport(d.fTo), airline: d.airline.trim() || undefined, number: d.number.trim().toUpperCase() || undefined,
          departs: d.departs, arrives: d.arrives, nextDay: d.arrives !== undefined && d.nextDay ? true : undefined,
          connection: isBack ? undefined : d.connection || undefined, ref: d.ref.trim() || undefined,
          ticket: existing?.flight?.ticket, leg: existing?.flight?.leg,
        },
      };
      if (isBack) { stop.cost = 0; stop.currency = existing?.currency; }
    } else if (kind === 'stay') {
      stop = {
        ...base, title: d.title.trim() || 'Hotel', category: 'stay', start: d.start, durationMin: 0, pin: d.placeId ? undefined : d.pin,
        stay: { checkIn: d.checkIn, checkOut: d.checkOut, ref: d.ref.trim() || undefined },
      };
    } else if (kind === 'move') {
      stop = {
        ...base, title: moveTitle(d.mode, d.mFrom, d.mTo), category: 'transport', start: d.start, placeId: undefined,
        move: { mode: d.mode, from: d.mFrom.trim() || undefined, to: d.mTo.trim() || undefined },
      };
    } else {
      stop = { ...base, title: d.title.trim() || 'Untitled stop', category: d.cat, start: d.start, pin: d.placeId ? undefined : d.pin };
    }
    if (kind === 'place' || kind === 'stay') {
      stop.visited = d.visited || undefined;
      stop.visitedAt = d.visited ? existing?.visitedAt ?? nowMs() : undefined;
      stop.actualStart = d.visited ? d.actualStart : undefined;
      stop.actualMin = d.visited ? d.actualMin : undefined;
      if (!d.placeId) { stop.rating = d.rating || undefined; stop.review = d.review.trim() || undefined; }
    }
    stop.photos = d.photos.length ? d.photos : undefined;
    // A flight that continues a ticketed one is part of the same ticket and the same direction; its price is already on the ticket.
    if (kind === 'flight' && !existing && d.connection && prevFlight?.flight?.ticket && stop.flight) {
      stop.flight = { ...stop.flight, ticket: prevFlight.flight.ticket, leg: prevFlight.flight.leg };
    }
    const gone = (existing?.photos ?? []).filter((u) => !d.photos.includes(u));
    if (gone.length) forgetPhotos(gone);
    if (kind === 'flight' && d.round && !existing?.flight?.ticket && stop.flight) {
      // One ticket for both ways: the price stays on this leg and counts once; the way back is its own leg.
      const ticket = uid();
      stop.flight = { ...stop.flight, ticket, leg: 'out' };
      const backs: Stop[] = d.rLegs.map((l, i) => {
        const rf = legFrom(i).trim() || d.fTo;
        const rt = legTo(i).trim() || d.fFrom;
        const dur = l.departs !== undefined && l.arrives !== undefined ? (() => { const x = l.arrives + (l.next ? 1440 : 0) - l.departs; return x >= 0 ? x : x + 1440; })() : 0;
        return {
          id: uid(), kind: 'flight', title: flightTitle(rf, rt), start: l.departs, durationMin: dur, cost: 0, currency: stop.currency, category: 'transport',
          flight: {
            from: airport(rf), to: airport(rt), airline: d.airline.trim() || undefined, number: l.number.trim().toUpperCase() || undefined,
            departs: l.departs, arrives: l.arrives, nextDay: l.arrives !== undefined && l.next ? true : undefined,
            connection: i > 0 ? true : undefined, ref: d.ref.trim() || undefined, ticket, leg: 'back',
          },
        } as Stop;
      });
      saveTicket(ed.tripId, ed.dayId, stop, backs, d.rDay, existing ? undefined : ed.afterId);
    } else {
      saveStop(ed.tripId, ed.dayId, stop, existing ? undefined : ed.afterId);
    }
    // What happened on the trip also counts in the passport and as a review of the place.
    if (d.placeId && d.visited && !marks[d.placeId]?.visited) toggleVisited(d.placeId);
    if (d.placeId && d.rating > 0) ratePlace(d.placeId, d.rating, d.review);
    fire(); success(); toast(existing ? 'Updated' : 'Added to your trip');
    setTimeout(close, 220);
  };

  const showVisit = kind === 'place' || kind === 'stay';

  return (
    <>
      {kind === 'flight' && (
        <>
          <Field label="From">
            <Input value={d.fFrom} onChangeText={(v) => up({ fFrom: v })} placeholder="Airport or city, e.g. LHE" autoCapitalize="characters" autoCorrect={false} />
          </Field>
          <Field label="To">
            <Input value={d.fTo} onChangeText={(v) => up({ fTo: v })} placeholder="e.g. DXB" autoCapitalize="characters" autoCorrect={false} />
          </Field>
          {!isBack && (
            <Field label="Connection">
              <Chip label="Continues the flight before it" icon="git-merge-outline" active={d.connection} onPress={() => up({ connection: !d.connection })} />
            </Field>
          )}
          {existing?.flight?.ticket && (isBack || ticketLegs > 1) && (
            <Text variant="small" muted>
              {isBack ? 'The way back of a return ticket. Its price is counted once, on the way out.' : `Part of a ticket with ${ticketLegs} flights. One price covers them all.`}
            </Text>
          )}
          <Field label="Airline and flight number · optional">
            <Input value={d.airline} onChangeText={(v) => up({ airline: v })} placeholder="Airline (optional)" />
            <Input value={d.number} onChangeText={(v) => up({ number: v })} placeholder="Flight number (optional), e.g. EK623" autoCapitalize="characters" autoCorrect={false} />
          </Field>
          <OptionalTime label="Departs" value={d.departs} onChange={(v) => up({ departs: v })} fallback={8 * 60} />
          <OptionalTime label="Lands" value={d.arrives} onChange={(v) => up({ arrives: v })} fallback={12 * 60} />
          {d.arrives !== undefined && (
            <Field label="Lands the next day?">
              <Chip label="Next day (+1)" icon="moon-outline" active={d.nextDay} onPress={() => up({ nextDay: !d.nextDay })} />
            </Field>
          )}
          <Field label="Booking reference">
            <Input value={d.ref} onChangeText={(v) => up({ ref: v })} placeholder="Optional" autoCapitalize="characters" autoCorrect={false} />
          </Field>
          {!existing?.flight?.ticket && trip && (
            <>
              <Field label="Return ticket">
                <Chip label={d.round ? 'Return flight included' : 'Add the return flight'} icon="swap-horizontal" active={d.round} onPress={() => up({ round: !d.round })} />
              </Field>
              {d.round && (
                <>
                  <Text variant="small" muted>One ticket price covers both ways. It is counted once in your budget.</Text>
                  <Field label="Return day">
                    <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
                      {trip.days.map((x, i) => (i < dayIdx ? null : <Chip key={x.id} label={`Day ${i + 1}`} active={d.rDay === x.id} onPress={() => up({ rDay: x.id })} />))}
                      <Chip label="New day" icon="add" active={d.rDay === 'new'} onPress={() => up({ rDay: 'new' })} />
                    </View>
                  </Field>
                  {d.rLegs.map((l, i) => {
                    const last = i === d.rLegs.length - 1;
                    return (
                      <View key={i} style={{ gap: space.md }}>
                        <Text variant="tiny" faint>{d.rLegs.length > 1 ? `FLIGHT BACK ${i + 1} OF ${d.rLegs.length}` : 'FLIGHT BACK'}</Text>
                        {i === 0 ? (
                          <Field label="Coming back from">
                            <Input value={l.from ?? d.fTo} onChangeText={(v) => upLeg(0, { from: v })} placeholder="Airport or city" autoCapitalize="characters" autoCorrect={false} />
                          </Field>
                        ) : (
                          <Text variant="small" muted>Leaves from {legFrom(i) || 'the connecting airport'}</Text>
                        )}
                        <Field label={last ? 'Landing at' : 'Connecting at'}>
                          <Input value={legTo(i)} onChangeText={(v) => upLeg(i, { to: v })} placeholder={last ? 'Airport or city' : 'Connecting airport, e.g. IST'} autoCapitalize="characters" autoCorrect={false} />
                        </Field>
                        <Field label="Flight number · optional">
                          <Input value={l.number} onChangeText={(v) => upLeg(i, { number: v })} placeholder="Optional, e.g. EK624" autoCapitalize="characters" autoCorrect={false} />
                        </Field>
                        <OptionalTime label="Departs" value={l.departs} onChange={(v) => upLeg(i, { departs: v })} fallback={20 * 60} />
                        <OptionalTime label="Lands" value={l.arrives} onChange={(v) => upLeg(i, { arrives: v })} fallback={23 * 60} />
                        {l.arrives !== undefined && (
                          <Field label="Lands the next day?">
                            <Chip label="Next day (+1)" icon="moon-outline" active={l.next} onPress={() => upLeg(i, { next: !l.next })} />
                          </Field>
                        )}
                        {i > 0 && <Button label="Remove this connecting flight" kind="soft" size="md" onPress={() => removeLeg(i)} full />}
                      </View>
                    );
                  })}
                  <Chip label="Add a connecting flight on the way back" icon="git-merge-outline" onPress={addLeg} />
                  {legsBlocked && <Text variant="small" color={c.warning}>Fill in the connecting airport before saving.</Text>}
                </>
              )}
            </>
          )}
        </>
      )}

      {kind === 'move' && (
        <>
          <Field label="How you travelled">
            <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
              {MODES.map((m) => <Chip key={m.value} label={m.label} icon={m.icon} active={d.mode === m.value} onPress={() => up({ mode: m.value })} />)}
            </View>
          </Field>
          <Field label="From">
            <Input value={d.mFrom} onChangeText={(v) => up({ mFrom: v })} placeholder="Where you set off" />
          </Field>
          <Field label="To">
            <Input value={d.mTo} onChangeText={(v) => up({ mTo: v })} placeholder="Where you were going" />
          </Field>
          <Field label="How long">
            <Stepper value={d.dur} onChange={(v) => up({ dur: v })} step={5} format={fmtDuration} min={5} max={12 * 60} />
          </Field>
          <OptionalTime label="Set off at" value={d.start} onChange={(v) => up({ start: v })} />
        </>
      )}

      {(kind === 'place' || kind === 'stay') && (
        <>
          <Field label={kind === 'stay' ? 'Hotel or stay' : 'What'}>
            <Input value={d.title} onChangeText={(v) => up({ title: v, placeId: linked && v !== linked.name ? undefined : d.placeId })} placeholder={kind === 'stay' ? 'Hotel, hostel, apartment…' : 'Place or activity'} />
            {linked ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                <Chip label={`Offto place · ${linked.name}`} icon="location" active onPress={() => up({ placeId: undefined })} />
                <Text variant="tiny" faint>TAP TO UNLINK</Text>
              </View>
            ) : matches.length > 0 ? (
              <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
                {matches.map((p) => <Chip key={p.id} label={p.name} icon="location-outline" onPress={() => link(p)} />)}
              </View>
            ) : null}
          </Field>
          {!linked && <PinField value={d.pin} onChange={(pin) => up({ pin })} query={d.title} />}
        </>
      )}

      {kind === 'stay' && (
        <>
          <OptionalDate label="Check in" value={d.checkIn} onChange={(v) => up({ checkIn: v })} anchor={day?.date} anchorLabel={day?.date ? 'This day' : 'Today'} />
          <OptionalDate label="Check out" value={d.checkOut} onChange={(v) => up({ checkOut: v })} anchor={d.checkIn ?? day?.date} anchorLabel="Next day" chipOffset={1} />
          {nights !== undefined && <Text variant="small" muted>{nights} {nights === 1 ? 'night' : 'nights'}</Text>}
          <OptionalTime label="Check-in time" value={d.start} onChange={(v) => up({ start: v })} fallback={14 * 60} />
          <Field label="Booking reference">
            <Input value={d.ref} onChangeText={(v) => up({ ref: v })} placeholder="Optional" autoCapitalize="characters" autoCorrect={false} />
          </Field>
        </>
      )}

      {kind === 'place' && (
        <>
          <OptionalTime label="Starts at" value={d.start} onChange={(v) => up({ start: v })} />
          <Field label="How long">
            <Stepper value={d.dur} onChange={(v) => up({ dur: v })} step={15} format={fmtDuration} min={15} max={12 * 60} />
          </Field>
          <Field label="Type">
            <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
              {STOP_CATS.map((k) => <Chip key={k.value} label={k.label} icon={k.icon} active={d.cat === k.value} onPress={() => up({ cat: k.value })} />)}
            </View>
          </Field>
        </>
      )}

      {!isBack && (
        <PriceField
          label={kind === 'move' ? 'Fare' : kind === 'stay' ? 'Total price' : kind === 'flight' && (d.round || existing?.flight?.ticket) ? 'Ticket price, all flights on it' : 'Price'}
          amount={d.amount} onAmount={(v) => up({ amount: v })} currency={d.currency} onCurrency={(v) => up({ currency: v })}
          tripCurrency={tripCur} also={Object.keys(trip?.rates ?? {})}
        />
      )}
      {!isBack && parseAmount(d.amount) > 0 && <SplitField people={trip?.people ?? []} value={d.split} onChange={(v) => up({ split: v })} />}

      <Field label="Photos from here">
        <PhotoStrip
          photos={d.photos}
          onAdd={async () => { const got = await pickPhotos(12 - d.photos.length); if (got.length) up({ photos: [...d.photos, ...got] }); }}
          onRemove={(u) => up({ photos: d.photos.filter((x) => x !== u) })}
          onOpen={(i) => useUI.getState().openViewer(d.photos, i)}
        />
      </Field>

      <Field label="Notes">
        <Input value={d.notes} onChangeText={(v) => up({ notes: v })} placeholder="Tickets, meeting point, reminders…" multiline style={{ minHeight: 76, paddingTop: 12, textAlignVertical: 'top' }} />
      </Field>

      {showVisit && (
        <>
          <Field label="After you went">
            <Chip label={d.visited ? 'Visited' : 'Mark as visited'} icon={d.visited ? 'checkmark-circle' : 'eye-outline'} active={d.visited} onPress={() => up({ visited: !d.visited })} />
          </Field>
          {d.visited && (
            <>
              {kind === 'place' && (
                <>
                  <OptionalTime label="You got there at" value={d.actualStart} onChange={(v) => up({ actualStart: v })} fallback={d.start ?? 9 * 60} />
                  <Field label="Time you spent">
                    <Stepper value={d.actualMin} onChange={(v) => up({ actualMin: v })} step={15} format={fmtDuration} min={15} max={24 * 60} />
                  </Field>
                </>
              )}
              <Field label="Your rating">
                <Stars value={d.rating} onChange={(v) => up({ rating: v })} />
                <Input value={d.review} onChangeText={(v) => up({ review: v })} placeholder="How was it?" multiline style={{ minHeight: 76, paddingTop: 12, textAlignVertical: 'top' }} />
              </Field>
            </>
          )}
        </>
      )}

      <Field label="What I'd change next time">
        <Input value={d.suggestion} onChangeText={(v) => up({ suggestion: v })} placeholder="Go earlier, skip it, book ahead…" multiline style={{ minHeight: 60, paddingTop: 12, textAlignVertical: 'top' }} />
      </Field>

      <SheetFooter>
        <View>
          <Button label={existing ? 'Save changes' : 'Add to day'} onPress={save} disabled={blocked} full />
          <PulseRing trigger={tick} color={c.accent} radius={radius.pill} />
        </View>
        {existing && (
          <Button label="Remove" kind="danger" size="md" onPress={() => { removeStop(ed.tripId, ed.dayId, existing.id); toast('Removed'); close(); }} full />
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
  const [dated, setDated] = useState(true);
  const [days, setDays] = useState(3);
  const [budget, setBudget] = useState('');
  const [currency, setCurrency] = useState(defCurrency);
  const { tick, fire } = usePulse();
  const startDate = addDaysISO(todayISO(), offset);

  const create = () => {
    const id = createTrip({ title, destination, startDate: dated ? startDate : undefined, dayCount: days, currency, budget: parseAmount(budget) });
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
      <Field label={dated ? `Starts ${fmtDay(startDate)}` : 'Dates · not set yet'}>
        <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
          <Chip label="Dates later" icon="calendar-clear-outline" active={!dated} onPress={() => setDated(false)} />
          {[{ l: 'Today', o: 0 }, { l: 'Next week', o: 7 }, { l: 'In a month', o: 30 }].map((o) => (
            <Chip key={o.l} label={o.l} active={dated && offset === o.o} onPress={() => { setDated(true); setOffset(o.o); }} />
          ))}
        </View>
        {dated && <Stepper value={offset} onChange={setOffset} step={1} format={() => fmtDay(startDate)} min={0} />}
      </Field>
      <Field label="How many days">
        <Stepper value={days} onChange={setDays} step={1} format={(v) => `${v} ${v === 1 ? 'day' : 'days'}`} min={1} max={30} />
      </Field>
      <Field label="Budget (optional)">
        <Input value={budget} onChangeText={setBudget} placeholder="0" keyboardType="decimal-pad" />
        <CurrencyField value={currency} onChange={setCurrency} />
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
    const timed = day.stops.filter((s) => s.start !== undefined);
    const start = timed.length ? Math.min(Math.max(...timed.map((s) => s.start! + s.durationMin)), 22 * 60) : 9 * 60;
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
            <Text variant="small" muted>{tripRange(t.days)}</Text>
          </Tap>
        ))}
      </View>
      {trip && (
        <Field label="Which day?">
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {trip.days.map((d, i) => <Chip key={d.id} label={d.date ? `Day ${i + 1} · ${fmtDay(d.date)}` : `Day ${i + 1}`} onPress={() => add(d.id)} />)}
          </View>
        </Field>
      )}
    </>
  );
}
