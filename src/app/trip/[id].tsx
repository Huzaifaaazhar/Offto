import React, { useMemo, useState } from 'react';
import { Linking, Platform, ScrollView, Share, StyleSheet, View } from 'react-native';
import Animated, { Extrapolation, FadeIn, FadeOut, LinearTransition, interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { carouselLock } from '@/lib/chrome';
import { SwipeBack } from '@/components/SwipeBack';
import { ArcRoute } from '@/components/graphics';
import { router, useLocalSearchParams } from 'expo-router';
import { Icon, type IconName } from '@/components/Icon';
import { DottedLine } from '@/components/Doodle';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { innerRadius, radius, space, useTheme } from '@/theme';
import { useApp } from '@/store';
import { useUI } from '@/store/ui';
import { ME, dayPins, inTripCurrency, overlaps, settle, tickets, tripSpent } from '@/store/selectors';
import type { Split, Stop, StopCategory, Trip } from '@/data/types';
import { dayLabel, fmtDuration, fmtTime, mapsRouteUrl, money, parseAmount, todayISO, tripRange } from '@/lib/format';
import { KINDS, airport, kindOf, modeOf, station, stopDetail, stopIcon } from '@/lib/tripKinds';
import { driveStats, isRide, journeyMinutes, rideOf } from '@/lib/ride';
import { dropPin } from '@/lib/dropPin';
import { RouteSheet } from '@/components/RouteSheet';
import { success } from '@/lib/haptics';
import { tripToText } from '@/lib/tripText';
import { fetchReferenceRates } from '@/lib/rates';
import { BudgetBar } from '@/components/BudgetBar';
import { RubberSheet, SheetFooter } from '@/components/RubberSheet';
import { Field, OptionalDate, PriceField, SplitField } from '@/components/forms';
import { MaskReveal, PulseRing, usePulse } from '@/components/motion';
import { Button, Card, Chip, EmptyState, IconButton, Input, Tap, Text } from '@/components/ui';
import { PlaceArt } from '@/components/PlaceArt';
import { quickStop } from '@/lib/quickStop';
import { FinishSheet, StatusTag, TickButton, TripStatusCard } from '@/components/TripProgress';
import { RecapSheet } from '@/components/TripRecap';
import { dayProgress, effectiveStatus, liveCost, stopState } from '@/lib/tripStatus';

const CAT: Record<StopCategory, { label: string; icon: IconName }> = {
  sight: { label: 'Sights', icon: 'camera-outline' },
  food: { label: 'Food', icon: 'restaurant-outline' },
  stay: { label: 'Stay', icon: 'bed-outline' },
  transport: { label: 'Travel', icon: 'car-outline' },
  other: { label: 'Other', icon: 'ellipsis-horizontal' },
};

export default function TripPage() {
  return <SwipeBack><TripBody /></SwipeBack>;
}

/** A day's price in the trip's currency, and whether some of it is in a currency without a rate. */
function dayTotal(stops: Stop[], trip: Trip) {
  let total = 0;
  let pending = false;
  stops.forEach((s) => {
    const cost = liveCost(s);
    if (!cost) return;
    const v = inTripCurrency(cost, s.currency, trip);
    if (v === null) pending = true; else total += v;
  });
  return { total, pending };
}

function priceText(s: Stop, trip: Trip) {
  return s.cost ? money(s.cost, s.currency ?? trip.currency) : '';
}

/** "Planned £120, really £135", only when the real price is not the plan. */
function planVsReal(s: Stop, trip: Trip) {
  if (s.plannedCost === undefined || s.plannedCost === s.cost) return '';
  const cur = s.currency ?? trip.currency;
  return `Planned ${money(s.plannedCost, cur)}, real ${money(s.cost, cur)}`;
}

function TripBody() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const trip = useApp((s) => s.trips.find((t) => t.id === id));
  const places = useApp((s) => s.places);
  const marks = useApp((s) => s.marks);
  const addDay = useApp((s) => s.addDay);
  const removeDay = useApp((s) => s.removeDay);
  const updateTrip = useApp((s) => s.updateTrip);
  const saveStop = useApp((s) => s.saveStop);
  const setStopState = useApp((s) => s.setStopState);
  const openStopEditor = useUI((s) => s.openStopEditor);
  const toast = useUI((s) => s.showToast);
  const [dayIdx, setDayIdx] = useState(0);
  // A ticket is narrow at rest (where, how long, how much) and opens to its legs and layovers when tapped.
  const [openTix, setOpenTix] = useState<Record<string, boolean>>({});
  const [expenseOpen, setExpenseOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [ratesOpen, setRatesOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [datesOpen, setDatesOpen] = useState(false);
  const [peopleOpen, setPeopleOpen] = useState(false);
  const [journalOpen, setJournalOpen] = useState(false);
  const [route, setRoute] = useState<{ dayId: string; stopId: string } | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [finishOpen, setFinishOpen] = useState(false);
  const [recapOpen, setRecapOpen] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);
  const y = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler({ onScroll: (e) => { y.value = e.contentOffset.y; } });
  const barBg = useAnimatedStyle(() => ({ opacity: interpolate(y.value, [50, 90], [0, 1], Extrapolation.CLAMP) }));
  const barTitle = useAnimatedStyle(() => ({
    opacity: interpolate(y.value, [70, 100], [0, 1], Extrapolation.CLAMP),
    transform: [{ translateY: interpolate(y.value, [70, 100], [8, 0], Extrapolation.CLAMP) }],
  }));

  const wishlist = useMemo(
    () => Object.values(places).filter((p) => marks[p.id]?.wishlist),
    [places, marks],
  );

  if (!trip) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg, justifyContent: 'center' }}>
        <EmptyState icon="alert-circle-outline" title="Trip not found" body="It may have been deleted." action="Go back" onAction={() => router.back()} />
      </View>
    );
  }

  const day = trip.days[Math.min(dayIdx, trip.days.length - 1)];
  const spent = tripSpent(trip);
  const clash = overlaps(day.stops);
  const dt = dayTotal(day.stops, trip);
  const dp = dayProgress(day);
  // Times are optional. A day with none gets no time column at all, so the cards use the whole width.
  const hasTimes = day.stops.some((x) => x.start !== undefined);
  const indent = hasTimes ? 56 : 0;
  const inTrip = new Set(day.stops.map((s) => s.placeId).filter(Boolean));
  const tix = tickets(trip);
  const hasFlights = tix.length > 0;
  const rideHead = 'the way there';
  const pins = dayPins(day.stops, places);
  const unconverted = Object.entries(spent.unconverted);
  const stays = trip.days.flatMap((d) => d.stops.filter((s) => s.kind === 'stay' && s.stay?.checkIn && s.stay?.checkOut));
  const stayNotes = day.date
    ? stays.flatMap((s) => {
        const { checkIn, checkOut } = s.stay!;
        if (day.stops.some((x) => x.id === s.id)) return [];
        if (checkIn! < day.date! && day.date! < checkOut!) return [`Staying at ${s.title}`];
        if (day.date === checkOut) return [`Check out of ${s.title}`];
        return [];
      })
    : [];

  const quickAdd = (placeId: string) => {
    const p = places[placeId];
    saveStop(trip.id, day.id, quickStop(p));
    success();
    toast(`${p.name} added to ${dayLabel(day, dayIdx)}`);
  };

  const placeLike = (s: Stop) => { const k = kindOf(s); return k === 'place' || k === 'stay'; };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      
      <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16} showsVerticalScrollIndicator={false} bounces alwaysBounceVertical overScrollMode="always" contentContainerStyle={{ paddingBottom: 150 }}>
        <View style={{ paddingTop: insets.top + 56 }} />
        <View style={{ paddingHorizontal: space.lg, paddingBottom: space.lg, gap: 4 }}>
          <MaskReveal mode="rise"><Text variant="display" numberOfLines={2}>{trip.title}</Text></MaskReveal>
          <Tap onPress={() => setDatesOpen(true)} style={{ minHeight: 44, justifyContent: 'center' }} accessibilityRole="button" accessibilityLabel="Change trip dates">
            <Text variant="body" muted>{tripRange(trip.days)}{trip.days[0].date ? '' : ' (add dates)'}</Text>
          </Tap>
          <StatusTag trip={trip} />
        </View>

        {/* Days */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} bounces {...carouselLock} contentContainerStyle={{ paddingHorizontal: space.lg, paddingVertical: space.lg, gap: space.sm }}>
          {trip.days.map((d, i) => (
            <Chip key={d.id} label={`Day ${i + 1}`} active={i === dayIdx} onPress={() => setDayIdx(i)} />
          ))}
          <Chip label="Add day" icon="add" onPress={() => { addDay(trip.id); setDayIdx(trip.days.length); }} />
        </ScrollView>

        <View style={{ paddingHorizontal: space.lg, gap: space.md }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text variant="title">{dayLabel(day, dayIdx)}</Text>
            <Text variant="small" muted>{dp.done + dp.skipped > 0 ? `${dp.done} of ${dp.total} done` : `${day.stops.length} ${day.stops.length === 1 ? 'item' : 'items'}`}{dt.total || dt.pending ? `, ${money(dt.total, trip.currency)}${dt.pending ? '+' : ''}` : ''}</Text>
          </View>

          <Tap onPress={() => setJournalOpen(true)} scaleTo={0.99} accessibilityRole="button" accessibilityLabel={day.journal ? 'Edit this day\'s journal' : 'Write this day\'s journal'}>
            <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'flex-start', paddingVertical: 4 }}>
              <Icon name="book-outline" size={16} color={day.journal ? c.accentInk : c.textFaint} style={{ marginTop: 3 }} />
              {day.journal ? (
                <Text variant="body" style={{ flex: 1, fontStyle: 'italic' }} numberOfLines={6}>{day.journal}</Text>
              ) : (
                <Text variant="small" color={c.accentInk} style={{ fontWeight: '700', minHeight: 24 }}>Write about this day</Text>
              )}
            </View>
          </Tap>

          {stayNotes.map((n) => (
            <View key={n} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Icon name="bed-outline" size={14} color={c.textFaint} />
              <Text variant="small" faint>{n}</Text>
            </View>
          ))}

          {day.stops.map((s, i) => {
            const k = kindOf(s);
            const p = s.placeId ? places[s.placeId] : undefined;
            const prev = day.stops[i - 1];
            // Free time runs from the latest end of everything before, so a stop after a long drive and its fuel stops is measured from the drive's arrival.
            const endBefore = day.stops.slice(0, i).reduce((m, x) => (x.start !== undefined ? Math.max(m, x.start + x.durationMin) : m), -1);
            const gap = s.start !== undefined && endBefore >= 0 ? s.start - endBefore : 0;
            // Everything links up end to end: place to place, airport to hotel, and hotel back to the airport.
            const toStay = prev && isRide(prev) && placeLike(s);
            const toAirport = prev && placeLike(prev) && isRide(s);
            const askHow = prev && ((placeLike(prev) && placeLike(s)) || toStay || toAirport);
            const hopFrom = toStay ? (prev!.kind === 'train' ? station(rideOf(prev!)?.to ?? '') : airport(rideOf(prev!)?.to ?? '')) : prev?.title ?? '';
            const hopTo = toAirport ? (s.kind === 'train' ? station(rideOf(s)?.from ?? '') : airport(rideOf(s)?.from ?? '')) : s.title;
            const f = rideOf(s);
            const hub = (x: Stop) => (x.kind === 'train' ? 'station' : 'airport');
            const stats = k === 'drive' ? driveStats(trip, s, (a, cur) => inTripCurrency(a, cur, trip)) : undefined;
            const layover = isRide(s) && f?.connection && prev?.kind === s.kind && rideOf(prev)?.arrives !== undefined && f.departs !== undefined && !rideOf(prev)!.nextDay && f.departs >= rideOf(prev)!.arrives!
              ? f.departs - rideOf(prev)!.arrives! : undefined;
            const visited = s.visited;
            const ownStars = s.rating;
            const st = stopState(s);
            const real = planVsReal(s, trip);
            return (
              <View key={s.id} style={{ gap: space.sm }}>
                {askHow && (
                  <Tap
                    onPress={() => openStopEditor({ tripId: trip.id, dayId: day.id, kind: 'move', afterId: prev.id, from: hopFrom, to: hopTo })}
                    style={{ marginLeft: indent - 12, minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 8 }}
                    accessibilityRole="button" accessibilityLabel={`Add how you got from ${hopFrom} to ${hopTo}`}
                  >
                    <DottedLine height={40} />
                    <Icon name="add-circle-outline" size={16} color={c.accentInk} />
                    <Text variant="note" color={c.accentInk} style={{ fontSize: 21, lineHeight: 24 }}>{toAirport ? `How did you get to the ${hub(s)}?` : toStay ? `How did you get from the ${hub(prev!)}?` : 'How did you get here?'}</Text>
                  </Tap>
                )}
                {!askHow && i > 0 && gap > 0 && layover === undefined && (
                  <Text variant="note" faint style={{ marginLeft: indent, fontSize: 20, lineHeight: 22 }}>{fmtDuration(gap)} free</Text>
                )}
                {layover !== undefined && (
                  <Text variant="note" faint style={{ marginLeft: indent, fontSize: 20, lineHeight: 22 }}>{fmtDuration(layover)} layover</Text>
                )}
                <View style={{ flexDirection: 'row', gap: space.sm }}>
                  {hasTimes && <View style={{ width: 48, alignItems: 'flex-end', paddingTop: 16 }}>
                    {s.start !== undefined ? (
                      <>
                        <Text variant="note" style={{ fontSize: 23, lineHeight: 25 }}>{fmtTime(s.start)}</Text>
                        {(isRide(s) || k === 'drive') && (f ?? s.drive)?.arrives !== undefined ? (
                          <Text variant="tiny" faint>{fmtTime((f ?? s.drive)!.arrives!)}{(f ?? s.drive)!.nextDay ? '+1' : ''}</Text>
                        ) : s.durationMin > 0 ? <Text variant="tiny" faint>{fmtTime(s.start + s.durationMin)}</Text> : null}
                      </>
                    ) : (
                      <Icon name="time-outline" size={16} color={c.textFaint} />
                    )}
                  </View>}
                  <Tap onPress={() => openStopEditor({ tripId: trip.id, dayId: day.id, stopId: s.id })} scaleTo={0.985} style={{ flex: 1 }} accessibilityRole="button" accessibilityLabel={`Edit ${s.title}`}>
                    <Card style={{ padding: k === 'move' ? space.sm + 2 : space.md, flexDirection: 'row', gap: space.md, alignItems: 'center', borderColor: clash.has(s.id) ? c.warning : c.border, opacity: st === 'skipped' ? 0.55 : 1 }}>
                      {p && k === 'place' ? (
                        <PlaceArt place={p} style={{ width: 52, height: 52, borderRadius: innerRadius(radius.lg, space.md) }} iconSize={20} />
                      ) : (
                        <View style={{ width: k === 'move' ? 40 : 52, height: k === 'move' ? 40 : 52, borderRadius: innerRadius(radius.lg, k === 'move' ? space.sm + 2 : space.md), backgroundColor: isRide(s) || k === 'drive' ? c.accentSoft : c.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
                          <Icon name={stopIcon(s)} size={k === 'move' ? 20 : 22} color={isRide(s) || k === 'drive' ? c.accentInk : c.textMuted} />
                        </View>
                      )}
                      <View style={{ flex: 1, gap: 4 }}>
                        <Text variant="bodyStrong" numberOfLines={1} style={st === 'skipped' ? { textDecorationLine: 'line-through' } : undefined}>{s.title}</Text>
                        {k === 'stay' && s.stay && (s.stay.checkIn || s.stay.checkOut) ? (
                          <Text variant="small" muted>
                            {s.stay.checkIn ? `In ${dayLabel({ date: s.stay.checkIn }, 0)}` : ''}{s.stay.checkIn && s.stay.checkOut ? ' → ' : ''}{s.stay.checkOut ? `out ${dayLabel({ date: s.stay.checkOut }, 0)}` : ''}
                          </Text>
                        ) : null}
                        <Text variant="small" muted>
                          {[k === 'move' ? modeOf(s.move?.mode).label : '', stopDetail(s), priceText(s, trip)].filter(Boolean).join(', ')}
                        </Text>
                        {isRide(s) && f?.connection ? <Text variant="tiny" faint>{k === 'train' ? 'Connecting train' : 'Connecting flight'}</Text> : null}
                        {stats && (stats.fuelStops.length > 0 || stats.km) ? (
                          <Text variant="small" muted>{[stats.fuelStops.length ? `${stats.fuelStops.length} fuel ${stats.fuelStops.length === 1 ? 'stop' : 'stops'}${stats.fuelCost ? `, ${money(stats.fuelCost, trip.currency)}` : ''}` : '', stats.lPer100 ? `${Math.round(stats.lPer100 * 10) / 10} L/100 km` : ''].filter(Boolean).join(', ')}</Text>
                        ) : null}
                        {real ? <Text variant="tiny" faint>{real}</Text> : null}
                        {st === 'skipped' ? <Text variant="tiny" faint>Skipped</Text> : null}
                        {s.addedOnTrip ? <Text variant="tiny" faint>Added on the trip</Text> : null}
                        {s.split ? <Text variant="tiny" faint>{`Split ${s.split.among.length} ways, paid by ${s.split.paidBy}`}</Text> : null}
                        {(visited || ownStars) ? (
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                            {visited && <Icon name="checkmark-circle" size={13} color={c.visited} />}
                            <Text variant="tiny" color={c.visited}>
                              {visited ? `Visited${s.actualMin ? `, ${fmtDuration(s.actualMin)}` : ''}` : ''}{ownStars ? `${visited ? ', ' : ''}${'★'.repeat(ownStars)}` : ''}
                            </Text>
                          </View>
                        ) : null}
                        {s.photos?.length ? (
                          <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
                            {s.photos.slice(0, 4).map((u, pi) => (
                              <Tap key={`${pi}-${u.slice(-16)}`} onPress={() => useUI.getState().openViewer(s.photos!, pi)} accessibilityRole="imagebutton" accessibilityLabel={`Open photo ${pi + 1} of ${s.photos!.length}`} style={{ width: 52, height: 52, borderRadius: radius.sm, overflow: 'hidden' }}>
                                <Image source={{ uri: u }} style={{ width: 52, height: 52 }} contentFit="cover" />
                                {pi === 3 && s.photos!.length > 4 ? (
                                  <View style={{ ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center' }}>
                                    <Text variant="small" color="#fff">+{s.photos!.length - 3}</Text>
                                  </View>
                                ) : null}
                              </Tap>
                            ))}
                          </View>
                        ) : null}
                        {s.notes ? <Text variant="small" faint numberOfLines={1}>{s.notes}</Text> : null}
                        {s.suggestion ? <Text variant="small" color={c.warning} numberOfLines={1}>Change: {s.suggestion}</Text> : null}
                        {clash.has(s.id) && (
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                            <Icon name="warning" size={12} color={c.warning} />
                            <Text variant="tiny" color={c.warning}>Overlaps the stop before</Text>
                          </View>
                        )}
                      </View>
                      <TickButton state={st} label={st === 'done' ? `Undo: ${s.title} is done` : `Mark ${s.title} as done`} onPress={() => setStopState(trip.id, day.id, s.id, st === 'done' ? 'todo' : 'done')} />
                    </Card>
                  </Tap>
                </View>
                {k === 'drive' && (
                  <View style={{ marginLeft: indent, flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
                    <Chip label="Route" icon="map-outline" onPress={() => setRoute({ dayId: day.id, stopId: s.id })} />
                    <Chip label="Drop a pin" icon="navigate-outline" onPress={async () => { const n = await dropPin(trip.id, day.id, s); if (n === false) toast('Location is off. Add the pin by hand instead.'); else { success(); toast(`Pin ${n} dropped`); } }} />
                    <Chip label="Fuel stop" icon="color-fill-outline" onPress={() => openStopEditor({ tripId: trip.id, dayId: day.id, kind: 'fuel', driveId: s.id, afterId: (stats?.fuelStops.length ? stats.fuelStops[stats.fuelStops.length - 1] : s).id })} />
                  </View>
                )}
              </View>
            );
          })}

          {day.stops.length === 0 && (
            <View><EmptyState icon="calendar-outline" title="This day has no stops" body="Add a place, a flight, a stay or a ride, or tap a wishlist place." /></View>
          )}

          {pins.length >= 2 && (
            <Button label="Open this day in Maps" icon="map-outline" kind="soft" size="md" onPress={() => Linking.openURL(mapsRouteUrl(pins))} full />
          )}
        </View>

        {/* Frequency of use: the wishlist is one tap away from the day. */}
        {wishlist.length > 0 && (
          <View style={{ marginTop: space.xl, gap: space.sm }}>
            <Text variant="heading" style={{ paddingHorizontal: space.lg }}>Add from your wishlist</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} bounces {...carouselLock} contentContainerStyle={{ paddingHorizontal: space.lg, gap: space.sm }}>
              {wishlist.filter((p) => !inTrip.has(p.id)).map((p) => (
                <Chip key={p.id} label={p.name} icon="add" onPress={() => quickAdd(p.id)} />
              ))}
            </ScrollView>
          </View>
        )}

        {/* Everything about the trip as a whole comes after the days: the way there, the money, who splits it, the notes. */}
        <View style={{ marginTop: space.xl }}>
        <View style={{ paddingHorizontal: space.lg, paddingBottom: space.lg }}>
          <TripStatusCard trip={trip} onFinish={() => setFinishOpen(true)} />
        </View>

        {/* The way there: every flight and train, grouped into journeys, connections included. */}
        {hasFlights && (
          <View style={{ paddingHorizontal: space.lg, paddingBottom: space.lg }}>
            <Card style={{ padding: space.lg, gap: space.md }}>
              <Text variant="note" faint>{rideHead}</Text>
              {tix.map((tk) => {
                const round = tk.journeys.length > 1;
                const first = tk.journeys[0], last = tk.journeys[tk.journeys.length - 1];
                const jt = (j: (typeof tk.journeys)[number]) => { const m = journeyMinutes(j.legs); return m ? fmtDuration(m) : ''; };
                const hub = (j: { mode: string }, s: string) => (j.mode === 'train' ? station(s) : airport(s));
                const back = round && hub(last, last.to).toLowerCase() === hub(first, first.from).toLowerCase();
                return (
                  <Animated.View key={tk.id} layout={LinearTransition.duration(220)} style={{ gap: space.sm }}>
                    <Tap
                      onPress={() => setOpenTix((o) => ({ ...o, [tk.id]: !o[tk.id] }))}
                      accessibilityRole="button" accessibilityState={{ expanded: !!openTix[tk.id] }}
                      accessibilityLabel={`${openTix[tk.id] ? 'Hide' : 'Show'} the legs of ${back ? `${hub(first, first.from)} and back` : `${hub(first, first.from)} to ${hub(first, first.to)}`}`}
                      scaleTo={0.985}
                      style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 48 }}
                    >
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text variant="heading" numberOfLines={2}>
                          {round ? (back ? `${hub(first, first.from)} ⇄ ${hub(first, first.to)}` : `${hub(first, first.from)} → ${hub(first, first.to)}, ${hub(last, last.from)} → ${hub(last, last.to)}`) : `${hub(first, first.from)} → ${hub(first, first.to)}`}
                        </Text>
                        <Text variant="small" muted>
                          {[
                            round ? (tk.price ? `${money(tk.price, tk.currency ?? trip.currency)} ticket` : 'Return ticket') : null,
                            !round && first.legs.length > 1 ? `${first.legs.length - 1} ${first.legs.length === 2 ? 'connection' : 'connections'}` : null,
                            !round && jt(first) ? jt(first) : null,
                            `${tk.journeys.reduce((n, j) => n + j.legs.length, 0)} ${tk.journeys.reduce((n, j) => n + j.legs.length, 0) === 1 ? 'leg' : 'legs'}`,
                          ].filter(Boolean).join(', ')}
                        </Text>
                      </View>
                      <Animated.View style={{ transform: [{ rotate: openTix[tk.id] ? '180deg' : '0deg' }] }}>
                        <Icon name="chevron-down" size={20} color={c.textMuted} />
                      </Animated.View>
                    </Tap>
                    {openTix[tk.id] && (
                    <Animated.View entering={FadeIn.duration(200)} exiting={FadeOut.duration(120)} style={{ gap: space.sm }}>
                    <ArcRoute delay={0} />
                    {tk.journeys.map((j, ji) => (
                      <View key={ji} style={{ gap: 8 }}>
                        {round ? (
                          <Text variant="tiny" faint>{ji === 0 ? 'Going' : tk.journeys.length === 2 ? 'Coming back' : `${j.mode === 'train' ? 'Train' : 'Flight'} ${ji + 1}`}: {hub(j, j.from)} → {hub(j, j.to)}{j.legs.length > 1 ? `, ${j.legs.length - 1} ${j.legs.length === 2 ? 'connection' : 'connections'}` : ''}{jt(j) ? `, ${jt(j)}` : ''}</Text>
                        ) : null}
                        {j.legs.map((l, li) => (
                          <View key={l.stop.id}>
                            {li > 0 && (
                              <Text variant="tiny" faint style={{ marginLeft: 26, marginBottom: 4 }}>
                                {j.layovers[li - 1] !== undefined ? `${fmtDuration(j.layovers[li - 1]!)} layover` : 'CONNECTION'}
                              </Text>
                            )}
                            <Tap onPress={() => openStopEditor({ tripId: trip.id, dayId: trip.days[l.dayIndex].id, stopId: l.stop.id })} style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 36 }} accessibilityRole="button" accessibilityLabel={`Edit ${j.mode} ${l.stop.title}`}>
                              <Icon name={j.mode === 'train' ? 'train-outline' : 'airplane-outline'} size={18} color={c.accentInk} />
                              <Text variant="body" style={{ flex: 1 }} numberOfLines={1}>{l.stop.title}  <Text variant="small" muted>{stopDetail(l.stop)}</Text></Text>
                              {!round && l.stop.cost ? <Text variant="small" muted>{priceText(l.stop, trip)}</Text> : null}
                            </Tap>
                          </View>
                        ))}
                      </View>
                    ))}
                    </Animated.View>
                    )}
                  </Animated.View>
                );
              })}
            </Card>
          </View>
        )}

        {/* Budget */}
        <View style={{ paddingHorizontal: space.lg }}>
          <Card style={{ padding: space.lg, gap: space.md }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
              <View>
                <Text variant="note" faint>planned and spent</Text>
                <Text variant="display" color={trip.budget && spent.total > trip.budget ? c.favorite : c.text}>{money(spent.total, trip.currency)}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text variant="small" muted>{trip.budget ? 'Budget' : 'No budget set'}</Text>
                {trip.budget > 0 && <Text variant="heading">{money(trip.budget, trip.currency)}</Text>}
              </View>
            </View>
            {trip.budget > 0 && (
              <>
                <BudgetBar spent={spent.total} budget={trip.budget} />
                <Text variant="small" muted>
                  {spent.total <= trip.budget ? `${money(trip.budget - spent.total, trip.currency)} left` : `${money(spent.total - trip.budget, trip.currency)} over budget`}
                </Text>
              </>
            )}
            {unconverted.length > 0 && (
              <Text variant="small" color={c.warning}>
                Not counted yet: {unconverted.map(([cur, n]) => money(n, cur)).join(' + ')}. Set a rate to include {unconverted.length === 1 ? 'it' : 'them'}.
              </Text>
            )}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
              {(Object.keys(spent.byCategory) as StopCategory[]).filter((k) => spent.byCategory[k] > 0).map((k) => (
                <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: c.surfaceAlt, paddingHorizontal: 12, height: 32, borderRadius: radius.pill }}>
                  <Icon name={CAT[k].icon} size={14} color={c.textMuted} />
                  <Text variant="small">{money(spent.byCategory[k], trip.currency)}</Text>
                </View>
              ))}
              {spent.foreign.length > 0 && (
                <Chip label={`Currency rates (${spent.foreign.join(', ')})`} icon="swap-horizontal" onPress={() => setRatesOpen(true)} />
              )}
            </View>
            {trip.budget === 0 && spent.total === 0 && (
              <Tap onPress={() => setExpenseOpen(true)} style={{ minHeight: 44, justifyContent: 'center' }}>
                <Text variant="small" color={c.accentInk} style={{ fontWeight: '700' }}>Add expenses to see where the money goes</Text>
              </Tap>
            )}
          </Card>
        </View>

        {/* Splitting costs with friends */}
        <View style={{ paddingHorizontal: space.lg, marginTop: space.md }}>
          <SplitCard trip={trip} onManage={() => setPeopleOpen(true)} />
        </View>

        {/* Notes on the whole trip */}
        <View style={{ paddingHorizontal: space.lg, marginTop: space.md }}>
          <Tap onPress={() => setNotesOpen(true)} scaleTo={0.99} accessibilityRole="button" accessibilityLabel="Edit trip notes">
            <Card flat style={{ paddingVertical: space.lg, gap: space.sm }}>
              <Text variant="note" faint>trip notes</Text>
              {trip.notes || trip.suggestions ? (
                <>
                  {trip.notes ? <Text variant="body">{trip.notes}</Text> : null}
                  {trip.suggestions ? (
                    <View style={{ gap: 4 }}>
                      <Text variant="tiny" faint>{"What I'd change"}</Text>
                      <Text variant="body" muted>{trip.suggestions}</Text>
                    </View>
                  ) : null}
                </>
              ) : (
                <Text variant="body" muted>Add notes on the whole trip, and what you would change next time.</Text>
              )}
            </Card>
          </Tap>
        </View>

        </View>

        {trip.expenses.length > 0 && (
          <View style={{ paddingHorizontal: space.lg, marginTop: space.xl, gap: space.sm }}>
            <Text variant="heading">Other expenses</Text>
            {trip.expenses.map((e) => (
              <Card key={e.id} style={{ padding: space.md, flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                <Icon name={CAT[e.category].icon} size={20} color={c.textMuted} />
                <View style={{ flex: 1 }}>
                  <Text variant="bodyStrong" numberOfLines={1}>{e.title}</Text>
                  {e.split ? <Text variant="tiny" faint>{`Split ${e.split.among.length} ways, paid by ${e.split.paidBy}`}</Text> : null}
                </View>
                <Text variant="bodyStrong">{money(e.amount, e.currency ?? trip.currency)}</Text>
                <IconButton name="close" label="Remove expense" onPress={() => useApp.getState().removeExpense(trip.id, e.id)} />
              </Card>
            ))}
          </View>
        )}

        {trip.days.length > 1 && (
          <View style={{ paddingHorizontal: space.lg, marginTop: space.xl }}>
            <Button label="Remove this day" kind="soft" size="md" onPress={() => { removeDay(trip.id, day.id); setDayIdx(0); }} full />
          </View>
        )}
      </Animated.ScrollView>

      <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, top: 0, height: insets.top + 56 }}>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: c.tabBar, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border }, Platform.OS === 'web' ? ({ backdropFilter: 'blur(18px)' } as any) : null, barBg]} />
        <View style={{ position: 'absolute', left: space.sm, right: space.sm, top: insets.top + 4, height: 48, flexDirection: 'row', alignItems: 'center' }}>
          <IconButton name="chevron-back" label="Back" onPress={() => router.back()} />
          <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 64, right: 64, alignItems: 'center' }, barTitle]}>
            <Text variant="serifSm" numberOfLines={1}>{trip.title}</Text>
          </Animated.View>
          <View style={{ flex: 1 }} />
          <IconButton name="ellipsis-horizontal" label="Trip menu" onPress={() => setMenuOpen(true)} />
        </View>
      </View>

      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', gap: space.sm, padding: space.lg, paddingBottom: insets.bottom + space.md, backgroundColor: c.tabBar, borderTopWidth: 0.5, borderTopColor: c.border }}>
        <Button label="Expense" kind="soft" icon="receipt-outline" onPress={() => setExpenseOpen(true)} style={{ flex: 1 }} />
        <Button label="Add to day" icon="add" onPress={() => setAddOpen(true)} style={{ flex: 1.3 }} />
      </View>

      {route && <RouteSheet open onClose={() => setRoute(null)} trip={trip} dayId={route.dayId} stopId={route.stopId} />}
      <AddChooser open={addOpen} onClose={() => setAddOpen(false)} onPick={(kind) => { setAddOpen(false); setTimeout(() => openStopEditor({ tripId: trip.id, dayId: day.id, kind }), 260); }} />
      <ExpenseSheet open={expenseOpen} onClose={() => setExpenseOpen(false)} trip={trip} onBudget={(b) => updateTrip(trip.id, { budget: b })} />
      <RatesSheet open={ratesOpen} onClose={() => setRatesOpen(false)} trip={trip} foreign={spent.foreign} />
      <NotesSheet open={notesOpen} onClose={() => setNotesOpen(false)} trip={trip} />
      <DatesSheet open={datesOpen} onClose={() => setDatesOpen(false)} trip={trip} />
      <PeopleSheet open={peopleOpen} onClose={() => setPeopleOpen(false)} trip={trip} />
      <TripMenu open={menuOpen} onClose={() => setMenuOpen(false)} trip={trip} onFinish={() => setFinishOpen(true)} onRename={() => setRenameOpen(true)} onRecap={() => setRecapOpen(true)} />
      <RenameSheet open={renameOpen} onClose={() => setRenameOpen(false)} trip={trip} />
      <FinishSheet open={finishOpen} onClose={() => setFinishOpen(false)} trip={trip} onDone={() => setRecapOpen(true)} />
      <RecapSheet open={recapOpen} onClose={() => setRecapOpen(false)} trip={trip} />
      <JournalSheet key={day.id} open={journalOpen} onClose={() => setJournalOpen(false)} trip={trip} day={day} label={dayLabel(day, dayIdx)} />
    </View>
  );
}

