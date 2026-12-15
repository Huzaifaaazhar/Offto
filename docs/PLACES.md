# Adding your places

Offto ships with 9 clearly-marked sample places so it is not empty. Replace them with yours.

## Option 1: paste JSON in the app
You → ⚙ Settings → **Places in the app** → paste a JSON array → **Import places**.
Then **Remove sample places** if you no longer want the examples.

## Option 2: ship them as the default data
Replace `SAMPLE_PLACES` in `src/data/sample.ts` (or load a JSON file there) and rebuild.

## Format
```json
[
  {
    "id": "attabad-lake",
    "name": "Attabad Lake",
    "city": "Hunza",
    "country": "Pakistan",
    "category": "nature",
    "lat": 36.3071,
    "lng": 74.8607,
    "blurb": "One or two sentences.",
    "photoUrl": "https://…/optional-hero.jpg",
    "photos": ["https://…/1.jpg", "https://…/2.jpg"],
    "hours": "Open all day",
    "typicalMinutes": 180,
    "priceLevel": 1,
    "bestMonths": [4, 5, 6, 9, 10],
    "tags": ["lake", "boat ride"]
  }
]
```

| Field | Required | Notes |
|---|---|---|
| `id` | yes | Unique, stable, URL-safe. |
| `name`, `lat`, `lng` | yes | |
| `category` | no | `landmark` `nature` `food` `beach` `culture` `stay` `adventure` (default `landmark`) |
| `city`, `country`, `blurb` | no | |
| `photoUrl`, `photos` | no | Use photos you have the right to use. With a Google Places key, photos come from Google automatically. |
| `typicalMinutes` | no | Default stop length in trips (default 120). |
| `priceLevel` | no | 0 free … 4 very expensive. |
| `bestMonths` | no | Months 1–12. Travellers' "best time" posts add to this. |
| `tags` | no | Used by search. |
| `googlePlaceId` | no | |

## Google Places
Create `.env` with `EXPO_PUBLIC_GOOGLE_PLACES_KEY=…` (Places API (New) enabled). Search in the Save panel
then covers any place on Google, with photos, rating and hours.
