import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type {
  Day, Expense, Mark, Place, Post, ReelSave, Split, Stop, StopCategory, Trip, TripStatus,
} from '@/data/types';
import { CATALOG } from '@/data/catalog';
import { addDaysISO, platformFromUrl, todayISO, uid } from '@/lib/format';
import { effectiveStatus, stopState, type StopState } from '@/lib/tripStatus';
import { ME, moveTicketCost, orderStops } from '@/store/selectors';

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
  /** Where the traveller says a place really is. Kept apart from the catalog so it survives updates and goes into backups. */
  pins: Record<string, UserPin>;
  setPin: (placeId: string, lat: number, lng: number) => void;
  clearPin: (placeId: string) => void;
  resetAll: () => void;
  /** Merges a backup into what is on this device. Nothing is deleted; for the same item the newer copy wins. */
  restoreData: (d: BackupData) => { trips: number; saves: number; posts: number; places: number };

  toggleWishlist: (placeId: string) => boolean;
  toggleVisited: (placeId: string) => boolean;
  toggleFavorite: (placeId: string) => boolean;

  addSave: (input: { url: string; caption?: string; placeId?: string }) => string;
  linkSave: (saveId: string, placeId: string) => void;
  removeSave: (saveId: string) => void;

  createTrip: (input: {
    title: string; destination: string; /** Leave out to plan without dates. */ startDate?: string; dayCount: number; currency: string; budget: number;
  }) => string;
  deleteTrip: (tripId: string) => void;
  updateTrip: (tripId: string, patch: Partial<Pick<Trip, 'title' | 'destination' | 'budget' | 'currency' | 'rates' | 'notes' | 'suggestions'>>) => void;
  /** The day's own diary entry. An empty text removes it. */
  setDayJournal: (tripId: string, dayId: string, text: string) => void;
  /** Adds a friend to share costs with. Names are unique per trip, ignoring case. */
  addPerson: (tripId: string, name: string) => boolean;
  /** Removes a friend and takes them out of every shared cost; what they paid becomes yours. */
  removePerson: (tripId: string, name: string) => void;
  /** Give every day a date from `startDate`, or clear them all when it is null. */
  setTripDates: (tripId: string, startDate: string | null) => void;
  addDay: (tripId: string) => void;
  removeDay: (tripId: string, dayId: string) => void;
  /** `afterId` puts a new stop right after that one, e.g. the taxi ride between two places. */
  saveStop: (tripId: string, dayId: string, stop: Stop, afterId?: string) => void;
  removeStop: (tripId: string, dayId: string, stopId: string) => void;
  /** Ticks a stop off (done), leaves it out (skipped) or puts it back (todo). Done on a catalog place also puts it in the passport. */
  setStopState: (tripId: string, dayId: string, stopId: string, state: StopState) => void;
  /** Moves a trip between planning, on the trip and done. Finishing can also mark everything not yet done as skipped. */
  setTripStatus: (tripId: string, status: TripStatus, opts?: { skipLeft?: boolean }) => void;
  /** Saves an outbound flight and its return leg together, adding a day at the end if the return needs one. */
  saveTicket: (tripId: string, dayId: string, out: Stop, backs: Stop[], backDayId: string, afterId?: string) => void;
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

export interface UserPin { lat: number; lng: number; at: number }
export interface BackupData { marks: Record<string, Mark>; saves: ReelSave[]; trips: Trip[]; posts: Post[]; extraPlaces: Place[]; pins?: Record<string, UserPin> }

const withPin = (p: Place, pin: UserPin): Place => ({ ...p, lat: pin.lat, lng: pin.lng, approx: false, pinSource: 'you' });

