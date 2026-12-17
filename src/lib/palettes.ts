import AsyncStorage from '@react-native-async-storage/async-storage';
import { extractFour, type Four } from '@/lib/imageColors';
import { loadPixels } from '@/lib/pixels';

/**
 * The colours of every place photo, worked out on the device the first time the photo is needed and remembered.
 * There is no table to maintain: a place added tomorrow is coloured the same way as one added today.
 *
 * Keyed by the photo reference (its URL, or "local:id:n"). A photo that cannot be read is remembered for this session
 * only, so a failed download is tried again next launch. Bump VERSION when the colour picking changes.
 */
const VERSION = 1;
const KEY = `offto-palettes-v${VERSION}`;
const MAX = 3000;
const RETRY_MS = [1500, 4000, 9000];

const memory = new Map<string, Four>();
const unusable = new Set<string>();
const inflight = new Map<string, Promise<Four | undefined>>();
let hydrated: Promise<void> | undefined;
let writeTimer: ReturnType<typeof setTimeout> | undefined;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function hydrate(): Promise<void> {
  hydrated ??= AsyncStorage.getItem(KEY).then((raw) => {
    if (!raw) return;
    try {
      const saved = JSON.parse(raw) as Record<string, Four>;
      for (const [k, v] of Object.entries(saved)) if (!memory.has(k)) memory.set(k, v);
    } catch { /* a damaged cache is simply rebuilt */ }
  }).catch(() => {});
  return hydrated;
}

function persist() {
  if (writeTimer) clearTimeout(writeTimer);
  writeTimer = setTimeout(() => {
    while (memory.size > MAX) memory.delete(memory.keys().next().value as string);
    AsyncStorage.setItem(KEY, JSON.stringify(Object.fromEntries(memory))).catch(() => {});
  }, 1200);
}

/** What is already known, with no waiting: the colours, null for a photo that cannot be read, undefined if not yet tried. */
export function cachedPalette(ref: string): Four | null | undefined {
  return memory.get(ref) ?? (unusable.has(ref) ? null : undefined);
}

/** The colours of a photo: from the cache if known, else read from the picture (once, however many callers ask). */
export function paletteFor(ref: string): Promise<Four | undefined> {
  const known = memory.get(ref);
  if (known) return Promise.resolve(known);
  if (unusable.has(ref)) return Promise.resolve(undefined);
  let p = inflight.get(ref);
  if (!p) {
    p = (async () => {
      await hydrate();
      const again = memory.get(ref);
      if (again) return again;
      for (let attempt = 0; attempt <= RETRY_MS.length; attempt++) {
        try {
          const px = await loadPixels(ref);
          const four = px ? extractFour(px) : undefined;
          if (four) { memory.set(ref, four); persist(); return four; }
          unusable.add(ref);
          return undefined;
        } catch {
          // Wikimedia answers bursts with "429 too many requests"; wait and ask again.
          if (attempt < RETRY_MS.length) await sleep(RETRY_MS[attempt]);
        }
      }
      return undefined;
    })().finally(() => inflight.delete(ref));
    inflight.set(ref, p);
  }
  return p;
}

/** Starts reading a photo's colours ahead of time, for example while a place is being previewed. */
export function warmPalette(ref: string | undefined): void {
  if (ref && cachedPalette(ref) === undefined) void paletteFor(ref);
}

export const whenPalettesLoaded = hydrate;
