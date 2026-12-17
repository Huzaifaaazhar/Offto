import * as ImagePicker from 'expo-image-picker';
import { Directory, File, Paths } from 'expo-file-system';
import { uid } from '@/lib/format';

/**
 * Photos a traveller attaches to an itinerary stop.
 * On a phone the picker hands back a temporary cache file, so each pick is copied into the app's own
 * document folder and that permanent path is what gets stored on the stop.
 */
const folder = () => new Directory(Paths.document, 'trip-photos');

export async function pickPhotos(limit: number): Promise<string[]> {
  if (limit <= 0) return [];
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: true,
    selectionLimit: limit,
    quality: 0.75,
  });
  if (res.canceled || !res.assets?.length) return [];
  const dir = folder();
  if (!dir.exists) dir.create();
  const out: string[] = [];
  for (const a of res.assets.slice(0, limit)) {
    try {
      const ext = (a.fileName?.split('.').pop() ?? a.uri.split('.').pop() ?? 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'jpg';
      const dest = new File(dir, `${uid()}.${ext}`);
      new File(a.uri).copy(dest);
      out.push(dest.uri);
    } catch {
      // If the copy fails, the cache file is still usable for now.
      out.push(a.uri);
    }
  }
  return out;
}

/** Deletes a photo file we copied. Anything outside our folder is left alone. */
export function forgetPhotos(uris: string[]) {
  for (const u of uris) {
    try {
      if (!u.startsWith(folder().uri)) continue;
      const f = new File(u);
      if (f.exists) f.delete();
    } catch {
      // Nothing to clean up.
    }
  }
}

const MIME: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic', gif: 'image/gif' };
const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic', 'image/gif': 'gif' };

/** Reads a stored photo as a data link, so it can travel inside a backup file. */
export async function photoToData(uri: string): Promise<string | null> {
  if (uri.startsWith('data:')) return uri;
  try {
    const f = new File(uri);
    if (!f.exists) return null;
    const ext = (uri.split('.').pop() ?? 'jpg').toLowerCase();
    return `data:${MIME[ext] ?? 'image/jpeg'};base64,${await f.base64()}`;
  } catch {
    return null;
  }
}

/** Writes a photo from a backup back into the app's own storage and returns its new path. */
export async function photoFromData(data: string): Promise<string | null> {
  const m = data.match(/^data:([^;]+);base64,(.*)$/s);
  if (!m) return null;
  try {
    const dir = folder();
    if (!dir.exists) dir.create();
    const f = new File(dir, `${uid()}.${EXT[m[1]] ?? 'jpg'}`);
    const bin = atob(m[2]);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    f.create();
    await f.write(bytes);
    return f.uri;
  } catch {
    return null;
  }
}