/* ------------------------------ The trip menu: the things you do to the whole trip ------------------------------ */

/** Share, rename, finish or reopen, and delete live in one place, so the page itself is only the days and the money. Delete asks twice. */
function TripMenu({ open, onClose, trip, onFinish, onRename, onRecap }: { open: boolean; onClose: () => void; trip: Trip; onFinish: () => void; onRename: () => void; onRecap: () => void }) {
  const { c } = useTheme();
  const places = useApp((s) => s.places);
  const deleteTrip = useApp((s) => s.deleteTrip);
  const setStatus = useApp((s) => s.setTripStatus);
  const toast = useUI((s) => s.showToast);
  const [ask, setAsk] = useState(false);
  const status = effectiveStatus(trip, todayISO());
  const close = () => { onClose(); setTimeout(() => setAsk(false), 300); };
  const later = (fn: () => void) => { onClose(); setTimeout(fn, 260); };
  const rows: { key: string; label: string; icon: IconName; onPress: () => void }[] = [
    { key: 'share', label: 'Share the whole itinerary', icon: 'share-outline', onPress: () => later(() => { Share.share({ title: trip.title, message: tripToText(trip, places) }).catch(() => {}); }) },
    { key: 'rename', label: 'Rename the trip', icon: 'create-outline', onPress: () => later(onRename) },
    ...(status === 'done' ? [{ key: 'recap', label: 'Trip recap', icon: 'images-outline' as IconName, onPress: () => later(onRecap) }] : []),
    status === 'done'
      ? { key: 'reopen', label: 'Reopen this trip', icon: 'refresh-outline', onPress: () => { setStatus(trip.id, 'active'); toast('Trip reopened'); close(); } }
      : { key: 'finish', label: 'Finish this trip', icon: 'flag-outline', onPress: () => later(onFinish) },
    { key: 'delete', label: 'Delete trip', icon: 'trash-outline', onPress: () => setAsk(true) },
  ];
  return (
    <RubberSheet open={open} onClose={close} title={ask ? 'Delete this trip?' : 'This trip'} maxFraction={0.6}>
      {ask ? (
        <View style={{ gap: space.md }}>
          <Text variant="body" muted>{`"${trip.title}" and everything in it goes: the days, stops, prices and photos. This cannot be undone.`}</Text>
          <Button label="Delete the trip" kind="danger" onPress={() => { deleteTrip(trip.id); onClose(); router.back(); }} full />
          <Button label="Keep it" kind="soft" onPress={() => setAsk(false)} full />
        </View>
      ) : (
        <View style={{ gap: space.xs }}>
          {rows.map((r) => (
            <Tap key={r.key} onPress={r.onPress} accessibilityRole="button" accessibilityLabel={r.label} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 56 }}>
              <Icon name={r.icon} size={22} color={r.key === 'delete' ? c.favorite : c.text} />
              <Text variant="body" color={r.key === 'delete' ? c.favorite : undefined} style={{ flex: 1 }}>{r.label}</Text>
            </Tap>
          ))}
        </View>
      )}
    </RubberSheet>
  );
}

