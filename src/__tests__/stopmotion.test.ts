import { STOP_FPS } from '@/lib/graphicsMath';

describe('stop-motion timing', () => {
  it('shoots on twos: about ten drawings a second', () => {
    expect(STOP_FPS).toBeGreaterThanOrEqual(8);
    expect(STOP_FPS).toBeLessThanOrEqual(12);
  });
});
