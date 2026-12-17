import { Image as RNImage } from 'react-native';
import { photoSource } from '@/data/localPhotos';
import { paletteUri } from '@/lib/paletteSource';
import type { Pixels } from '@/lib/imageColors';

/**
 * Reads a photo's pixels in the browser by drawing it small onto a canvas. Wikimedia sends the headers that let a
 * page read its photos; if a picture's host does not, the canvas is blocked and this resolves to null.
 * Rejects when the picture did not load, so the caller can try again later.
 */
export function loadPixels(ref: string): Promise<Pixels | null> {
  const src = photoSource(ref);
  const uri = typeof src === 'number' ? (RNImage.resolveAssetSource(src)?.uri ?? '') : paletteUri(src.uri);
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const scale = 72 / Math.max(img.naturalWidth, img.naturalHeight, 1);
        const w = Math.max(1, Math.round(img.naturalWidth * Math.min(1, scale)));
        const h = Math.max(1, Math.round(img.naturalHeight * Math.min(1, scale)));
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) { resolve(null); return; }
        ctx.drawImage(img, 0, 0, w, h);
        resolve({ data: ctx.getImageData(0, 0, w, h).data, width: w, height: h });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => reject(new Error('photo did not load'));
    img.src = uri;
  });
}