function RenameSheet({ open, onClose, trip }: { open: boolean; onClose: () => void; trip: Trip }) {
  const updateTrip = useApp((s) => s.updateTrip);
  const [title, setTitle] = useState(trip.title);
  const [dest, setDest] = useState(trip.destination);
  const save = () => { if (title.trim()) updateTrip(trip.id, { title: title.trim(), destination: dest.trim() }); onClose(); };
  return (
    <RubberSheet open={open} onClose={onClose} title="Rename the trip" maxFraction={0.6}>
      <Field label="Trip name"><Input value={title} onChangeText={setTitle} placeholder="Trip name" /></Field>
      <Field label="Where to"><Input value={dest} onChangeText={setDest} placeholder="Kyoto, Hunza, Lisbon…" /></Field>
      <SheetFooter>
        <Button label="Save" onPress={save} disabled={!title.trim()} full />
      </SheetFooter>
    </RubberSheet>
  );
}

/* ------------------------------ What to add (Hick's law: never more than four choices) ------------------------------ */

type AddKind = 'place' | 'flight' | 'stay' | 'move' | 'train' | 'drive' | 'fuel';

/** Three choices first, because places and hotels are added most. "Getting there" opens the four ways of travelling. */
function AddChooser({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (k: AddKind) => void }) {
  const { c } = useTheme();
  const [step, setStep] = useState<'root' | 'travel'>('root');
  const close = () => { onClose(); setTimeout(() => setStep('root'), 300); };
  const pick = (k: AddKind) => { onPick(k); setTimeout(() => setStep('root'), 300); };
  const kind = (v: string) => KINDS.find((k) => k.value === v)!;
  const rows: { key: string; label: string; hint: string; icon: IconName; onPress: () => void }[] = step === 'root'
    ? [
        { key: 'place', label: kind('place').label, hint: kind('place').hint, icon: kind('place').icon, onPress: () => pick('place') },
        { key: 'stay', label: kind('stay').label, hint: kind('stay').hint, icon: kind('stay').icon, onPress: () => pick('stay') },
        { key: 'travel', label: 'Getting there', hint: 'Flight, train, road trip or a local ride', icon: 'navigate-outline', onPress: () => setStep('travel') },
      ]
    : ['flight', 'train', 'drive', 'move'].map((v) => ({ key: v, label: kind(v).label, hint: kind(v).hint, icon: kind(v).icon, onPress: () => pick(v as AddKind) }));
  return (
    <RubberSheet open={open} onClose={close} title={step === 'root' ? 'Add to this day' : 'Getting there'} maxFraction={0.7}>
      <View style={{ gap: space.sm }}>
        {step === 'travel' && (
          <Tap onPress={() => setStep('root')} accessibilityRole="button" accessibilityLabel="Back" style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 }}>
            <Icon name="chevron-back" size={18} color={c.accentInk} />
            <Text variant="small" color={c.accentInk} style={{ fontWeight: '700' }}>Back</Text>
          </Tap>
        )}
        {rows.map((k) => (
          <Tap key={k.key} onPress={k.onPress} scaleTo={0.985} accessibilityRole="button" accessibilityLabel={k.label}
            style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.md, backgroundColor: c.surfaceAlt, minHeight: 72 }}>
            <View style={{ width: 44, height: 44, borderRadius: innerRadius(radius.md, space.lg), backgroundColor: c.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={k.icon} size={22} color={c.accentInk} />
            </View>
            <View style={{ flex: 1 }}>
              <Text variant="bodyStrong">{k.label}</Text>
              <Text variant="small" muted>{k.hint}</Text>
            </View>
            <Icon name="chevron-forward" size={18} color={c.textFaint} />
          </Tap>
        ))}
      </View>
    </RubberSheet>
  );
}

