import { stampStyle } from '@/lib/stampStyle';
import world from '@/data/world.json';
import catalog from '@/data/catalog.json';

describe('country stamps', () => {
  it('always gives the same shape and tilt to the same country', () => {
    expect(stampStyle('FR')).toEqual(stampStyle('FR'));
    expect(stampStyle('GB-SCT')).toEqual(stampStyle('GB-SCT'));
  });

  it('keeps every stamp within a small tilt', () => {
    for (const iso of ['FR', 'PK', 'JP', 'GB-ENG', 'US', 'IS', 'PE']) {
      const { tilt } = stampStyle(iso);
      expect(Math.abs(tilt)).toBeLessThanOrEqual(8);
    }
  });

  it('uses every shape across the countries in the catalog, so the passport page never looks uniform', () => {
    const isos = new Set<string>();
    for (const p of [...(catalog as any[]), ...(world as any[])]) if (p.iso) isos.add(p.iso);
    const shapes = new Set([...isos].map((i) => stampStyle(i).shape));
    expect(shapes.size).toBe(4);
  });
});
