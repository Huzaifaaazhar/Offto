import type { DriveInfo, FuelType, RideInfo, Stop, Trip, Vehicle, Waypoint } from '@/data/types';
import { distanceKm, parseLatLng, uid } from '@/lib/format';

/** The flight or train part of a stop: they share one shape, so tickets, returns and connections treat them alike. */
export const rideOf = (s: Pick<Stop, 'flight' | 'train'>): RideInfo | undefined => s.flight ?? s.train;
export const isRide = (s: Pick<Stop, 'kind'>) => s.kind === 'flight' || s.kind === 'train';

/** Minutes between two clock times; the arrival may be the next day. Undefined when either is missing. */
export function clockMinutes(departs?: number, arrives?: number, nextDay?: boolean): number | undefined {
  if (departs === undefined || arrives === undefined) return undefined;
  const x = arrives + (nextDay ? 1440 : 0) - departs;
  return x >= 0 ? x : x + 1440;
}

/** How long a journey took: the typed time if there is one (it wins across time zones), else the clock times. */
export const rideMinutes = (r: Pick<RideInfo, 'departs' | 'arrives' | 'nextDay' | 'minutes'> | Pick<DriveInfo, 'departs' | 'arrives' | 'nextDay' | 'minutes'>): number | undefined =>
  r.minutes && r.minutes > 0 ? r.minutes : clockMinutes(r.departs, r.arrives, r.nextDay);

/**
 * Door to door time of connected legs: each leg's own time plus the waits between them. A wait is measured between
 * two times at the same place, so it is right even when the legs cross time zones. Undefined if anything is missing.
 */
export function journeyMinutes(legs: { stop: Stop; dayIndex: number }[]): number | undefined {
  let total = 0;
  for (let i = 0; i < legs.length; i++) {
    const r = rideOf(legs[i].stop);
    const m = r ? rideMinutes(r) : undefined;
    if (m === undefined) return undefined;
    total += m;
    if (i > 0) {
      const prev = rideOf(legs[i - 1].stop)!;
      if (prev.arrives === undefined || r!.departs === undefined) return undefined;
      const wait = (legs[i].dayIndex * 1440 + r!.departs) - (legs[i - 1].dayIndex * 1440 + prev.arrives + (prev.nextDay ? 1440 : 0));
      if (wait < 0) return undefined;
      total += wait;
    }
  }
  return total;
}

/* ------------------------------- Road trips ------------------------------- */

export const VEHICLES: Vehicle[] = ['own', 'rental', 'cab', 'bus', 'bike', 'other'];

/** Length of the path through the pins, in km, as the crow flies between neighbours. */
export function pathKm(path: { lat: number; lng: number }[] | undefined): number {
  if (!path || path.length < 2) return 0;
  let km = 0;
  for (let i = 1; i < path.length; i++) km += distanceKm(path[i - 1], path[i]);
  return km;
}

export interface DriveStats {
  /** Typed distance, or the length along the pins when none was typed. */
  km?: number;
  kmFrom?: 'typed' | 'pins';
  minutes?: number;
  fuelStops: Stop[];
  /** Litres across petrol, diesel and LPG stops (electric is kept apart, in kWh). */
  litres: number;
  kwh: number;
  /** What the fuel cost, in the trip's currency, for stops whose currency could be converted. */
  fuelCost: number;
  fuelUnconverted: Record<string, number>;
  /** Average price per litre in the trip's currency, over stops where litres and cost are known. */
  avgPerLitre?: number;
  /** Litres per 100 km, when both the distance and the litres are known. */
  lPer100?: number;
}

const LITRE_FUELS: FuelType[] = ['petrol', 'diesel', 'lpg'];

/** Everything about one road trip: distance, time, and the fuel stops that belong to it. */
export function driveStats(trip: Trip, drive: Stop, convert: (amount: number, currency: string | undefined) => number | null): DriveStats {
  const d = drive.drive;
  const fuelStops = trip.days.flatMap((x) => x.stops).filter((s) => s.kind === 'fuel' && s.fuel?.driveId === drive.id);
  let litres = 0, kwh = 0, fuelCost = 0, pricedLitres = 0, pricedCost = 0;
  const fuelUnconverted: Record<string, number> = {};
  for (const s of fuelStops) {
    const f = s.fuel!;
    if (f.amount && LITRE_FUELS.includes(f.fuel)) litres += f.amount;
    else if (f.amount && f.fuel === 'electric') kwh += f.amount;
    if (!s.cost) continue;
    const v = convert(s.cost, s.currency);
    if (v === null) { fuelUnconverted[s.currency!] = (fuelUnconverted[s.currency!] ?? 0) + s.cost; continue; }
    fuelCost += v;
    if (f.amount && LITRE_FUELS.includes(f.fuel)) { pricedLitres += f.amount; pricedCost += v; }
  }
  const typed = d?.distanceKm && d.distanceKm > 0 ? d.distanceKm : undefined;
  const along = pathKm(d?.path);
  const km = typed ?? (along > 0 ? along : undefined);
  return {
    km, kmFrom: typed ? 'typed' : along > 0 ? 'pins' : undefined,
    minutes: d ? rideMinutes(d) ?? (drive.durationMin > 0 ? drive.durationMin : undefined) : undefined,
    fuelStops, litres, kwh, fuelCost, fuelUnconverted,
    avgPerLitre: pricedLitres > 0 ? pricedCost / pricedLitres : undefined,
    lPer100: km && litres > 0 ? (litres / km) * 100 : undefined,
  };
}

/** The pins to draw for a road trip, in order. Catalog places named in a pin's label are not looked up: a pin is a pin. */
export const pathOf = (s: Stop): Waypoint[] => s.drive?.path ?? [];

/** A short label for a pin when it has none. */
export const pinName = (w: Waypoint, i: number) => w.label?.trim() || `Pin ${i + 1}`;

/** Fuel price per litre from the total and the litres, or the total from the price and the litres. */
export function fuelMath(amount?: number, pricePer?: number, total?: number): { total?: number; pricePer?: number; derived?: 'total' | 'pricePer' } {
  if (amount && pricePer && !total) return { total: Math.round(amount * pricePer * 100) / 100, pricePer, derived: 'total' };
  if (amount && total && !pricePer) return { total, pricePer: Math.round((total / amount) * 1000) / 1000, derived: 'pricePer' };
  return { total, pricePer };
}

/* ------------------------- Editing a path as rows of text ------------------------- */

/** A pin while it is being edited: the coordinates are text until they parse. */
export interface PinRow { id: string; label: string; text: string; at?: number }

export const rowsFromPath = (path?: Waypoint[]): PinRow[] =>
  (path ?? []).map((w) => ({ id: w.id, label: w.label ?? '', text: `${w.lat.toFixed(5)}, ${w.lng.toFixed(5)}`, at: w.at }));

/** Rows whose coordinates parse become pins, in order. The others are left out, never guessed. */
export const pathFromRows = (rows: PinRow[]): Waypoint[] =>
  rows.flatMap((r) => {
    const p = parseLatLng(r.text);
    return p ? [{ id: r.id, lat: p.lat, lng: p.lng, label: r.label.trim() || undefined, at: r.at }] : [];
  });

export const newRow = (patch: Partial<PinRow> = {}): PinRow => ({ id: uid(), label: '', text: '', ...patch });

/** Minutes after midnight, now, on the phone's clock. */
export const minutesNow = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
