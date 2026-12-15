import React, { useMemo, useState } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { Extrapolation, interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { carouselLock } from '@/lib/chrome';
import { SwipeBack } from '@/components/SwipeBack';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { radius, space, useTheme } from '@/theme';
import { useApp } from '@/store';
import { useUI } from '@/store/ui';
import { overlaps, tripSpent } from '@/store/selectors';
import type { StopCategory } from '@/data/types';
import { fmtDay, fmtDuration, fmtTime, money, uid } from '@/lib/format';
import { success } from '@/lib/haptics';
import { BudgetBar } from '@/components/BudgetBar';
import { RubberSheet, SheetFooter } from '@/components/RubberSheet';
import { Field } from '@/components/forms';
import { MaskReveal, PulseRing, usePulse } from '@/components/motion';
import { Button, Card, Chip, EmptyState, IconButton, Input, Tap, Text } from '@/components/ui';
import { PlaceArt } from '@/components/PlaceArt';

const CAT: Record<StopCategory, { label: string; icon: React.ComponentProps<typeof Ionicons>['name'] }> = {
  sight: { label: 'Sights', icon: 'camera-outline' },
  food: { label: 'Food', icon: 'restaurant-outline' },
  stay: { label: 'Stay', icon: 'bed-outline' },
  transport: { label: 'Travel', icon: 'car-outline' },
  other: { label: 'Other', icon: 'ellipsis-horizontal' },
};

export default function TripPage() {
  return <SwipeBack><TripBody /></SwipeBack>;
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
  const deleteTrip = useApp((s) => s.deleteTrip);
  const updateTrip = useApp((s) => s.updateTrip);
  const saveStop = useApp((s) => s.saveStop);
  const openStopEditor = useUI((s) => s.openStopEditor);
  const toast = useUI((s) => s.showToast);
  const [dayIdx, setDayIdx] = useState(0);
  const [expenseOpen, setExpenseOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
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
  const dayCost = day.stops.reduce((a, s) => a + s.cost, 0);
  const inTrip = new Set(day.stops.map((s) => s.placeId).filter(Boolean));

  const quickAdd = (placeId: string) => {
    const p = places[placeId];
    const start = day.stops.length ? Math.min(Math.max(...day.stops.map((s) => s.start + s.durationMin)), 22 * 60) : 9 * 60;
    saveStop(trip.id, day.id, {
      id: uid(), placeId, title: p.name, start, durationMin: p.typicalMinutes, cost: 0,
      category: p.category === 'food' ? 'food' : p.category === 'stay' ? 'stay' : 'sight',
    });
    success();
    toast(`${p.name} added to Day ${dayIdx + 1}`);
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16} showsVerticalScrollIndicator={false} bounces alwaysBounceVertical overScrollMode="always" contentContainerStyle={{ paddingBottom: 150 }}>
        <View style={{ paddingTop: insets.top + 56 }} />
        <View style={{ paddingHorizontal: space.lg, paddingBottom: space.lg, gap: 2 }}>
          <MaskReveal mode="rise"><Text variant="display" numberOfLines={2}>{trip.title}</Text></MaskReveal>
          <Text variant="body" muted>{fmtDay(trip.days[0].date)} → {fmtDay(trip.days[trip.days.length - 1].date)} · {trip.days.length} days</Text>
        </View>

        {/* Budget */}
        <View style={{ paddingHorizontal: space.lg }}>
          <Card style={{ padding: space.lg, gap: space.md }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
              <View>
                <Text variant="small" muted>Planned + spent</Text>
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
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
              {(Object.keys(spent.byCategory) as StopCategory[]).filter((k) => spent.byCategory[k] > 0).map((k) => (
                <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: c.surfaceAlt, paddingHorizontal: 10, height: 32, borderRadius: radius.pill }}>
                  <Ionicons name={CAT[k].icon} size={14} color={c.textMuted} />
                  <Text variant="small">{money(spent.byCategory[k], trip.currency)}</Text>
                </View>
              ))}
            </View>
            {trip.budget === 0 && (
              <Tap onPress={() => setExpenseOpen(true)} style={{ minHeight: 44, justifyContent: 'center' }}>
                <Text variant="small" color={c.accent} style={{ fontWeight: '700' }}>Add expenses to see where the money goes</Text>
              </Tap>
            )}
          </Card>
        </View>

        {/* Days */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} bounces {...carouselLock} contentContainerStyle={{ paddingHorizontal: space.lg, paddingVertical: space.lg, gap: space.sm }}>
          {trip.days.map((d, i) => (
            <Chip key={d.id} label={`Day ${i + 1}`} active={i === dayIdx} onPress={() => setDayIdx(i)} />
          ))}
          <Chip label="Add day" icon="add" onPress={() => { addDay(trip.id); setDayIdx(trip.days.length); }} />
        </ScrollView>

        <View style={{ paddingHorizontal: space.lg, gap: space.sm }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text variant="title">{fmtDay(day.date)}</Text>
            <Text variant="small" muted>{day.stops.length} {day.stops.length === 1 ? 'stop' : 'stops'} · {money(dayCost, trip.currency)}</Text>
          </View>

          {day.stops.map((s, i) => {
            const p = s.placeId ? places[s.placeId] : undefined;
            const prev = day.stops[i - 1];
            const gap = prev ? s.start - (prev.start + prev.durationMin) : 0;
            return (
              <View key={s.id} style={{ gap: space.sm }}>
                {i > 0 && gap > 0 && (
                  <Text variant="tiny" faint style={{ marginLeft: 64 }}>{fmtDuration(gap)} free</Text>
                )}
                <View style={{ flexDirection: 'row', gap: space.md }}>
                  <View style={{ width: 52, alignItems: 'flex-end', paddingTop: 14 }}>
                    <Text variant="bodyStrong">{fmtTime(s.start)}</Text>
                    <Text variant="tiny" faint>{fmtTime(s.start + s.durationMin)}</Text>
                  </View>
                  <Tap onPress={() => openStopEditor({ tripId: trip.id, dayId: day.id, stopId: s.id })} scaleTo={0.985} style={{ flex: 1 }} accessibilityRole="button" accessibilityLabel={`Edit ${s.title}`}>
                    <Card style={{ padding: space.md, flexDirection: 'row', gap: space.md, alignItems: 'center', borderColor: clash.has(s.id) ? c.warning : c.border }}>
                      {p ? (
                        <PlaceArt place={p} style={{ width: 52, height: 52, borderRadius: radius.md }} iconSize={20} />
                      ) : (
                        <View style={{ width: 52, height: 52, borderRadius: radius.md, backgroundColor: c.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
                          <Ionicons name={CAT[s.category].icon} size={22} color={c.textMuted} />
                        </View>
                      )}
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text variant="bodyStrong" numberOfLines={1}>{s.title}</Text>
                        <Text variant="small" muted>{fmtDuration(s.durationMin)}{s.cost ? ` · ${money(s.cost, trip.currency)}` : ''}</Text>
                        {s.notes ? <Text variant="small" faint numberOfLines={1}>{s.notes}</Text> : null}
                        {clash.has(s.id) && (
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                            <Ionicons name="warning" size={12} color={c.warning} />
                            <Text variant="tiny" color={c.warning}>OVERLAPS THE STOP BEFORE</Text>
                          </View>
                        )}
                      </View>
                    </Card>
                  </Tap>
                </View>
              </View>
            );
          })}

          {day.stops.length === 0 && (
            <Card><EmptyState icon="calendar-outline" title="Nothing planned yet" body="Add a stop below, or tap a wishlist place to drop it straight in." /></Card>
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

        {trip.expenses.length > 0 && (
          <View style={{ paddingHorizontal: space.lg, marginTop: space.xl, gap: space.sm }}>
            <Text variant="heading">Other expenses</Text>
            {trip.expenses.map((e) => (
              <Card key={e.id} style={{ padding: space.md, flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                <Ionicons name={CAT[e.category].icon} size={20} color={c.textMuted} />
                <Text variant="bodyStrong" style={{ flex: 1 }} numberOfLines={1}>{e.title}</Text>
                <Text variant="bodyStrong">{money(e.amount, trip.currency)}</Text>
                <IconButton name="close" label="Remove expense" onPress={() => useApp.getState().removeExpense(trip.id, e.id)} />
              </Card>
            ))}
          </View>
        )}

        <View style={{ paddingHorizontal: space.lg, marginTop: space.xxl, gap: space.sm }}>
          {trip.days.length > 1 && <Button label="Remove this day" kind="soft" size="md" onPress={() => { removeDay(trip.id, day.id); setDayIdx(0); }} full />}
          {confirmDelete ? (
            <Button label="Tap again to delete this trip" kind="danger" size="md" onPress={() => { deleteTrip(trip.id); router.back(); }} full />
          ) : (
            <Button label="Delete trip" kind="ghost" size="md" onPress={() => setConfirmDelete(true)} full />
          )}
        </View>
      </Animated.ScrollView>

      <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, top: 0, height: insets.top + 56 }}>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: c.tabBar, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border }, Platform.OS === 'web' ? ({ backdropFilter: 'blur(18px)' } as any) : null, barBg]} />
        <View style={{ position: 'absolute', left: space.sm, right: space.sm, top: insets.top + 4, height: 48, flexDirection: 'row', alignItems: 'center' }}>
          <IconButton name="chevron-back" label="Back" onPress={() => router.back()} />
          <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 64, right: 64, alignItems: 'center' }, barTitle]}>
            <Text variant="serifSm" numberOfLines={1}>{trip.title}</Text>
          </Animated.View>
        </View>
      </View>

      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', gap: space.sm, padding: space.lg, paddingBottom: insets.bottom + space.md, backgroundColor: c.tabBar, borderTopWidth: 0.5, borderTopColor: c.border }}>
        <Button label="Expense" kind="soft" icon="receipt-outline" onPress={() => setExpenseOpen(true)} style={{ flex: 1 }} />
        <Button label="Add stop" icon="add" onPress={() => openStopEditor({ tripId: trip.id, dayId: day.id })} style={{ flex: 1.3 }} />
      </View>

      <ExpenseSheet open={expenseOpen} onClose={() => setExpenseOpen(false)} tripId={trip.id} currency={trip.currency} onBudget={(b) => updateTrip(trip.id, { budget: b })} budget={trip.budget} />
    </View>
  );
}

