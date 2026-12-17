import { boundsOf, clusterByGrid, mergeClose } from '@/lib/cluster';

describe('map clustering', () => {
  const pts = [
    { lat: 51.50, lng: -0.12 }, { lat: 51.51, lng: -0.10 }, { lat: 51.49, lng: -0.13 }, // London
    { lat: 48.85, lng: 2.35 }, // Paris
    { lat: -33.86, lng: 151.2 }, // Sydney
  ];
  it('merges pins that share a cell and keeps distant ones apart', () => {
    const c = clusterByGrid(pts, 5, 5);
    expect(c.length).toBe(3);
    expect(c.find((x) => x.items.length === 3)).toBeTruthy();
    expect(c.reduce((n, x) => n + x.items.length, 0)).toBe(pts.length);
  });
  it('zooming in (smaller cells) splits a cluster back into pins', () => {
    expect(clusterByGrid(pts, 0.001, 0.001).length).toBe(pts.length);
  });
  it('puts a cluster at the average of its pins', () => {
    const c = clusterByGrid(pts, 5, 5).find((x) => x.items.length === 3)!;
    expect(c.lat).toBeCloseTo(51.5, 1);
    expect(c.lng).toBeCloseTo(-0.117, 2);
  });
  it('falls back to single pins when the cell size is invalid', () => {
    expect(clusterByGrid(pts, 0, 0).length).toBe(pts.length);
  });
  it('boundsOf pads and never collapses to a point', () => {
    const b = boundsOf([{ lat: 10, lng: 10 }]);
    expect(b.maxLat - b.minLat).toBeGreaterThan(0.4);
    expect(boundsOf(pts).minLat).toBeLessThan(-33.86);
  });
  it('mergeClose joins bubbles that would still touch, and leaves far ones alone', () => {
    // two pins just either side of a grid line: grid clustering keeps them apart, the second pass joins them
    const near = [{ lat: 0.99, lng: 0.5 }, { lat: 1.01, lng: 0.5 }, { lat: 40, lng: 40 }];
    const g = clusterByGrid(near, 1, 1);
    expect(g.length).toBe(3);
    const m = mergeClose(g, 1, 1);
    expect(m.length).toBe(2);
    expect(m.reduce((n, x) => n + x.items.length, 0)).toBe(3);
  });
});
