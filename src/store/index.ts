import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type {
  Day, Expense, Mark, Place, Post, ReelSave, Stop, StopCategory, Trip,
} from '@/data/types';
import { CATALOG } from '@/data/catalog';
import { addDaysISO, platformFromUrl, todayISO, uid } from '@/lib/format';

/**
 * Local-first store. Every action updates state synchronously so the UI answers
 * instantly (Doherty threshold); persistence happens in the background.
 * supabase/schema.sql mirrors these entities for when a backend is connected.
 */
interface AppState {
  places: Record<string, Place>;
  marks: Record<string, Mark>;
  saves: ReelSave[];
  trips: Trip[];
  posts: Post[];

  upsertPlace: (p: Place) => void;
  importPlaces: (list: Partial<Place>[]) => number;
  /** Merge extra fields (photo, blurb...) into an existing place, e.g. after a lazy Wikipedia lookup. */
  patchPlace: (id: string, patch: Partial<Place>) => void;
  resetAll: () => void;

  toggleWishlist: (placeId: string) => boolean;
  toggleVisited: (placeId: string) => boolean;
  toggleFavorite: (placeId: string) => boolean;

  addSave: (input: { url: string; caption?: string; placeId?: string }) => string;
  linkSave: (saveId: string, placeId: string) => void;
  removeSave: (saveId: string) => void;

  createTrip: (input: {
    title: string; destination: string; startDate: string; dayCount: number; currency: string; budget: number;
  }) => string;
  deleteTrip: (tripId: string) => void;
  updateTrip: (tripId: string, patch: Partial<Pick<Trip, 'title' | 'destination' | 'budget' | 'currency'>>) => void;
  addDay: (tripId: string) => void;
  removeDay: (tripId: string, dayId: string) => void;
  saveStop: (tripId: string, dayId: string, stop: Stop) => void;
  removeStop: (tripId: string, dayId: string, stopId: string) => void;
  addExpense: (tripId: string, e: Omit<Expense, 'id'>) => void;
  removeExpense: (tripId: string, expenseId: string) => void;

  addPost: (p: Omit<Post, 'id' | 'createdAt' | 'likes' | 'mine' | 'author'>) => void;
  /** Rate a place (1-5) with an optional comment. One review per place; rating it also marks it visited. */
  ratePlace: (placeId: string, rating: number, comment: string) => void;
  removeRating: (placeId: string) => void;
  toggleLike: (postId: string) => void;
  removePost: (postId: string) => void;
}

const indexPlaces = (list: Place[]) => Object.fromEntries(list.map((p) => [p.id, p]));
const CATALOG_INDEX = indexPlaces(CATALOG);

/** Places we keep on the device: anything that did not ship in the catalog and is actually used. */
function usedExtras(s: Pick<AppState, 'places' | 'marks' | 'saves' | 'trips' | 'posts'>): Place[] {
  const used = new Set<string>([
    ...Object.keys(s.marks),
    ...s.saves.map((x) => x.placeId).filter((x): x is string => !!x),
    ...s.trips.flatMap((t) => t.days.flatMap((d) => d.stops.map((x) => x.placeId).filter((x): x is string => !!x))),
    ...s.posts.filter((p) => p.mine).map((p) => p.placeId),
  ]);
  return Object.values(s.places).filter((p) => p.source !== 'catalog' && used.has(p.id));
}

const touchTrip = (t: Trip): Trip => ({ ...t, updatedAt: Date.now() });

const blankMark = (): Mark => ({ wishlist: false, visited: false, favorite: false, updatedAt: Date.now() });

const mapTrip = (trips: Trip[], id: string, fn: (t: Trip) => Trip) =>
  trips.map((t) => (t.id === id ? touchTrip(fn(t)) : t));