/** Everything the traveller created, as it is persisted. This is what a backup holds. */
export const snapshot = (): BackupData => {
  const s = useApp.getState();
  return { marks: s.marks, saves: s.saves, trips: s.trips, posts: s.posts.filter((p) => p.mine), extraPlaces: usedExtras(s), pins: s.pins };
};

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

      pins: {},
      setPin: (placeId, lat, lng) =>
        set((s) => {
          const base = s.places[placeId];
          if (!base || !(lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180)) return s;
          const pin = { lat, lng, at: Date.now() };
          return { pins: { ...s.pins, [placeId]: pin }, places: { ...s.places, [placeId]: withPin(base, pin) } };
        }),
      clearPin: (placeId) =>
        set((s) => {
          if (!s.pins[placeId]) return s;
          const { [placeId]: _gone, ...rest } = s.pins;
          const orig = CATALOG_INDEX[placeId];
          const cur = s.places[placeId];
          if (!cur) return { pins: rest };
          const back: Place = orig ? { ...cur, lat: orig.lat, lng: orig.lng, approx: orig.approx } : { ...cur };
          delete back.pinSource;
          return { pins: rest, places: { ...s.places, [placeId]: back } };
        }),
      restoreData: (d) => {
        const counts = { trips: 0, saves: 0, posts: 0, places: 0 };
        set((s) => {
          const places = { ...s.places };
          for (const p of d.extraPlaces ?? []) if (!places[p.id]) { places[p.id] = p; counts.places++; }
          const union = <T extends { id: string }>(mine: T[], theirs: T[], stamp: (x: T) => number, bump: () => void) => {
            const out = new Map(mine.map((x) => [x.id, x]));
            for (const x of theirs ?? []) {
              const have = out.get(x.id);
              if (!have) { out.set(x.id, x); bump(); } else if (stamp(x) > stamp(have)) out.set(x.id, x);
            }
            return [...out.values()];
          };
          const pins = { ...s.pins };
          for (const [id, pin] of Object.entries(d.pins ?? {})) {
            if (!places[id]) continue;
            if (!pins[id] || pin.at > pins[id].at) { pins[id] = pin; places[id] = withPin(places[id], pin); }
          }
          const marks = { ...s.marks };
          for (const [id, m] of Object.entries(d.marks ?? {})) if (places[id] && (!marks[id] || m.updatedAt > marks[id].updatedAt)) marks[id] = m;
          return {
            places, marks, pins,
            trips: union(s.trips, d.trips, (t) => t.updatedAt ?? 0, () => counts.trips++),
            saves: union(s.saves, d.saves, (x) => x.createdAt ?? 0, () => counts.saves++),
            posts: union(s.posts, (d.posts ?? []).filter((p) => p.mine), (p) => p.createdAt ?? 0, () => counts.posts++),
          };
        });
        return counts;
      },
      resetAll: () => set({ places: CATALOG_INDEX, marks: {}, saves: [], trips: [], posts: [], pins: {} }),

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
          id: uid() + i, date: startDate ? addDaysISO(startDate, i) : undefined, stops: [],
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
      setDayJournal: (tripId, dayId, text) =>
        set((s) => ({
          trips: mapTrip(s.trips, tripId, (t) => ({
            ...t, days: t.days.map((d) => (d.id === dayId ? { ...d, journal: text.trim() ? text : undefined } : d)),
          })),
        })),
      addPerson: (tripId, name) => {
        const n = name.trim().replace(/\s+/g, ' ').slice(0, 24);
        const t = get().trips.find((x) => x.id === tripId);
        if (!t || !n) return false;
        const all = [ME, ...(t.people ?? [])];
        if (all.some((p) => p.toLowerCase() === n.toLowerCase())) return false;
        set((s) => ({ trips: mapTrip(s.trips, tripId, (x) => ({ ...x, people: [...(x.people ?? []), n] })) }));
        return true;
      },
      removePerson: (tripId, name) =>
        set((s) => ({
          trips: mapTrip(s.trips, tripId, (t) => {
            const fix = (sp?: Split): Split | undefined => {
              if (!sp) return sp;
              const among = sp.among.filter((p) => p !== name);
              return among.length ? { paidBy: sp.paidBy === name ? ME : sp.paidBy, among } : undefined;
            };
            return {
              ...t,
              people: (t.people ?? []).filter((p) => p !== name),
              days: t.days.map((d) => ({ ...d, stops: d.stops.map((x) => (x.split ? { ...x, split: fix(x.split) } : x)) })),
              expenses: t.expenses.map((e) => (e.split ? { ...e, split: fix(e.split) } : e)),
            };
          }),
        })),
      addDay: (tripId) =>
        set((s) => ({
          trips: mapTrip(s.trips, tripId, (t) => {
            const last = t.days[t.days.length - 1];
            return { ...t, days: [...t.days, { id: uid(), date: last?.date ? addDaysISO(last.date, 1) : undefined, stops: [] }] };
          }),
        })),
      setTripDates: (tripId, startDate) =>
        set((s) => ({
          trips: mapTrip(s.trips, tripId, (t) => ({
            ...t, days: t.days.map((d, i) => ({ ...d, date: startDate ? addDaysISO(startDate, i) : undefined })),
          })),
        })),
      removeDay: (tripId, dayId) =>
        set((s) => ({
          trips: mapTrip(s.trips, tripId, (t) => {
            if (t.days.length <= 1) return t;
            const gone = t.days.find((d) => d.id === dayId);
            const moved = moveTicketCost(t, gone?.stops ?? []);
            return { ...moved, days: moved.days.filter((d) => d.id !== dayId) };
          }),
        })),
      saveStop: (tripId, dayId, stop, afterId) =>
        set((s) => ({
          trips: mapTrip(s.trips, tripId, (t) => ({
            ...t,
            days: t.days.map((d) => {
              if (d.id !== dayId) return d;
              const exists = d.stops.some((x) => x.id === stop.id);
              let stops: Stop[];
              if (exists) stops = d.stops.map((x) => (x.id === stop.id ? stop : x));
              else {
                // Something added once the trip is under way was not part of the plan.
                if (effectiveStatus(t, todayISO()) === 'active') stop = { ...stop, addedOnTrip: true };
                const at = afterId ? d.stops.findIndex((x) => x.id === afterId) : -1;
                stops = at >= 0 ? [...d.stops.slice(0, at + 1), stop, ...d.stops.slice(at + 1)] : [...d.stops, stop];
              }
              return { ...d, stops: orderStops(stops) };
            }),
          })),
        })),
      setStopState: (tripId, dayId, stopId, state) => {
        let placeId: string | undefined;
        set((s) => ({
          trips: mapTrip(s.trips, tripId, (t) => ({
            ...t,
            days: t.days.map((d) => (d.id !== dayId ? d : {
              ...d,
              stops: d.stops.map((x) => {
                if (x.id !== stopId) return x;
                if (state === 'done') { placeId = x.placeId; return { ...x, visited: true, skipped: undefined, visitedAt: x.visitedAt ?? Date.now() }; }
                if (state === 'skipped') return { ...x, skipped: true, visited: undefined, visitedAt: undefined, actualStart: undefined, actualMin: undefined };
                return { ...x, visited: undefined, skipped: undefined, visitedAt: undefined };
              }),
            })),
          })),
        }));
        // Going there counts in the passport. Undoing the tick leaves the passport alone: you may have been before.
        if (placeId && !get().marks[placeId]?.visited) get().toggleVisited(placeId);
      },
      setTripStatus: (tripId, status, opts) =>
        set((s) => ({
          trips: mapTrip(s.trips, tripId, (t) => ({
            ...t,
            status,
            finishedAt: status === 'done' ? Date.now() : undefined,
            days: status === 'done' && opts?.skipLeft
              ? t.days.map((d) => ({ ...d, stops: d.stops.map((x) => (stopState(x) === 'todo' ? { ...x, skipped: true } : x)) }))
              : t.days,
          })),
        })),
      removeStop: (tripId, dayId, stopId) =>
        set((s) => ({
          trips: mapTrip(s.trips, tripId, (t) => {
            const gone = t.days.find((d) => d.id === dayId)?.stops.find((x) => x.id === stopId);
            const moved = gone ? moveTicketCost(t, [gone]) : t;
            return { ...moved, days: moved.days.map((d) => (d.id === dayId ? { ...d, stops: d.stops.filter((x) => x.id !== stopId) } : d)) };
          }),
        })),
      saveTicket: (tripId, dayId, out, backs, backDayId, afterId) =>
        set((s) => ({
          trips: mapTrip(s.trips, tripId, (t) => {
            let days = t.days;
            let target = backDayId;
            if (backDayId === 'new') {
              const last = days[days.length - 1];
              target = uid();
              days = [...days, { id: target, date: last?.date ? addDaysISO(last.date, 1) : undefined, stops: [] }];
            }
            const put = (ds: typeof days, id: string, stop: Stop, after?: string) => ds.map((d) => {
              if (d.id !== id) return d;
              const exists = d.stops.some((x) => x.id === stop.id);
              let stops: Stop[];
              if (exists) stops = d.stops.map((x) => (x.id === stop.id ? stop : x));
              else {
                const at = after ? d.stops.findIndex((x) => x.id === after) : -1;
                stops = at >= 0 ? [...d.stops.slice(0, at + 1), stop, ...d.stops.slice(at + 1)] : [...d.stops, stop];
              }
              return { ...d, stops: orderStops(stops) };
            });
            days = put(days, dayId, out, afterId);
            backs.forEach((b, i) => { days = put(days, target, b, i > 0 ? backs[i - 1].id : undefined); });
            return { ...t, days };
          }),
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
      partialize: (s) => ({ marks: s.marks, saves: s.saves, trips: s.trips, posts: s.posts, extraPlaces: usedExtras(s), pins: s.pins }),
      // v1 stored sample places and sample posts; keep only what the traveller created.
      migrate: (old: any, version) => {
        if (version < 2) return { marks: old?.marks ?? {}, saves: old?.saves ?? [], trips: old?.trips ?? [], posts: (old?.posts ?? []).filter((p: Post) => p.mine), extraPlaces: [] };
        return old;
      },
      merge: (persisted: any, current) => {
        const extras: Place[] = persisted?.extraPlaces ?? [];
        const places = { ...current.places, ...indexPlaces(extras) };
        const marks = Object.fromEntries(Object.entries<Mark>(persisted?.marks ?? {}).filter(([id]) => places[id]));
        const pins: Record<string, UserPin> = Object.fromEntries(Object.entries<UserPin>(persisted?.pins ?? {}).filter(([id]) => places[id]));
        for (const [id, pin] of Object.entries(pins)) places[id] = withPin(places[id], pin);
        return {
          ...current, places, marks, pins,
          saves: persisted?.saves ?? [], trips: persisted?.trips ?? [], posts: (persisted?.posts ?? []).filter((p: Post) => p.mine || places[p.placeId]),
        };
      },
    },
  ),
);

export type { StopCategory };
