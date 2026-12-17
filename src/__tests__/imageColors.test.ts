import { extractFour, type Pixels } from '@/lib/imageColors';
import { paletteUri } from '@/lib/paletteSource';

const px = (w: number, h: number, at: (x: number, y: number) => [number, number, number, number?]): Pixels => {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const [r, g, b, a = 255] = at(x, y);
    data.set([r, g, b, a], (y * w + x) * 4);
  }
  return { data, width: w, height: h };
};
const hue = (hex: string) => {
  const n = parseInt(hex.slice(1), 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  if (d === 0) return -1;
  return 60 * (mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4);
};

describe('extractFour', () => {
  it('returns the colour of a flat picture for every slot', () => {
    expect(extractFour(px(60, 60, () => [20, 120, 200]))).toEqual(['#1478C8', '#1478C8', '#1478C8', '#1478C8']);
  });
  it('takes the big area as dominant and the small vivid patch as accent', () => {
    // A grey wall with a small red door: the wall is most of the picture, the door is what stands out.
    const four = extractFour(px(80, 80, (x, y) => (x > 50 && y > 40 && y < 70 ? [210, 40, 30] : [150, 150, 150])))!;
    expect(hue(four[0])).toBe(-1);
    const h = hue(four[1]);
    expect(h === -1 ? 999 : Math.min(h, 360 - h)).toBeLessThan(15);
  });
  it('finds the darkest and lightest colours in a two-tone picture', () => {
    const four = extractFour(px(80, 80, (x) => (x < 40 ? [10, 20, 60] : [245, 235, 210])))!;
    expect(four[2]).toBe('#0A143C');
    expect(four[3]).toBe('#F5EBD2');
  });
  it('picks a blue sky over a big dark shadow when both are large', () => {
    const four = extractFour(px(90, 90, (x, y) => (y < 45 ? [110, 160, 220] : [25, 30, 25])))!;
    const h = hue(four[0]);
    expect(h).toBeGreaterThan(190);
    expect(h).toBeLessThan(230);
  });
  it('ignores see-through pixels and gives nothing for an empty picture', () => {
    expect(extractFour(px(40, 40, () => [255, 0, 0, 0]))).toBeUndefined();
    expect(extractFour({ data: new Uint8ClampedArray(0), width: 0, height: 0 })).toBeUndefined();
    const half = extractFour(px(40, 40, (x) => (x < 20 ? [0, 0, 255, 0] : [30, 160, 60])))!;
    expect(half[0]).toBe('#1EA03C');
  });
  it('is quick enough on a large picture because it samples a grid', () => {
    const big = px(1600, 1200, (x, y) => [(x / 1600) * 255, (y / 1200) * 255, 128]);
    const t = Date.now();
    expect(extractFour(big)).toBeDefined();
    expect(Date.now() - t).toBeLessThan(400);
  });
});

describe('paletteUri', () => {
  it('asks Wikimedia for a 250 px thumbnail instead of the hero size', () => {
    const u = 'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6f/Rainbow_lake%2C_Domel.jpg/1280px-Rainbow_lake%2C_Domel.jpg?utm_source=x';
    expect(paletteUri(u)).toBe('https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6f/Rainbow_lake%2C_Domel.jpg/250px-Rainbow_lake%2C_Domel.jpg?utm_source=x');
  });
  it('builds a thumbnail address for a full-size original', () => {
    expect(paletteUri('https://upload.wikimedia.org/wikipedia/commons/5/5e/Sunrise_Matobo_Zimbabwe.jpg?utm_source=en.wikipedia.org'))
      .toBe('https://upload.wikimedia.org/wikipedia/commons/thumb/5/5e/Sunrise_Matobo_Zimbabwe.jpg/250px-Sunrise_Matobo_Zimbabwe.jpg?utm_source=en.wikipedia.org');
  });
  it('leaves other hosts and unusual files alone', () => {
    expect(paletteUri('https://example.com/a.jpg')).toBe('https://example.com/a.jpg');
    expect(paletteUri('https://upload.wikimedia.org/wikipedia/commons/5/5e/Clip.ogv')).toBe('https://upload.wikimedia.org/wikipedia/commons/5/5e/Clip.ogv');
  });
});
