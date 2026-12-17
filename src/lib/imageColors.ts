/**
 * Picks four colours from a picture, on the device, so a place page can be tinted to match its photo without
 * anyone choosing colours by hand: [dominant, accent, deep, light] as hex strings.
 *
 * The picture is shrunk to a few thousand pixels, reduced to 8 colours by median cut, and then:
 *   dominant: popular, but not near-black or near-white, and favouring colourful over grey
 *   accent:   the most vivid colour that really appears in the picture
 *   deep / light: the darkest and the lightest colour that cover a meaningful share
 * A grey picture simply yields grey colours, and the theme code decides what to do with those.
 */
export type Four = [string, string, string, string];

export interface Pixels { data: ArrayLike<number>; width: number; height: number }

type RGB = [number, number, number];
interface Swatch { rgb: RGB; pop: number; h: number; s: number; l: number }

const TARGET = 72; // longest side after shrinking
const COLORS = 8;

function hsl([r, g, b]: RGB) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min, s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: h / 6, s, l };
}

const hex = ([r, g, b]: RGB) => '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();

/** Samples the picture on a grid, skipping see-through pixels, into a flat list of [r, g, b]. */
function sample({ data, width, height }: Pixels): RGB[] {
  const step = Math.max(1, Math.floor(Math.max(width, height) / TARGET));
  const out: RGB[] = [];
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      const i = (y * width + x) * 4;
      if (data[i + 3] < 128) continue;
      out.push([data[i], data[i + 1], data[i + 2]]);
    }
  }
  return out;
}

/** Median cut: repeatedly splits the box that spans the widest colour range, at the median of that channel. */
function medianCut(px: RGB[], n: number): { rgb: RGB; count: number }[] {
  let boxes: RGB[][] = [px];
  while (boxes.length < n) {
    // Split the box holding the most pixels (that has any colour range to split), along its widest channel.
    let best = -1;
    boxes.forEach((box, bi) => { if (box.length > 1 && (best < 0 || box.length > boxes[best].length) && widest(box).range > 0) best = bi; });
    if (best < 0) break;
    const ch = widest(boxes[best]).ch;
    const box = boxes[best].slice().sort((a, b) => a[ch] - b[ch]);
    const mid = box.length >> 1;
    boxes.splice(best, 1, box.slice(0, mid), box.slice(mid));
  }
  return boxes.filter((b) => b.length).map((box) => {
    const sum: RGB = [0, 0, 0];
    for (const p of box) { sum[0] += p[0]; sum[1] += p[1]; sum[2] += p[2]; }
    return { rgb: [sum[0] / box.length, sum[1] / box.length, sum[2] / box.length] as RGB, count: box.length };
  });
}

function widest(box: RGB[]): { ch: number; range: number } {
  let ch = 0, range = 0;
  for (let c = 0; c < 3; c++) {
    let lo = 255, hi = 0;
    for (const p of box) { if (p[c] < lo) lo = p[c]; if (p[c] > hi) hi = p[c]; }
    if (hi - lo > range) { range = hi - lo; ch = c; }
  }
  return { ch, range };
}

/** Four colours for the picture, or undefined when it has no usable pixels. */
export function extractFour(img: Pixels): Four | undefined {
  const px = sample(img);
  if (px.length < 16) return undefined;
  const total = px.length;
  const cols: Swatch[] = medianCut(px, COLORS).map((b) => ({ rgb: b.rgb, pop: b.count / total, ...hsl(b.rgb) }));
  const dom = cols.reduce((a, b) => {
    const score = (c: Swatch) => c.pop * (c.l > 0.1 && c.l < 0.9 ? 1 : 0.35) * (0.6 + c.s);
    return score(b) > score(a) ? b : a;
  });
  const vivid = cols.filter((c) => c.s > 0.22 && c.l > 0.18 && c.l < 0.82 && c.pop > 0.02);
  const accScore = (c: Swatch) => Math.sqrt(c.pop) * c.s * (1 - Math.abs(c.l - 0.5));
  const acc = vivid.length ? vivid.reduce((a, b) => (accScore(b) > accScore(a) ? b : a)) : dom;
  const meaningful = cols.filter((c) => c.pop > 0.03);
  const pool = meaningful.length ? meaningful : cols;
  const deep = pool.reduce((a, b) => (b.l < a.l ? b : a));
  const light = pool.reduce((a, b) => (b.l > a.l ? b : a));
  return [hex(dom.rgb), hex(acc.rgb), hex(deep.rgb), hex(light.rgb)];
}