/* ----------------------------------------- Expenses ----------------------------------------- */

function ExpenseSheet({ open, onClose, trip, onBudget }: { open: boolean; onClose: () => void; trip: Trip; onBudget: (b: number) => void }) {
  const { c } = useTheme();
  const addExpense = useApp((s) => s.addExpense);
  const toast = useUI((s) => s.showToast);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState(trip.currency);
  const [cat, setCat] = useState<StopCategory>('food');
  const [bud, setBud] = useState(trip.budget ? String(trip.budget) : '');
  const [split, setSplit] = useState<Split | undefined>(undefined);
  const { tick, fire } = usePulse();

  const add = () => {
    const n = parseAmount(amount);
    if (!n) return;
    addExpense(trip.id, { title: title.trim() || CAT[cat].label, amount: n, category: cat, currency: currency !== trip.currency ? currency : undefined, split });
    fire(); success(); toast('Expense added');
    setTitle(''); setAmount(''); setSplit(undefined);
    setTimeout(onClose, 220);
  };

  return (
    <RubberSheet open={open} onClose={onClose} title="Add expense">
      <PriceField label="Amount" amount={amount} onAmount={setAmount} currency={currency} onCurrency={setCurrency} tripCurrency={trip.currency} also={Object.keys(trip.rates ?? {})} />
      <Field label="For"><Input value={title} onChangeText={setTitle} placeholder="Lunch, taxi, tickets…" /></Field>
      {parseAmount(amount) > 0 && <SplitField people={trip.people ?? []} value={split} onChange={setSplit} />}
      <Field label="Type">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {(['food', 'transport', 'stay', 'sight'] as StopCategory[]).map((k) => (
            <Chip key={k} label={CAT[k].label} icon={CAT[k].icon} active={cat === k} onPress={() => setCat(k)} />
          ))}
        </View>
      </Field>
      <Field label={`Trip budget (${trip.currency})`}>
        <Input value={bud} onChangeText={(t) => { setBud(t); onBudget(parseAmount(t)); }} placeholder="Set a total budget" keyboardType="decimal-pad" />
      </Field>
      <SheetFooter>
        <View>
          <Button label="Add expense" icon="add" onPress={add} disabled={!parseAmount(amount)} full />
          <PulseRing trigger={tick} color={c.accent} radius={radius.pill} />
        </View>
      </SheetFooter>
    </RubberSheet>
  );
}

