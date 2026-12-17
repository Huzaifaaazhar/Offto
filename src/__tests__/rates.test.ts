import { fetchReferenceRates } from '@/lib/rates';

const reply = (status: number, body: unknown) => Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) } as Response);
afterEach(() => jest.restoreAllMocks());

describe('fetchReferenceRates', () => {
  it('turns "units per 1 base" into "base per 1 unit" and lists currencies the service lacks', async () => {
    const spy = jest.spyOn(globalThis, 'fetch').mockImplementation(() => reply(200, { date: '2026-12-16', rates: { EUR: 0.8, GBP: 0.5 } }));
    const r = await fetchReferenceRates('USD', ['EUR', 'GBP', 'AED', 'USD']);
    expect(r.rates).toEqual({ EUR: 1.25, GBP: 2 });
    expect(r.missing).toEqual(['AED']);
    expect(r.date).toBe('2026-12-16');
    expect(String(spy.mock.calls[0][0])).toContain('base=USD&symbols=EUR,GBP,AED'); // the trip currency itself is not asked for
  });
  it('ignores nonsense values instead of storing them', async () => {
    jest.spyOn(globalThis, 'fetch').mockImplementation(() => reply(200, { date: 'x', rates: { EUR: 0, GBP: 'abc', JPY: -1 } }));
    const r = await fetchReferenceRates('USD', ['EUR', 'GBP', 'JPY']);
    expect(r.rates).toEqual({});
    expect(r.missing).toEqual(['EUR', 'GBP', 'JPY']);
  });
  it('says so when the trip currency has no reference rates, and on a server error', async () => {
    jest.spyOn(globalThis, 'fetch').mockImplementation(() => reply(404, {}));
    await expect(fetchReferenceRates('PKR', ['EUR'])).rejects.toThrow('No reference rates for PKR');
    jest.spyOn(globalThis, 'fetch').mockImplementation(() => reply(500, {}));
    await expect(fetchReferenceRates('USD', ['EUR'])).rejects.toThrow('Rates unavailable');
  });
  it('makes no request when there is nothing to ask for', async () => {
    const spy = jest.spyOn(globalThis, 'fetch');
    expect(await fetchReferenceRates('USD', ['USD'])).toEqual({ date: '', rates: {}, missing: [] });
    expect(spy).not.toHaveBeenCalled();
  });
});
