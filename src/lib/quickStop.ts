import type { Place, Stop } from '@/data/types';
import { uid } from '@/lib/format';

/**
 * A place dropped into a day from its page or from the wishlist. It gets no start time and no price: the traveller
 * decides those, and when they do not, the stop simply has no time. Guessing a time put stops on top of each other.
 */
export function quickStop(place: Place): Stop {
  return {
    id: uid(), placeId: place.id, title: place.name, start: undefined, durationMin: place.typicalMinutes, cost: 0,
    category: place.category === 'food' ? 'food' : place.category === 'stay' ? 'stay' : 'sight',
  };
}
