import { CATALOG } from '@/data/catalog';
import { distanceKm } from '@/lib/format';

describe('catalog data', () => {
  it('every place has a finite pin on the globe', () => {
    for (const p of CATALOG) {
      expect(Math.abs(p.lat)).toBeLessThanOrEqual(90);
      expect(Math.abs(p.lng)).toBeLessThanOrEqual(180);
      expect(`${p.id} ${p.lat + p.lng}`).not.toMatch(/NaN/);
    }
  });
  it('ids are unique', () => {
    expect(new Set(CATALOG.map((p) => p.id)).size).toBe(CATALOG.length);
  });
  it('an Irish county label matches where the pin is (a Dublin café must not be filed under Sligo)', () => {
    const byRegion = new Map<string, typeof CATALOG>();
    for (const p of CATALOG) if (p.country === 'Ireland' && p.region) byRegion.set(p.region, [...(byRegion.get(p.region) ?? []), p]);
    for (const [region, ps] of byRegion) {
      if (ps.length < 3) continue;
      const mid = { lat: [...ps].map((p) => p.lat).sort((a, b) => a - b)[Math.floor(ps.length / 2)], lng: [...ps].map((p) => p.lng).sort((a, b) => a - b)[Math.floor(ps.length / 2)] };
      for (const p of ps) expect([region, p.name, Math.round(distanceKm(p, mid)) < 100]).toEqual([region, p.name, true]);
    }
  });
});
