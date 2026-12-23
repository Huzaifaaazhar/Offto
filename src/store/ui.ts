import { create } from 'zustand';

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Transient UI state: which overlay is open and where it grew from. Never persisted. */
interface UIState {
  /** The "stage the focus" scrim is shown whenever an overlay is open. */
  save: { open: boolean; origin?: Rect; url?: string; caption?: string; linkId?: string };
  compose: { placeId: string } | null;
  rate: { placeId: string; origin?: Rect } | null;
  stopEditor: {
    tripId: string; dayId: string; stopId?: string; placeId?: string;
    /** What to add when there is no stopId: a place or activity, a flight, a hotel, or a journey. */
    kind?: import('@/data/types').StopKind;
    /** New items go right after this stop. */
    afterId?: string;
    /** For a journey: where from and to, filled in from the stops either side. */
    from?: string; to?: string;
    /** For a fuel stop: the road trip it belongs to. */
    driveId?: string;
  } | null;
  /** Full-screen look at a stop's photos. */
  viewer: { photos: string[]; index: number } | null;
  openViewer: (photos: string[], index?: number) => void;
  closeViewer: () => void;
  newTrip: boolean;
  /** A place to drop straight into the first day of the trip being created (set when New trip is opened from Add to a trip). */
  newTripPlace: string | null;
  /** The New trip sheet opens on "Already happened": logging a trip that is over. */
  newTripPast: boolean;
  /** The "Search a city or place" sheet on the map. Held here so it opens above the floating tab bar. */
  citySearch: boolean;
  setCitySearch: (v: boolean) => void;
  addToTrip: { placeId: string } | null;
  fabRect: Rect | null;
  /** Index of the visible tab: 0 Home, 1 Map, 2 Trips. */
  tab: number;
  /** Set by "Take the tour again": the next first-launch run shows the whole tour, not just the taste page. */
  fullTour: boolean;
  setFullTour: (v: boolean) => void;
  setTab: (i: number) => void;
  /** The "+" has grown into its menu. */
  menuOpen: boolean;
  setMenuOpen: (v: boolean) => void;
  /** Bumped to ask Explore to focus its bottom search field. */
  searchFocus: number;
  focusSearch: () => void;
  toast: { id: number; text: string } | null;
  /** A dot that flies from the button you pressed to the tab where the thing now lives. */
  flight: { id: number; from: Rect; color: string; icon: 'bookmark' | 'heart' | 'checkmark-circle'; toTab: number } | null;
  flyFrom: (from: Rect, color: string, icon?: 'bookmark' | 'heart' | 'checkmark-circle', toTab?: number) => void;
  /** The "Visited" stamp that slams onto the screen, the peak of marking a place visited. */
  stamp: { id: number; name: string; iso?: string; country?: string; date: string } | null;
  showStamp: (v: { name: string; iso?: string; country?: string; date: string }) => void;
  /** Set by feed chips; the Explore tab applies it once and clears it. */
  exploreIntent: { iso?: string[]; region?: string; kinds?: string[]; query?: string } | null;
  setExploreIntent: (v: UIState['exploreIntent']) => void;

  openSave: (origin?: Rect, seed?: { url?: string; caption?: string; linkId?: string }) => void;
  closeSave: () => void;
  openCompose: (placeId: string) => void;
  closeCompose: () => void;
  openRate: (placeId: string) => void;
  closeRate: () => void;
  openStopEditor: (v: NonNullable<UIState['stopEditor']>) => void;
  closeStopEditor: () => void;
  setNewTrip: (v: boolean, placeId?: string, past?: boolean) => void;
  openAddToTrip: (placeId: string) => void;
  closeAddToTrip: () => void;
  setFabRect: (r: Rect) => void;
  showToast: (text: string) => void;
}

export const useUI = create<UIState>((set) => ({
  save: { open: false },
  compose: null,
  rate: null,
  stopEditor: null,
  newTrip: false,
  newTripPlace: null,
  newTripPast: false,
  citySearch: false,
  setCitySearch: (citySearch) => set({ citySearch }),
  addToTrip: null,
  fabRect: null,
  tab: 0,
  fullTour: false,
  setFullTour: (fullTour) => set({ fullTour }),
  setTab: (tab) => set({ tab }),
  menuOpen: false,
  setMenuOpen: (menuOpen) => set({ menuOpen }),
  searchFocus: 0,
  focusSearch: () => set((s) => ({ tab: 1, searchFocus: s.searchFocus + 1 })),
  toast: null,
  flight: null,
  flyFrom: (from, color, icon = 'bookmark', toTab = 0) => set({ flight: { id: Date.now(), from, color, icon, toTab } }),
  stamp: null,
  showStamp: (v) => set({ stamp: { id: Date.now(), ...v } }),
  exploreIntent: null,
  setExploreIntent: (exploreIntent) => set({ exploreIntent }),
  openSave: (origin, seed) =>
    set((s) => ({ save: { open: true, origin: origin ?? s.fabRect ?? s.save.origin, url: seed?.url, caption: seed?.caption, linkId: seed?.linkId } })),
  closeSave: () => set((s) => ({ save: { ...s.save, open: false } })),
  openCompose: (placeId) => set({ compose: { placeId } }),
  closeCompose: () => set({ compose: null }),
  openRate: (placeId) => set({ rate: { placeId } }),
  closeRate: () => set({ rate: null }),
  openStopEditor: (stopEditor) => set({ stopEditor }),
  closeStopEditor: () => set({ stopEditor: null }),
  viewer: null,
  openViewer: (photos, index = 0) => set({ viewer: { photos, index } }),
  closeViewer: () => set({ viewer: null }),
  setNewTrip: (newTrip, placeId, past) => set(newTrip ? { newTrip, newTripPlace: placeId ?? null, newTripPast: !!past } : { newTrip }),
  openAddToTrip: (placeId) => set({ addToTrip: { placeId } }),
  closeAddToTrip: () => set({ addToTrip: null }),
  setFabRect: (fabRect) => set({ fabRect }),
  showToast: (text) => set({ toast: { id: Date.now(), text } }),
}));
