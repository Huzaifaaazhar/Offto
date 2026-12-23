import React from 'react';
import { Share, View } from 'react-native';
import { Image } from 'expo-image';
import { elevation, innerRadius, radius, space, useTheme } from '@/theme';
import { useApp } from '@/store';
import type { Trip } from '@/data/types';
import { recapText, tripRecap } from '@/lib/recap';
import { PlaceStamp } from './CountryStamp';
import { PlaceArt } from './PlaceArt';
import { Icon } from './Icon';
import { RubberSheet, SheetFooter } from './RubberSheet';
import { Button, Text } from './ui';
import { Note } from './Note';
import { MaskReveal } from './motion';

const PHOTO = 92;

/**
 * The card a finished trip leaves behind: its name and dates, the countries, up to four photos, the route you actually took,
 * and the three numbers worth remembering. It is made only from what was done, so a skipped stop never appears on it.
 */
export function RecapCard({ trip }: { trip: Trip }) {
  const { c, mode } = useTheme();
  const places = useApp((s) => s.places);
  const r = tripRecap(trip, places);
  const shots = r.photos.length > 0 ? r.photos.map((u) => ({ uri: u })) : [];
  const R = radius.xl, PAD = space.lg;
  return (
    <View style={{ backgroundColor: c.surface, borderRadius: R, padding: PAD, gap: space.lg, ...elevation(3, mode === 'dark') }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: space.md }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Note size={22}>trip recap</Note>
          <MaskReveal mode="rise"><Text variant="display" numberOfLines={3} style={{ fontSize: 34, lineHeight: 38 }}>{r.title}</Text></MaskReveal>
          <Text variant="small" muted>{`${r.flags.join(' ')}${r.flags.length ? '  ' : ''}${r.range}`}</Text>
        </View>
        {r.stampFrom?.iso ? <PlaceStamp iso={r.stampFrom.iso} country={r.stampFrom.country} visited visitedAt={trip.finishedAt} color={c.accentInk} /> : null}
      </View>

      {(shots.length > 0 || r.photoPlaces.length > 0) && (
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          {shots.length > 0
            ? shots.slice(0, 4).map((s, i) => <Image key={i} source={s} style={{ flex: 1, height: PHOTO, borderRadius: innerRadius(R, PAD) }} contentFit="cover" />)
            : r.photoPlaces.map((p) => <PlaceArt key={p.id} place={p} style={{ flex: 1, height: PHOTO, borderRadius: innerRadius(R, PAD) }} />)}
        </View>
      )}

      {r.route.length > 0 && (
        <View style={{ gap: 6 }}>
          {r.route.slice(0, 6).map((n, i, a) => (
            <View key={n} style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
              <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: i === a.length - 1 ? c.visited : 'transparent', borderWidth: 1.5, borderColor: c.visited }} />
              <Text variant="body" numberOfLines={1} style={{ flex: 1 }}>{n}</Text>
            </View>
          ))}
          {r.route.length > 6 && <Text variant="small" faint>{`and ${r.route.length - 6} more`}</Text>}
        </View>
      )}

      <View style={{ flexDirection: 'row' }}>
        {[{ n: String(r.days), l: r.days === 1 ? 'day' : 'days' }, { n: String(r.done), l: 'done' }, { n: r.spent, l: 'spent' }].map((x) => (
          <View key={x.l} style={{ flex: 1, gap: 2 }}>
            <Text variant="title" numberOfLines={1}>{x.n}</Text>
            <Text variant="tiny" faint>{x.l}</Text>
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Icon name="airplane" size={14} color={c.textFaint} />
        <Text variant="tiny" faint>Offto</Text>
      </View>
    </View>
  );
}

/** The recap in a sheet, with one button to send it as text. */
export function RecapSheet({ open, onClose, trip }: { open: boolean; onClose: () => void; trip: Trip }) {
  const places = useApp((s) => s.places);
  return (
    <RubberSheet open={open} onClose={onClose} title="Trip recap" maxFraction={0.92}>
      <RecapCard trip={trip} />
      <SheetFooter>
        <Button label="Share the recap" icon="share-outline" onPress={() => { Share.share({ title: trip.title, message: recapText(trip, places) }).catch(() => {}); }} full />
      </SheetFooter>
    </RubberSheet>
  );
}
