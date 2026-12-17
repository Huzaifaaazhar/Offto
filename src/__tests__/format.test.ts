import { distanceKm, money, nightsBetween, parseAmount, parseLatLng } from '@/lib/format';

describe('parseLatLng', () => {
  it('reads plain coordinates', () => {
    expect(parseLatLng('31.5204, 74.3587')).toEqual({ lat: 31.5204, lng: 74.3587 });
    expect(parseLatLng('-33.86 151.21')).toEqual({ lat: -33.86, lng: 151.21 });
  });
  it('reads coordinates from a full Google Maps link', () => {
    expect(parseLatLng('https://www.google.com/maps/place/Kotor/@42.4247,18.7712,17z/data=x')).toEqual({ lat: 42.4247, lng: 18.7712 });
    expect(parseLatLng('https://www.google.com/maps/place/X/data=!3d57.5062!4d-6.1829')).toEqual({ lat: 57.5062, lng: -6.1829 });
    expect(parseLatLng('https://www.google.com/maps/search/?api=1&query=35.1,76.2')).toEqual({ lat: 35.1, lng: 76.2 });
  });
  it('refuses a short link and out-of-range numbers', () => {
    expect(parseLatLng('https://maps.app.goo.gl/abc123')).toBeNull();
    expect(parseLatLng('120, 20')).toBeNull();
    expect(parseLatLng('hello')).toBeNull();
  });
});

describe('numbers', () => {
  it('parses amounts typed with separators', () => {
    expect(parseAmount('1,250.50')).toBeCloseTo(1250.5);
    expect(parseAmount('')).toBe(0);
  });
  it('formats money with the right symbol and decimals', () => {
    expect(money(1800, 'AED')).toContain('1,800');
    expect(money(2.4, 'GBP')).toContain('2.40');
  });
  it('counts hotel nights', () => {
    expect(nightsBetween('2026-09-05', '2026-09-07')).toBe(2);
  });
  it('measures distance in km', () => {
    expect(distanceKm({ lat: 0, lng: 0 }, { lat: 0, lng: 1 })).toBeCloseTo(111.19, 0);
  });
});
