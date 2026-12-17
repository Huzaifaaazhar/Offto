import type { Ionicons } from '@expo/vector-icons';
import type { MoveMode, Stop, StopCategory, StopKind } from '@/data/types';
import { fmtDuration, fmtTime } from '@/lib/format';

type Icon = React.ComponentProps<typeof Ionicons>['name'];

export const MODES: { value: MoveMode; label: string; icon: Icon }[] = [
  { value: 'walk', label: 'Walk', icon: 'walk-outline' },
  { value: 'cab', label: 'Cab', icon: 'car-sport-outline' },
  { value: 'metro', label: 'Metro', icon: 'subway-outline' },
  { value: 'bus', label: 'Bus', icon: 'bus-outline' },
  { value: 'train', label: 'Train', icon: 'train-outline' },
  { value: 'ferry', label: 'Ferry', icon: 'boat-outline' },
  { value: 'own', label: 'Own car', icon: 'car-outline' },
  { value: 'other', label: 'Other', icon: 'ellipsis-horizontal' },
];

export const modeOf = (m: MoveMode | undefined) => MODES.find((x) => x.value === m) ?? MODES[MODES.length - 1];

export const KINDS: { value: StopKind; label: string; hint: string; icon: Icon }[] = [
  { value: 'place', label: 'Place or activity', hint: 'A sight, a meal, a tour', icon: 'location-outline' },
  { value: 'flight', label: 'Flight', hint: 'Airports, times, connections', icon: 'airplane-outline' },
  { value: 'stay', label: 'Hotel or stay', hint: 'Check-in, check-out, price', icon: 'bed-outline' },
  { value: 'move', label: 'Getting around', hint: 'Cab, metro, bus and the fare', icon: 'car-sport-outline' },
];

export const kindOf = (s: Pick<Stop, 'kind'>): StopKind => s.kind ?? 'place';

export const CATEGORY_ICON: Record<StopCategory, Icon> = {
  sight: 'camera-outline',
  food: 'restaurant-outline',
  stay: 'bed-outline',
  transport: 'car-outline',
  other: 'ellipsis-horizontal',
};

export const stopIcon = (s: Stop): Icon => {
  const k = kindOf(s);
  if (k === 'flight') return 'airplane-outline';
  if (k === 'stay') return 'bed-outline';
  if (k === 'move') return modeOf(s.move?.mode).icon;
  return CATEGORY_ICON[s.category];
};

/** "LHE" and "lhe" read the same; longer names are left as typed. */
export const airport = (s: string) => (s.trim().length <= 4 ? s.trim().toUpperCase() : s.trim());

export const flightTitle = (from: string, to: string) => `${airport(from) || '?'} → ${airport(to) || '?'}`;

export const moveTitle = (mode: MoveMode, from?: string, to?: string) => {
  const label = modeOf(mode).label;
  return from?.trim() && to?.trim() ? `${label}: ${from.trim()} → ${to.trim()}` : from?.trim() || to?.trim() ? `${label}: ${(from || to)!.trim()}` : label;
};

/** The second line under a stop's title. */
export const stopDetail = (s: Stop): string => {
  const k = kindOf(s);
  const bits: string[] = [];
  if (k === 'flight' && s.flight) {
    const f = s.flight;
    const id = [f.airline, f.number].filter(Boolean).join(' ');
    if (id) bits.push(id);
    if (f.leg === 'back') bits.push('return');
    if (f.departs !== undefined && f.arrives !== undefined) bits.push(`${fmtTime(f.departs)} → ${fmtTime(f.arrives)}${f.nextDay ? ' +1' : ''}`);
    else if (f.departs !== undefined) bits.push(`departs ${fmtTime(f.departs)}`);
    else if (f.arrives !== undefined) bits.push(`arrives ${fmtTime(f.arrives)}${f.nextDay ? ' +1' : ''}`);
  } else if (k === 'move') {
    if (s.durationMin) bits.push(fmtDuration(s.durationMin));
  } else if (k === 'stay') {
    // dates are shown by the caller, which knows how to format them
  } else if (s.durationMin) bits.push(fmtDuration(s.durationMin));
  return bits.join(' · ');
};
