import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { radius, space, useTheme } from '@/theme';
import { useApp } from '@/store';
import { useUI } from '@/store/ui';
import { useSettings } from '@/store/settings';
import type { FuelType, MoveMode, Pin, Place, PostType, Split, Stop, StopCategory, StopKind, Vehicle } from '@/data/types';
import { quickStop } from '@/lib/quickStop';
import { addDaysISO, fmtDay, fmtDuration, money, nightsBetween, parseAmount, todayISO, tripRange, uid } from '@/lib/format';
import { norm } from '@/lib/search';
import { FUELS, MODES, VEHICLE_INFO, airport, driveTitle, flightTitle, fuelOf, fuelTitle, moveTitle, station, trainTitle } from '@/lib/tripKinds';
import { clockMinutes, fuelMath, pathFromRows, rideOf, rowsFromPath, type PinRow } from '@/lib/ride';
import { myReview } from '@/store/selectors';
import { success } from '@/lib/haptics';
import { whereLine } from '@/lib/flags';
import { forgetPhotos, pickPhotos } from '@/lib/photos';
import { Image } from 'expo-image';
import { Icon } from '@/components/Icon';
import { RubberSheet, SheetFooter } from './RubberSheet';
import { Button, Chip, Input, Tap, Text } from './ui';
import { CurrencyField, DateTyped, Field, MonthGrid, OptionalDate, OptionalTime, PinField, PinsField, PriceField, SplitField, Stars, Stepper } from './forms';
import { effectiveStatus } from '@/lib/tripStatus';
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
  const [sent, setSent] = useState(false);
  const { tick, fire } = usePulse();

  const ok = !sent && body.trim().length > 2 && (type !== 'best_time' || months.length > 0);
  const post = () => {
    addPost({ placeId, type, body: body.trim(), months: type === 'best_time' ? months : undefined });
    // The post is saved already. The button says so for a moment before the sheet closes, so the end of the job is seen.
    setSent(true); fire(); success(); toast('Posted');
    setTimeout(close, 700);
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
        style={{ minHeight: 110, paddingTop: 16, textAlignVertical: 'top' }}
      />
      <SheetFooter>
        <View>
          <Button label={sent ? 'Sent' : 'Post'} icon={sent ? 'checkmark' : 'paper-plane'} onPress={sent ? undefined : post} disabled={!ok && !sent} full />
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
    toast(`Rated ${rating}/5${visited ? '' : ', marked as visited'}${place ? `: ${place.name}` : ''}`);
    setTimeout(close, 240);
  };
  const remove = () => {
    removeRating(placeId);
    toast('Rating removed');
    close();
  };

  return (
    <>
      <Text variant="body" muted>{place?.name}{place ? `, ${whereLine(place)}` : ''}</Text>
      <View style={{ alignItems: 'center', gap: 4 }}>
        <Stars value={rating} onChange={setRating} size={44} />
        <Text variant="bodyStrong" color={rating ? c.accentInk : c.textFaint}>{rating ? RATING_WORDS[rating] : 'Tap a star'}</Text>
      </View>
      <Input
        value={comment} onChangeText={setComment} multiline maxLength={600}
        placeholder="What would you tell the next traveller? (optional)"
        style={{ minHeight: 110, paddingTop: 16, textAlignVertical: 'top' }}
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

const TITLES: Record<StopKind, string> = { place: 'place', flight: 'flight', train: 'train', drive: 'road trip', fuel: 'fuel stop', stay: 'hotel', move: 'journey' };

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
  visited: boolean; skipped: boolean; actualStart?: number; actualMin: number; rating: number; review: string;
  photos: string[];
  /** Time on board, typed (0 = use the clock times). Class and seat are for trains. */
  minutes: number; cls: string; seat: string;
  /** A road trip: how, from, to, the distance typed, and its pins. */
  vehicle: Vehicle; dFrom: string; dTo: string; distance: string; pins: PinRow[];
  /** A fuel stop. */
  fuel: FuelType; station: string; fAmount: string; pricePer: string; odo: string; driveId?: string;
  /** Return flight, bought on the same ticket. */
  round: boolean; rDay: string; rLegs: RLeg[];
}

/** One flight on the way back. `from` and `to` stay empty until typed: the first leg then leaves from where the outbound landed, and the last lands where it began. */
interface RLeg { from?: string; to?: string; number: string; departs?: number; arrives?: number; next: boolean }

