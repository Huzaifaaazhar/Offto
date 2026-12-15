# Offto design principles, and where they live in the code

Light mode is the default (`useSettings.theme = 'light'`). Dark and System are one tap away in
You → Settings. Every colour is a token in `src/theme/index.tsx` with a light and a dark value.

| Principle | What it means in Offto | Where |
|---|---|---|
| **Pulse to confirm success** | Wishlist, Visited, Favorite, Like, Save, Post, Add stop, Create trip: a ring expands out of the element and it bumps once, with a haptic. State is already saved when the ring fires. | `PulseRing`, `usePulse`, `useBump` in `components/motion.tsx`; used by `MarkButtons`, `PostCard`, `Sheets`, `SaveSheet` |
| **Expand the same element** | A place card grows into its preview from its exact position, size and corner radius. The `+` in the tab bar grows into the Save panel. Closing reverses it. | `components/ExpandPanel.tsx`, `PlacePreview.tsx`, `SaveSheet.tsx`, `useExpandFrom` in `PlaceCard.tsx` |
| **Crossfade icons with a blur** | Icons never swap instantly. Old glyph fades and blurs out while the new one sharpens in, in the same spot (bookmark → filled bookmark, tab icons, stars, back/close). Blur is CSS on web and `filter` on Android; iOS falls back to scale + fade. | `CrossfadeIcon` in `components/motion.tsx` |
| **Rubber band past the edge** | Bottom sheets and the Explore sheet resist when pulled past their limits and spring back. Lists bounce natively. Previews rubber-band when pulled up and dismiss when pulled down. | `rubberBand()` in `motion.tsx`; `SnapSheet`, `RubberSheet`, `ExpandPanel` |
| **Reveal with masks** | Titles rise out of a clip, hero images wipe down, budget and best-month bars grow inside masks, and expanding panels uncover content with the growing clip instead of fading it in. | `MaskReveal` in `motion.tsx`; `Screen`, `place/[id].tsx`, `BestTimeChart`, `BudgetBar` |
| **Stage the focus, dim the rest** | Every overlay dims the app behind it. On first launch a coachmark dims everything except the `+` button with an SVG-masked hole. | `Scrim` in `motion.tsx`; `Coachmark.tsx` |
| **Frequency of use** | The most frequent action (save a place) is the centre button. One-tap wishlist on every card. The wishlist is one tap from any trip day ("Add from your wishlist"). New stops default to the next free slot and the place's typical duration. Rare things (theme, import, reset) sit in Settings. | `(tabs)/_layout.tsx`, `PlaceCard.tsx`, `trip/[id].tsx`, `settings.tsx` |
| **Fitts's law** | Every tappable target is at least 48pt (`hit.min`), primary actions 56pt, and they sit at the bottom edge in the thumb zone: tab bar, `+`, sheet footers, "Add stop", "Open page". `Tap` pads hit areas. | `hit` in `theme`, `Tap` in `ui.tsx`, `SheetFooter` in `RubberSheet.tsx` |
| **Hick's law** | Few choices per screen: 4 tabs plus `+`, 3 map filters, 3 segments per list, 4 post types, 4 stop types, 4 time presets. Optional fields (caption, notes, budget) are collapsed or last. | `Segmented`, `(tabs)/explore.tsx`, `Sheets.tsx` |
| **Doherty threshold (<400ms)** | All state is local-first and updates synchronously, so taps respond instantly. Animations are 140–320ms. Local search results show immediately while Google results stream in behind a skeleton. | `motion` in `theme`, `store/index.ts`, `Skeleton` in `ui.tsx`, `SaveSheet.tsx` |

## Accessibility notes
- Every `Tap` takes `accessibilityLabel`/`accessibilityRole`; selected states are exposed.
- Colour is never the only signal: states also change icon and label.
- Motion is short and non-looping except the skeleton shimmer.

## Place page: wishlist, visited, rate
The block follows the IMDb pattern: two full-width 56pt actions (Fitts) and a row of three numbers.

| Control | Behaviour |
|---|---|
| **Add to wishlist** | Outlined, full width. On: the bookmark crossfades (with blur) into a check, the border and fill take the accent colour, a ring pulses out of it. |
| **Mark as visited** | Tinted fill with an eye icon; on: eye → check-circle, shows the date. Marking visited removes the place from the wishlist. |
| **★ rating / Rate this / ♡** | Average traveller rating, your own rating, favourite. "Rate this" opens a sheet: 5 big stars, an optional comment, one review per place. Rating a place also marks it visited so the three states never disagree. |

Code: `PlaceActions` in `components/MarkButtons.tsx`, `RateHost` in `components/Sheets.tsx`, `ratePlace` / `removeRating` in `store/index.ts`.

## Search and filters
Frequency of use: search is the first thing in the Explore sheet; filters are one tap away and never block it. Hick's law: the filter sheet has two tabs (Where, What) and the screen shows four controls. The query is parsed in `lib/search.ts` into kinds, locations and free text; what was understood is shown back as chips so the result is never a mystery.
