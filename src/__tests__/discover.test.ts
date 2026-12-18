import type { Place } from '@/data/types';
import { dedupe } from '@/lib/discover';

const place = (id: string, name: string, lat: number, lng: number): Place => ({
  id, name, lat, lng, city: '', country: '', category: 'landmark', blurb: '', typicalMinutes: 60, bestMonths: [], tags: [], source: 'catalog',
});

describe('live map results next to the catalog', () => {
  const have = [place('wd-q2045115', 'Jantar Mantar, New Delhi', 28.627108, 77.216478)];

  it('drops the same place when the map names it a little differently', () => {
    const found = [place('osm-1', 'Jantar Mantar Astronomical Observatory, Delhi', 28.6272, 77.2166)];
    expect(dedupe(found, have)).toEqual([]);
  });
  it('keeps a same-named place in another country or city', () => {
    const found = [place('osm-2', 'Jantar-Mantar', 43.04, -87.9), place('osm-3', 'Jantar Mantar', 26.925, 75.825)];
    expect(dedupe(found, have).map((p) => p.id)).toEqual(['osm-2', 'osm-3']);
  });
  it('keeps two different places on one square that only share a word', () => {
    const hotel = [place('h', 'Hotel Plaza Mayor', 40.4155, -3.7074)];
    expect(dedupe([place('c', 'Cafe Plaza Mayor', 40.4156, -3.7075)], hotel).map((p) => p.id)).toEqual(['c']);
  });
  it('still drops an exact repeat and repeats inside the found list', () => {
    const found = [place('a', 'Jantar Mantar, New Delhi', 28.6271, 77.2165), place('b', 'Brand New Cafe', 28.7, 77.3), place('c', 'Brand New Cafe', 28.7001, 77.3001)];
    expect(dedupe(found, have).map((p) => p.id)).toEqual(['b']);
  });
});
