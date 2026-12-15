import { create } from 'zustand';
import * as Location from 'expo-location';

interface GeoState {
  pos: { lat: number; lng: number } | null;
  status: 'idle' | 'asking' | 'granted' | 'denied';
  request: () => Promise<void>;
}

/** Foreground location, asked for only when the user taps "near me", never on launch. */
export const useGeo = create<GeoState>((set) => ({
  pos: null,
  status: 'idle',
  request: async () => {
    set({ status: 'asking' });
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') { set({ status: 'denied' }); return; }
      const last = await Location.getLastKnownPositionAsync();
      if (last) set({ pos: { lat: last.coords.latitude, lng: last.coords.longitude }, status: 'granted' });
      const cur = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      set({ pos: { lat: cur.coords.latitude, lng: cur.coords.longitude }, status: 'granted' });
    } catch {
      set((s) => ({ status: s.pos ? 'granted' : 'denied' }));
    }
  },
}));
