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
  preview: { placeId: string; origin: Rect } | null;
  compose: { placeId: string } | null;
  stopEditor: { tripId: string; dayId: string; stopId?: string; placeId?: string } | null;
  newTrip: boolean;
  addToTrip: { placeId: string } | null;
  fabRect: Rect | null;
  toast: { id: number; text: string } | null;

  openSave: (origin?: Rect, seed?: { url?: string; caption?: string; linkId?: string }) => void;
  closeSave: () => void;
  openPreview: (placeId: string, origin: Rect) => void;
  closePreview: () => void;
  openCompose: (placeId: string) => void;
  closeCompose: () => void;
  openStopEditor: (v: NonNullable<UIState['stopEditor']>) => void;
  closeStopEditor: () => void;
  setNewTrip: (v: boolean) => void;
  openAddToTrip: (placeId: string) => void;
  closeAddToTrip: () => void;
  setFabRect: (r: Rect) => void;
  showToast: (text: string) => void;
}

export const useUI = create<UIState>((set) => ({
  save: { open: false },
  preview: null,
  compose: null,
  stopEditor: null,
  newTrip: false,
  addToTrip: null,
  fabRect: null,
  toast: null,
  openSave: (origin, seed) =>
    set((s) => ({ save: { open: true, origin: origin ?? s.fabRect ?? s.save.origin, url: seed?.url, caption: seed?.caption, linkId: seed?.linkId } })),
  closeSave: () => set((s) => ({ save: { ...s.save, open: false } })),
  openPreview: (placeId, origin) => set({ preview: { placeId, origin } }),
  closePreview: () => set({ preview: null }),
  openCompose: (placeId) => set({ compose: { placeId } }),
  closeCompose: () => set({ compose: null }),
  openStopEditor: (stopEditor) => set({ stopEditor }),
  closeStopEditor: () => set({ stopEditor: null }),
  setNewTrip: (newTrip) => set({ newTrip }),
  openAddToTrip: (placeId) => set({ addToTrip: { placeId } }),
  closeAddToTrip: () => set({ addToTrip: null }),
  setFabRect: (fabRect) => set({ fabRect }),
  showToast: (text) => set({ toast: { id: Date.now(), text } }),
}));