/** How long a journey took. Optional: the clock times are used when this is left alone, and it matters when they span time zones. */
function TimeTaken({ minutes, onChange, clock, label = 'Time on board' }: { minutes: number; onChange: (v: number) => void; clock?: number; label?: string }) {
  return (
    <Field label={`${label} (optional)`}>
      <Stepper value={minutes} onChange={onChange} step={15} format={(v) => (v > 0 ? fmtDuration(v) : clock ? `${fmtDuration(clock)} from the clock times` : 'Not set')} min={0} max={72 * 60} />
      {minutes > 0 && clock !== undefined && clock !== minutes && <Text variant="tiny" faint>The clock times alone give {fmtDuration(clock)}. This one wins, so time zones do not throw it off.</Text>}
    </Field>
  );
}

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
            <Icon name="close" size={16} color={c.bg} />
          </Tap>
        </View>
      ))}
      {photos.length < 12 && (
        <Tap onPress={onAdd} accessibilityRole="button" accessibilityLabel="Add photos" style={{ width: 84, height: 84, borderRadius: radius.md, borderWidth: 1, borderStyle: 'dashed', borderColor: c.border, alignItems: 'center', justifyContent: 'center', gap: 4 }}>
          <Icon name="image-outline" size={22} color={c.textMuted} />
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
  const ride = kind === 'flight' || kind === 'train';
  const rideInfo = existing ? rideOf(existing) : undefined;
  // Words that change between a flight and a train.
  const V = kind === 'train'
    ? { noun: 'train', hub: 'station', place: 'Station or city, e.g. Lahore', carrier: 'Operator', carrierPh: 'Railway or company (optional)', number: 'Train number', numberPh: 'Train number (optional), e.g. 15UP', back: 'TRAIN BACK', arrives: 'Arrives', bareMode: 'Train' }
    : { noun: 'flight', hub: 'airport', place: 'Airport or city, e.g. LHE', carrier: 'Airline', carrierPh: 'Airline (optional)', number: 'Flight number', numberPh: 'Flight number (optional), e.g. EK623', back: 'FLIGHT BACK', arrives: 'Lands', bareMode: 'Flight' };
  const hubName = (s: string) => (kind === 'train' ? station(s) : airport(s));
  const rideTitle = (a: string, b: string) => (kind === 'train' ? trainTitle(a, b) : flightTitle(a, b));
  const tripCur = trip?.currency ?? 'USD';
  const seed = (existing?.placeId ?? ed.placeId) ? places[(existing?.placeId ?? ed.placeId)!] : undefined;

  // The flight (or train) just before where a new one goes: it supplies the place it leaves from, and the ticket a connection belongs to.
  const prevFlight = (() => {
    if (!trip) return undefined;
    let f: Stop | undefined;
    for (const dd of trip.days) {
      if (dd.id === ed.dayId) {
        const stops = ed.afterId ? dd.stops.slice(0, dd.stops.findIndex((s) => s.id === ed.afterId) + 1) : dd.stops;
        stops.forEach((s) => { if (s.kind === kind && s.id !== existing?.id) f = s; });
        break;
      }
      dd.stops.forEach((s) => { if (s.kind === kind) f = s; });
    }
    return f;
  })();
  const drives = trip ? trip.days.flatMap((x) => x.stops).filter((s) => s.kind === 'drive') : [];
  const mine = seed ? myReview(seed.id, posts) : undefined;
  const dayIdx = trip ? trip.days.findIndex((x) => x.id === ed.dayId) : 0;
  // The way back defaults to the last day, or to a new day when this is already the last one.
  const defaultReturnDay = trip && dayIdx >= 0 && dayIdx < trip.days.length - 1 ? trip.days[trip.days.length - 1].id : 'new';
  const ticketLegs = rideInfo?.ticket && trip ? trip.days.flatMap((x) => x.stops).filter((s) => rideOf(s)?.ticket === rideInfo.ticket).length : 0;
  // The way back of a ticket carries no price of its own, unless the outbound leg was removed and the price moved here.
  const isBack = rideInfo?.leg === 'back' && !(existing!.cost > 0);

  const [d, setD] = useState<Draft>(() => ({
    title: existing?.title ?? seed?.name ?? '',
    placeId: existing?.placeId ?? ed.placeId,
    start: existing?.start,
    dur: existing?.durationMin ?? (kind === 'move' ? 20 : kind === 'fuel' ? 15 : ride || kind === 'stay' || kind === 'drive' ? 0 : seed?.typicalMinutes ?? 60),
    amount: existing?.cost ? String(existing.cost) : '',
    currency: existing?.currency ?? tripCur,
    cat: existing?.category ?? (seed?.category === 'food' ? 'food' : seed?.category === 'stay' ? 'stay' : 'sight'),
    notes: existing?.notes ?? '', suggestion: existing?.suggestion ?? '', pin: existing?.pin, split: existing?.split,
    fFrom: rideInfo?.from ?? (prevFlight ? rideOf(prevFlight)?.to : undefined) ?? '', fTo: rideInfo?.to ?? '',
    airline: existing?.flight?.airline ?? existing?.train?.operator ?? '', number: rideInfo?.number ?? '',
    departs: rideInfo?.departs ?? existing?.drive?.departs, arrives: rideInfo?.arrives ?? existing?.drive?.arrives,
    nextDay: rideInfo?.nextDay ?? existing?.drive?.nextDay ?? false, connection: rideInfo?.connection ?? false, ref: rideInfo?.ref ?? existing?.drive?.ref ?? existing?.stay?.ref ?? '',
    checkIn: existing?.stay?.checkIn ?? (kind === 'stay' ? day?.date : undefined), checkOut: existing?.stay?.checkOut,
    mode: existing?.move?.mode ?? 'cab', mFrom: existing?.move?.from ?? ed.from ?? '', mTo: existing?.move?.to ?? ed.to ?? '',
    // A stop added to a trip that is already over starts as done: the traveller is writing down what happened.
    visited: existing?.visited ?? (!existing && !!trip && effectiveStatus(trip, todayISO()) === 'done'), skipped: existing?.skipped ?? false, actualStart: existing?.actualStart,
    actualMin: existing?.actualMin ?? existing?.durationMin ?? seed?.typicalMinutes ?? 60,
    rating: mine?.rating ?? existing?.rating ?? 0, review: mine?.body ?? existing?.review ?? '',
    photos: existing?.photos ?? [],
    minutes: rideInfo?.minutes ?? existing?.drive?.minutes ?? 0, cls: existing?.train?.cls ?? '', seat: existing?.train?.seat ?? '',
    vehicle: existing?.drive?.vehicle ?? 'own', dFrom: existing?.drive?.from ?? '', dTo: existing?.drive?.to ?? '',
    distance: existing?.drive?.distanceKm ? String(existing.drive.distanceKm) : '', pins: rowsFromPath(existing?.drive?.path),
    fuel: existing?.fuel?.fuel ?? 'petrol', station: existing?.fuel?.station ?? '', fAmount: existing?.fuel?.amount ? String(existing.fuel.amount) : '',
    pricePer: existing?.fuel?.pricePer ? String(existing.fuel.pricePer) : '', odo: existing?.fuel?.odometerKm ? String(existing.fuel.odometerKm) : '',
    driveId: existing?.fuel?.driveId ?? ed.driveId ?? (kind === 'fuel' && drives.length ? drives[drives.length - 1].id : undefined),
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
  // Only searches while a place or hotel is being typed; the React Compiler memoizes this for us.
  const q = norm(d.title);
  const matches = d.placeId || q.length < 3 || (kind !== 'place' && kind !== 'stay')
    ? []
    : Object.values(places).filter((p) => norm(p.name).includes(q)).slice(0, 4);

  const link = (p: Place) => up({ placeId: p.id, title: p.name, dur: kind === 'place' ? p.typicalMinutes : d.dur, cat: kind === 'stay' ? 'stay' : p.category === 'food' ? 'food' : p.category === 'stay' ? 'stay' : 'sight', pin: undefined });

  const nights = d.checkIn && d.checkOut ? nightsBetween(d.checkIn, d.checkOut) : undefined;
  const clockDur = clockMinutes(d.departs, d.arrives, d.nextDay);
  const flightDur = d.minutes > 0 ? d.minutes : clockDur ?? 0;
  const fm = kind === 'fuel' ? fuelMath(parseAmount(d.fAmount) || undefined, parseAmount(d.pricePer) || undefined, parseAmount(d.amount) || undefined) : null;
  const legsBlocked = ride && d.round && d.rLegs.some((l, i) => i < d.rLegs.length - 1 && !(l.to ?? '').trim());
  const blocked = (ride && !d.fFrom.trim() && !d.fTo.trim()) || legsBlocked;

  // The first price stays as the plan when the real one differs. Done: the new price is the real one. Not done: a changed price is a change of plan.
  const wasPlanned = existing ? existing.plannedCost ?? existing.cost : undefined;
  const plannedAfter = (cost: number) => {
    if (!existing || isBack) return undefined;
    if (d.visited) return wasPlanned !== undefined && wasPlanned !== cost ? wasPlanned : undefined;
    return existing.plannedCost !== undefined && cost === existing.cost ? existing.plannedCost : undefined;
  };

  const save = () => {
    const cost = fm?.total ?? parseAmount(d.amount);
    const base: Stop = {
      id: existing?.id ?? uid(), kind, placeId: d.placeId, title: '', start: undefined, durationMin: d.dur, cost,
      currency: d.currency !== tripCur ? d.currency : undefined, category: 'other',
      notes: d.notes.trim() || undefined, suggestion: d.suggestion.trim() || undefined,
      split: cost > 0 && d.split && !(ride && isBack) ? d.split : undefined,
      addedOnTrip: existing?.addedOnTrip,
      plannedCost: plannedAfter(cost),
    };
    let stop: Stop;
    if (ride) {
      const leg = {
        from: hubName(d.fFrom), to: hubName(d.fTo), number: d.number.trim().toUpperCase() || undefined,
        departs: d.departs, arrives: d.arrives, nextDay: d.arrives !== undefined && d.nextDay ? true : undefined,
        connection: isBack ? undefined : d.connection || undefined, ref: d.ref.trim() || undefined,
        ticket: rideInfo?.ticket, leg: rideInfo?.leg, minutes: d.minutes > 0 ? d.minutes : undefined,
      };
      stop = {
        ...base, title: rideTitle(d.fFrom, d.fTo), category: 'transport', start: d.departs, durationMin: flightDur, placeId: undefined,
        ...(kind === 'train'
          ? { train: { ...leg, operator: d.airline.trim() || undefined, cls: d.cls.trim() || undefined, seat: d.seat.trim() || undefined } }
          : { flight: { ...leg, airline: d.airline.trim() || undefined } }),
      };
      if (isBack) { stop.cost = 0; stop.currency = existing?.currency; }
    } else if (kind === 'drive') {
      const path = pathFromRows(d.pins);
      const km = parseAmount(d.distance);
      stop = {
        ...base, title: driveTitle(d.vehicle, d.dFrom, d.dTo), category: 'transport', start: d.departs, placeId: undefined, durationMin: flightDur,
        drive: {
          vehicle: d.vehicle, from: d.dFrom.trim() || undefined, to: d.dTo.trim() || undefined, departs: d.departs, arrives: d.arrives,
          nextDay: d.arrives !== undefined && d.nextDay ? true : undefined, minutes: d.minutes > 0 ? d.minutes : undefined,
          distanceKm: km > 0 ? km : undefined, path: path.length ? path : undefined, ref: d.ref.trim() || undefined,
        },
      };
    } else if (kind === 'fuel') {
      const amt = parseAmount(d.fAmount), odo = parseAmount(d.odo);
      stop = {
        ...base, title: fuelTitle(d.fuel, d.station), category: 'transport', start: d.start, placeId: undefined, pin: d.pin,
        fuel: { fuel: d.fuel, station: d.station.trim() || undefined, amount: amt > 0 ? amt : undefined, pricePer: fm?.pricePer, odometerKm: odo > 0 ? odo : undefined, driveId: d.driveId },
      };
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
    stop.visited = d.visited || undefined;
    stop.skipped = d.skipped || undefined;
    stop.visitedAt = d.visited ? existing?.visitedAt ?? nowMs() : undefined;
    if (kind === 'place' || kind === 'stay') {
      stop.actualStart = d.visited ? d.actualStart : undefined;
      stop.actualMin = d.visited ? d.actualMin : undefined;
      if (!d.placeId) { stop.rating = d.rating || undefined; stop.review = d.review.trim() || undefined; }
    }
    stop.photos = d.photos.length ? d.photos : undefined;
    // A flight that continues a ticketed one is part of the same ticket and the same direction; its price is already on the ticket.
    const prevRide = prevFlight ? rideOf(prevFlight) : undefined;
    if (ride && !existing && d.connection && prevRide?.ticket && rideOf(stop)) {
      Object.assign(rideOf(stop)!, { ticket: prevRide.ticket, leg: prevRide.leg });
    }
    const gone = (existing?.photos ?? []).filter((u) => !d.photos.includes(u));
    if (gone.length) forgetPhotos(gone);
    if (ride && d.round && !rideInfo?.ticket && rideOf(stop)) {
      // One ticket for both ways: the price stays on this leg and counts once; the way back is its own leg.
      const ticket = uid();
      Object.assign(rideOf(stop)!, { ticket, leg: 'out' });
      const backs: Stop[] = d.rLegs.map((l, i) => {
        const rf = legFrom(i).trim() || d.fTo;
        const rt = legTo(i).trim() || d.fFrom;
        const backLeg = { from: hubName(rf), to: hubName(rt), number: l.number.trim().toUpperCase() || undefined, departs: l.departs, arrives: l.arrives, nextDay: l.arrives !== undefined && l.next ? true : undefined, connection: i > 0 ? true : undefined, ref: d.ref.trim() || undefined, ticket, leg: 'back' as const };
        const dur = l.departs !== undefined && l.arrives !== undefined ? (() => { const x = l.arrives + (l.next ? 1440 : 0) - l.departs; return x >= 0 ? x : x + 1440; })() : 0;
        return {
          id: uid(), kind, title: rideTitle(rf, rt), start: l.departs, durationMin: dur, cost: 0, currency: stop.currency, category: 'transport',
          ...(kind === 'train' ? { train: { ...backLeg, operator: d.airline.trim() || undefined } } : { flight: { ...backLeg, airline: d.airline.trim() || undefined } }),
        } as Stop;
      });
      saveTicket(ed.tripId, ed.dayId, stop, backs, d.rDay, existing ? undefined : ed.afterId);
    } else {
      saveStop(ed.tripId, ed.dayId, stop, existing ? undefined : ed.afterId);
    }
    // What happened on the trip also counts in the passport and as a review of the place.
    if (d.placeId && d.visited && !marks[d.placeId]?.visited) toggleVisited(d.placeId);
    if (d.placeId && d.visited && d.rating > 0) ratePlace(d.placeId, d.rating, d.review);
    fire(); success(); toast(existing ? 'Updated' : 'Added to your trip');
    setTimeout(close, 220);
  };

  const showVisit = kind === 'place' || kind === 'stay';

  return (
    <>
      {ride && (
        <>
          <Field label="From">
            <Input value={d.fFrom} onChangeText={(v) => up({ fFrom: v })} placeholder={V.place} autoCapitalize={kind === 'flight' ? 'characters' : 'words'} autoCorrect={false} />
          </Field>
          <Field label="To">
            <Input value={d.fTo} onChangeText={(v) => up({ fTo: v })} placeholder={kind === 'flight' ? 'e.g. DXB' : 'Station or city'} autoCapitalize={kind === 'flight' ? 'characters' : 'words'} autoCorrect={false} />
          </Field>
          {!isBack && (
            <Field label="Connection">
              <Chip label={`Continues the ${V.noun} before it`} icon="git-merge-outline" active={d.connection} onPress={() => up({ connection: !d.connection })} />
            </Field>
          )}
          {rideInfo?.ticket && (isBack || ticketLegs > 1) && (
            <Text variant="small" muted>
              {isBack ? 'The way back of a return ticket. Its price is counted once, on the way out.' : `Part of a ticket with ${ticketLegs} ${V.noun}s. One price covers them all.`}
            </Text>
          )}
          <Field label={`${V.carrier} and ${V.number.toLowerCase()} (optional)`}>
            <Input value={d.airline} onChangeText={(v) => up({ airline: v })} placeholder={V.carrierPh} />
            <Input value={d.number} onChangeText={(v) => up({ number: v })} placeholder={V.numberPh} autoCapitalize="characters" autoCorrect={false} />
          </Field>
          {kind === 'train' && (
            <Field label="Class, coach, seat">
              <Input value={d.cls} onChangeText={(v) => up({ cls: v })} placeholder="e.g. AC Business, coach 3" />
              <Input value={d.seat} onChangeText={(v) => up({ seat: v })} placeholder="Seat or berth (optional)" autoCapitalize="characters" autoCorrect={false} />
            </Field>
          )}
          <OptionalTime label="Departs" value={d.departs} onChange={(v) => up({ departs: v })} fallback={8 * 60} />
          <OptionalTime label={V.arrives} value={d.arrives} onChange={(v) => up({ arrives: v })} fallback={12 * 60} />
          {d.arrives !== undefined && (
            <Field label={`${V.arrives} the next day?`}>
              <Chip label="Next day (+1)" icon="moon-outline" active={d.nextDay} onPress={() => up({ nextDay: !d.nextDay })} />
            </Field>
          )}
          <TimeTaken minutes={d.minutes} onChange={(v) => up({ minutes: v })} clock={clockDur} />
          <Field label="Booking reference">
            <Input value={d.ref} onChangeText={(v) => up({ ref: v })} placeholder="Optional" autoCapitalize="characters" autoCorrect={false} />
          </Field>
          {!rideInfo?.ticket && trip && (
            <>
              <Field label="Return ticket">
                <Chip label={d.round ? `Return ${V.noun} included` : `Add the return ${V.noun}`} icon="swap-horizontal" active={d.round} onPress={() => up({ round: !d.round })} />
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
                        <Text variant="tiny" faint>{d.rLegs.length > 1 ? `${V.back} ${i + 1} OF ${d.rLegs.length}` : V.back}</Text>
                        {i === 0 ? (
                          <Field label="Coming back from">
                            <Input value={l.from ?? d.fTo} onChangeText={(v) => upLeg(0, { from: v })} placeholder={kind === 'flight' ? 'Airport or city' : 'Station or city'} autoCapitalize={kind === 'flight' ? 'characters' : 'words'} autoCorrect={false} />
                          </Field>
                        ) : (
                          <Text variant="small" muted>Leaves from {legFrom(i) || `the connecting ${V.hub}`}</Text>
                        )}
                        <Field label={last ? (kind === 'flight' ? 'Landing at' : 'Arriving at') : 'Connecting at'}>
                          <Input value={legTo(i)} onChangeText={(v) => upLeg(i, { to: v })} placeholder={last ? V.place.split(',')[0] : `Connecting ${V.hub}`} autoCapitalize={kind === 'flight' ? 'characters' : 'words'} autoCorrect={false} />
                        </Field>
                        <Field label={`${V.number} (optional)`}>
                          <Input value={l.number} onChangeText={(v) => upLeg(i, { number: v })} placeholder="Optional" autoCapitalize="characters" autoCorrect={false} />
                        </Field>
                        <OptionalTime label="Departs" value={l.departs} onChange={(v) => upLeg(i, { departs: v })} fallback={20 * 60} />
                        <OptionalTime label={V.arrives} value={l.arrives} onChange={(v) => upLeg(i, { arrives: v })} fallback={23 * 60} />
                        {l.arrives !== undefined && (
                          <Field label={`${V.arrives} the next day?`}>
                            <Chip label="Next day (+1)" icon="moon-outline" active={l.next} onPress={() => upLeg(i, { next: !l.next })} />
                          </Field>
                        )}
                        {i > 0 && <Button label={`Remove this connecting ${V.noun}`} kind="soft" size="md" onPress={() => removeLeg(i)} full />}
                      </View>
                    );
                  })}
                  <Chip label={`Add a connecting ${V.noun} on the way back`} icon="git-merge-outline" onPress={addLeg} />
                  {legsBlocked && <Text variant="small" color={c.warning}>Fill in the connecting {V.hub} before saving.</Text>}
                </>
              )}
            </>
          )}
        </>
      )}

      {kind === 'drive' && (
        <>
          <Field label="How you travelled">
            <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
              {VEHICLE_INFO.map((m) => <Chip key={m.value} label={m.label} icon={m.icon} active={d.vehicle === m.value} onPress={() => up({ vehicle: m.value })} />)}
            </View>
          </Field>
          <Field label="From">
            <Input value={d.dFrom} onChangeText={(v) => up({ dFrom: v })} placeholder="Where you set off, e.g. Lahore" />
          </Field>
          <Field label="To">
            <Input value={d.dTo} onChangeText={(v) => up({ dTo: v })} placeholder="Where you were going, e.g. Hunza" />
          </Field>
          <OptionalTime label="Set off at" value={d.departs} onChange={(v) => up({ departs: v })} fallback={7 * 60} />
          <OptionalTime label="Arrived at" value={d.arrives} onChange={(v) => up({ arrives: v })} fallback={18 * 60} />
          {d.arrives !== undefined && (
            <Field label="Arrived the next day?">
              <Chip label="Next day (+1)" icon="moon-outline" active={d.nextDay} onPress={() => up({ nextDay: !d.nextDay })} />
            </Field>
          )}
          <TimeTaken minutes={d.minutes} onChange={(v) => up({ minutes: v })} clock={clockDur} label="How long it took" />
          <Field label="Distance in km (optional)">
            <Input value={d.distance} onChangeText={(v) => up({ distance: v })} placeholder="Odometer or map. Blank: measured from your pins" keyboardType="decimal-pad" />
          </Field>
          <PinsField rows={d.pins} onChange={(pins) => up({ pins })} places={places} />
          {(d.vehicle === 'rental' || d.vehicle === 'bus') && (
            <Field label="Booking reference">
              <Input value={d.ref} onChangeText={(v) => up({ ref: v })} placeholder="Optional" autoCapitalize="characters" autoCorrect={false} />
            </Field>
          )}
          {!existing && <Text variant="small" muted>After you save, the road trip card has buttons to drop a pin where you are and to add fuel stops with prices.</Text>}
        </>
      )}

      {kind === 'fuel' && (
        <>
          {drives.length > 0 && (
            <Field label="Which road trip">
              <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
                {drives.map((s) => <Chip key={s.id} label={s.title} icon="car-outline" active={d.driveId === s.id} onPress={() => up({ driveId: s.id })} />)}
                <Chip label="None" active={!d.driveId} onPress={() => up({ driveId: undefined })} />
              </View>
            </Field>
          )}
          <Field label="What">
            <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
              {FUELS.map((f) => <Chip key={f.value} label={f.label} icon={f.icon} active={d.fuel === f.value} onPress={() => up({ fuel: f.value })} />)}
            </View>
          </Field>
          <Field label="Station (optional)">
            <Input value={d.station} onChangeText={(v) => up({ station: v })} placeholder="e.g. Shell, PSO, Total" />
          </Field>
          <Field label={`How much (${fuelOf(d.fuel).unit}) (optional)`}>
            <Input value={d.fAmount} onChangeText={(v) => up({ fAmount: v })} placeholder="0" keyboardType="decimal-pad" />
          </Field>
          <Field label={`Price per ${fuelOf(d.fuel).unit} (optional)`}>
            <Input value={d.pricePer} onChangeText={(v) => up({ pricePer: v })} placeholder="0" keyboardType="decimal-pad" />
          </Field>
          {fm?.derived === 'total' && <Text variant="small" muted>Total worked out from {d.fAmount} {fuelOf(d.fuel).unit} at {d.pricePer}: {fm.total}</Text>}
          {fm?.derived === 'pricePer' && <Text variant="small" muted>That is {fm.pricePer} per {fuelOf(d.fuel).unit}.</Text>}
          <OptionalTime label="At" value={d.start} onChange={(v) => up({ start: v })} />
          <Field label="Odometer in km (optional)">
            <Input value={d.odo} onChangeText={(v) => up({ odo: v })} placeholder="e.g. 48210" keyboardType="decimal-pad" />
          </Field>
          <PinField value={d.pin} onChange={(pin) => up({ pin })} query={d.station ? `${d.station} fuel station` : 'fuel station'} />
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
                <Chip label={`Offto place: ${linked.name}`} icon="location" active onPress={() => up({ placeId: undefined })} />
                <Text variant="tiny" faint>Tap to unlink</Text>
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
          label={kind === 'move' ? 'Fare' : kind === 'stay' ? 'Total price' : ride && (d.round || rideInfo?.ticket) ? `Ticket price, all ${V.noun}s on it` : kind === 'drive' ? 'Cost: rental, cab or bus fare' : kind === 'fuel' ? 'Total paid' : 'Price'}
          amount={d.amount} onAmount={(v) => up({ amount: v })} currency={d.currency} onCurrency={(v) => up({ currency: v })}
          tripCurrency={tripCur} also={Object.keys(trip?.rates ?? {})}
        />
      )}
      {!isBack && existing && d.visited && wasPlanned !== undefined && wasPlanned > 0 && (
        <Text variant="tiny" faint>{`Planned ${money(wasPlanned, existing.currency ?? tripCur)}. The price above is what it really cost.`}</Text>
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

      <Field label="How it went">
        <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
          <Chip label="To do" icon="ellipse-outline" active={!d.visited && !d.skipped} onPress={() => up({ visited: false, skipped: false })} />
          <Chip label="Done" icon="checkmark-circle" active={d.visited} onPress={() => up({ visited: true, skipped: false })} />
          <Chip label="Skipped" icon="remove-circle-outline" active={d.skipped} onPress={() => up({ visited: false, skipped: true })} />
        </View>
        {d.skipped && (
          <Text variant="tiny" faint>{ride ? 'Stays in your record. A ticket you bought still counts in the total.' : 'Stays in your record, greyed out. Its price is not counted.'}</Text>
        )}
      </Field>
      {showVisit && d.visited && (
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
  const startPast = useUI((s) => s.newTripPast);
  const setOpen = useUI((s) => s.setNewTrip);
  const [mounted, setMounted] = useState(false);
  useEffect(() => { if (open) setMounted(true); }, [open]);
  return (
    <RubberSheet open={open} onClose={() => setOpen(false)} onClosed={() => setMounted(false)} title="New trip">
      {mounted && <NewTripForm key={String(startPast)} />}
    </RubberSheet>
  );
}

function NewTripForm() {
  const { c } = useTheme();
  const createTrip = useApp((s) => s.createTrip);
  const saveStop = useApp((s) => s.saveStop);
  const setTripStatus = useApp((s) => s.setTripStatus);
  const withPlace = useUI((s) => s.newTripPlace);
  const startPast = useUI((s) => s.newTripPast);
  const placeToAdd = useApp((s) => (withPlace ? s.places[withPlace] : undefined));
  const defCurrency = useSettings((s) => s.currency);
  const setOpen = useUI((s) => s.setNewTrip);
  const toast = useUI((s) => s.showToast);
  // Two ways in: planning one that is coming, or writing down one that already happened. Both end on the same trip page.
  const [been, setBeen] = useState(startPast);
  // Opened from a place, the trip is already about it: "Where to?" starts as that place's town and country, and can be changed.
  const [destination, setDestination] = useState(() => (placeToAdd ? whereLine(placeToAdd, false) : ''));
  const [title, setTitle] = useState('');
  // A new trip has no dates until you give it some: planning comes first, and dates can be added whenever they are known.
  const [when, setWhen] = useState<'later' | 'today' | 'week' | 'month' | 'pick'>('later');
  const [picked, setPicked] = useState<string | undefined>(undefined);
  const [days, setDays] = useState(3);
  const [budget, setBudget] = useState('');
  const [currency, setCurrency] = useState(defCurrency);
  const { tick, fire } = usePulse();
  const today = todayISO();
  const startDate = been ? picked : when === 'later' ? undefined : when === 'pick' ? picked : addDaysISO(today, when === 'today' ? 0 : when === 'week' ? 7 : 30);
  // A trip already over is saved as done, and what you add to it starts as done. A trip you say already happened is, whatever the dates.
  const past = been || (!!startDate && addDaysISO(startDate, days - 1) < today);
  const future = been && !!picked && picked > today;
  const needDate = (been || when === 'pick') && !picked;

  const create = () => {
    const id = createTrip({ title, destination, startDate, dayCount: days, currency, budget: parseAmount(budget) });
    if (past) setTripStatus(id, 'done');
    if (placeToAdd) {
      const first = useApp.getState().trips.find((t) => t.id === id)?.days[0];
      if (first) saveStop(id, first.id, past ? { ...quickStop(placeToAdd), visited: true } : quickStop(placeToAdd));
    }
    fire(); success(); toast(placeToAdd ? `Trip created with ${placeToAdd.name}` : been ? 'Past trip saved. Add what you did' : 'Trip created');
    setTimeout(() => { setOpen(false); router.push({ pathname: '/trip/[id]', params: { id } }); }, 220);
  };

  return (
    <>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Chip label="Planning a trip" icon="create-outline" active={!been} onPress={() => setBeen(false)} />
        <Chip label="Already happened" icon="checkmark-done" active={been} onPress={() => setBeen(true)} />
      </View>
      <Field label="Where to?">
        <Input value={destination} onChangeText={setDestination} placeholder="Kyoto, Hunza, Lisbon…" />
      </Field>
      <Field label="Trip name (optional)">
        <Input value={title} onChangeText={setTitle} placeholder={destination ? `Trip to ${destination}` : 'Trip name'} />
      </Field>
      {been ? (
        <Field label="First day of the trip">
          <DateTyped value={picked} onChange={setPicked} />
          {future && <Text variant="small" color={c.warning}>That day has not come yet. Choose Planning a trip instead, or fix the date.</Text>}
        </Field>
      ) : (
        <Field label={startDate ? `Starts ${fmtDay(startDate)}` : when === 'pick' ? 'Type the first day' : 'Dates (not set yet)'}>
          <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
            <Chip label="Dates later" icon="calendar-clear-outline" active={when === 'later'} onPress={() => setWhen('later')} />
            <Chip label="Today" active={when === 'today'} onPress={() => setWhen('today')} />
            <Chip label="Next week" active={when === 'week'} onPress={() => setWhen('week')} />
            <Chip label="In a month" active={when === 'month'} onPress={() => setWhen('month')} />
            <Chip label="Pick a date" icon="create-outline" active={when === 'pick'} onPress={() => setWhen('pick')} />
          </View>
          {when === 'pick' && <DateTyped value={picked} onChange={setPicked} />}
        </Field>
      )}
      {past && !future && <Text variant="small" muted>It is saved as done. Everything you add to it starts as done, with its real price.</Text>}
      <Field label="How many days">
        <Stepper value={days} onChange={setDays} step={1} format={(v) => `${v} ${v === 1 ? 'day' : 'days'}`} min={1} max={60} />
      </Field>
      <Field label={been ? 'What it cost in all (optional)' : 'Budget (optional)'}>
        <Input value={budget} onChangeText={setBudget} placeholder="0" keyboardType="decimal-pad" />
        <CurrencyField value={currency} onChange={setCurrency} />
      </Field>
      <SheetFooter>
        <View>
          <Button label={been ? 'Save past trip' : 'Create trip'} icon="airplane" onPress={create} disabled={(!destination.trim() && !title.trim()) || needDate || future} full />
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
    saveStop(trip!.id, dayId, quickStop(place));
    success(); toast(`Added to ${trip!.title}`);
    close();
  };

  if (!trips.length) {
    return (
      <View style={{ gap: space.md, alignItems: 'center', paddingVertical: space.lg }}>
        <Text variant="body" muted style={{ textAlign: 'center' }}>You have no trips yet. Create one and {place?.name} goes straight in.</Text>
        <Button label="New trip" icon="add" onPress={() => { close(); setTimeout(() => openNew(true, place?.id), 250); }} />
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
            style={{ padding: space.lg, borderRadius: radius.md, backgroundColor: t.id === tripId ? c.accentSoft : c.surfaceAlt, borderWidth: t.id === tripId ? 1.5 : 0, borderColor: c.accentInk }}
          >
            <Text variant="bodyStrong">{t.title}</Text>
            <Text variant="small" muted>{tripRange(t.days)}</Text>
          </Tap>
        ))}
      </View>
      {trip && (
        <Field label="Which day?">
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {trip.days.map((d, i) => <Chip key={d.id} label={d.date ? `Day ${i + 1}, ${fmtDay(d.date)}` : `Day ${i + 1}`} onPress={() => add(d.id)} />)}
          </View>
        </Field>
      )}
    </>
  );
}
