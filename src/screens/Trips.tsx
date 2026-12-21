import React from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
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

export default function Trips() {
  const { c } = useTheme();
  const trips = useApp((s) => s.trips);
  const setNewTrip = useUI((s) => s.setNewTrip);

  return (
    <Screen title="Trips">
      <View style={{ paddingHorizontal: space.lg, gap: space.md }}>
        <Button label="Plan a new trip" icon="add" onPress={() => setNewTrip(true)} full />
        {trips.length === 0 && (
          <Card>
            <EmptyState scene="route" tab={2} icon="map-outline" title="You have not planned a trip" body="Create a trip, then add places from your wishlist to each day with a time and a cost." />
          </Card>
        )}
        {trips.map((t, ti) => {
          const { total, unconverted } = tripSpent(t);
          const pending = Object.keys(unconverted).length;
          const stops = t.days.reduce((n, d) => n + d.stops.length, 0);
          const pg = tripProgress(t);
          return (
            <Stagger key={t.id} i={ti}>
            <Tap onPress={() => router.push({ pathname: '/trip/[id]', params: { id: t.id } })} scaleTo={0.985} accessibilityRole="button">
              <Card style={{ padding: space.lg, gap: space.md }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                  <View style={{ width: 48, height: 48, borderRadius: innerRadius(radius.lg, space.lg), backgroundColor: c.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name="airplane" size={22} color={c.accentInk} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text variant="heading" numberOfLines={1}>{t.title}</Text>
                    <Text variant="small" muted>{tripRange(t.days)}</Text>
                    <StatusTag trip={t} />
                  </View>
                  <Ionicons name="chevron-forward" size={20} color={c.textFaint} />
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
