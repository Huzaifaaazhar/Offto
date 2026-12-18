import { Platform } from 'react-native';

/**
 * Photos that ship inside the app (assets/places/), for places that have no suitable
 * openly licensed photo online. Keyed by catalog id; the first photo is the hero image.
 * They are referenced from a Place as "local:<id>:<index>" and turned into an image
 * source by photoSource(), because expo-image takes a require() result directly.
 */
const LOCAL: Record<string, number[]> = {
  'de-bavaria-southern-germany': [
    require('../../assets/places/bavaria-1.jpg'),
  ],
  'ae-al-rafisah-dam-khor-fakkan': [
    require('../../assets/places/al-rafisah-dam-1.jpg'),
    require('../../assets/places/al-rafisah-dam-2.jpg'),
  ],
  'us-downtown-hawkins-jackson-square-jackson': [
    require('../../assets/places/downtown-hawkins-2.jpg'),
    require('../../assets/places/downtown-hawkins-3.jpg'),
    require('../../assets/places/downtown-hawkins-1.jpg'),
  ],
  'gb-eng-roman-baths-bath': [
    require('../../assets/places/roman-baths-2.jpg'),
    require('../../assets/places/roman-baths-1.jpg'),
    require('../../assets/places/roman-baths-3.jpg'),
  ],
  'cn-tiankeng-library-xiangao-city-jiangxi-province': [
    require('../../assets/places/tiankeng-library-1.jpg'),
    require('../../assets/places/tiankeng-library-3.jpg'),
    require('../../assets/places/tiankeng-library-2.jpg'),
  ],
  'au-wharton-beach': [
    require('../../assets/places/wharton-beach-1.jpg'),
    require('../../assets/places/wharton-beach-2.jpg'),
    require('../../assets/places/wharton-beach-3.jpg'),
  ],
  'th-playerbox-siam-discovery': [
    require('../../assets/places/playerbox-2.jpg'),
    require('../../assets/places/playerbox-3.jpg'),
    require('../../assets/places/playerbox-1.jpg'),
  ],
  'jp-ninenzaka-and-sannenzaka-higashiyama-kyoto': [
    require('../../assets/places/ninenzaka-2.jpg'),
    require('../../assets/places/ninenzaka-1.jpg'),
    require('../../assets/places/ninenzaka-3.jpg'),
    require('../../assets/places/ninenzaka-4.jpg'),
  ],
  'gb-eng-58th-street-country-club-london': [
    require('../../assets/places/58th-street-1.jpg'),
  ],
  'us-alchemy-asheville': [
    require('../../assets/places/alchemy-asheville-1.jpg'),
    require('../../assets/places/alchemy-asheville-2.jpg'),
    require('../../assets/places/alchemy-asheville-3.jpg'),
    require('../../assets/places/alchemy-asheville-4.jpg'),
  ],
  'gr-ropoto-trikala': [
    require('../../assets/places/ropoto-trikala-1.jpg'),
    require('../../assets/places/ropoto-trikala-2.jpg'),
    require('../../assets/places/ropoto-trikala-3.jpg'),
    require('../../assets/places/ropoto-trikala-4.jpg'),
  ],
  'ie-rover-lab': [
    require('../../assets/places/rover-lab-1.jpg'),
    require('../../assets/places/rover-lab-2.jpg'),
    require('../../assets/places/rover-lab-3.jpg'),
  ],
  'ie-tosta': [
    require('../../assets/places/tosta-2.jpg'),
    require('../../assets/places/tosta-1.jpg'),
  ],
  'cn-yuntaishan-unesco-global-geopark-xiuwu-county-jiaozuo': [
    require('../../assets/places/yuntaishan-1.jpg'),
    require('../../assets/places/yuntaishan-2.jpg'),
    require('../../assets/places/yuntaishan-3.jpg'),
  ],
  'es-unvrs-ibiza': [
    require('../../assets/places/unvrs-ibiza-1.jpg'),
    require('../../assets/places/unvrs-ibiza-2.jpg'),
    require('../../assets/places/unvrs-ibiza-3.jpg'),
  ],
  'ie-tempo-cafe-lunch': [
    require('../../assets/places/tempo-cafe-1.jpg'),
    require('../../assets/places/tempo-cafe-2.jpg'),
    require('../../assets/places/tempo-cafe-3.jpg'),
  ],
  'gb-sct-the-scotsman-picturehouse-north-bridge-edinburgh': [
    require('../../assets/places/scotsman-picturehouse-1.jpg'),
    require('../../assets/places/scotsman-picturehouse-2.jpg'),
    require('../../assets/places/scotsman-picturehouse-3.jpg'),
  ],
  'it-piazza-del-duomo-around-10-pm': [
    require('../../assets/places/piazza-del-duomo-1.jpg'),
    require('../../assets/places/piazza-del-duomo-2.jpg'),
    require('../../assets/places/piazza-del-duomo-3.jpg'),
  ],
  'gb-sct-castle-rock-cafe-johnston-terrace-edinburgh': [
    require('../../assets/places/castle-rock-cafe-1.jpg'),
    require('../../assets/places/castle-rock-cafe-2.jpg'),
  ],
  'us-palace-arcade-douglasville': [
    require('../../assets/places/palace-arcade-1.jpg'),
    require('../../assets/places/palace-arcade-2.jpg'),
  ],
  'us-mike-wheeler-s-house-east-point': [
    require('../../assets/places/mike-wheelers-house-1.jpg'),
    require('../../assets/places/mike-wheelers-house-2.jpg'),
    require('../../assets/places/mike-wheelers-house-3.jpg'),
  ],
  'gb-sct-stramash-cowgate-edinburgh': [
    require('../../assets/places/stramash-1.jpg'),
    require('../../assets/places/stramash-2.jpg'),
    require('../../assets/places/stramash-3.jpg'),
    require('../../assets/places/stramash-4.jpg'),
  ],
  'it-gladiator-movie-location': [
    require('../../assets/places/gladiator-location-1.jpg'),
    require('../../assets/places/gladiator-location-2.jpg'),
  ],
  'gb-sct-the-milkman-cockburn-street-edinburgh': [
    require('../../assets/places/the-milkman-1.jpg'),
    require('../../assets/places/the-milkman-2.jpg'),
  ],
  'at-innsbrucker-nordkettenbahnen': [
    require('../../assets/places/nordkettenbahnen-1.jpg'),
    require('../../assets/places/nordkettenbahnen-2.jpg'),
    require('../../assets/places/nordkettenbahnen-3.jpg'),
  ],
  'jp-hoshinoya-tokyo-otemachi-tokyo': [
    require('../../assets/places/hoshinoya-tokyo-1.jpg'),
    require('../../assets/places/hoshinoya-tokyo-2.jpg'),
  ],
  'th-hinoki-land-japanese-themed-attraction-chai-prakan': [
    require('../../assets/places/hinoki-land-1.jpg'),
    require('../../assets/places/hinoki-land-2.jpg'),
    require('../../assets/places/hinoki-land-3.jpg'),
  ],
  'cn-furong-town-yongshun-county-xiangxi': [
    require('../../assets/places/furong-town-1.jpg'),
    require('../../assets/places/furong-town-2.jpg'),
    require('../../assets/places/furong-town-3.jpg'),
  ],
  'gb-nir-linen-mill-studios-banbridge': [
    require('../../assets/places/linen-mill-1.jpg'),
    require('../../assets/places/linen-mill-2.jpg'),
    require('../../assets/places/linen-mill-3.jpg'),
    require('../../assets/places/linen-mill-4.jpg'),
  ],
  'is-katla-ice-cave-near-vik': [
    require('../../assets/places/katla-ice-cave-1.jpg'),
    require('../../assets/places/katla-ice-cave-2.jpg'),
    require('../../assets/places/katla-ice-cave-3.jpg'),
  ],
  'au-lake-macdonnell': [
    require('../../assets/places/lake-macdonnell-1.jpg'),
    require('../../assets/places/lake-macdonnell-2.jpg'),
    require('../../assets/places/lake-macdonnell-3.jpg'),
    require('../../assets/places/lake-macdonnell-4.jpg'),
  ],
  'cn-chongqing-huang-yuming-barbecue-chongqing': [
    require('../../assets/places/chongqing-huang-yuming-1.jpg'),
    require('../../assets/places/chongqing-huang-yuming-2.jpg'),
    require('../../assets/places/chongqing-huang-yuming-3.jpg'),
    require('../../assets/places/chongqing-huang-yuming-4.jpg'),
  ],
  'ie-benbulben-forest-walk': [
    require('../../assets/places/benbulben-forest-walk-1.jpg'),
    require('../../assets/places/benbulben-forest-walk-2.jpg'),
    require('../../assets/places/benbulben-forest-walk-3.jpg'),
    require('../../assets/places/benbulben-forest-walk-4.jpg'),
  ],
  'ie-vintage-lane': [
    require('../../assets/places/vintage-lane-1.jpg'),
    require('../../assets/places/vintage-lane-2.jpg'),
    require('../../assets/places/vintage-lane-3.jpg'),
    require('../../assets/places/vintage-lane-4.jpg'),
  ],
  'ie-pink-clover': [
    require('../../assets/places/pink-clover-1.jpg'),
    require('../../assets/places/pink-clover-2.jpg'),
    require('../../assets/places/pink-clover-3.jpg'),
  ],
  'us-creel-house-rome': [
    require('../../assets/places/creel-house-1.jpg'),
    require('../../assets/places/creel-house-2.jpg'),
    require('../../assets/places/creel-house-3.jpg'),
  ],
  'pt-medieval-fair-obidos': [
    require('../../assets/places/obidos-medieval-fair-1.jpg'),
    require('../../assets/places/obidos-medieval-fair-2.jpg'),
    require('../../assets/places/obidos-medieval-fair-3.jpg'),
    require('../../assets/places/obidos-medieval-fair-4.jpg'),
  ],
  'fr-niwa': [
    require('../../assets/places/niwa-1.jpg'),
    require('../../assets/places/niwa-2.jpg'),
    require('../../assets/places/niwa-3.jpg'),
  ],
  'gb-eng-downstairs-at-180-st-john-street-clerkenwell': [
    require('../../assets/places/downstairs-at-180-1.jpg'),
    require('../../assets/places/downstairs-at-180-2.jpg'),
    require('../../assets/places/downstairs-at-180-3.jpg'),
  ],
  'us-merrill-s-pumpkin-patch-powder-springs': [
    require('../../assets/places/merrills-pumpkin-patch-1.jpg'),
    require('../../assets/places/merrills-pumpkin-patch-2.jpg'),
  ],
  'us-cosm-dallas': [
    require('../../assets/places/cosm-dallas-1.jpg'),
    require('../../assets/places/cosm-dallas-2.jpg'),
    require('../../assets/places/cosm-dallas-3.jpg'),
  ],
  'be-ghent-s-medieval-historic-center-and-canals': [
    require('../../assets/places/ghent-historic-center-1.jpg'),
    require('../../assets/places/ghent-historic-center-2.jpg'),
    require('../../assets/places/ghent-historic-center-3.jpg'),
    require('../../assets/places/ghent-historic-center-4.jpg'),
  ],
  'ie-sup-and-so-tour-with-north-west-adventure-tours': [
    require('../../assets/places/sup-and-so-1.jpg'),
    require('../../assets/places/sup-and-so-2.jpg'),
    require('../../assets/places/sup-and-so-3.jpg'),
  ],
  'ie-milligram-coffee': [
    require('../../assets/places/milligram-coffee-1.jpg'),
    require('../../assets/places/milligram-coffee-2.jpg'),
    require('../../assets/places/milligram-coffee-3.jpg'),
  ],
  'us-billy-s-grave-stone-mountain-cemetery': [
    require('../../assets/places/billys-grave-1.jpg'),
    require('../../assets/places/billys-grave-2.jpg'),
    require('../../assets/places/billys-grave-3.jpg'),
  ],
  'ae-dolphin-park-canopy-walkway': [
    require('../../assets/places/dolphin-park-1.jpg'),
    require('../../assets/places/dolphin-park-2.jpg'),
  ],
  'it-spezieria-all-ercole-d-oro-strada-nova': [
    require('../../assets/places/spezieria-ercole-doro-1.jpg'),
    require('../../assets/places/spezieria-ercole-doro-2.jpg'),
    require('../../assets/places/spezieria-ercole-doro-3.jpg'),
    require('../../assets/places/spezieria-ercole-doro-4.jpg'),
  ],
  'au-simpsons-beach-nagulan-julan-broome': [
    require('../../assets/places/simpsons-beach-1.jpg'),
    require('../../assets/places/simpsons-beach-2.jpg'),
    require('../../assets/places/simpsons-beach-3.jpg'),
    require('../../assets/places/simpsons-beach-4.jpg'),
    require('../../assets/places/simpsons-beach-5.jpg'),
  ],
  'th-rock-valley-hot-springs-and-fish-spa-sai-yok': [
    require('../../assets/places/rock-valley-hot-springs-1.jpg'),
    require('../../assets/places/rock-valley-hot-springs-2.jpg'),
    require('../../assets/places/rock-valley-hot-springs-3.jpg'),
    require('../../assets/places/rock-valley-hot-springs-4.jpg'),
  ],
  'ae-mangrove-eco-trail': [
    require('../../assets/places/mangrove-eco-trail-1.jpg'),
    require('../../assets/places/mangrove-eco-trail-2.jpg'),
    require('../../assets/places/mangrove-eco-trail-3.jpg'),
  ],
  'th-bradbury-massage-experience-1221-6-sukhumvit-61': [
    require('../../assets/places/bradbury-massage-1.jpg'),
    require('../../assets/places/bradbury-massage-2.jpg'),
    require('../../assets/places/bradbury-massage-3.jpg'),
  ],
  'us-ancient-lore-village-knoxville': [
    require('../../assets/places/ancient-lore-village-1.jpg'),
    require('../../assets/places/ancient-lore-village-2.jpg'),
    require('../../assets/places/ancient-lore-village-3.jpg'),
  ],
  'ie-foam-coffee-and-food': [
    require('../../assets/places/foam-coffeehouse-1.jpg'),
    require('../../assets/places/foam-coffeehouse-2.jpg'),
    require('../../assets/places/foam-coffeehouse-3.jpg'),
  ],
  'us-hopper-s-cabin-sleepy-hollow-farm-powder-springs': [
    require('../../assets/places/hoppers-cabin-1.jpg'),
    require('../../assets/places/hoppers-cabin-2.jpg'),
  ],
  'us-benny-s-burgers-tiffany-s-kitchen-lithia-springs': [
    require('../../assets/places/bennys-burgers-1.jpg'),
    require('../../assets/places/bennys-burgers-2.jpg'),
    require('../../assets/places/bennys-burgers-3.jpg'),
  ],
  'my-skycity-i-city': [
    require('../../assets/places/skycity-icity-1.jpg'),
    require('../../assets/places/skycity-icity-2.jpg'),
    require('../../assets/places/skycity-icity-3.jpg'),
  ],
  'th-harajuku-thailand-japanese-themed-mini-village-nong-chok': [
    require('../../assets/places/harajuku-thailand-1.jpg'),
    require('../../assets/places/harajuku-thailand-2.jpg'),
    require('../../assets/places/harajuku-thailand-3.jpg'),
    require('../../assets/places/harajuku-thailand-4.jpg'),
  ],
  'pk-crystal-lake-above-rainbow-lake': [
    require('../../assets/places/crystal-lake-1.jpg'),
    require('../../assets/places/crystal-lake-2.jpg'),
    require('../../assets/places/crystal-lake-3.jpg'),
  ],
  'pk-bilamik': [
    require('../../assets/places/bilamik-1.jpg'),
    require('../../assets/places/bilamik-2.jpg'),
    require('../../assets/places/bilamik-3.jpg'),
  ],
  'pk-khaltaro-valley': [
    require('../../assets/places/khaltaro-valley-1.jpg'),
    require('../../assets/places/khaltaro-valley-2.jpg'),
    require('../../assets/places/khaltaro-valley-3.jpg'),
  ],
  'ie-dip-at-bishop-s-pool': [
    require('../../assets/places/bishops-pool-1.jpg'),
    require('../../assets/places/bishops-pool-2.jpg'),
    require('../../assets/places/bishops-pool-3.jpg'),
  ],
  'ie-driftwood-rosses-point-dinner': [
    require('../../assets/places/driftwood-rosses-point-1.jpg'),
    require('../../assets/places/driftwood-rosses-point-2.jpg'),
    require('../../assets/places/driftwood-rosses-point-3.jpg'),
    require('../../assets/places/driftwood-rosses-point-4.jpg'),
  ],
  'ie-stoked-dinner': [
    require('../../assets/places/stoked-strandhill-1.jpg'),
    require('../../assets/places/stoked-strandhill-2.jpg'),
    require('../../assets/places/stoked-strandhill-3.jpg'),
    require('../../assets/places/stoked-strandhill-4.jpg'),
  ],
  'us-byers-house-fayetteville': [
    require('../../assets/places/byers-house-1.jpg'),
    require('../../assets/places/byers-house-2.jpg'),
    require('../../assets/places/byers-house-3.jpg'),
    require('../../assets/places/byers-house-4.jpg'),
  ],
  'bw-baines-baobabs-bush-camping-campsite': [
    require('../../assets/places/baines-campsite-1.jpg'),
    require('../../assets/places/baines-campsite-2.jpg'),
    require('../../assets/places/baines-campsite-3.jpg'),
    require('../../assets/places/baines-campsite-4.jpg'),
  ],
  'gb-eng-lilidorei-the-alnwick-garden-alnwick-northumberland': [
    require('../../assets/places/lilidorei-1.jpg'),
    require('../../assets/places/lilidorei-2.jpg'),
    require('../../assets/places/lilidorei-3.jpg'),
    require('../../assets/places/lilidorei-4.jpg'),
    require('../../assets/places/lilidorei-5.jpg'),
  ],
  'pl-krakow-old-town': [
    require('../../assets/places/krakow-old-town-1.jpg'),
    require('../../assets/places/krakow-old-town-2.jpg'),
    require('../../assets/places/krakow-old-town-3.jpg'),
    require('../../assets/places/krakow-old-town-4.jpg'),
    require('../../assets/places/krakow-old-town-5.jpg'),
    require('../../assets/places/krakow-old-town-6.jpg'),
  ],
};

export const LOCAL_PHOTO_CREDIT = 'Offto';

export function localPhotos(id: string): string[] | undefined {
  const mods = LOCAL[id];
  return mods ? mods.map((_, i) => `local:${id}:${i}`) : undefined;
}

/** An expo-image source for a photo reference: a bundled asset for "local:…", otherwise a remote uri. */
/** Wikimedia asks apps that show its photos to send a descriptive User-Agent; anonymous generic ones are throttled first. */
const WIKIMEDIA = /^https:\/\/(thumb|upload)\.wikimedia\.org\//;
const APP_UA = 'Offto/1.0 (travel app; shows openly licensed Wikimedia Commons photos with credit)';

export function photoSource(ref: string): number | { uri: string; headers?: Record<string, string> } {
  if (ref.startsWith('local:')) {
    const [, id, i] = ref.split(':');
    const mod = LOCAL[id]?.[Number(i)];
    if (mod !== undefined) return mod;
  }
  // Browsers do not let a page set User-Agent, so this only applies on iOS and Android.
  if (Platform.OS !== 'web' && WIKIMEDIA.test(ref)) return { uri: ref, headers: { 'User-Agent': APP_UA } };
  return { uri: ref };
}
