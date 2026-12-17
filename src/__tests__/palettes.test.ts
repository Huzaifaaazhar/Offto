const store: Record<string, string> = {};
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async (k: string) => store[k] ?? null),
    setItem: jest.fn(async (k: string, v: string) => { store[k] = v; }),
  },
}));
const mockLoadPixels = jest.fn();
jest.mock('@/lib/pixels', () => ({ loadPixels: (...a: unknown[]) => mockLoadPixels(...a) }));

type Mod = typeof import('@/lib/palettes');
/** A fresh copy of the module, as after an app restart (memory empty, storage kept). */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const fresh = (): Mod => { let m!: Mod; jest.isolateModules(() => { m = require('@/lib/palettes'); }); return m; };

const flat = (r: number, g: number, b: number) => {
  const data = new Uint8ClampedArray(40 * 40 * 4);
  for (let i = 0; i < data.length; i += 4) data.set([r, g, b, 255], i);
  return { data, width: 40, height: 40 };
};

describe('palettes cache', () => {
  beforeEach(() => { mockLoadPixels.mockReset(); for (const k of Object.keys(store)) delete store[k]; jest.useRealTimers(); });

  it('reads a photo once, however many callers ask, and then answers from memory', async () => {
    mockLoadPixels.mockResolvedValue(flat(200, 60, 40));
    const { paletteFor, cachedPalette } = fresh();
    expect(cachedPalette('u1')).toBeUndefined();
    const [a, b] = await Promise.all([paletteFor('u1'), paletteFor('u1')]);
    expect(a).toEqual(b);
    expect(a![0]).toBe('#C83C28');
    expect(mockLoadPixels).toHaveBeenCalledTimes(1);
    expect(cachedPalette('u1')).toEqual(a);
    await paletteFor('u1');
    expect(mockLoadPixels).toHaveBeenCalledTimes(1);
  });

  it('remembers a photo that cannot be read for this session, instead of asking again', async () => {
    mockLoadPixels.mockResolvedValue(null);
    const { paletteFor, cachedPalette } = fresh();
    expect(await paletteFor('png1')).toBeUndefined();
    expect(cachedPalette('png1')).toBeNull();
    await paletteFor('png1');
    expect(mockLoadPixels).toHaveBeenCalledTimes(1);
  });

  it('retries a failed download with a delay, then gives up without throwing', async () => {
    jest.useFakeTimers();
    mockLoadPixels.mockRejectedValueOnce(new Error('429')).mockResolvedValue(flat(20, 120, 90));
    const { paletteFor } = fresh();
    const p = paletteFor('slow');
    await jest.advanceTimersByTimeAsync(1600);
    expect((await p)![0]).toBe('#14785A');
    expect(mockLoadPixels).toHaveBeenCalledTimes(2);

    mockLoadPixels.mockReset().mockRejectedValue(new Error('down'));
    const q = paletteFor('dead');
    await jest.advanceTimersByTimeAsync(20000);
    expect(await q).toBeUndefined();
    expect(mockLoadPixels).toHaveBeenCalledTimes(4);
  });

  it('saves colours to storage and a fresh start reads them back without loading the photo', async () => {
    jest.useFakeTimers();
    mockLoadPixels.mockResolvedValue(flat(10, 90, 200));
    let mod = fresh();
    await mod.paletteFor('u2');
    await jest.advanceTimersByTimeAsync(1500);
    expect(Object.keys(store)).toHaveLength(1);

    mockLoadPixels.mockReset();
    mod = fresh();
    expect((await mod.paletteFor('u2'))![0]).toBe('#0A5AC8');
    expect(mockLoadPixels).not.toHaveBeenCalled();
  });
});
