import { compactCount, placeCounts } from '@/lib/crowd';

describe('place counts', () => {
  it('invents nothing: no crowd data means only your own mark counts', () => {
    expect(placeCounts('x')).toEqual({ visited: 0, wishlisted: 0 });
    expect(placeCounts('x', { visited: true, wishlist: false })).toEqual({ visited: 1, wishlisted: 0 });
    expect(placeCounts('x', { visited: true, wishlist: true })).toEqual({ visited: 1, wishlisted: 1 });
  });
  it('adds other travellers from the crowd source on top of your own mark', () => {
    const crowd = { x: { visited: 1200, wishlisted: 40 } };
    expect(placeCounts('x', { visited: true, wishlist: false }, crowd)).toEqual({ visited: 1201, wishlisted: 40 });
    expect(placeCounts('y', undefined, crowd)).toEqual({ visited: 0, wishlisted: 0 });
  });
  it('writes numbers compactly', () => {
    expect([0, 7, 950, 1000, 1240, 12000, 12400, 1300000].map(compactCount)).toEqual(['0', '7', '950', '1k', '1.2k', '12k', '12k', '1.3M']);
  });
  it('the shipped crowd file is empty, so no place carries a made-up number', () => {
    expect(Object.keys(require('@/data/crowd.json'))).toHaveLength(0);
  });
});