/* ------------------------------ Rates: typed in by the traveller, never guessed ------------------------------ */

function RatesSheet({ open, onClose, trip, foreign }: { open: boolean; onClose: () => void; trip: Trip; foreign: string[] }) {
  const updateTrip = useApp((s) => s.updateTrip);
  const toast = useUI((s) => s.showToast);
  const [text, setText] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const empty = foreign.filter((cur) => !((trip.rates?.[cur] ?? 0) > 0));
  // Fills only what is still empty: a rate the traveller typed is never replaced.
  const fill = async () => {
    setBusy(true); setNote('');
    try {
      const r = await fetchReferenceRates(trip.currency, empty);
      const got = Object.keys(r.rates);
      if (got.length) {
        updateTrip(trip.id, { rates: { ...(trip.rates ?? {}), ...r.rates } });
        setText((x) => ({ ...x, ...Object.fromEntries(got.map((k) => [k, String(r.rates[k])])) }));
        success(); toast(`Filled ${got.join(', ')}`);
      }
      setNote([
        got.length ? `Reference rates for ${r.date} (European Central Bank). Edit them if you got a different rate.` : '',
        r.missing.length ? `No reference rate for ${r.missing.join(', ')}. Type ${r.missing.length === 1 ? 'it' : 'them'} in.` : '',
      ].filter(Boolean).join(' '));
    } catch (e) {
      setNote(e instanceof Error && e.message.startsWith('No reference') ? `${e.message}. Type the rates in.` : 'Could not reach the rate service. Type the rates in, or try again when you are online.');
    } finally { setBusy(false); }
  };
  const set = (cur: string, v: string) => {
    setText((x) => ({ ...x, [cur]: v }));
    const n = parseAmount(v);
    const rates = { ...(trip.rates ?? {}) };
    if (n > 0) rates[cur] = n; else delete rates[cur];
    updateTrip(trip.id, { rates });
  };
  return (
    <RubberSheet open={open} onClose={onClose} title="Currency rates" maxFraction={0.8}>
      <Text variant="small" muted>
        Type the rate you actually got. Or fill the empty ones with a public reference rate, which covers about 30 currencies. Totals are shown in {trip.currency}.
      </Text>
      {empty.length > 0 && (
        <Button label={busy ? 'Looking up…' : 'Fill empty with reference rates'} icon="cloud-download-outline" kind="soft" size="md" onPress={fill} loading={busy} full />
      )}
      {note ? <Text variant="small" muted>{note}</Text> : null}
      {foreign.map((cur) => (
        <Field key={cur} label={`1 ${cur} = ? ${trip.currency}`}>
          <Input value={text[cur] ?? (trip.rates?.[cur] ? String(trip.rates[cur]) : '')} onChangeText={(v) => set(cur, v)} placeholder={`How many ${trip.currency} is 1 ${cur}?`} keyboardType="decimal-pad" />
        </Field>
      ))}
      <SheetFooter>
        <Button label="Done" onPress={onClose} full />
      </SheetFooter>
    </RubberSheet>
  );
}

