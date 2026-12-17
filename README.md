# Offto

Turn saved travel reels into places you actually visit.

Save a reel link, attach it to the real place, and Offto keeps it on your map, with the place's details,
best time to visit, and tips from other travellers. Plan the trip around it, mark it visited afterwards.
Think IMDb (wishlist / visited), TripAdvisor (place pages, reviews), a travel feed, and a trip planner in one app.

## What's in the app
- **Save**: the `+` button. Paste a reel/TikTok/YouTube link (optional), pick the place, save as Wishlist or Visited.
- **Place pages**: details, photos, Google + traveller ratings, best-months chart, tips/timing/reviews, your reels.
- **Wishlist / Visited / Favorite** on every place, with a countries-visited count.
- **Explore**: map plus a draggable list, filter by All / Wishlist / Visited, search.
- **Trips**: days, stops with start time, duration and cost, overlap warnings, budget bar, expenses, one-tap add from wishlist.
- **Feed**: what's waiting for you, near you, best this month, community posts.
- **Light + dark mode** (light by default).

Design principles and where each is implemented: [docs/DESIGN.md](docs/DESIGN.md).

## Run it
```bash
npm install
npx expo start        # press i / a, or scan with Expo Go
npm run web           # web preview (map is a simple canvas on web)
npm run typecheck
```

## Data
The app is **local-first** and works fully offline: places, wishlist, reels, trips and posts are stored on the
device. It ships with a catalog of places with flags, descriptions and photos ([docs/PLACES.md](docs/PLACES.md)).

- Google Places (search, photos, ratings, hours): set `EXPO_PUBLIC_GOOGLE_PLACES_KEY` (see `.env.example`).
- Backend: `supabase/schema.sql` is ready (Postgres + PostGIS + row-level security). Sync is not wired up yet.

## Also in the app
- **Itinerary:** flights (optional flight numbers, connections, return tickets priced once), hotels, how you got around with fares, prices in any currency with typed or reference exchange rates, optional dates and times, your own photos per stop, visit times, reviews, notes and "what I'd change".
- **Splitting and journal:** friends on a trip, who paid and who owes whom; a journal entry per day.
- **Exact pins:** any place's pin can be set from its page (coordinates, a full Google Maps link, or "use my location").
- **Backup and restore:** drawer, "Back up to Drive or Files" / "Restore from a backup" (merges, never deletes).
- **Caption suggestions:** paste a reel caption and the places it names are suggested.

## Tests
```bash
npm test              # Jest: itinerary maths, splitting, backup merge, pins, captions, rates
```

## Releasing
See [docs/release/RELEASE.md](docs/release/RELEASE.md) (privacy policy and store listing drafts, `eas.json`, what needs your accounts and keys).

## Not built yet
Accounts and sync, a real shared community feed (posts are local until the backend is connected), automatic place
detection from video, background "you're near a saved place" notifications and the system share sheet as an entry point
(both need a development build and real-device testing), offline maps, collaborative trips, Google Drive auto-sync (needs
a Google sign-in set up in your own Google Cloud project). Nothing native has been run on a real phone yet.
