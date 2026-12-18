import type { Ionicons } from '@expo/vector-icons';
import type { FuelType, MoveMode, Stop, StopCategory, StopKind, Vehicle } from '@/data/types';
import { fmtDistance, fmtDuration, fmtTime } from '@/lib/format';
import { pathKm, rideMinutes } from '@/lib/ride';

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
  { value: 'stay', label: 'Hotel or stay', hint: 'Check-in, check-out, price', icon: 'bed-outline' },
  { value: 'flight', label: 'Flight', hint: 'Airports, times, connections', icon: 'airplane-outline' },
  { value: 'train', label: 'Train', hint: 'Stations, times, return ticket', icon: 'train-outline' },
  { value: 'drive', label: 'Road trip', hint: 'Car, pins along the way, fuel', icon: 'car-outline' },
  { value: 'move', label: 'Getting around', hint: 'Cab, metro, bus and the fare', icon: 'car-sport-outline' },
];

export const VEHICLE_INFO: { value: Vehicle; label: string; icon: Icon }[] = [
  { value: 'own', label: 'Own car', icon: 'car-outline' },
  { value: 'rental', label: 'Rental car', icon: 'key-outline' },
  { value: 'cab', label: 'Cab', icon: 'car-sport-outline' },
  { value: 'bus', label: 'Bus', icon: 'bus-outline' },
  { value: 'bike', label: 'Bike', icon: 'bicycle-outline' },
  { value: 'other', label: 'Other', icon: 'ellipsis-horizontal' },
];
export const vehicleOf = (v: Vehicle | undefined) => VEHICLE_INFO.find((x) => x.value === v) ?? VEHICLE_INFO[0];

export const FUELS: { value: FuelType; label: string; unit: string; icon: Icon }[] = [
  { value: 'petrol', label: 'Petrol', unit: 'L', icon: 'color-fill-outline' },
  { value: 'diesel', label: 'Diesel', unit: 'L', icon: 'color-fill-outline' },
  { value: 'electric', label: 'Charging', unit: 'kWh', icon: 'flash-outline' },
  { value: 'lpg', label: 'LPG / CNG', unit: 'L', icon: 'flame-outline' },
];
export const fuelOf = (f: FuelType | undefined) => FUELS.find((x) => x.value === f) ?? FUELS[0];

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
  if (k === 'train') return 'train-outline';
  if (k === 'drive') return vehicleOf(s.drive?.vehicle).icon;
  if (k === 'fuel') return fuelOf(s.fuel?.fuel).icon;
  if (k === 'stay') return 'bed-outline';
  if (k === 'move') return modeOf(s.move?.mode).icon;
  return CATEGORY_ICON[s.category];
};

/** "LHE" and "lhe" read the same; longer names are left as typed. */
export const airport = (s: string) => (s.trim().length <= 4 ? s.trim().toUpperCase() : s.trim());

export const flightTitle = (from: string, to: string) => `${airport(from) || '?'} → ${airport(to) || '?'}`;

/** Stations are shown as typed ("Lahore Junction", "LHR"). */
export const station = (s: string) => s.trim();

export const trainTitle = (from: string, to: string) => `${station(from) || '?'} → ${station(to) || '?'}`;

export const driveTitle = (vehicle: Vehicle, from?: string, to?: string) => {
  const label = vehicleOf(vehicle).label;
  return from?.trim() && to?.trim() ? `${label}: ${from.trim()} → ${to.trim()}` : from?.trim() || to?.trim() ? `${label}: ${(from || to)!.trim()}` : label;
};

export const fuelTitle = (fuel: FuelType, station?: string) => (station?.trim() ? `${fuelOf(fuel).label}: ${station.trim()}` : fuelOf(fuel).label);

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
    if (f.departs !== undefined && f.arrives !== undefined) bits.push(`${fmtTime(f.departs)} to ${fmtTime(f.arrives)}${f.nextDay ? ' +1' : ''}`);
    else if (f.departs !== undefined) bits.push(`departs ${fmtTime(f.departs)}`);
    else if (f.arrives !== undefined) bits.push(`arrives ${fmtTime(f.arrives)}${f.nextDay ? ' +1' : ''}`);
    const m = rideMinutes(f);
    if (m) bits.push(`${fmtDuration(m)} in the air`);
  } else if (k === 'train' && s.train) {
    const f = s.train;
    const id = [f.operator, f.number].filter(Boolean).join(' ');
    if (id) bits.push(id);
    if (f.cls || f.seat) bits.push([f.cls, f.seat ? `seat ${f.seat}` : ''].filter(Boolean).join(', '));
    if (f.leg === 'back') bits.push('return');
    if (f.departs !== undefined && f.arrives !== undefined) bits.push(`${fmtTime(f.departs)} to ${fmtTime(f.arrives)}${f.nextDay ? ' +1' : ''}`);
    else if (f.departs !== undefined) bits.push(`departs ${fmtTime(f.departs)}`);
    else if (f.arrives !== undefined) bits.push(`arrives ${fmtTime(f.arrives)}${f.nextDay ? ' +1' : ''}`);
    const m = rideMinutes(f);
    if (m) bits.push(`${fmtDuration(m)} on board`);
  } else if (k === 'drive' && s.drive) {
    const d = s.drive;
    bits.push(vehicleOf(d.vehicle).label);
    if (d.departs !== undefined && d.arrives !== undefined) bits.push(`${fmtTime(d.departs)} to ${fmtTime(d.arrives)}${d.nextDay ? ' +1' : ''}`);
    else if (d.departs !== undefined) bits.push(`left ${fmtTime(d.departs)}`);
    const m = rideMinutes(d) ?? (s.durationMin > 0 ? s.durationMin : undefined);
    if (m) bits.push(fmtDuration(m));
    const km = d.distanceKm && d.distanceKm > 0 ? d.distanceKm : pathKm(d.path);
    if (km > 0) bits.push(`${d.distanceKm ? '' : '~'}${fmtDistance(km)}`);
    if (d.path?.length) bits.push(`${d.path.length} ${d.path.length === 1 ? 'pin' : 'pins'}`);
  } else if (k === 'fuel' && s.fuel) {
    const f = s.fuel;
    const u = fuelOf(f.fuel).unit;
    bits.push(fuelOf(f.fuel).label);
    if (f.amount) bits.push(`${f.amount} ${u}`);
    if (f.pricePer) bits.push(`${f.pricePer} per ${u}`);
  } else if (k === 'move') {
    if (s.durationMin) bits.push(fmtDuration(s.durationMin));
  } else if (k === 'stay') {
    // dates are shown by the caller, which knows how to format them
  } else if (s.durationMin) bits.push(fmtDuration(s.durationMin));
  return bits.join(', ');
};