/* ----------------------------------------- Notes ----------------------------------------- */

function NotesSheet({ open, onClose, trip }: { open: boolean; onClose: () => void; trip: Trip }) {
  const updateTrip = useApp((s) => s.updateTrip);
  return (
    <RubberSheet open={open} onClose={onClose} title="Trip notes">
      <Field label="Notes on the trip">
        <Input defaultValue={trip.notes ?? ''} onChangeText={(v) => updateTrip(trip.id, { notes: v })} placeholder="How it went, what to remember…" multiline style={{ minHeight: 110, paddingTop: 12, textAlignVertical: 'top' }} />
      </Field>
      <Field label="What I'd change next time">
        <Input defaultValue={trip.suggestions ?? ''} onChangeText={(v) => updateTrip(trip.id, { suggestions: v })} placeholder="Fewer cities, an earlier flight, a different hotel…" multiline style={{ minHeight: 110, paddingTop: 12, textAlignVertical: 'top' }} />
      </Field>
      <SheetFooter>
        <Button label="Done" onPress={onClose} full />
      </SheetFooter>
    </RubberSheet>
  );
}

/* ----------------------------------------- Dates ----------------------------------------- */

function DatesSheet({ open, onClose, trip }: { open: boolean; onClose: () => void; trip: Trip }) {
  const setTripDates = useApp((s) => s.setTripDates);
  return (
    <RubberSheet open={open} onClose={onClose} title="Trip dates" maxFraction={0.7}>
      <OptionalDate label="First day" value={trip.days[0]?.date} onChange={(v) => setTripDates(trip.id, v ?? null)} anchor={todayISO()} typed />
      <Text variant="small" muted>Every day moves with the first one. Leave the dates out and the days are just Day 1, Day 2…</Text>
      <SheetFooter>
        <Button label="Done" onPress={onClose} full />
      </SheetFooter>
    </RubberSheet>
  );
}

