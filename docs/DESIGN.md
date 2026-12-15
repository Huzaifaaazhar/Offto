# Offto design principles, and where they live in the code

Light mode is the default (`useSettings.theme = 'light'`). Dark and Auto are one tap away in
the drawer (menu button, top left). Every colour is a token in `src/theme/index.tsx` with a light and a dark value.

| Principle | What it means in Offto | Where |
|---|---|---|
| **Pulse to confirm success** | Wishlist, Visited, Favorite, Like, Save, Post, Add stop, Create trip: a ring expands out of the element and it bumps once, with a haptic. State is already saved when the ring fires. | `PulseRing`, `usePulse`, `useBump` in `components/motion.tsx`; used by `MarkButtons`, `PostCard`, `Sheets`, `SaveSheet` |
| **Expand the same element** | A place card grows into its preview from its exact position, size and corner radius. The `+` in the pill grows into its menu, and the menu's Save grows into the Save panel. Closing reverses it. | `components/ExpandPanel.tsx`, `PlacePreview.tsx`, `SaveSheet.tsx`, `useExpandFrom` in `PlaceCard.tsx` |
| **Crossfade icons with a blur** | Icons never swap instantly. Old glyph fades and blurs out while the new one sharpens in, in the same spot (bookmark → filled bookmark, tab icons, stars, back/close). Blur is CSS on web and `filter` on Android; iOS falls back to scale + fade. | `CrossfadeIcon` in `components/motion.tsx` |
| **Rubber band past the edge** | Bottom sheets and the Explore sheet resist when pulled past their limits and spring back. Lists bounce natively. Previews rubber-band when pulled up and dismiss when pulled down. | `rubberBand()` in `motion.tsx`; `SnapSheet`, `RubberSheet`, `ExpandPanel` |
| **Reveal with masks** | Titles rise out of a clip, hero images wipe down, budget and best-month bars grow inside masks, and expanding panels uncover content with the growing clip instead of fading it in. | `MaskReveal` in `motion.tsx`; `Screen`, `place/[id].tsx`, `BestTimeChart`, `BudgetBar` |
| **Stage the focus, dim the rest** | Every overlay dims the app behind it. On first launch a coachmark dims everything except the `+` button with an SVG-masked hole. | `Scrim` in `motion.tsx`; `Coachmark.tsx` |
| **Frequency of use** | The most frequent action (save a place) is the centre button. One-tap wishlist on every card. The wishlist is one tap from any trip day ("Add from your wishlist"). New stops default to the next free slot and the place's typical duration. Rare things (theme, import, reset) sit in Settings. | `shell/PillBar.tsx`, `PlaceCard.tsx`, `trip/[id].tsx`, `shell/Drawer.tsx` |
| **Fitts's law** | Every tappable target is at least 48pt (`hit.min`), primary actions 56pt, and they sit at the bottom edge in the thumb zone: tab bar, `+`, sheet footers, "Add stop", "Open page". `Tap` pads hit areas. | `hit` in `theme`, `Tap` in `ui.tsx`, `SheetFooter` in `RubberSheet.tsx` |
| **Hick's law** | Few choices per screen: 4 tabs plus `+`, 3 map filters, 3 segments per list, 4 post types, 4 stop types, 4 time presets. Optional fields (caption, notes, budget) are collapsed or last. | `Segmented`, `screens/Explore.tsx`, `Sheets.tsx` |
| **Doherty threshold (<400ms)** | All state is local-first and updates synchronously, so taps respond instantly. Animations are 140–320ms. Local search results show immediately while Google results stream in behind a skeleton. | `motion` in `theme`, `store/index.ts`, `Skeleton` in `ui.tsx`, `SaveSheet.tsx` |

## Look and feel: why it should not look generated

The first version used a cream background, a coral accent, system type, white cards with soft shadows and an icon
in a coloured circle for every empty state. That is the default look of a generated app. The redesign replaces each of those:

- **Type has a voice.** Instrument Serif for titles and place names, DM Sans for reading, DM Mono for the small print
  (kickers, counts, labels) that reads like a ticket stub. `type` and `fonts` in `theme/index.tsx`; the `Text` component maps a
  `fontWeight` to the right font file, because custom fonts ship one file per weight.
- **No boxes by default.** Lists are rows with a hairline under them; sections are separated by whitespace and a serif heading.
  Cards stay only where something genuinely is a card.
- **Places without a photo are drawn, not iconised.** `PlaceArt` draws a contour map from the place's id, so each one looks like
  itself and is the same every time. Photos replace it when we have one.
- **Ink, paper and one signal colour.** Ink-dark pill and drawer on warm paper, vermilion only for the main action and the active tab.
- **Empty states say one thing in serif italic** and offer one way forward. No icon in a circle.

## Navigation patterns

| Pattern | What it does | Where |
|---|---|---|
| **Floating pill** | The tab bar is a detached ink pill over the content, not a strip that reserves screen. | `shell/PillBar.tsx` |
| **Shrink on scroll** | Scrolling down folds the pill's labels away and narrows it; scrolling up opens it again. On a place page the 400pt hero shrinks into a slim bar as you scroll, and stretches when you pull past the top. | `usePageScroll` / `pillShrink` in `lib/chrome.ts`; hero in `app/place/[id].tsx` |
| **Grows into a menu** | The `+` is one element. Tapping it grows it, up and left, into a three-item menu (Save a reel, Plan a trip, Find a place); the plus turns into a close mark with a blurred crossfade, the rows are uncovered by the growing clip, and the rest of the app dims. | `PillBar.tsx` |
| **Swipe between tabs** | The four tabs sit side by side in a pager that follows the finger one-to-one, rubber-bands past the last tab, and keeps each page alive. The pill's capsule tracks the drag. The map page only swipes from the screen edge so it can still be panned. | `shell/Pager.tsx`, `tabPos` |
| **Animated icons** | Each tab icon is an outline plus one detail that moves as the tab becomes active (door pops, compass needle swings, map pin lifts, head rises). The motion follows the pager's live position, so it plays while you swipe, not after. | `shell/TabIcon.tsx` |
| **Search at the bottom** | On Explore the search field sits in thumb reach above the pill. Focusing it slides the pill away and docks the field above the keyboard; Filters sit beside it. | `screens/Explore.tsx` |
| **Push-over drawer** | Settings are a drawer under the app. Opening it slides the whole app aside and shrinks it like a card on a table. It opens from the menu button or by pulling past the first tab; a tap or a left drag on the pushed app closes it. | `shell/Drawer.tsx`, `drawerP` |
| **Collapsing title** | Each tab opens with a large serif title that scrolls away while a slim translucent bar fades in with the same words. Pulling down stretches the title. | `components/Screen.tsx` |
| **Swipe back anywhere** | On the place and trip pages, drag right from any point (not only the edge) and the page follows the finger, then leaves past a third of the width or on a flick. Vertical scrolling and carousels still win when you move that way first. | `components/SwipeBack.tsx`, `hLock` in `lib/chrome.ts` |

Shared UI-thread state (pill shrink, drawer progress, tab position, carousel lock) lives in `lib/chrome.ts` as reanimated
mutables, so gestures and the pill read the same numbers without re-rendering anything.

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
