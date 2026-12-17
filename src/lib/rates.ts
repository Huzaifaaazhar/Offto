/**
 * Optional convenience: public reference exchange rates (European Central Bank, via the Frankfurter service,
 * no key, about 30 currencies). Only runs when the traveller taps the button, and only sends currency codes.
 * These are reference rates, not what a card or exchange desk gave you, so they only fill fields the
 * traveller left empty, and never replace a rate they typed.
 */
const HOST = 'https://api.frankfurter.dev/v1';

export interface FetchedRates {
  /** The day the rates are for (YYYY-MM-DD). */
  date: string;
  /** How many `base` one unit of each currency is worth. */
  rates: Record<string, number>;
  /** Currencies the service has no rate for (for example AED, PKR). */
  missing: string[];
}

const sig = (n: number) => Number(n.toPrecision(6));

export async function fetchReferenceRates(base: string, currencies: string[], signal?: AbortSignal): Promise<FetchedRates> {
  const want = [...new Set(currencies.filter((c) => c && c !== base))];
  if (!want.length) return { date: '', rates: {}, missing: [] };
  const res = await fetch(`${HOST}/latest?base=${encodeURIComponent(base)}&symbols=${want.map(encodeURIComponent).join(',')}`, { signal, headers: { Accept: 'application/json' } });
  if (res.status === 404 || res.status === 422) throw new Error(`No reference rates for ${base}`);
  if (!res.ok) throw new Error(`Rates unavailable (${res.status})`);
  const json = await res.json();
  const rates: Record<string, number> = {};
  const missing: string[] = [];
  for (const c of want) {
    const perBase = json?.rates?.[c];
    // The service gives units of `c` per 1 `base`; the trip wants `base` per 1 `c`.
    if (typeof perBase === 'number' && isFinite(perBase) && perBase > 0) rates[c] = sig(1 / perBase);
    else missing.push(c);
  }
  return { date: String(json?.date ?? ''), rates, missing };
}
