import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type ThemePreference = 'light' | 'dark' | 'system';

interface SettingsState {
  /** Light mode is the default. */
  theme: ThemePreference;
  currency: string;
  nearbyAlerts: boolean;
  seenCoach: boolean;
  /** When the traveller last saved a backup file, if ever. */
  lastBackupAt?: number;
  setLastBackup: (t: number) => void;
  setSeenCoach: () => void;
  setTheme: (t: ThemePreference) => void;
  setCurrency: (c: string) => void;
  setNearbyAlerts: (v: boolean) => void;
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      theme: 'light',
      currency: 'USD',
      nearbyAlerts: false,
      seenCoach: false,
      setSeenCoach: () => set({ seenCoach: true }),
      setLastBackup: (lastBackupAt) => set({ lastBackupAt }),
      setTheme: (theme) => set({ theme }),
      setCurrency: (currency) => set({ currency }),
      setNearbyAlerts: (nearbyAlerts) => set({ nearbyAlerts }),
    }),
    { name: 'offto-settings', storage: createJSONStorage(() => AsyncStorage) },
  ),
);
