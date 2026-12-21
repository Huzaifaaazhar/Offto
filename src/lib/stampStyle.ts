import { hash } from '@/lib/inkPath';

/** Which shape and tilt a country's stamp gets. It depends only on the code, so France always looks like France. */
export type StampShape = 'round' | 'oval' | 'square' | 'hex';
const SHAPES: StampShape[] = ['round', 'oval', 'square', 'hex'];

export function stampStyle(iso: string): { shape: StampShape; tilt: number; seed: number } {
  let seed = 7;
  for (let i = 0; i < iso.length; i++) seed = (seed * 31 + iso.charCodeAt(i)) | 0;
  const h = hash(seed, 1);
  return { shape: SHAPES[Math.abs(Math.floor(h * 1000)) % SHAPES.length], tilt: Math.round(hash(seed, 2) * 6 * 10) / 10, seed };
}

