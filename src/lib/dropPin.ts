import { useApp } from '@/store';
import { useGeo } from '@/hooks/useGeo';
import { minutesNow } from '@/lib/ride';
import { uid } from '@/lib/format';
import type { Stop } from '@/data/types';

/** Adds a pin to a road trip at the phone's current position, stamped with the time. Resolves false when location is off. */
export async function dropPin(tripId: string, dayId: string, stop: Stop): Promise<number | false> {
  if (!stop.drive) return false;
  await useGeo.getState().request();
  const pos = useGeo.getState().pos;
  if (!pos) return false;
  // Read the latest stop: a pin dropped a moment ago must not be lost.
  const latest = useApp.getState().trips.find((t) => t.id === tripId)?.days.find((d) => d.id === dayId)?.stops.find((s) => s.id === stop.id) ?? stop;
  const path = [...(latest.drive?.path ?? []), { id: uid(), lat: pos.lat, lng: pos.lng, at: minutesNow() }];
  useApp.getState().saveStop(tripId, dayId, { ...latest, drive: { ...latest.drive!, path } });
  return path.length;
}
