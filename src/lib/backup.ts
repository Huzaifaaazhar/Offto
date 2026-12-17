import { snapshot, useApp } from '@/store';
import { useSettings } from '@/store/settings';
import { photoFromData, photoToData } from '@/lib/photos';
import { pickBackupFile, saveBackupFile } from '@/lib/backupFile';
import type { Stop } from '@/data/types';

/**
 * One file with everything the traveller created: trips with every flight, hotel, journey, fare, note and review,
 * the wishlist and visited marks, saved reels, posts, settings, and the photos themselves (so a new phone gets them back).
 */
export interface BackupFile {
  app: 'offto';
  version: 1;
  exportedAt: number;
  data: ReturnType<typeof snapshot>;
  settings: { theme: string; currency: string };
  photos: Record<string, string>;
}

const stopsOf = (trips: ReturnType<typeof snapshot>['trips']): Stop[] => trips.flatMap((t) => t.days.flatMap((d) => d.stops));

export async function buildBackup(): Promise<BackupFile> {
  const data = snapshot();
  const photos: Record<string, string> = {};
  for (const s of stopsOf(data.trips)) {
    for (const u of s.photos ?? []) {
      if (photos[u]) continue;
      const d = await photoToData(u);
      if (d) photos[u] = d;
    }
  }
  const { theme, currency } = useSettings.getState();
  return { app: 'offto', version: 1, exportedAt: Date.now(), data, settings: { theme, currency }, photos };
}

export const backupName = () => `offto-backup-${new Date().toISOString().slice(0, 10)}.json`;

/** Builds the backup and opens the share sheet (Google Drive, Files, iCloud…). */
export async function exportBackup(): Promise<{ ok: boolean; trips: number; photos: number }> {
  const b = await buildBackup();
  const how = await saveBackupFile(backupName(), JSON.stringify(b));
  if (how === 'shared') useSettings.getState().setLastBackup(Date.now());
  return { ok: how === 'shared', trips: b.data.trips.length, photos: Object.keys(b.photos).length };
}

/** Reads a backup file and merges it in. Returns null if no file was picked. */
export async function importBackup(): Promise<{ trips: number; saves: number; posts: number; places: number; photos: number } | { error: string } | null> {
  const text = await pickBackupFile();
  if (text === null) return null;
  let b: BackupFile;
  try { b = JSON.parse(text); } catch { return { error: 'That file is not an Offto backup.' }; }
  if (!b || b.app !== 'offto' || !b.data) return { error: 'That file is not an Offto backup.' };
  if (b.version > 1) return { error: 'This backup is from a newer version of Offto. Update the app first.' };

  // Photos go back into this device's storage; stops are pointed at the new paths.
  const remap: Record<string, string | null> = {};
  let restored = 0;
  for (const [old, data] of Object.entries(b.photos ?? {})) {
    remap[old] = await photoFromData(data);
    if (remap[old]) restored++;
  }
  const trips = (b.data.trips ?? []).map((t) => ({
    ...t,
    days: t.days.map((d) => ({
      ...d,
      stops: d.stops.map((s) => {
        if (!s.photos?.length) return s;
        const kept = s.photos.map((u) => remap[u]).filter((u): u is string => !!u);
        return { ...s, photos: kept.length ? kept : undefined };
      }),
    })),
  }));
  const counts = useApp.getState().restoreData({ ...b.data, trips });
  if (b.settings?.currency) useSettings.getState().setCurrency(b.settings.currency);
  if (b.settings?.theme === 'light' || b.settings?.theme === 'dark' || b.settings?.theme === 'system') useSettings.getState().setTheme(b.settings.theme);
  return { ...counts, photos: restored };
}
