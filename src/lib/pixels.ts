import { Asset } from 'expo-asset';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import jpeg from 'jpeg-js';
import { photoSource } from '@/data/localPhotos';
import { paletteUri } from '@/lib/paletteSource';
import type { Pixels } from '@/lib/imageColors';

/**
 * Reads a photo's pixels on iOS and Android, without a native colour library.
 *  - A bundled photo is shrunk to 72 px by the phone's image engine, then decoded.
 *  - A remote photo is downloaded as a small thumbnail and decoded here.
 * Resolves to null when the picture is not a JPEG we can read (the page then keeps its category colours),
 * and rejects when the download itself failed, so the caller can try again later.
 */
function decode(bytes: Uint8Array): Pixels | null {
  try {
    const img = jpeg.decode(bytes, { useTArray: true, formatAsRGBA: true, maxMemoryUsageInMB: 96 });
    return { data: img.data, width: img.width, height: img.height };
  } catch {
    return null;
  }
}

function fromBase64(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function loadPixels(ref: string): Promise<Pixels | null> {
  const src = photoSource(ref);
  if (typeof src === 'number') {
    const asset = Asset.fromModule(src);
    await asset.downloadAsync();
    const ctx = ImageManipulator.manipulate(asset.localUri ?? asset.uri);
    ctx.resize({ width: 72 });
    const small = await (await ctx.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.85, base64: true });
    return small.base64 ? decode(fromBase64(small.base64)) : null;
  }
  const res = await fetch(paletteUri(src.uri), { headers: src.headers });
  if (!res.ok) throw new Error(`photo ${res.status}`);
  return decode(new Uint8Array(await res.arrayBuffer()));
}

