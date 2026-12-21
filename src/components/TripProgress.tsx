import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { Icon } from '@/components/Icon';
import { radius, space, useTheme } from '@/theme';
import { useApp } from '@/store';
import { useUI } from '@/store/ui';
import type { Trip, TripStatus } from '@/data/types';
import { fmtDay, money, todayISO } from '@/lib/format';
import { success } from '@/lib/haptics';
import { STATUS_LABEL, effectiveStatus, tripEnded, tripProgress, type StopState } from '@/lib/tripStatus';
import { tripSummary } from '@/store/selectors';
import { Button, Card, Chip, Tap, Text } from './ui';
import { CrossfadeIcon, MaskReveal, PulseRing, usePulse } from './motion';
import { RubberSheet, SheetFooter } from './RubberSheet';

/**
 * The check on a stop. Frequency of use: it is the control used most on a trip, so it is the biggest target on the card
 * (48 pt, on the thumb's side) and one tap does the job. It is a square box (the corners are concentric: 9 outside, 7 inside the 2 pt
 * edge) that fills from its centre with a little overshoot, then the tick crossfades in with a blur, and a ring pulses out on success.
 */
export function TickButton({ state, onPress, label }: { state: StopState; onPress: () => void; label: string }) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const { tick, fire } = usePulse();
  const done = state === 'done';
  const fill = useSharedValue(done ? 1 : 0);
  useEffect(() => {
    fill.value = reduce ? (done ? 1 : 0) : done ? withSpring(1, { damping: 11, stiffness: 240, mass: 0.8 }) : withTiming(0, { duration: 140 });
  }, [done, reduce, fill]);
  const square = useAnimatedStyle(() => ({ opacity: fill.value > 0.02 ? 1 : 0, transform: [{ scale: 0.2 + 0.8 * fill.value }] }));
  const glyph = done ? 'checkmark' : state === 'skipped' ? 'remove' : 'checkmark';
  return (
    <Tap
      onPress={() => { onPress(); if (state !== 'done') { fire(); success(); } }}
      style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center', marginRight: -space.sm }}
      accessibilityRole="checkbox" accessibilityState={{ checked: done }} accessibilityLabel={label}
    >
      <View style={{ width: 28, height: 28, borderRadius: 9, borderWidth: 2, borderColor: done ? c.visited : c.textFaint, alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View style={[{ position: 'absolute', left: -0.5, right: -0.5, top: -0.5, bottom: -0.5, borderRadius: 7.5, backgroundColor: c.visited }, square]} />
        {(done || state === 'skipped') && <CrossfadeIcon name={glyph} size={18} color={done ? c.bg : c.textFaint} />}
        <PulseRing trigger={tick} color={c.visited} radius={9} />
      </View>
    </Tap>
  );
}

export function ProgressBar({ done, skipped, total, height = 6 }: { done: number; skipped: number; total: number; height?: number }) {
  const { c } = useTheme();
  const a = total ? (done / total) * 100 : 0;
  const b = total ? (skipped / total) * 100 : 0;
  return (
    <View style={{ height, borderRadius: radius.pill, backgroundColor: c.surfaceAlt, overflow: 'hidden', flexDirection: 'row' }}>
      <MaskReveal mode="across" style={{ width: `${a}%` as any, height }}>
        <View style={{ width: '100%', height, backgroundColor: c.visited }} />
      </MaskReveal>
      <View style={{ width: `${b}%` as any, height, backgroundColor: c.textFaint, opacity: 0.45 }} />
    </View>
  );
}

const STATUSES: TripStatus[] = ['planning', 'active', 'done'];

/** Planning, on the trip, done: where the trip is, how far along it is, and the one way forward. */
export function TripStatusCard({ trip }: { trip: Trip }) {
  const { c } = useTheme();
  const setStatus = useApp((s) => s.setTripStatus);
  const toast = useUI((s) => s.showToast);
  const today = todayISO();
  const status = effectiveStatus(trip, today);
  const ended = tripEnded(trip, today) && status !== 'done';
  const p = tripProgress(trip);
  const [finish, setFinish] = useState(false);

  const pick = (s: TripStatus) => {
    if (s === status) return;
    if (s === 'done') { setFinish(true); return; }
    setStatus(trip.id, s);
    success();
    toast(s === 'active' ? 'On the trip. Tick things off as you go' : 'Back to planning');
  };

  return (
    <>
      <Card style={{ padding: space.lg, gap: space.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text variant="tiny" faint>{STATUS_LABEL[status]}</Text>
          {p.total > 0 && <Text variant="small" muted>{p.done} of {p.total} done{p.skipped ? `, ${p.skipped} skipped` : ''}</Text>}
        </View>
        {p.total > 0 && <ProgressBar done={p.done} skipped={p.skipped} total={p.total} />}
        <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
          {STATUSES.map((s) => (
            <Chip key={s} label={STATUS_LABEL[s]} active={status === s} onPress={() => pick(s)} icon={s === 'done' ? 'checkmark-done' : s === 'active' ? 'navigate-outline' : 'create-outline'} />
          ))}
        </View>
        {ended && (
          <Text variant="small" color={c.warning}>Your last day has passed. When you are back, finish the trip to see how it went.</Text>
        )}
        {status === 'done' && <TripSummaryBlock trip={trip} />}
        {status === 'done' && (
          <Button label="Reopen this trip" kind="soft" size="md" onPress={() => { setStatus(trip.id, 'active'); toast('Trip reopened'); }} full />
        )}
        {status === 'active' && p.total > 0 && (
          <Button label="Finish the trip" icon="checkmark-done" kind="soft" size="md" onPress={() => setFinish(true)} full />
        )}
      </Card>
      <FinishSheet open={finish} onClose={() => setFinish(false)} trip={trip} />
    </>
  );
}

function Stat({ n, label }: { n: number; label: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: 2 }}>
      <Text variant="title">{n}</Text>
      <Text variant="tiny" faint>{label}</Text>
    </View>
  );
}

/** What was done, skipped and added, and the money planned against the money spent. */
export function TripSummaryBlock({ trip }: { trip: Trip }) {
  const { c } = useTheme();
  const s = tripSummary(trip);
  const over = trip.budget > 0 && s.actual > trip.budget;
  const diff = s.actual - s.plan;
  return (
    <View style={{ gap: space.md }}>
      <View style={{ flexDirection: 'row' }}>
        <Stat n={s.done} label="Done" />
        <Stat n={s.skipped} label="Skipped" />
        <Stat n={s.added} label="Added" />
        {s.todo > 0 && <Stat n={s.todo} label="Left" />}
      </View>
      {(s.plan > 0 || s.actual > 0) && (
        <View style={{ gap: 2 }}>
          <Text variant="body">
            Planned {money(s.plan, trip.currency)}, spent {money(s.actual, trip.currency)}
          </Text>
          {s.plan > 0 && diff !== 0 && (
            <Text variant="small" color={diff > 0 ? c.warning : c.visited}>
              {diff > 0 ? `${money(diff, trip.currency)} more than planned` : `${money(-diff, trip.currency)} less than planned`}
            </Text>
          )}
          {trip.budget > 0 && (
            <Text variant="small" color={over ? c.favorite : c.textMuted}>
              {over ? `${money(s.actual - trip.budget, trip.currency)} over the ${money(trip.budget, trip.currency)} budget` : `${money(trip.budget - s.actual, trip.currency)} under the ${money(trip.budget, trip.currency)} budget`}
            </Text>
          )}
        </View>
      )}
      {(s.photos > 0 || s.rated > 0) && (
        <Text variant="small" muted>{[s.photos ? `${s.photos} ${s.photos === 1 ? 'photo' : 'photos'}` : '', s.rated ? `${s.rated} ${s.rated === 1 ? 'place' : 'places'} rated` : ''].filter(Boolean).join(', ')}</Text>
      )}
      {trip.finishedAt ? <Text variant="tiny" faint>Finished {fmtDay(new Date(trip.finishedAt).toISOString().slice(0, 10))}</Text> : null}
    </View>
  );
}

/** Wraps the trip up. Anything not ticked can be marked skipped in the same step, so the record is honest. */
function FinishSheet({ open, onClose, trip }: { open: boolean; onClose: () => void; trip: Trip }) {
  const { c } = useTheme();
  const setStatus = useApp((s) => s.setTripStatus);
  const toast = useUI((s) => s.showToast);
  const { tick, fire } = usePulse();
  const left = tripProgress(trip).todo;
  const [skipLeft, setSkipLeft] = useState(true);
  const go = () => {
    setStatus(trip.id, 'done', { skipLeft: left > 0 && skipLeft });
    fire(); success(); toast('Trip finished');
    setTimeout(onClose, 220);
  };
  return (
    <RubberSheet open={open} onClose={onClose} title="Finish the trip" maxFraction={0.8}>
      <TripSummaryBlock trip={trip} />
      {left > 0 && (
        <View style={{ gap: space.sm }}>
          <Chip label={`Mark the ${left} left as skipped`} icon={skipLeft ? 'checkmark-circle' : 'ellipse-outline'} active={skipLeft} onPress={() => setSkipLeft(!skipLeft)} />
          <Text variant="tiny" faint>They stay in your record, greyed out, and their prices stop counting.</Text>
        </View>
      )}
      <SheetFooter>
        <View>
          <Button label="Mark the trip as done" icon="checkmark-done" onPress={go} full />
          <PulseRing trigger={tick} color={c.accent} radius={radius.pill} />
        </View>
      </SheetFooter>
    </RubberSheet>
  );
}

/** A small tag for the trips list. A trip whose last day has passed says so until it is finished. */
export function StatusTag({ trip }: { trip: Trip }) {
  const { c } = useTheme();
  const today = todayISO();
  const status = effectiveStatus(trip, today);
  const ended = status === 'active' && tripEnded(trip, today);
  const color = status === 'done' ? c.visited : ended ? c.warning : status === 'active' ? c.accentInk : c.textFaint;
  const icon = status === 'done' ? 'checkmark-circle' : ended ? 'flag-outline' : status === 'active' ? 'navigate' : 'create-outline';
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <Icon name={icon} size={12} color={color} />
      <Text variant="tiny" color={color}>{(ended ? 'Ended, not finished' : STATUS_LABEL[status])}</Text>
    </View>
  );
}