export const useApp = create<AppState>()(
  persist(
    (set, get) => ({
      places: CATALOG_INDEX,
      marks: {},
      saves: [],
      trips: [],
      posts: [],

      upsertPlace: (p) => set((s) => ({ places: { ...s.places, [p.id]: { ...s.places[p.id], ...p } } })),

      importPlaces: (list) => {
        const valid = list.filter((p): p is Place => !!(p && p.id && p.name && typeof p.lat === 'number' && typeof p.lng === 'number'));
        set((s) => ({
          places: {
            ...s.places,
            ...indexPlaces(
              valid.map((p): Place => ({
                ...p,
                typicalMinutes: p.typicalMinutes ?? 120, bestMonths: p.bestMonths ?? [], tags: p.tags ?? [],
                category: p.category ?? 'landmark', blurb: p.blurb ?? '', city: p.city ?? '', country: p.country ?? '', source: p.source ?? 'user',
              })),
            ),
          },
        }));
        return valid.length;
      },

      patchPlace: (id, patch) =>
        set((s) => (s.places[id] ? { places: { ...s.places, [id]: { ...s.places[id], ...patch } } } : s)),

      resetAll: () => set({ places: CATALOG_INDEX, marks: {}, saves: [], trips: [], posts: [] }),

      toggleWishlist: (placeId) => {
        const cur = get().marks[placeId] ?? blankMark();
        const next = !cur.wishlist;
        set((s) => ({
          marks: { ...s.marks, [placeId]: { ...cur, wishlist: next, visited: next ? false : cur.visited, updatedAt: Date.now() } },
        }));
        return next;
      },

      toggleVisited: (placeId) => {
        const cur = get().marks[placeId] ?? blankMark();
        const next = !cur.visited;
        set((s) => ({
          marks: {
            ...s.marks,
            [placeId]: {
              ...cur, visited: next, wishlist: next ? false : cur.wishlist,
              visitedAt: next ? Date.now() : undefined, updatedAt: Date.now(),
            },
          },
        }));
        return next;
      },

      toggleFavorite: (placeId) => {
        const cur = get().marks[placeId] ?? blankMark();
        const next = !cur.favorite;
        set((s) => ({ marks: { ...s.marks, [placeId]: { ...cur, favorite: next, updatedAt: Date.now() } } }));
        return next;
      },

      addSave: ({ url, caption, placeId }) => {
        const id = uid();
        const clean = url.trim();
        set((s) => ({
          saves: [{ id, url: clean, caption, placeId, platform: platformFromUrl(clean), createdAt: Date.now() }, ...s.saves],
        }));
        return id;
      },
      linkSave: (saveId, placeId) =>
        set((s) => ({ saves: s.saves.map((r) => (r.id === saveId ? { ...r, placeId } : r)) })),
      removeSave: (saveId) => set((s) => ({ saves: s.saves.filter((r) => r.id !== saveId) })),

      createTrip: ({ title, destination, startDate, dayCount, currency, budget }) => {
        const id = uid();
        const days: Day[] = Array.from({ length: Math.max(1, dayCount) }, (_, i) => ({
          id: uid() + i, date: addDaysISO(startDate || todayISO(), i), stops: [],
        }));
        const trip: Trip = {
          id, title: title.trim() || `Trip to ${destination || 'somewhere'}`, destination: destination.trim(),
          currency, budget, days, expenses: [], createdAt: Date.now(), updatedAt: Date.now(),
        };
        set((s) => ({ trips: [trip, ...s.trips] }));
        return id;
      },
      deleteTrip: (tripId) => set((s) => ({ trips: s.trips.filter((t) => t.id !== tripId) })),
      updateTrip: (tripId, patch) => set((s) => ({ trips: mapTrip(s.trips, tripId, (t) => ({ ...t, ...patch })) })),
      addDay: (tripId) =>
        set((s) => ({
          trips: mapTrip(s.trips, tripId, (t) => {
            const last = t.days[t.days.length - 1];
            return { ...t, days: [...t.days, { id: uid(), date: addDaysISO(last?.date ?? todayISO(), 1), stops: [] }] };
          }),
        })),
      removeDay: (tripId, dayId) =>
        set((s) => ({
          trips: mapTrip(s.trips, tripId, (t) => ({ ...t, days: t.days.length > 1 ? t.days.filter((d) => d.id !== dayId) : t.days })),
        })),
      saveStop: (tripId, dayId, stop) =>
        set((s) => ({
          trips: mapTrip(s.trips, tripId, (t) => ({
            ...t,
            days: t.days.map((d) => {
              if (d.id !== dayId) return d;
              const exists = d.stops.some((x) => x.id === stop.id);
              const stops = exists ? d.stops.map((x) => (x.id === stop.id ? stop : x)) : [...d.stops, stop];
              return { ...d, stops: stops.sort((a, b) => a.start - b.start) };
            }),
          })),
        })),
      removeStop: (tripId, dayId, stopId) =>
        set((s) => ({
          trips: mapTrip(s.trips, tripId, (t) => ({
            ...t, days: t.days.map((d) => (d.id === dayId ? { ...d, stops: d.stops.filter((x) => x.id !== stopId) } : d)),
          })),
        })),
      addExpense: (tripId, e) =>
        set((s) => ({ trips: mapTrip(s.trips, tripId, (t) => ({ ...t, expenses: [{ ...e, id: uid() }, ...t.expenses] })) })),
      removeExpense: (tripId, expenseId) =>
        set((s) => ({ trips: mapTrip(s.trips, tripId, (t) => ({ ...t, expenses: t.expenses.filter((e) => e.id !== expenseId) })) })),

      addPost: (p) =>
        set((s) => ({
          posts: [{ ...p, id: uid(), author: 'You', likes: 0, mine: true, createdAt: Date.now() }, ...s.posts],
        })),
      ratePlace: (placeId, rating, comment) =>
        set((s) => {
          const body = comment.trim();
          const existing = s.posts.find((p) => p.mine && p.type === 'review' && p.placeId === placeId);
          const posts = existing
            ? s.posts.map((p) => (p === existing ? { ...p, rating, body, createdAt: Date.now() } : p))
            : [{ id: uid(), placeId, type: 'review' as const, author: 'You', body, rating, likes: 0, mine: true, createdAt: Date.now() }, ...s.posts];
          const cur = s.marks[placeId] ?? blankMark();
          const marks = cur.visited
            ? s.marks
            : { ...s.marks, [placeId]: { ...cur, visited: true, wishlist: false, visitedAt: Date.now(), updatedAt: Date.now() } };
          return { posts, marks };
        }),
      removeRating: (placeId) =>
        set((s) => ({ posts: s.posts.filter((p) => !(p.mine && p.type === 'review' && p.placeId === placeId)) })),
      toggleLike: (postId) =>
        set((s) => ({
          posts: s.posts.map((p) =>
            p.id === postId ? { ...p, likedByMe: !p.likedByMe, likes: p.likes + (p.likedByMe ? -1 : 1) } : p,
          ),
        })),
      removePost: (postId) => set((s) => ({ posts: s.posts.filter((p) => p.id !== postId) })),
    }),
    {
      name: 'offto-data',
      version: 2,
      storage: createJSONStorage(() => AsyncStorage),
      // The catalog ships with the app, so only the user's own data and extra places are stored.
      partialize: (s) => ({ marks: s.marks, saves: s.saves, trips: s.trips, posts: s.posts, extraPlaces: usedExtras(s) }),
      // v1 stored sample places and sample posts; keep only what the traveller created.
      migrate: (old: any, version) => {
        if (version < 2) return { marks: old?.marks ?? {}, saves: old?.saves ?? [], trips: old?.trips ?? [], posts: (old?.posts ?? []).filter((p: Post) => p.mine), extraPlaces: [] };
        return old;
      },
      merge: (persisted: any, current) => {
        const extras: Place[] = persisted?.extraPlaces ?? [];
        const places = { ...current.places, ...indexPlaces(extras) };
        const marks = Object.fromEntries(Object.entries<Mark>(persisted?.marks ?? {}).filter(([id]) => places[id]));
        return {
          ...current, places, marks,
          saves: persisted?.saves ?? [], trips: persisted?.trips ?? [], posts: (persisted?.posts ?? []).filter((p: Post) => p.mine || places[p.placeId]),
        };
      },
    },
  ),
);

export type { StopCategory };
