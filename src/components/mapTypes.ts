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
}
