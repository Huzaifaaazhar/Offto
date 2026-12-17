# Data sources and attribution

## The worldwide places (`src/data/world.json`)
Built by `scripts/build-world.mjs` from openly licensed data only. Nothing comes from Google.

| What | Source | Licence | How it is credited in the app |
|---|---|---|---|
| Which places, coordinates, country, popularity rank | [Wikidata](https://www.wikidata.org) | CC0 (public domain) | not required |
| Short description (first paragraph, trimmed) | English [Wikipedia](https://en.wikipedia.org) | CC BY-SA 4.0 | "Description: Wikipedia" with a link to the article, on the place page |
| Lead photo | [Wikimedia Commons](https://commons.wikimedia.org) | per file: CC BY, CC BY-SA, CC0 or public domain only | "Photo: Wikimedia Commons · author · licence" on the place page |

- A photo is used only when Commons reports a free licence and does not flag it as non-free. Anything else is left without a photo.
- Wikipedia text is CC BY-SA, which asks that adaptations be shared under the same licence and credited. The trimmed descriptions here stay linked to their articles. Have the licence terms reviewed before a store release.
- Coordinates are the item's coordinates on Wikidata. For a building, monument or waterfall that is the place itself. For an area (a national park, lake, island, desert) it is a point inside or near the middle, and those are marked as approximate pins.

## The hand-picked places (`src/data/catalog.json`)
Built from the traveller's own list with coordinates from OpenStreetMap (© OpenStreetMap contributors, ODbL), descriptions from Wikipedia or from other sources named on each place page, and photos from Wikimedia Commons or the traveller's own photos.

## Rebuilding
```bash
node scripts/build-world.mjs        # all stages; resumable, caches in scripts/.cache
python3 scripts/build-palettes.py   # per-place colours from the photos
```

## Photo rule

Every place in the app must have a photo. `scripts/build-world.mjs` drops any world place that has none after
`scripts/rescue-photos.mjs` has searched for one:

1. the photo Wikidata lists for the place (P18), 2. other photos in its Wikipedia article whose file name names the place,
3. Commons photos geotagged at the pin whose title names the place, 4. a Commons search by name,
5. photos filed in the place's own Commons category. (Openverse was rate-limited when this was run, so it was not used.)

Only CC BY, CC BY-SA, CC0 and public-domain photos are accepted; maps, satellite pictures, diagrams, coats of arms, museum
artefacts and portraits are filtered out by file name. The credit (author and licence) is stored with each photo and shown
under "Credits" on the place page. Places that still had no photo were not shipped; their names are in
`scripts/.cache/world-dropped.json` after a build. Automatic matching is not perfect: some photos show the surroundings
rather than the exact spot, so spot-check before a public release.