function ExpenseSheet({
  open, onClose, tripId, currency, budget, onBudget,
}: { open: boolean; onClose: () => void; tripId: string; currency: string; budget: number; onBudget: (b: number) => void }) {
  const { c } = useTheme();
  const addExpense = useApp((s) => s.addExpense);
  const toast = useUI((s) => s.showToast);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [cat, setCat] = useState<StopCategory>('food');
  const [bud, setBud] = useState(budget ? String(budget) : '');
  const { tick, fire } = usePulse();

  const add = () => {
    const n = Number(amount.replace(/[^0-9.]/g, ''));
    if (!n) return;
    addExpense(tripId, { title: title.trim() || CAT[cat].label, amount: n, category: cat });
    fire(); success(); toast('Expense added');
    setTitle(''); setAmount('');
    setTimeout(onClose, 220);
  };

  return (
    <RubberSheet open={open} onClose={onClose} title="Add expense">
      <Field label="Amount"><Input value={amount} onChangeText={setAmount} placeholder={`0 ${currency}`} keyboardType="numeric" /></Field>
      <Field label="For"><Input value={title} onChangeText={setTitle} placeholder="Lunch, taxi, tickets…" /></Field>
      <Field label="Type">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {(['food', 'transport', 'stay', 'sight'] as StopCategory[]).map((k) => (
            <Chip key={k} label={CAT[k].label} icon={CAT[k].icon} active={cat === k} onPress={() => setCat(k)} />
          ))}
        </View>
      </Field>
      <Field label="Trip budget">
        <Input value={bud} onChangeText={(t) => { setBud(t); onBudget(Number(t.replace(/[^0-9.]/g, '')) || 0); }} placeholder="Set a total budget" keyboardType="numeric" />
      </Field>
      <SheetFooter>
        <View>
          <Button label="Add expense" icon="add" onPress={add} disabled={!Number(amount.replace(/[^0-9.]/g, ''))} full />
          <PulseRing trigger={tick} color={c.accent} radius={radius.pill} />
        </View>
      </SheetFooter>
    </RubberSheet>
  );
}
