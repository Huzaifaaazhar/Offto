import type React from 'react';
import type { Ionicons } from '@expo/vector-icons';
import type { Category } from '@/data/types';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

export interface KindInfo {
  key: string;
  /** Plural label for filter chips and result headings. */
  label: string;
  icon: IconName;
  /** Words people type for it (singular, plural, synonyms). */
  words: string[];
}

/** Every kind a place can have. `words` drive the "castles in Scotland" style search. */
export const KINDS: KindInfo[] = [
  { key: 'castle', label: 'Castles', icon: 'shield-outline', words: ['castle', 'castles', 'fort', 'forts', 'fortress', 'fortresses', 'chateau', 'chateaux', 'château', 'châteaux', 'schloss', 'citadel', 'citadels', 'kasteel'] },
  { key: 'palace', label: 'Palaces & manors', icon: 'business-outline', words: ['palace', 'palaces', 'manor', 'manors', 'stately home', 'stately homes', 'estate', 'estates', 'mansion', 'mansions'] },
  { key: 'old town', label: 'Old towns', icon: 'storefront-outline', words: ['old town', 'old towns', 'old city', 'old cities', 'historic centre', 'historic center', 'medieval town', 'medieval towns', 'historic town', 'historic towns'] },
  { key: 'city', label: 'Cities', icon: 'business', words: ['city', 'cities'] },
  { key: 'town', label: 'Towns', icon: 'home-outline', words: ['town', 'towns'] },
  { key: 'village', label: 'Villages', icon: 'home', words: ['village', 'villages', 'hamlet', 'hamlets'] },
  { key: 'lake', label: 'Lakes', icon: 'water-outline', words: ['lake', 'lakes', 'loch', 'lochs', 'lagoon', 'lagoons', 'tarn', 'tarns', 'reservoir', 'reservoirs', 'pond', 'ponds'] },
  { key: 'waterfall', label: 'Waterfalls', icon: 'water', words: ['waterfall', 'waterfalls', 'falls', 'cascade', 'cascades'] },
  { key: 'canyon', label: 'Canyons & gorges', icon: 'git-compare-outline', words: ['canyon', 'canyons', 'gorge', 'gorges', 'ravine', 'ravines'] },
  { key: 'glacier', label: 'Glaciers', icon: 'snow-outline', words: ['glacier', 'glaciers', 'ice cave', 'ice caves'] },
  { key: 'volcano', label: 'Volcanoes', icon: 'flame-outline', words: ['volcano', 'volcanoes', 'volcanos'] },
  { key: 'mountain', label: 'Mountains', icon: 'triangle-outline', words: ['mountain', 'mountains', 'peak', 'peaks', 'hill', 'hills', 'summit', 'summits', 'range'] },
  { key: 'valley', label: 'Valleys', icon: 'leaf-outline', words: ['valley', 'valleys', 'glen', 'glens', 'dale', 'dales', 'meadow', 'meadows'] },
  { key: 'pass', label: 'Passes & scenic roads', icon: 'trail-sign-outline', words: ['pass', 'passes', 'scenic road', 'scenic roads', 'scenic drive', 'scenic drives', 'highway', 'road trip'] },
  { key: 'beach', label: 'Beaches & coast', icon: 'sunny-outline', words: ['beach', 'beaches', 'bay', 'bays', 'coast', 'coastline', 'shore', 'seaside', 'cove', 'coves'] },
  { key: 'island', label: 'Islands', icon: 'boat-outline', words: ['island', 'islands', 'isle', 'isles'] },
  { key: 'national park', label: 'National parks', icon: 'earth-outline', words: ['national park', 'national parks', 'nature reserve', 'nature reserves', 'geopark', 'geoparks'] },
  { key: 'park', label: 'Parks & gardens', icon: 'flower-outline', words: ['park', 'parks', 'garden', 'gardens'] },
  { key: 'forest', label: 'Forests', icon: 'leaf', words: ['forest', 'forests', 'woods', 'woodland', 'woodlands'] },
  { key: 'desert', label: 'Deserts & dunes', icon: 'sunny', words: ['desert', 'deserts', 'dune', 'dunes', 'salt flat', 'salt flats'] },
  { key: 'cave', label: 'Caves', icon: 'ellipse-outline', words: ['cave', 'caves', 'cavern', 'caverns'] },
  { key: 'hot spring', label: 'Hot springs & spas', icon: 'thermometer-outline', words: ['hot spring', 'hot springs', 'thermal', 'thermal bath', 'thermal baths', 'spa', 'spas'] },
  { key: 'temple', label: 'Temples & shrines', icon: 'flag-outline', words: ['temple', 'temples', 'shrine', 'shrines', 'pagoda', 'pagodas', 'mosque', 'mosques', 'monastery', 'monasteries'] },
  { key: 'church', label: 'Churches & cathedrals', icon: 'prism-outline', words: ['church', 'churches', 'cathedral', 'cathedrals', 'abbey', 'abbeys', 'chapel', 'chapels', 'kirk', 'basilica'] },
  { key: 'museum', label: 'Museums', icon: 'color-palette-outline', words: ['museum', 'museums', 'gallery', 'galleries'] },
  { key: 'library', label: 'Libraries', icon: 'library-outline', words: ['library', 'libraries'] },
  { key: 'bridge', label: 'Bridges', icon: 'git-merge-outline', words: ['bridge', 'bridges', 'viaduct', 'viaducts'] },
  { key: 'viewpoint', label: 'Viewpoints', icon: 'eye-outline', words: ['viewpoint', 'viewpoints', 'lookout', 'lookouts', 'scenic view', 'scenic views'] },
  { key: 'trail', label: 'Trails & treks', icon: 'walk-outline', words: ['trail', 'trails', 'hike', 'hikes', 'hiking', 'trek', 'treks', 'trekking', 'walk', 'walks', 'walking'] },
  { key: 'train', label: 'Railways', icon: 'train-outline', words: ['train', 'trains', 'railway', 'railways', 'station', 'stations', 'funicular'] },
  { key: 'market', label: 'Markets', icon: 'basket-outline', words: ['market', 'markets', 'bazaar', 'bazaars'] },
  { key: 'ruins', label: 'Ruins & ancient sites', icon: 'hourglass-outline', words: ['ruins', 'ruin', 'ancient', 'archaeological', 'archaeological site', 'archaeological sites', 'roman site', 'megalith', 'megaliths', 'stone circle', 'stone circles', 'tomb', 'tombs'] },
  { key: 'restaurant', label: 'Restaurants', icon: 'restaurant-outline', words: ['restaurant', 'restaurants', 'food', 'dinner', 'lunch', 'eat', 'eating', 'dining'] },
  { key: 'cafe', label: 'Cafés', icon: 'cafe-outline', words: ['cafe', 'cafes', 'café', 'cafés', 'coffee', 'brunch'] },
  { key: 'bar', label: 'Bars & nightlife', icon: 'beer-outline', words: ['bar', 'bars', 'pub', 'pubs', 'club', 'clubs', 'nightlife'] },
  { key: 'hotel', label: 'Hotels & stays', icon: 'bed-outline', words: ['hotel', 'hotels', 'resort', 'resorts', 'lodge', 'lodges', 'campsite', 'campsites', 'camping', 'accommodation', 'stay'] },
  { key: 'theme park', label: 'Theme parks & attractions', icon: 'rocket-outline', words: ['theme park', 'theme parks', 'amusement park', 'amusement parks', 'attraction', 'attractions', 'rides', 'festival', 'festivals'] },
  { key: 'street', label: 'Streets & squares', icon: 'walk', words: ['street', 'streets', 'square', 'squares', 'plaza', 'piazza'] },
  { key: 'landmark', label: 'Landmarks', icon: 'location-outline', words: ['landmark', 'landmarks', 'monument', 'monuments', 'sight', 'sights'] },
];

