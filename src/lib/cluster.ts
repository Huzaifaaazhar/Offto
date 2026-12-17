/**
 * Groups map pins that would sit on top of each other. Pins are bucketed into a grid whose cell is about
 * the size of a finger on screen; every bucket with more than one pin becomes one numbered cluster at the
 * pins' average position. Zooming in shrinks the cell (in degrees), so clusters fall apart into pins.
 */
export interface Pt { lat: number; lng: number }
export interface Cluster<T extends Pt> { lat: number; lng: number; items: T[] }

export function clusterByGrid<T extends Pt>(items: T[], cellLat: number, cellLng: number): Cluster<T>[] {
  if (!(cellLat > 0) || !(cellLng > 0)) return items.map((p) => ({ lat: p.lat, lng: p.lng, items: [p] }));
  const cells = new Map<string, T[]>();
  for (const p of items) {
    const k = `${Math.floor(p.lat / cellLat)}:${Math.floor(p.lng / cellLng)}`;
    const a = cells.get(k);
    if (a) a.push(p); else cells.set(k, [p]);
  }
  const out: Cluster<T>[] = [];
  for (const arr of cells.values()) {
    let la = 0, ln = 0;
    for (const p of arr) { la += p.lat; ln += p.lng; }
    out.push({ lat: la / arr.length, lng: ln / arr.length, items: arr });
  }
  return out;
}

/**
 * Grid clustering can leave two bubbles side by side because each sits at the average of its own pins.
 * This second pass keeps merging any two bubbles that are closer than one cell (measured in cells, so the
 * cell is one bubble wide) until none overlap.
 */
export function mergeClose<T extends Pt>(cl: Cluster<T>[], cellLat: number, cellLng: number, minDist = 1): Cluster<T>[] {
  if (!(cellLat > 0) || !(cellLng > 0) || cl.length < 2) return cl;
  const out = cl.map((c) => ({ ...c, items: c.items.slice() }));
  const d2 = (a: Cluster<T>, b: Cluster<T>) => ((a.lat - b.lat) / cellLat) ** 2 + ((a.lng - b.lng) / cellLng) ** 2;
  let merged = true;
  while (merged) {
    merged = false;
    for (let i = 0; i < out.length && !merged; i++) {
      for (let j = i + 1; j < out.length; j++) {
        if (d2(out[i], out[j]) < minDist * minDist) {
          const a = out[i], b = out[j], n = a.items.length + b.items.length;
          a.lat = (a.lat * a.items.length + b.lat * b.items.length) / n;
          a.lng = (a.lng * a.items.length + b.lng * b.items.length) / n;
          a.items = a.items.concat(b.items);
          out.splice(j, 1);
          merged = true;
          break;
        }
      }
    }
  }
  return out;
}

/** The smallest box around some pins, with padding and a minimum size (so one pin still has a sensible zoom). */
export function boundsOf(pts: Pt[], pad = 0.25, minSpan = 0.4) {
  let minLat = Infinity, maxLat = -Infinity, minLng = Infinity, maxLng = -Infinity;
  for (const p of pts) { minLat = Math.min(minLat, p.lat); maxLat = Math.max(maxLat, p.lat); minLng = Math.min(minLng, p.lng); maxLng = Math.max(maxLng, p.lng); }
  const dLat = Math.max(maxLat - minLat, minSpan), dLng = Math.max(maxLng - minLng, minSpan);
  const cLat = (minLat + maxLat) / 2, cLng = (minLng + maxLng) / 2;
  return { minLat: cLat - dLat * (0.5 + pad), maxLat: cLat + dLat * (0.5 + pad), minLng: cLng - dLng * (0.5 + pad), maxLng: cLng + dLng * (0.5 + pad) };
}
