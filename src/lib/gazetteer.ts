/**
 * Hubs people actually search by ("lakes in Skardu", "castles near Inverness"). When a query names
 * one of these, results are ranked by distance from it within the radius, so a place does not
 * have to be filed under that exact town to be found.
 * Format: [name, lat, lng, radiusKm, ...aliases]
 */
export type Hub = { name: string; lat: number; lng: number; radiusKm: number; aliases: string[] };

const RAW: [string, number, number, number, ...string[]][] = [
  // Pakistan
  ['Skardu', 35.2971, 75.6333, 160, 'baltistan'], ['Gilgit', 35.9208, 74.308, 120], ['Hunza', 36.3167, 74.65, 90, 'karimabad'],
  ['Naran', 34.9, 73.65, 70, 'kaghan'], ['Swat', 35.2227, 72.4258, 90, 'swat valley', 'mingora'], ['Chitral', 35.8518, 71.7864, 110],
  ['Islamabad', 33.6844, 73.0479, 60], ['Lahore', 31.5204, 74.3587, 40], ['Karachi', 24.8607, 67.0011, 40], ['Murree', 33.907, 73.3943, 40],
  ['Astore', 35.338, 74.857, 80], ['Deosai', 35.0, 75.4, 60], ['Fairy Meadows', 35.3869, 74.5805, 30], ['Neelum Valley', 34.58, 73.88, 70],
  ['Gilgit-Baltistan', 35.8, 74.9, 300, 'gb', 'northern areas', 'northern pakistan'], ['Karakoram', 35.9, 76.0, 300],
  // Scotland / UK / Ireland
  ['Edinburgh', 55.9533, -3.1883, 30], ['Glasgow', 55.8642, -4.2518, 30], ['Inverness', 57.4778, -4.2247, 60], ['Isle of Skye', 57.2736, -6.2155, 60, 'skye'],
  ['Scottish Highlands', 57.5, -4.8, 170, 'highlands', 'the highlands'], ['Loch Ness', 57.3229, -4.4244, 40], ['Fort William', 56.8198, -5.1052, 50],
  ['Aberdeen', 57.1497, -2.0943, 50], ['St Andrews', 56.3398, -2.7967, 30], ['Orkney', 59.0, -3.0, 60], ['Cairngorms', 57.1, -3.7, 60],
  ['London', 51.5074, -0.1278, 45], ['Lake District', 54.46, -3.09, 55, 'the lakes', 'lakeland'], ['Cotswolds', 51.83, -1.7, 55], ['Cornwall', 50.26, -5.05, 75],
  ['Peak District', 53.3, -1.8, 45], ['Yorkshire', 54.0, -1.2, 110], ['Manchester', 53.4808, -2.2426, 30], ['Bristol', 51.4545, -2.5879, 30], ['Brighton', 50.8225, -0.1372, 25],
  ['Northumberland', 55.3, -2.0, 70], ['Snowdonia', 53.07, -3.9, 50, 'eryri'], ['Dublin', 53.3498, -6.2603, 40], ['Galway', 53.2707, -9.0568, 40], ['Wild Atlantic Way', 53.0, -9.5, 250],
  ['Belfast', 54.5973, -5.9301, 35],
  // Europe
  ['Paris', 48.8566, 2.3522, 45], ['Rome', 41.9028, 12.4964, 40], ['Venice', 45.4408, 12.3155, 30], ['Florence', 43.7696, 11.2558, 30], ['Milan', 45.4642, 9.19, 35],
  ['Barcelona', 41.3874, 2.1686, 40], ['Madrid', 40.4168, -3.7038, 40], ['Lisbon', 38.7223, -9.1393, 40], ['Porto', 41.1579, -8.6291, 30], ['Amsterdam', 52.3676, 4.9041, 40],
  ['Berlin', 52.52, 13.405, 40], ['Munich', 48.1351, 11.582, 50], ['Prague', 50.0755, 14.4378, 40], ['Vienna', 48.2082, 16.3738, 40], ['Budapest', 47.4979, 19.0402, 40],
  ['Zurich', 47.3769, 8.5417, 40], ['Interlaken', 46.6863, 7.8632, 40], ['Swiss Alps', 46.5, 8.0, 110, 'alps'], ['Athens', 37.9838, 23.7275, 40], ['Santorini', 36.3932, 25.4615, 25],
  ['Istanbul', 41.0082, 28.9784, 50], ['Cappadocia', 38.6431, 34.8289, 60], ['Reykjavik', 64.1466, -21.9426, 60], ['Iceland Ring Road', 64.9, -18.5, 400],
  ['Oslo', 59.9139, 10.7522, 40], ['Stockholm', 59.3293, 18.0686, 40], ['Copenhagen', 55.6761, 12.5683, 35], ['Helsinki', 60.1699, 24.9384, 35],
  ['Dubrovnik', 42.6507, 18.0944, 40], ['Split', 43.5081, 16.4402, 40], ['Amalfi Coast', 40.634, 14.6027, 30], ['Tuscany', 43.4, 11.2, 110], ['Dolomites', 46.4, 11.9, 80],
  ['Lake Como', 46.016, 9.2572, 30], ['Bavaria', 48.8, 11.4, 150], ['Loire Valley', 47.4, 0.7, 100], ['Provence', 43.9, 5.5, 90], ['Normandy', 49.1, 0.1, 100],
  ['Transylvania', 46.0, 24.5, 150], ['Faroe Islands', 62.0, -6.9, 60], ['Lapland', 68.0, 25.0, 300],
  // Asia / Middle East
  ['Tokyo', 35.6762, 139.6503, 50], ['Kyoto', 35.0116, 135.7681, 30], ['Osaka', 34.6937, 135.5023, 40], ['Bangkok', 13.7563, 100.5018, 50], ['Phuket', 7.8804, 98.3923, 40],
  ['Chiang Mai', 18.7883, 98.9853, 60], ['Bali', -8.4095, 115.1889, 80], ['Singapore', 1.3521, 103.8198, 30], ['Kuala Lumpur', 3.139, 101.6869, 40], ['Hanoi', 21.0278, 105.8342, 40],
  ['Ho Chi Minh City', 10.8231, 106.6297, 40, 'saigon'], ['Dubai', 25.2048, 55.2708, 50], ['Abu Dhabi', 24.4539, 54.3773, 50], ['Kathmandu', 27.7172, 85.324, 40], ['Pokhara', 28.2096, 83.9856, 40],
  ['Delhi', 28.6139, 77.209, 50], ['Mumbai', 19.076, 72.8777, 40], ['Goa', 15.2993, 74.124, 50], ['Maldives', 3.2028, 73.2207, 250], ['Seoul', 37.5665, 126.978, 40],
  ['Beijing', 39.9042, 116.4074, 50], ['Shanghai', 31.2304, 121.4737, 50], ['Hong Kong', 22.3193, 114.1694, 30], ['Samarkand', 39.6542, 66.9597, 30],
  // Americas
  ['New York', 40.7128, -74.006, 40, 'nyc', 'new york city'], ['Los Angeles', 34.0522, -118.2437, 50, 'la'], ['San Francisco', 37.7749, -122.4194, 40], ['Las Vegas', 36.1699, -115.1398, 40],
  ['Grand Canyon', 36.1069, -112.1129, 60], ['Yosemite', 37.8651, -119.5383, 50], ['Banff', 51.1784, -115.5708, 60], ['Vancouver', 49.2827, -123.1207, 40], ['Toronto', 43.6532, -79.3832, 40],
  ['Mexico City', 19.4326, -99.1332, 50], ['Cusco', -13.532, -71.9675, 60], ['Rio de Janeiro', -22.9068, -43.1729, 50, 'rio'], ['Buenos Aires', -34.6037, -58.3816, 50],
  ['Patagonia', -50.0, -72.0, 450], ['Atlanta', 33.749, -84.388, 60],
  // Africa / Oceania
  ['Cape Town', -33.9249, 18.4241, 50], ['Marrakech', 31.6295, -7.9811, 50], ['Cairo', 30.0444, 31.2357, 50], ['Sydney', -33.8688, 151.2093, 50], ['Melbourne', -37.8136, 144.9631, 60],
  ['Auckland', -36.8485, 174.7633, 50], ['Queenstown', -45.0312, 168.6626, 60], ['Zanzibar', -6.1659, 39.2026, 50],
];

export const GAZETTEER: Hub[] = RAW.map(([name, lat, lng, radiusKm, ...aliases]) => ({ name, lat, lng, radiusKm, aliases }));