export const KIND_BY_KEY: Record<string, KindInfo> = Object.fromEntries(KINDS.map((k) => [k.key, k]));
export const kindLabel = (key: string) => KIND_BY_KEY[key]?.label ?? key;


const CATEGORY_BY_KIND: Record<string, Category> = {
  castle: 'landmark', palace: 'landmark', 'old town': 'culture', city: 'culture', town: 'culture', village: 'culture',
  lake: 'nature', waterfall: 'nature', canyon: 'nature', glacier: 'nature', volcano: 'adventure', mountain: 'adventure',
  valley: 'nature', pass: 'adventure', beach: 'beach', island: 'beach', 'national park': 'nature', park: 'nature', forest: 'nature',
  desert: 'adventure', cave: 'adventure', 'hot spring': 'nature', temple: 'culture', church: 'culture', museum: 'culture',
  library: 'culture', bridge: 'landmark', viewpoint: 'nature', trail: 'adventure', train: 'adventure', market: 'culture',
  ruins: 'culture', restaurant: 'food', cafe: 'food', bar: 'food', hotel: 'stay', 'theme park': 'adventure', street: 'culture', landmark: 'landmark',
};
export const categoryOfKinds = (kinds: string[]): Category => CATEGORY_BY_KIND[kinds[0]] ?? 'landmark';

