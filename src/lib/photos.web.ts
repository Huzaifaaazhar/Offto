/**
 * Web version: opens the browser's file chooser and shrinks each picture to about 1000px, then keeps it
 * as a small data link. A blob link would die on reload, and browser storage is only about 5 MB in total,
 * so the pictures are kept small.
 */
const MAX = 1000;

function shrink(file: File): Promise<string | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, MAX / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(1, Math.round(img.naturalWidth * k));
      const h = Math.max(1, Math.round(img.naturalHeight * k));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) { URL.revokeObjectURL(url); resolve(null); return; }
      ctx.drawImage(img, 0, 0, w, h);
      const data = canvas.toDataURL('image/jpeg', 0.65);
      URL.revokeObjectURL(url);
      resolve(data);
    };
    img.onerror = () => { URL.revokeObjectURL(url); resolve(null); };
    img.src = url;
  });
}

export function pickPhotos(limit: number): Promise<string[]> {
  return new Promise((resolve) => {
    if (limit <= 0 || typeof document === 'undefined') { resolve([]); return; }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.multiple = true;
    input.style.display = 'none';
    let settled = false;
    const done = (v: string[]) => { if (!settled) { settled = true; input.remove(); resolve(v); } };
    input.onchange = async () => {
      const files = Array.from(input.files ?? []).slice(0, limit);
      const out: string[] = [];
      for (const f of files) {
        const d = await shrink(f);
        if (d) out.push(d);
      }
      done(out);
    };
    input.addEventListener('cancel', () => done([]));
    document.body.appendChild(input);
    input.click();
  });
}

export function forgetPhotos(_uris: string[]) {
  // Data links live inside the stop itself, so there is nothing else to delete.
}

/** On the web a photo already is a data link, so it travels inside a backup as it is. */
export async function photoToData(uri: string): Promise<string | null> {
  return uri.startsWith('data:') ? uri : null;
}
export async function photoFromData(data: string): Promise<string | null> {
  return data.startsWith('data:') ? data : null;
}
