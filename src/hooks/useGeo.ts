import { create } from 'zustand';
import * as Location from 'expo-location';

interface GeoState {
  pos: { lat: number; lng: number } | null;
  status: 'idle' | 'asking' | 'granted' | 'denied';
  /** False once the system will no longer show its permission prompt, so only Settings can change the answer. */
  canAskAgain: boolean;
  /** A city or place the traveller searched for. While it is set the map opens there, with or without the phone's location. */
  manual: { lat: number; lng: number; name: string } | null;
  setManual: (m: { lat: number; lng: number; name: string } | null) => void;
  /** Looks at the current permission without asking. If it is already granted, finds the position too. */
  check: () => Promise<void>;
  request: () => Promise<void>;
}

async function locate(set: (p: Partial<GeoState>) => void) {
  const last = await Location.getLastKnownPositionAsync().catch(() => null);
  if (last) set({ pos: { lat: last.coords.latitude, lng: last.coords.longitude }, status: 'granted' });
  const cur = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
  set({ pos: { lat: cur.coords.latitude, lng: cur.coords.longitude }, status: 'granted' });
}

/** Foreground location. It is asked for when the map page opens, or when the traveller taps a "near me" button. */
export const useGeo = create<GeoState>((set, get) => ({
  pos: null,
  status: 'idle',
  canAskAgain: true,
  manual: null,
  setManual: (manual) => set({ manual }),
  check: async () => {
    try {
      const perm = await Location.getForegroundPermissionsAsync();
      if (perm.status === 'granted') {
        await locate(set);
      } else if (perm.status === 'denied') {
        set({ status: 'denied', canAskAgain: perm.canAskAgain });
      }
    } catch {
      /* stay as we are; the traveller can still tap Allow */
    }
  },
  request: async () => {
    set({ status: 'asking' });
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') { set({ status: 'denied', canAskAgain: perm.canAskAgain }); return; }
      await locate(set);
    } catch {
      set((s) => ({ status: s.pos ? 'granted' : 'denied' }));
    }
  },
}));