/** Overpass selectors per kind. Only named features are requested. */
export const OSM_SELECTORS: Record<string, string[]> = {
  castle: ['["historic"="castle"]', '["castle_type"]', '["historic"="fort"]'],
  palace: ['["historic"="manor"]', '["building"="palace"]', '["tourism"="attraction"]["historic"="palace"]'],
  lake: ['["natural"="water"]["water"~"lake|reservoir|lagoon|pond"]', '["natural"="water"]["name"~"[Ll]ake|[Ll]och|[Ll]ago|[Ss]ee$|[Tt]arn"]'],
  waterfall: ['["waterway"="waterfall"]'],
  glacier: ['["natural"="glacier"]'],
  volcano: ['["natural"="volcano"]'],
  mountain: ['["natural"="peak"]'],
  valley: ['["natural"="valley"]'],
  pass: ['["mountain_pass"="yes"]', '["natural"="saddle"]'],
  beach: ['["natural"="beach"]'],
  island: ['["place"="island"]'],
  'national park': ['["boundary"="national_park"]', '["leisure"="nature_reserve"]'],
  park: ['["leisure"="park"]', '["leisure"="garden"]'],
  forest: ['["natural"="wood"]["name"]'],
  cave: ['["natural"="cave_entrance"]'],
  'hot spring': ['["natural"="hot_spring"]', '["amenity"="public_bath"]'],
  temple: ['["amenity"="place_of_worship"]["tourism"]', '["historic"="monastery"]'],
  church: ['["amenity"="place_of_worship"]["building"~"cathedral|church|chapel"]'],
  museum: ['["tourism"="museum"]'],
  bridge: ['["man_made"="bridge"]["tourism"]', '["bridge"]["tourism"="attraction"]'],
  viewpoint: ['["tourism"="viewpoint"]'],
  ruins: ['["historic"="ruins"]', '["historic"="archaeological_site"]'],
  market: ['["amenity"="marketplace"]'],
  restaurant: ['["amenity"="restaurant"]["tourism"]'],
  cafe: ['["amenity"="cafe"]["tourism"]'],
  hotel: ['["tourism"="hotel"]', '["tourism"="resort"]'],
  'theme park': ['["tourism"="theme_park"]', '["tourism"="zoo"]', '["tourism"="attraction"]'],
  landmark: ['["tourism"="attraction"]'],
  train: ['["railway"="station"]["tourism"]', '["railway"="preserved"]'],
  trail: ['["route"="hiking"]'],
  village: ['["place"="village"]'],
  town: ['["place"="town"]'],
  city: ['["place"="city"]'],
};
