export type Category =
  | 'landmark'
  | 'nature'
  | 'food'
  | 'beach'
  | 'culture'
  | 'stay'
  | 'adventure';

export interface Place {
  id: string;
  name: string;
  city: string;
  country: string;
  category: Category;
  lat: number;
  lng: number;
  blurb: string;
  photos?: string[];
  googlePlaceId?: string;
  googleRating?: number;
  googleRatingCount?: number;
  address?: string;
  /** Free text, e.g. "Open daily 06:00–20:00". */
  hours?: string;
  /** How long people typically spend there, in minutes. Used as the default stop length. */
  typicalMinutes: number;
  priceLevel?: 0 | 1 | 2 | 3 | 4;
  /** Months (1-12) that are generally best to visit. Community votes are added on top. */
  bestMonths: number[];
  tags: string[];
  /** ISO 3166 code ("PK") or a UK nation key ("GB-SCT"). Drives the flag and country filters. */
  iso?: string;
  /** Region / district heading, e.g. "Astore District, Gilgit-Baltistan". */
  region?: string;
  district?: string;
  state?: string;
  /** Searchable types: castle, lake, waterfall, old town, ... */
  kinds?: string[];
  aliases?: string[];
  note?: string;
  /** Pin is a best guess (area or nearest match), not a verified venue. */
  approx?: boolean;
  /** The traveller moved the pin themselves, so it is exact. */
  pinSource?: 'you';
  photoUrl?: string;
  photoCredit?: string;
  /** Where the description came from (page URL). Wikipedia unless `blurbSource` says otherwise. */
  sourceUrl?: string;
  /** Name of the site behind `sourceUrl` for descriptions written from other sources. Defaults to Wikipedia. */
  blurbSource?: string;
  /** Where this place record came from. */
  source?: 'catalog' | 'google' | 'osm' | 'user';
  osm?: string;
  /** Wikipedia article as "en:Title" (from OSM tags). Used to fetch a description and photo on demand. */
  wikipedia?: string;
  /** "world" for the worldwide places built from Wikidata and Wikipedia; the hand-picked places have no pool. */
  pool?: 'world';
  /** How well documented the place is (number of Wikipedia language editions). Higher is better known. */
  rank?: number;
  /** Wikidata item, e.g. "Q9141". */
  wikidata?: string;
  /** Listed as a UNESCO World Heritage Site. */
  unesco?: boolean;
  /** Practical details, where a travel guide gives them. */
  priceNote?: string;
  phone?: string;
  website?: string;
  /** Page to credit for the photo, when it comes from a site other than Wikimedia Commons. */
  photoPage?: string;
}

export interface Mark {
  wishlist: boolean;
  visited: boolean;
  favorite: boolean;
  visitedAt?: number;
  updatedAt: number;
}

export type Platform = 'instagram' | 'tiktok' | 'youtube' | 'other';

export interface ReelSave {
  id: string;
  url: string;
  platform: Platform;
  caption?: string;
  placeId?: string;
  createdAt: number;
}

export type StopCategory = 'sight' | 'food' | 'stay' | 'transport' | 'other';

/** What an itinerary item is. Older stops have no kind and are places. */
export type StopKind = 'place' | 'flight' | 'stay' | 'move' | 'train' | 'drive' | 'fuel';

export type MoveMode = 'walk' | 'cab' | 'metro' | 'bus' | 'train' | 'ferry' | 'own' | 'other';

/** What a flight and a train journey have in common: the same ticket, return and connection logic works for both. */
export interface RideInfo {
  /** Airport or station, code or name, e.g. "LHE" or "Lahore". */
  from: string;
  to: string;
  number?: string;
  /** Minutes after midnight, local time. Both times are optional. */
  departs?: number;
  arrives?: number;
  /** The flight lands the day after it leaves. */
  nextDay?: boolean;
  /** Continues from the flight before it: a connection, not a new journey. */
  connection?: boolean;
  ref?: string;
  /** Flights bought together (outbound, connections and the way back) share a ticket id. The price is kept once, on the first leg. */
  ticket?: string;
  /** Which way this leg of a return ticket goes. */
  leg?: 'out' | 'back';
  /** How long the journey really took, when typed. Needed when the two clock times are in different time zones. */
  minutes?: number;
}

export interface FlightInfo extends RideInfo {
  airline?: string;
}

export interface TrainInfo extends RideInfo {
  /** Railway or company, e.g. "Pakistan Railways" or "Eurostar". */
  operator?: string;
  /** Class, coach or carriage, and seat: free text. */
  cls?: string;
  seat?: string;
}

export type Vehicle = 'own' | 'rental' | 'cab' | 'bus' | 'bike' | 'other';