/* ----------------------------------------- Splitting costs ----------------------------------------- */

function SplitCard({ trip, onManage }: { trip: Trip; onManage: () => void }) {
  const { c } = useTheme();
  const s = useMemo(() => settle(trip), [trip]);
  const others = (trip.people ?? []).length;
  if (!others) {
    return (
      <Tap onPress={onManage} scaleTo={0.99} accessibilityRole="button" accessibilityLabel="Split costs with friends">
        <Card style={{ padding: space.lg, flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <Icon name="people-outline" size={22} color={c.accentInk} />
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong">Split costs with friends</Text>
            <Text variant="small" muted>Add who you travelled with, then mark what each person paid.</Text>
          </View>
        </Card>
      </Tap>
    );
  }
  const unconv = Object.entries(s.unconverted);
  return (
    <Card flat style={{ paddingVertical: space.lg, gap: space.sm }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text variant="tiny" faint>Splitting with {s.people.join(', ')}</Text>
        <Tap onPress={onManage} accessibilityRole="button" accessibilityLabel="Edit friends" style={{ minHeight: 44, minWidth: 44, alignItems: 'flex-end', justifyContent: 'center' }}>
          <Text variant="small" color={c.accentInk} style={{ fontWeight: '700' }}>Edit</Text>
        </Tap>
      </View>
      {s.shared === 0 && unconv.length === 0 ? (
        <Text variant="body" muted>Nothing shared yet. When you add a price, choose “Split it” to share it.</Text>
      ) : (
        <>
          <Text variant="small" muted>{money(s.shared, trip.currency)} shared in total</Text>
          {s.transfers.length === 0 ? (
            <Text variant="bodyStrong">{s.shared > 0 ? 'Everyone is even.' : ''}</Text>
          ) : (
            s.transfers.map((x, i) => (
              <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                <Icon name="swap-horizontal" size={18} color={c.accentInk} />
                <Text variant="bodyStrong" style={{ flex: 1 }}>
                  {x.from === ME ? 'You pay' : `${x.from} pays`} {x.to === ME ? 'you' : x.to}
                </Text>
                <Text variant="bodyStrong">{money(x.amount, trip.currency)}</Text>
              </View>
            ))
          )}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {s.people.map((p) => (
              <View key={p} style={{ backgroundColor: c.surfaceAlt, borderRadius: radius.pill, paddingHorizontal: 12, height: 32, alignItems: 'center', justifyContent: 'center' }}>
                <Text variant="small">{p}: paid {money(s.paid[p] ?? 0, trip.currency)}, share {money(s.owes[p] ?? 0, trip.currency)}</Text>
              </View>
            ))}
          </View>
          {unconv.length > 0 && (
            <Text variant="small" color={c.warning}>
              Not counted yet: {unconv.map(([cur, n]) => money(n, cur)).join(' + ')}. Set a rate on the trip to include {unconv.length === 1 ? 'it' : 'them'}.
            </Text>
          )}
        </>
      )}
    </Card>
  );
}

function PeopleSheet({ open, onClose, trip }: { open: boolean; onClose: () => void; trip: Trip }) {
  const { c } = useTheme();
  const addPerson = useApp((s) => s.addPerson);
  const removePerson = useApp((s) => s.removePerson);
  const toast = useUI((s) => s.showToast);
  const [name, setName] = useState('');
  const add = () => {
    if (!name.trim()) return;
    if (!addPerson(trip.id, name)) { toast(name.trim().toLowerCase() === ME.toLowerCase() ? '“You” is already on the trip' : 'That name is already on the trip'); return; }
    success(); setName('');
  };
  return (
    <RubberSheet open={open} onClose={onClose} title="Who is on this trip?" maxFraction={0.8}>
      <Text variant="small" muted>Add the friends you share costs with. Splits are even between the people you pick on each price.</Text>
      <Field label="Add a friend">
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <View style={{ flex: 1 }}><Input value={name} onChangeText={setName} placeholder="Name" onSubmitEditing={add} maxLength={24} /></View>
          <Button label="Add" icon="add" onPress={add} disabled={!name.trim()} />
        </View>
      </Field>
      <View style={{ gap: space.sm }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 44 }}>
          <Icon name="person-circle-outline" size={22} color={c.textMuted} />
          <Text variant="bodyStrong" style={{ flex: 1 }}>{ME}</Text>
        </View>
        {(trip.people ?? []).map((p) => (
          <View key={p} style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 44 }}>
            <Icon name="person-outline" size={20} color={c.textMuted} />
            <Text variant="bodyStrong" style={{ flex: 1 }}>{p}</Text>
            <IconButton name="close" label={`Remove ${p}`} onPress={() => removePerson(trip.id, p)} />
          </View>
        ))}
      </View>
      <Text variant="tiny" faint>Removing someone takes them out of every shared price, and what they paid becomes yours.</Text>
      <SheetFooter>
        <Button label="Done" onPress={onClose} full />
      </SheetFooter>
    </RubberSheet>
  );
}

/* ----------------------------------------- Journal ----------------------------------------- */

function JournalSheet({ open, onClose, trip, day, label }: { open: boolean; onClose: () => void; trip: Trip; day: Trip['days'][number]; label: string }) {
  const setDayJournal = useApp((s) => s.setDayJournal);
  return (
    <RubberSheet open={open} onClose={onClose} title={`Journal: ${label}`}>
      <Field label="What happened">
        <Input
          defaultValue={day.journal ?? ''} onChangeText={(v) => setDayJournal(trip.id, day.id, v)}
          placeholder="The best bit, what went wrong, what you ate, who you met…" multiline style={{ minHeight: 180, paddingTop: 12, textAlignVertical: 'top' }}
        />
      </Field>
      <Text variant="tiny" faint>Saved on this phone as you type. It goes into your backup and the shared itinerary.</Text>
      <SheetFooter>
        <Button label="Done" onPress={onClose} full />
      </SheetFooter>
    </RubberSheet>
  );
}
