import type { Place } from '@/data/types';

export type PinState = 'wishlist' | 'visited' | 'none';
export interface MapCanvasProps {
  places: Place[];
  stateOf: (placeId: string) => PinState;
  selectedId?: string | null;
  onPressPlace: (placeId: string) => void;
  /** Bottom padding so pins are not hidden behind the sheet. */
  bottomInset: number;
  focus?: { lat: number; lng: number } | null;
  /** Where the traveller is, and how far around them to look first. Zooming out shows more. */
  home?: { lat: number; lng: number; radiusKm: number } | null;
  /** True when the map should open on `home`; false when it should fit the results (a search or filter is on). */
  fitHome?: boolean;
  /** Changes each time the traveller asks to come back to their own spot. */
  recenterKey?: number;
}
