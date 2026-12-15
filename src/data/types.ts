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
  /** Hero photo. Filled from Google Places photos when a key is configured, or from places.json. */
  photoUrl?: string;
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
  /** Placeholder data that ships with the app. Can be removed in Settings. */
  sample?: boolean;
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

export interface Stop {
  id: string;
  placeId?: string;
  title: string;
  /** Minutes after midnight. */
  start: number;
  durationMin: number;
  cost: number;
  category: StopCategory;
  notes?: string;
}

export interface Day {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  stops: Stop[];
}

export interface Expense {
  id: string;
  title: string;
  amount: number;
  category: StopCategory;
  dayId?: string;
}

export interface Trip {
  id: string;
  title: string;
  destination: string;
  currency: string;
  budget: number;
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
  sample?: boolean;
}
