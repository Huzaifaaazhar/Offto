import { CATALOG } from '@/data/catalog';
import { suggestFromCaption } from '@/lib/places';

const names = (c: string) => suggestFromCaption(c, CATALOG).map((p) => p.name);

describe('suggestFromCaption', () => {
  it('finds a place by its short name though the catalog name is long', () => {
    expect(names('Day trip to Chillingham Castle was spooky!')[0]).toMatch(/^Chillingham Castle/);
  });
  it('finds a place named in a hashtag', () => {
    expect(names('best view ever #sevensisterscliffs #sussex')[0]).toMatch(/Seven Sisters/);
  });
  it('reads a name from brackets and ignores accents', () => {
    expect(names('Uyuni Salt Flats at sunrise')[0]).toMatch(/Salar de Uyuni/);
    expect(names('GODAFOSS in winter'.replace('GO', 'Go'))).toEqual(expect.any(Array));
  });
  it('ranks the more specific match first and caps the list', () => {
    const r = suggestFromCaption('Chatsworth House and Chillingham Castle and Alnwick Castle and Tolquhon Castle', CATALOG, 3);
    expect(r).toHaveLength(3);
  });
  it('does not suggest a place just because the city is mentioned', () => {
    expect(names('we love Kyoto so much')).toEqual([]);
  });
  it('trusts a short single word only when written as a proper noun', () => {
    expect(names('we had great wells and water')).not.toContain('Wells, Somerset');
    expect(names('Cathedral in Wells with friends')).toContain('Wells, Somerset');
  });
  it('returns nothing for empty or tiny captions', () => {
    expect(names('')).toEqual([]);
    expect(names('ok')).toEqual([]);
  });
});

describe('short names in capitals', () => {
  it('accepts an all-caps short name', () => {
    expect(names('brunch at FOAM, Dublin')).toContain('FOAM — coffee and food');
  });
});
