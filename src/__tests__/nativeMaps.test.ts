import { nativeMapAvailable } from '@/lib/nativeMaps';

describe('nativeMapAvailable', () => {
  it('uses the pin canvas on an Android build that has no Maps key', () => {
    expect(nativeMapAvailable({ os: 'android', expoGo: false, hasKey: false })).toBe(false);
  });
  it('uses the real map on Android once a key is baked in', () => {
    expect(nativeMapAvailable({ os: 'android', expoGo: false, hasKey: true })).toBe(true);
  });
  it('keeps the real map in Expo Go on Android, which brings its own key', () => {
    expect(nativeMapAvailable({ os: 'android', expoGo: true, hasKey: false })).toBe(true);
  });
  it('keeps the real map on iOS, which uses Apple Maps and needs no key', () => {
    expect(nativeMapAvailable({ os: 'ios', expoGo: false, hasKey: false })).toBe(true);
  });
});