/** One pin along a road trip. The pins in order trace the path. */
export interface Waypoint {
  id: string;
  lat: number;
  lng: number;
  label?: string;
  /** Minutes after midnight when you were there. Set when a pin is dropped on the road. */
  at?: number;
}

export interface DriveInfo {
  vehicle: Vehicle;
  from?: string;
  to?: string;
  departs?: number;
  arrives?: number;
  nextDay?: boolean;
  /** How long it took, typed, for when there are no clock times. */
  minutes?: number;
  /** Distance typed from the odometer or the map. Without it the distance is measured along the pins. */
  distanceKm?: number;
  path?: Waypoint[];
  ref?: string;
}

export type FuelType = 'petrol' | 'diesel' | 'electric' | 'lpg';

/** A fuel or charging stop. Its price is the stop's own cost, so budget, currencies and splitting already work. */
export interface FuelInfo {
  fuel: FuelType;
  station?: string;
  /** Litres, or kWh for electric. */
  amount?: number;
  /** Price per litre (or kWh), in the stop's currency. */
  pricePer?: number;
  odometerKm?: number;
  /** The road trip this stop belongs to. */
  driveId?: string;
}

export interface StayInfo {
  /** YYYY-MM-DD, both optional. */
  checkIn?: string;
  checkOut?: string;
  ref?: string;
}

export interface MoveInfo {
  mode: MoveMode;
  from?: string;
  to?: string;
}

export interface Pin {
  lat: number;
  lng: number;
  label?: string;
}

/** Who paid, and who shares the cost. "You" is the person holding the phone; the others are named on the trip. */
export interface Split {
  paidBy: string;
  among: string[];
}

export interface Stop {
  id: string;
  placeId?: string;
  title: string;
  /** Minutes after midnight. Optional: leave it out when the time doesn't matter or isn't known. */
  start?: number;
  durationMin: number;
  /** The price in `currency` (the trip's currency when that is not set). */
  cost: number;
  currency?: string;
  /** Set when the cost is shared with the friends on the trip. */
  split?: Split;
  category: StopCategory;
  notes?: string;
  kind?: StopKind;
  flight?: FlightInfo;
  train?: TrainInfo;
  drive?: DriveInfo;
  fuel?: FuelInfo;
  stay?: StayInfo;
  move?: MoveInfo;
  /** A pin for something that is not one of the catalog places, or to override its pin. */
  pin?: Pin;
  /** Filled in after the visit. */
  visited?: boolean;
  visitedAt?: number;
  /** Planned but not done. The stop stays in the record, greyed out, and its cost is not counted. */
  skipped?: boolean;
  /** What it was planned to cost, kept when the real price differs. `cost` is then the real price. */
  plannedCost?: number;
  /** Added after the trip had begun, so it was not part of the plan. */
  addedOnTrip?: boolean;
  actualStart?: number;
  actualMin?: number;
  /** Review for stops that are not catalog places; catalog places use the place review. */
  rating?: number;
  review?: string;
  /** "What I would change next time". */
  suggestion?: string;
  /** The traveller's own photos from this stop (local file paths, or small data links on web). */
  photos?: string[];
}

export interface Day {
  id: string;
  /** YYYY-MM-DD. Optional: a trip can be planned before it has dates. */
  date?: string;
  /** What happened that day, in the traveller's own words. */
  journal?: string;
  stops: Stop[];
}

export interface Expense {
  id: string;
  title: string;
  amount: number;
  currency?: string;
  category: StopCategory;
  dayId?: string;
  split?: Split;
}

/** Where a trip is: still being planned, under way, or finished. */
export type TripStatus = 'planning' | 'active' | 'done';

export interface Trip {
  id: string;
  title: string;
  destination: string;
  /** The currency totals and the budget are shown in. */
  currency: string;
  budget: number;
  /** Rates the traveller typed in: how many units of `currency` one unit of the key is worth. */
  rates?: Record<string, number>;
  /** Set by hand. When it is left out, the status follows the trip's dates. */
  status?: TripStatus;
  finishedAt?: number;
  /** Notes on the whole trip and what to change next time. */
  notes?: string;
  suggestions?: string;
  /** Friends sharing costs on this trip, by name. "You" is always implied. */
  people?: string[];
  days: Day[];
  expenses: Expense[];
  createdAt: number;
  updatedAt: number;
}

export type PostType = 'tip' | 'timing' | 'best_time' | 'review';

export interface Post {
  id: string;
  placeId: string;
  author: string;
  type: PostType;
  body: string;
  /** For best_time posts: the months (1-12) the author recommends. */
  months?: number[];
  /** For review posts: 1-5. */
  rating?: number;
  likes: number;
  likedByMe?: boolean;
  mine?: boolean;
  createdAt: number;
}
