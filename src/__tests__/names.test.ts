import { displayName } from '@/lib/names';
import catalog from '@/data/catalog.json';
import world from '@/data/world.json';

describe('displayName', () => {
  it('drops a tail that only repeats where the place is', () => {
    expect(displayName({ name: 'Kelingking Beach, Nusa Penida', district: 'Nusa Penida' })).toBe('Kelingking Beach');
    expect(displayName({ name: 'Bran Castle, Bran, Brașov County', city: 'Bran', district: 'Brașov' })).toBe('Bran Castle');
  });

  it('keeps a tail that is part of the name', () => {
    expect(displayName({ name: 'Ulaman Eco Luxury Resort, Tabanan, Bali', city: 'Ubud', state: 'Bali' })).toBe('Ulaman Eco Luxury Resort, Tabanan');
  });

  it('leaves a plain name alone', () => {
    expect(displayName({ name: 'Olde Hansa', city: 'Tallinn' })).toBe('Olde Hansa');
  });

  it('never returns an empty title', () => {
    for (const p of [...(catalog as any[]), ...(world as any[])]) expect(displayName(p).length).toBeGreaterThan(0);
  });
});
