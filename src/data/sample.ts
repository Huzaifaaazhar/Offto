import type { Place, Post } from './types';

/**
 * Placeholder places so the app is not empty on first launch.
 * Remove them any time in Settings → Sample data, then import your own places.
 * See docs/PLACES.md for the import format.
 */
export const SAMPLE_PLACES: Place[] = [
  {
    id: 'oia-santorini', name: 'Oia', city: 'Santorini', country: 'Greece', category: 'landmark',
    lat: 36.4618, lng: 25.3753, typicalMinutes: 180, priceLevel: 3,
    blurb: 'Whitewashed clifftop village known for caldera views and sunsets.',
    hours: 'Open all day', bestMonths: [4, 5, 6, 9, 10], tags: ['sunset', 'views', 'romantic'], sample: true,
  },
  {
    id: 'fushimi-inari', name: 'Fushimi Inari Taisha', city: 'Kyoto', country: 'Japan', category: 'culture',
    lat: 34.9671, lng: 135.7727, typicalMinutes: 150, priceLevel: 0,
    blurb: 'Thousands of vermilion torii gates winding up a forested mountain.',
    hours: 'Open 24 hours', bestMonths: [3, 4, 10, 11], tags: ['shrine', 'hike', 'free'], sample: true,
  },
  {
    id: 'lake-louise', name: 'Lake Louise', city: 'Banff National Park', country: 'Canada', category: 'nature',
    lat: 51.4254, lng: -116.1773, typicalMinutes: 210, priceLevel: 1,
    blurb: 'Glacier-fed turquoise lake beneath Victoria Glacier.',
    hours: 'Open all day', bestMonths: [6, 7, 8, 9], tags: ['lake', 'canoe', 'hiking'], sample: true,
  },
  {
    id: 'machu-picchu', name: 'Machu Picchu', city: 'Cusco Region', country: 'Peru', category: 'landmark',
    lat: -13.1631, lng: -72.545, typicalMinutes: 300, priceLevel: 3,
    blurb: 'Inca citadel high in the Andes. Timed-entry tickets are required.',
    hours: 'Timed entry, morning to afternoon', bestMonths: [5, 6, 7, 8, 9], tags: ['ruins', 'hike', 'tickets'], sample: true,
  },
  {
    id: 'attabad-lake', name: 'Attabad Lake', city: 'Hunza', country: 'Pakistan', category: 'nature',
    lat: 36.3071, lng: 74.8607, typicalMinutes: 180, priceLevel: 1,
    blurb: 'Deep blue lake formed by a landslide, set among Karakoram peaks.',
    hours: 'Open all day', bestMonths: [4, 5, 6, 9, 10], tags: ['lake', 'boat ride', 'mountains'], sample: true,
  },
  {
    id: 'petra', name: 'Petra', city: "Wadi Musa", country: 'Jordan', category: 'landmark',
    lat: 30.3285, lng: 35.4444, typicalMinutes: 360, priceLevel: 3,
    blurb: 'Rose-red city carved into sandstone cliffs.',
    hours: 'Daytime; Petra by Night on select evenings', bestMonths: [3, 4, 5, 10, 11], tags: ['ruins', 'desert', 'walking'], sample: true,
  },
  {
    id: 'goreme-cappadocia', name: 'Göreme', city: 'Cappadocia', country: 'Türkiye', category: 'adventure',
    lat: 38.6431, lng: 34.8289, typicalMinutes: 240, priceLevel: 2,
    blurb: 'Fairy chimneys and sunrise hot-air balloons over a volcanic valley.',
    hours: 'Balloon flights at sunrise, weather permitting', bestMonths: [4, 5, 9, 10], tags: ['balloons', 'sunrise', 'valleys'], sample: true,
  },
  {
    id: 'uluwatu', name: 'Uluwatu Temple', city: 'Bali', country: 'Indonesia', category: 'culture',
    lat: -8.8291, lng: 115.0849, typicalMinutes: 120, priceLevel: 1,
    blurb: 'Clifftop sea temple with sunset views and kecak performances.',
    hours: 'Daily, sunset performances', bestMonths: [5, 6, 7, 8, 9], tags: ['temple', 'sunset', 'cliffs'], sample: true,
  },
  {
    id: 'alfama', name: 'Alfama', city: 'Lisbon', country: 'Portugal', category: 'culture',
    lat: 38.7118, lng: -9.1303, typicalMinutes: 180, priceLevel: 1,
    blurb: 'Lisbon’s oldest district: tiled lanes, miradouros and fado.',
    hours: 'Open all day', bestMonths: [4, 5, 6, 9, 10], tags: ['walk', 'fado', 'viewpoints'], sample: true,
  },
];

const day = 86_400_000;
const now = Date.now();

export const SAMPLE_POSTS: Post[] = [
  { id: 'sp1', placeId: 'fushimi-inari', author: 'Offto sample', type: 'timing', likes: 12, createdAt: now - 2 * day, sample: true,
    body: 'Go at sunrise. The lower gates fill up by mid-morning, and the upper trail is quiet early.' },
  { id: 'sp2', placeId: 'oia-santorini', author: 'Offto sample', type: 'tip', likes: 9, createdAt: now - 4 * day, sample: true,
    body: 'Sunset spots fill up well before the sun goes down. Arrive early or watch from a quieter side lane.' },
  { id: 'sp3', placeId: 'machu-picchu', author: 'Offto sample', type: 'tip', likes: 17, createdAt: now - 6 * day, sample: true,
    body: 'Book timed-entry tickets well ahead and carry your passport; entry is checked against it.' },
  { id: 'sp4', placeId: 'goreme-cappadocia', author: 'Offto sample', type: 'timing', likes: 8, createdAt: now - 8 * day, sample: true,
    body: 'Balloons launch around sunrise and only when the wind allows, so keep a spare day in the plan.' },
  { id: 'sp5', placeId: 'petra', author: 'Offto sample', type: 'best_time', months: [3, 4, 5, 10, 11], likes: 6, createdAt: now - 10 * day, sample: true,
    body: 'Spring and autumn are comfortable for the long walk. Summer afternoons are very hot.' },
  { id: 'sp6', placeId: 'lake-louise', author: 'Offto sample', type: 'timing', likes: 11, createdAt: now - 12 * day, sample: true,
    body: 'Early morning has the calmest water and smaller crowds. Parking can fill up by mid-morning in summer.' },
];
