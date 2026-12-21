import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type ThemePreference = 'light' | 'dark' | 'system';

interface SettingsState {
  /** Light mode is the default. */
  theme: ThemePreference;
  currency: string;
  nearbyAlerts: boolean;
  /** A soft paper sound on each page turn. On by default; the phone's silent switch still wins. */
  pageSound: boolean;
  seenCoach: boolean;
  /** The first-run screens (the intro screens, then the taste screen) have been completed or skipped. */
  onboarded: boolean;
  /** Kinds of place the traveller said they love on the taste screen. */
  interests: string[];
  /** When the traveller last saved a backup file, if ever. */
  lastBackupAt?: number;
  setLastBackup: (t: number) => void;
  setSeenCoach: () => void;
  setOnboarded: (v: boolean) => void;
  setInterests: (kinds: string[]) => void;
  setTheme: (t: ThemePreference) => void;
  setCurrency: (c: string) => void;
  setNearbyAlerts: (v: boolean) => void;
  setPageSound: (v: boolean) => void;
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      theme: 'light',
      currency: 'USD',
      nearbyAlerts: false,
      pageSound: true,
      seenCoach: false,
      onboarded: false,
      interests: [],
      setOnboarded: (onboarded) => set(onboarded ? { onboarded, seenCoach: true } : { onboarded }),
      setInterests: (interests) => set({ interests }),
      setSeenCoach: () => set({ seenCoach: true }),
      setLastBackup: (lastBackupAt) => set({ lastBackupAt }),
      setTheme: (theme) => set({ theme }),
      setCurrency: (currency) => set({ currency }),
      setNearbyAlerts: (nearbyAlerts) => set({ nearbyAlerts }),
      setPageSound: (pageSound) => set({ pageSound }),
    }),
    { name: 'offto-settings', storage: createJSONStorage(() => AsyncStorage) },
  ),
);
