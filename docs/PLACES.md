# Places in Offto

Offto ships with a **catalog** of places, generated from `scripts/source/places.txt`. It lives in
`src/data/catalog.json`, is bundled with the app, and works offline.

## Where each field comes from
| Field | Source |
|---|---|
| Name, country, flag | Your list (`scripts/source/places.txt`) |
| Pin (lat/lng), city, district, state | OpenStreetMap (Nominatim), or exact coordinates when your list gave them |
| Description, photo | Wikipedia / Wikimedia Commons, only for places that have an article. Photo credit and source link are shown on the place page. |
| Kinds (castle, lake, waterfall, old town ...) | Derived from the name and the OpenStreetMap type; drives "castles in Scotland" search and the filters |
| Best time to visit | **Empty on purpose.** It fills in from travellers' "Best time" posts |

Places that are not on Wikipedia (most restaurants, cafés, attractions) have no description or photo and show a
category gradient instead. Pins marked **approximate** were a best guess: check them before you travel.

> The pins and photos are **not** from Google. Google's terms do not allow copying its photos or data into a
> database. Add a Google Places key (below) to get Google's live photos, ratings and hours on top.

## Rebuilding the catalog
```bash
node scripts/build-places.mjs            # reads scripts/source/places.txt, writes src/data/catalog.json
node scripts/build-places.mjs --limit 20 # quick test
```
It calls OpenStreetMap Nominatim (max 1 request a second) and Wikipedia, caches every answer in `scripts/.cache`
(git-ignored), so re-running only fetches what is new. A report of what could not be found is written to
`scripts/out/report.json`.

### Source list format
```
@ Scotland | GB-SCT | gb            country | ISO code (GB-SCT/GB-ENG/GB-NIR for UK nations) | Nominatim country code
# Isle of Skye                      region heading for the places below
Fairy Pools | q=Fairy Pools Skye | alias=Allt Coir a Mhadaidh | note=Cold! Wear water shoes | approx
Old Man of Storr | @57.5062,-6.1829     exact pin
!! Some pub | could not identify      listed in the report, not pinned
```

## Search
Type naturally: *castles in scotland*, *lakes in skardu*, *waterfalls iceland*, *old town tallinn*.
The query is split into **what** (a kind), **where** (country / region / city / district, or a known hub like Skardu
with a search radius from `src/lib/gazetteer.ts`) and **free text** (names, aliases, typos). The Filters sheet does the
same with taps. Below the local results, **From the map** searches beyond the catalog: Google Places if a key is set,
otherwise OpenStreetMap.

## Importing more
Menu button (top left) → drawer → **Places in the app** → paste a JSON array (fields in `src/data/types.ts`; `id`, `name`, `lat`, `lng` are required).

## Google Places
Create `.env` with `EXPO_PUBLIC_GOOGLE_PLACES_KEY=…` (Places API (New) enabled).
