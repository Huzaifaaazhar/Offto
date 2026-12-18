import type { Place, Stop, Trip } from '@/data/types';
import { dayLabel, fmtDuration, fmtTime, money, todayISO, tripRange } from '@/lib/format';
import { STATUS_LABEL, effectiveStatus, tripProgress } from '@/lib/tripStatus';
import { airport, kindOf, modeOf, station, stopDetail } from '@/lib/tripKinds';
import { isRide, pathOf, pinName, rideOf } from '@/lib/ride';
import { ME, settle, tripSpent } from '@/store/selectors';

const price = (s: Stop, trip: Trip) => (s.cost && !(s.skipped && !isRide(s)) ? money(s.cost, s.currency ?? trip.currency) : '');

/** The whole itinerary as plain text, so it can be sent to a friend or saved as a note. */
export function tripToText(trip: Trip, places: Record<string, Place>): string {
  const out: string[] = [trip.title, tripRange(trip.days)];
  const spent = tripSpent(trip);
  const status = effectiveStatus(trip, todayISO());
  const pr = tripProgress(trip);
  if (pr.total) out.push(`${STATUS_LABEL[status]}: ${pr.done} of ${pr.total} done${pr.skipped ? `, ${pr.skipped} skipped` : ''}${pr.added ? `, ${pr.added} added on the trip` : ''}`);
  if (spent.plan > 0 && Math.round(spent.plan) !== Math.round(spent.total)) out.push(`Planned: ${money(spent.plan, trip.currency)}`);
  out.push(`Planned + spent: ${money(spent.total, trip.currency)}${Object.keys(spent.unconverted).length ? ` (+ ${Object.entries(spent.unconverted).map(([k, v]) => money(v, k)).join(', ')} not converted)` : ''}`);
  if (trip.notes) out.push('', `Notes: ${trip.notes}`);
  if (trip.suggestions) out.push(`What I'd change: ${trip.suggestions}`);
  const sp = settle(trip);
  if ((trip.people ?? []).length) {
    out.push(`Splitting with: ${sp.people.join(', ')}`);
    if (sp.shared > 0) {
      out.push(`Shared costs: ${money(sp.shared, trip.currency)}`);
      if (sp.transfers.length === 0) out.push('Everyone is even.');
      for (const x of sp.transfers) out.push(`${x.from === ME ? 'You pay' : `${x.from} pays`} ${x.to === ME ? 'you' : x.to} ${money(x.amount, trip.currency)}`);
    }
  }
  trip.days.forEach((d, i) => {
    out.push('', `— ${dayLabel(d, i)} —`);
    if (d.journal) out.push(`Journal: ${d.journal.trim().replace(/\n+/g, ' ')}`);
    for (const s of d.stops) {
      const k = kindOf(s);
      const when = s.start !== undefined ? `${fmtTime(s.start)}  ` : '';
      const p = s.placeId ? places[s.placeId] : undefined;
      const mode = k === 'move' ? `${modeOf(s.move?.mode).label}: ` : '';
      const r = rideOf(s);
      const head = k === 'flight' && s.flight ? `Flight ${airport(s.flight.from)} → ${airport(s.flight.to)}`
        : k === 'train' && s.train ? `Train ${station(s.train.from)} → ${station(s.train.to)}` : s.title;
      const bits = [stopDetail(s), price(s, trip), k === 'stay' && s.stay?.checkIn ? `check-in ${s.stay.checkIn}${s.stay.checkOut ? `, out ${s.stay.checkOut}` : ''}` : '',
        s.skipped ? 'skipped' : s.visited ? `done${s.actualMin ? ` (${fmtDuration(s.actualMin)})` : ''}` : '',
        s.plannedCost !== undefined && s.plannedCost !== s.cost ? `planned ${money(s.plannedCost, s.currency ?? trip.currency)}` : '', s.addedOnTrip ? 'added on the trip' : '', s.rating ? `${'★'.repeat(s.rating)}` : '', s.photos?.length ? `${s.photos.length} photos` : ''].filter(Boolean);
      out.push(`${when}${mode}${head}${p ? ` (${[p.city, p.country].filter(Boolean).join(', ')})` : ''}${bits.length ? ` · ${bits.join(' · ')}` : ''}`);
      if (r === undefined && k === 'drive' && s.drive) {
        const pins = pathOf(s);
        pins.forEach((w, i) => out.push(`   Pin ${i + 1}: ${pinName(w, i)} (${w.lat.toFixed(5)}, ${w.lng.toFixed(5)})`));
      }
      if (s.review) out.push(`   Review: ${s.review}`);
      if (s.notes) out.push(`   Notes: ${s.notes}`);
      if (s.suggestion) out.push(`   Change next time: ${s.suggestion}`);
    }
  });
  return out.join('\n');
}
