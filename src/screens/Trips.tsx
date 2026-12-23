import React from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Icon } from '@/components/Icon';
import { innerRadius, radius, space, useTheme } from '@/theme';
import { useApp } from '@/store';
import { useUI } from '@/store/ui';
import { tripSpent } from '@/store/selectors';
import { StatusTag } from '@/components/TripProgress';
import { tripProgress } from '@/lib/tripStatus';
import { money, tripRange } from '@/lib/format';
import { Screen } from '@/components/Screen';
import { BudgetBar } from '@/components/BudgetBar';
import { Button, Card, EmptyState, Tap, Text } from '@/components/ui';
import { Stagger } from '@/components/motion';
import { Note } from '@/components/Note';
import { PlaceArt } from '@/components/PlaceArt';

export default function Trips() {
  const { c } = useTheme();
  const trips = useApp((s) => s.trips);
  const setNewTrip = useUI((s) => s.setNewTrip);
  const places = useApp((s) => s.places);
  const WORDS = ['nothing', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
  const inBook = trips.length === 0 ? 'the pages are blank' : `${WORDS[trips.length] ?? trips.length} in the book`;

  return (
    <Screen title="Trips">
      <View style={{ paddingHorizontal: space.lg, gap: space.md }}>
        <Note size={26} style={{ marginTop: -10, marginLeft: 2 }}>{inBook}</Note>
        <Button label="Plan a new trip" icon="add" onPress={() => setNewTrip(true)} full />
        <Button label="Log a trip you already took" icon="time-outline" kind="soft" onPress={() => setNewTrip(true, undefined, true)} full />
        {trips.length === 0 && (
          <Card>
            <EmptyState scene="route" tab={2} icon="map-outline" title="No trips yet" body="Plan the next one, or log one you already took. Add places, times, flights and costs to each day." />
          </Card>
        )}
        {trips.map((t, ti) => {
          const { total, unconverted } = tripSpent(t);
          const pending = Object.keys(unconverted).length;
          const stops = t.days.reduce((n, d) => n + d.stops.length, 0);
          const pg = tripProgress(t);
          const cover = t.days.flatMap((d) => d.stops).map((s) => (s.placeId ? places[s.placeId] : undefined)).find((p) => p?.photoUrl);
          return (
            <Stagger key={t.id} i={ti}>
            <Tap onPress={() => router.push({ pathname: '/trip/[id]', params: { id: t.id } })} scaleTo={0.985} accessibilityRole="button">
              <Card style={{ padding: space.lg, gap: space.md }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                  {cover ? (
                    <PlaceArt place={cover} style={{ width: 76, height: 76, borderRadius: innerRadius(radius.lg, space.lg) }} iconSize={22} />
                  ) : (
                    <View style={{ width: 72, height: 88, borderRadius: innerRadius(radius.lg, space.lg), backgroundColor: c.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
                      <Icon name="airplane" size={26} color={c.accentInk} />
                    </View>
                  )}
                  <View style={{ flex: 1 }}>
                    <Text variant="heading" numberOfLines={2}>{t.title}</Text>
                    <Text variant="small" muted>{tripRange(t.days)}</Text>
                    <StatusTag trip={t} />
                  </View>
                  <Icon name="chevron-forward" size={20} color={c.textFaint} />
                </View>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text variant="small" muted>{pg.done + pg.skipped > 0 ? `${pg.done} of ${stops} done` : `${stops} ${stops === 1 ? 'item' : 'items'}`}</Text>
                  <Text variant="small" muted>{money(total, t.currency)}{t.budget ? ` of ${money(t.budget, t.currency)}` : ''}{pending ? ' + other currencies' : ''}</Text>
                </View>
                {t.budget > 0 && <BudgetBar spent={total} budget={t.budget} />}
              </Card>
            </Tap>
            </Stagger>
          );
        })}
      </View>
    </Screen>
  );
}
