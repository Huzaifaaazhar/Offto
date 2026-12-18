import React, { useMemo } from 'react';
import { Linking, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { radius, space, useTheme } from '@/theme';
import { useUI } from '@/store/ui';
import { inTripCurrency } from '@/store/selectors';
import type { Stop, Trip } from '@/data/types';
import { fmtDistance, fmtDuration, fmtTime, mapsPinUrl, mapsRouteUrl, money } from '@/lib/format';
import { driveStats, pathOf, pinName } from '@/lib/ride';
import { dropPin } from '@/lib/dropPin';
import { fuelOf, vehicleOf } from '@/lib/tripKinds';
import { success } from '@/lib/haptics';
import { RubberSheet } from './RubberSheet';
import { RouteMap } from './RouteMap';
import { Button, Card, Tap, Text } from './ui';

/** Google Maps directions links take about ten points, so a long path is sampled evenly, always keeping the first and last. */
export function sampleForMaps<T>(pts: T[], max = 10): T[] {
  if (pts.length <= max) return pts;
  const out: T[] = [];
  for (let i = 0; i < max; i++) out.push(pts[Math.round((i * (pts.length - 1)) / (max - 1))]);
  return out;
}

/** A road trip on the map: the pins joined in order, the fuel stops, and the numbers (distance, time, fuel). */
export function RouteSheet({ open, onClose, trip, dayId, stopId }: { open: boolean; onClose: () => void; trip: Trip; dayId: string; stopId: string }) {
  const { c } = useTheme();
  const toast = useUI((s) => s.showToast);
  const openStopEditor = useUI((s) => s.openStopEditor);
  const stop: Stop | undefined = trip.days.find((d) => d.id === dayId)?.stops.find((s) => s.id === stopId);
  const st = useMemo(() => (stop ? driveStats(trip, stop, (a, cur) => inTripCurrency(a, cur, trip)) : undefined), [trip, stop]);
  if (!stop?.drive || !st) return <RubberSheet open={open} onClose={onClose} title="Route"><View /></RubberSheet>;
  const path = pathOf(stop);
  const fuelPins = st.fuelStops.filter((s) => s.pin).map((s) => ({ id: s.id, lat: s.pin!.lat, lng: s.pin!.lng, label: s.title }));
  const lastId = st.fuelStops.length ? st.fuelStops[st.fuelStops.length - 1].id : stop.id;
  const sampled = sampleForMaps(path);
  const curr = trip.currency;

  const here = async () => {
    const n = await dropPin(trip.id, dayId, stop);
    if (n === false) { toast('Location is off. Add the pin by hand instead.'); return; }
    success(); toast(`Pin ${n} dropped`);
  };

  return (
    <RubberSheet open={open} onClose={onClose} title={stop.title} maxFraction={0.94}>
      <View style={{ gap: space.md }}>
        {path.length + fuelPins.length > 0 ? (
          <RouteMap path={path} fuel={fuelPins} height={260} />
        ) : (
          <Card style={{ padding: space.lg }}><Text variant="small" muted>No pins yet. Drop one where you are, or add them by hand, and the route is drawn here.</Text></Card>
        )}

        <Card style={{ padding: space.lg, gap: space.md }}>
          <View style={{ flexDirection: 'row', gap: space.md }}>
            <StatBox label="Distance" value={st.km ? `${st.kmFrom === 'pins' ? '~' : ''}${fmtDistance(st.km)}` : 'Not set'} />
            <StatBox label="Time" value={st.minutes ? fmtDuration(st.minutes) : 'Not set'} />
            <StatBox label="BY" value={vehicleOf(stop.drive.vehicle).label} />
          </View>
          {st.kmFrom === 'pins' && <Text variant="tiny" faint>Measured straight between your pins, so the road is longer. Type the odometer distance to replace it.</Text>}
          {st.fuelStops.length > 0 && (
            <View style={{ flexDirection: 'row', gap: space.md }}>
              <StatBox label="Fuel" value={`${st.fuelCost ? money(st.fuelCost, curr) : '—'}${Object.keys(st.fuelUnconverted).length ? '+' : ''}`} />
              <StatBox label="Filled" value={[st.litres ? `${Math.round(st.litres * 10) / 10} L` : '', st.kwh ? `${Math.round(st.kwh * 10) / 10} kWh` : ''].filter(Boolean).join(' · ') || '—'} />
              <StatBox label="AVG / L" value={st.avgPerLitre ? money(Math.round(st.avgPerLitre * 100) / 100, curr) : '—'} />
            </View>
          )}
          {st.lPer100 ? <Text variant="small" muted>About {Math.round(st.lPer100 * 10) / 10} L per 100 km over the road trip.</Text> : null}
          {Object.keys(st.fuelUnconverted).length > 0 && <Text variant="tiny" faint>{`Not counted yet (no rate): ${Object.entries(st.fuelUnconverted).map(([k, v]) => money(v, k)).join(', ')}`}</Text>}
        </Card>

        <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
          <Button label="Pin where I am now" icon="navigate-outline" kind="soft" size="md" onPress={here} />
          <Button label="Fuel stop" icon="color-fill-outline" kind="soft" size="md" onPress={() => { onClose(); setTimeout(() => openStopEditor({ tripId: trip.id, dayId, kind: 'fuel', driveId: stop.id, afterId: lastId }), 260); }} />
        </View>

        {path.length > 0 && (
          <View style={{ gap: space.sm }}>
            <Text variant="heading">Pins in order</Text>
            {path.map((w, i) => (
              <Tap key={w.id} onPress={() => Linking.openURL(mapsPinUrl(w))} accessibilityRole="link" accessibilityLabel={`Open ${pinName(w, i)} in Maps`} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 48 }}>
                <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: c.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
                  <Text variant="tiny" color={c.accentInk} style={{ fontWeight: '800' }}>{i + 1}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text variant="body" numberOfLines={1}>{pinName(w, i)}</Text>
                  <Text variant="tiny" faint>{`${w.lat.toFixed(4)}, ${w.lng.toFixed(4)}${w.at !== undefined ? `, ${fmtTime(w.at)}` : ''}`}</Text>
                </View>
                <Ionicons name="open-outline" size={16} color={c.textFaint} />
              </Tap>
            ))}
          </View>
        )}

        {st.fuelStops.length > 0 && (
          <View style={{ gap: space.sm }}>
            <Text variant="heading">Fuel stops</Text>
            {st.fuelStops.map((s) => (
              <Tap key={s.id} onPress={() => { onClose(); setTimeout(() => openStopEditor({ tripId: trip.id, dayId: trip.days.find((d) => d.stops.some((x) => x.id === s.id))!.id, stopId: s.id }), 260); }} accessibilityRole="button" accessibilityLabel={`Edit ${s.title}`} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 52 }}>
                <View style={{ width: 36, height: 36, borderRadius: radius.md, backgroundColor: c.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name={fuelOf(s.fuel?.fuel).icon} size={18} color={c.textMuted} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text variant="body" numberOfLines={1}>{s.title}</Text>
                  <Text variant="tiny" faint>{[s.fuel?.amount ? `${s.fuel.amount} ${fuelOf(s.fuel.fuel).unit}` : '', s.fuel?.pricePer ? `${s.fuel.pricePer} per ${fuelOf(s.fuel.fuel).unit}` : '', s.fuel?.odometerKm ? `${s.fuel.odometerKm} km` : '', s.start !== undefined ? fmtTime(s.start) : ''].filter(Boolean).join(', ')}</Text>
                </View>
                {s.cost ? <Text variant="bodyStrong">{money(s.cost, s.currency ?? curr)}</Text> : null}
              </Tap>
            ))}
          </View>
        )}

        {path.length >= 2 && (
          <View style={{ gap: space.xs }}>
            <Button label="Open the route in Google Maps" icon="map-outline" kind="soft" size="md" onPress={() => Linking.openURL(mapsRouteUrl(sampled))} full />
            {sampled.length < path.length && <Text variant="tiny" faint>GOOGLE MAPS TAKES ABOUT TEN POINTS, SO {sampled.length} OF YOUR {path.length} PINS ARE SENT, SPREAD EVENLY.</Text>}
          </View>
        )}
        <Button label="Edit this road trip" kind="ghost" size="md" onPress={() => { onClose(); setTimeout(() => openStopEditor({ tripId: trip.id, dayId, stopId: stop.id }), 260); }} full />
      </View>
    </RubberSheet>
  );
}

function StatBox({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <Text variant="tiny" faint>{label}</Text>
      <Text variant="bodyStrong">{value}</Text>
    </View>
  );
}
