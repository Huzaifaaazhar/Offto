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

## Motion language

The second round of principles. They are one system, not nineteen effects: each rule below is applied by a shared helper in
`components/motion.tsx`, so a new screen gets them by using the helper instead of writing its own animation.

| Principle | What it means in Offto | Where |
|---|---|---|
| **Timing** | Duration follows the size of the thing: press 80ms, icons and chips 140ms, sheets and menus 220ms, big surfaces 320ms, never past 380ms. Leaving takes 70% of the time arriving does. | `motion` in `theme/index.tsx` |
| **Slow in, slow out** | Three curves. `ease` (decelerate) for things arriving, `easeExit` (accelerate) for things leaving, `easeMove` (slow at both ends) for anything travelling from A to B, such as the flight to the tab. Nothing moves at constant speed. | `ease`, `easeExit`, `easeMove` in `motion.tsx` |
| **Anticipation** | A control winds back before it acts. Every `Tap` squeezes to 94% on press-down. The `+` dips below its resting size for 70ms before it springs open into the menu. | `Tap` in `ui.tsx`; menu open in `PillBar.tsx` (`menuP` goes to -0.1 first) |
| **Follow through** | Things overshoot and settle instead of stopping dead. Tap release springs past 1.0, the menu opens past its full size, the toast rises past its resting place, the stamp bounces after landing. Springs are chosen by weight: `settle` (big, no overshoot), `follow`, `bouncy` (small and light). | `springs` in `motion.tsx`; `Tap`, `PillBar`, `Toast`, `Flight` |
| **Squash and stretch** | Success bumps stretch the element tall, land it squashed wide, then spring back, keeping its volume. The pill's capsule gets longer and thinner while it travels between tabs and rests at its normal shape. Counts pop when they change. | `useBump`, `PopNumber` in `motion.tsx`; `capsule` in `PillBar.tsx`; `screens/You.tsx` |
| **Exaggeration** | The smaller or more emotional the target, the bigger the response. A favourite heart bumps 1.6x with a 12 degree tilt, a wishlist bar bumps 1x, the visited stamp starts at 2.6x its size. | `bump(k, wobble)` in `MarkButtons.tsx`; `StampHost` in `Flight.tsx` |
| **Arcs** | Nothing moves in a straight line. The `+` menu rows rise out of the `+` on a curve (y runs ahead, x lags squared). The flight to the tab is a straight line plus a hump of up to 160pt. | `MenuRow` in `PillBar.tsx`; `FlightHost` in `Flight.tsx` |
| **Secondary action** | A smaller movement goes with the main one. The `+` glyph turns a quarter as the menu opens; a shock ring spreads from the stamp as it lands; when a saved place lands in a tab, that tab icon hops and the counts on the passport pop. | `glyphBox` in `PillBar.tsx`; `StampHost`; `bumpTab` in `lib/chrome.ts`; `Slot` in `PillBar.tsx` |
| **Staggering** | Lists arrive one row after another, 40ms apart, capped at 8 so the last row is never more than about 320ms late. Rows beyond the first screen skip the delay so scrolling never waits. | `useStagger`, `Stagger` in `motion.tsx`; Explore, Trips, You, Feed, the menu rows |
| **Origin awareness** | Things start from and return to where they came from. Cards expand into previews and collapse back, the `+` grows into its menu, the flight leaves the exact button you pressed and arrives at the tab that now holds the place, the drawer opens from the menu button. | `ExpandPanel`, `FlightHost`, `useExpandFrom` |
| **Interruptible motion** | Any animation can be grabbed or reversed mid-flight and carries on from where it is. Every spring and timing re-targets from its current value (never restarts), and every drag begins with `cancelAnimation`. Tap the `+` while it is still opening and it turns round. | `onBegin` in `SnapSheet`, `RubberSheet`, `ExpandPanel`, `SwipeBack`, `Drawer`; the `menuOpen` effect |
| **Rubber banding** | Unchanged: sheets, the pager, the hero and the previews resist past their edge and spring back. | `rubberBand()` in `motion.tsx` |
| **Solid drawing** | Depth is drawn with one rule. Things that float above the page (the pill, the toast) take their shadow from `elevation()`, which always falls straight down and grows with height; full-screen pages (swipe back, the drawer) cast sideways onto what is behind them. The pushed-aside app also turns away in perspective like a card with thickness. Cards in lists stay flat on purpose. | `elevation` in `theme/index.tsx` (used by the pill and the toast); `PushedApp` in `Drawer.tsx` |
| **Von Restorff** | One loud thing per screen. The `+` is the only vermilion element on the tab screens (the active-tab capsule is a quiet white tint). On the passport only the Visited count is coloured. Each place page has one accent, taken from its own photo. | `capsule` in `PillBar.tsx`; `screens/You.tsx`; `lib/placeTheme.ts` |
| **Peak-end rule** | The peak of the app is marking a place visited: a passport stamp slams onto the screen with a heavy haptic. The end of a save is the dot flying into your passport and the tab hopping. Both play after the state is saved, ignore touches and never delay the next tap. | `StampHost`, `FlightHost` in `Flight.tsx`; `celebrate()` in `MarkButtons.tsx` |

Doherty threshold, Fitts's law, Hick's law and frequency of use are covered in the table above. The new motion respects them: the response to a tap
is instant, and the celebrations are secondary, so the 400ms budget applies to the part the user waits on, not to the flourish.

Honest limits: the springs, haptics and the Android blur are checked only in the web build; on a phone the feel will differ.
Mid-flight reversal of the `+` menu is built to work, but I have not scripted a tap during the 70ms wind-up to prove it.

## Look and feel: why it should not look generated

The first version used a cream background, a coral accent, system type, white cards with soft shadows and an icon
in a coloured circle for every empty state. That is the default look of a generated app. The redesign replaces each of those:

- **Type has a voice.** (Superseded: see "A travelling journal" at the end.) Instrument Serif for titles and place names, DM Sans for reading, DM Mono for the small print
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

## Place page colours (dynamic)
A place page is tinted from its own photo, and nothing about it is maintained by hand. The first time a place's main
photo is needed, the app reads a small copy of it on the device (`lib/pixels.ts` on iOS and Android, `lib/pixels.web.ts`
in the browser), reduces it to 8 colours by median cut and picks four: dominant, accent, deep and light
(`lib/imageColors.ts`). `lib/placeTheme.ts` turns them into a full light or dark palette. The four colours are
remembered per photo (`lib/palettes.ts`, in AsyncStorage), so a place opened again is coloured on its first frame.
A place added to the catalog tomorrow is coloured the same way, with no step to run.

- **Fade, not snap:** the page mounts at once so its photos start loading, stays invisible until its colours are known
  (at most 350 ms), then fades in. A place with no readable photo (or a PNG on iOS/Android) keeps its category colours.
- **Warm start:** opening the place preview, or tapping a place in a post, starts reading the colours before the page opens.
- **Wikimedia:** colours come from a 250 px thumbnail, sent with the app's descriptive User-Agent on iOS and Android. A 429 is retried with a growing delay.


## Planned first, ticked off on the trip

A trip is made in advance and then lived. The rules live in `src/lib/tripStatus.ts` so the screens, the store and the tests agree.

- **Status:** Planning, On the trip, Done. It follows the dates unless set by hand; a trip whose last day has passed says "Ended, not finished" until it is finished, because only the traveller knows it is over.
- **Frequency of use / Fitts:** the round check on each stop is the biggest control on the card, on the thumb's side, and one tap ticks it (48 pt). The icon crossfades with a blur and a ring pulses out with a haptic (pulse to confirm). Ticking a catalog place also puts it in the passport; undoing the tick leaves the passport alone.
- **Von Restorff:** done is green, skipped is greyed and struck through, and only the status card's primary action is loud.
- **Hick:** the status card has three choices and one button; the finish sheet has one toggle and one button; the stop sheet's "How it went" has three chips.
- **Honest record:** skipped stops stay, greyed out, and their price stops counting (a flight or train ticket keeps counting, because it was bought). Stops added once the trip is under way are tagged "Added on the trip" and were never part of the plan.
- **Planned against real:** a done stop keeps its first price as the plan when the real one differs ("Planned £28 · Real £35"); the finish sheet and the trip summary compare the two against the budget.
- **Peak-end:** finishing a trip ends on a summary: done, skipped, added, money planned and spent, photos and ratings.

## Spatial layer

The app is built as layers at different distances from the viewer, not one flat sheet. Everything below follows the principles above.

| Layer | What it does | Principle |
|---|---|---|
| Glass (`src/components/Glass.tsx`) | The tab pill, toast, the place page's action bar and its back button are frosted glass: content shows through, blurred, and the upper edge catches the light. iOS and web blur; Android gets a translucent wash because its blur needs a target view. | Solid drawing (one light source, one shadow rule), von Restorff (the `+` is still the only vermilion glass-free element) |
| Tilt parallax (`src/lib/tilt.ts`, `tiltMath.ts`) | On a phone the motion sensor, on the web the pointer, gives two numbers in -1..1. On a place page the photo is the far layer and the title the near one, and they slide against each other opposite ways. Feed tiles drift their photo inside the frame. The pose slowly follows how you hold the phone, so it measures a tilt, not an angle. Off when the phone is set to reduce motion, and the sensor runs only while such a screen is open. | Secondary action, exaggeration (small and bounded), interruptible (values re-target every frame) |
| Recede (`src/lib/depth.ts`) | While a bottom sheet is open the whole app steps back: a little smaller, lower, rounder and dimmer, as the sheet comes forward. Overlays that grow out of a tapped element (the `+`, a card, the rate button) don't recede the app, because the thing they grow from must stay where the eye last saw it. | Stage the focus, origin awareness, slow in slow out |
| Depth already there | The drawer turns away in perspective, the hero stretches on pull and collapses on scroll, the saved dot flies in an arc. | Arcs, squash and stretch, rubber band |

Limits: this is depth on a phone screen. There is no visionOS target, camera or AR, and Android shows glass as a translucent wash, not a blur.

## Travel feel, and what we took out

A travel app should feel like wayfinding: clear, calm, and built around where you are going next. The look
follows that.

**Type.** One family, Figtree, in five weights, the way airport and transit signage uses one humanist sans
for everything and lets weight and size carry the hierarchy. Titles are extra bold, names are bold, body is
regular. A monospaced face (DM Mono) is kept for things that read like a departure board: times, codes and
coordinates. Labels are sentence case, not spaced capitals.

**Colour.** The app is white and black, nothing else. Light mode is warm paper: the page is an off-white (#F4F2EE) that is easy on the
eye, cards sit on it a shade lighter (#FBFAF7), and nothing is ever pure white or pure black. Text is a soft black (#141414) and the
strong fill (the `+`, primary buttons, a switched-on state) is ink (#171614). Dark mode is the mirror: a soft black page (#121110),
charcoal cards (#1B1A18), off-white text (#F2F0EC) and an off-white fill. The floating pill is soft paper in light mode and lifted
charcoal in dark mode, so the `+` is the only solid ink on the tab screens (Von Restorff). Saved states are told apart by shape,
not by colour: a bookmark, a tick, a heart, and on the map a hollow ring, a solid dot and a solid dot with a tick. Contrast and the
"neutral, warm, never pure" rule are checked in `src/__tests__/palette.test.ts`. There is no gradient behind the pages.

**Place pages are the only colour.** A place page takes its tint and its accent from the colours of its own photo (see "Place page
colours"). The page is the base paper leaned toward the photo's tint, text stays the base ink, and the accent, which fills the round
action buttons and the primary button, follows the photo's main hue pushed until it reads: a lake page is green or blue, a medieval
tavern page is brown, a desert page is red.

**Ideas taken from listing apps, not copied.** Photo cards with the save button floating in the corner and the name and place
underneath on the page (Feed rails). A round arrow button beside a section title in place of a text link. A pill with a soft shadow
for the search at the top of the Feed and for the category chips. Four round quick actions with their names underneath at the top
of a place page (wishlist, visited, rate, favorite), then one line for the rating.

**Structure.** The Feed opens on a "Next up" card for the trip you are on (day, next stop, time, progress),
so the first thing you see is what happens next. Rows lead with the place name, then one muted line. Sections
are separated by whitespace and a hairline, not by boxes.

**Removed from the earlier look**, from the "AI slop" checklist: cream background, Instrument Serif and the
italic headline word, small-caps eyebrows above titles and sections, "·" separators between words, arrows on
buttons and links ("See all", "Open page"), numbered steps, the pulsing green dot (now a sun icon with plain
text), the three-icon tile row on the place page (now one rating line plus Rate and Favorite buttons),
coloured left borders, and cards around every section (sections are flat with a hairline).

**Kept on purpose.** Staggered arrival and mask reveals come from the motion principles above, not from habit.
Route arrows and times in an itinerary (LHE → LHR, 02:15) are information. The passport stamp stays uppercase
because it is a stamp. The `+` is still the one strong accent on the tab screens.

## First run and the map

**First-run screens.** A new traveller sees four short screens, then one that asks what they love, and then the app. It is full screen, the
way most apps greet you: swipe, or tap the arrow. Each intro screen is one large icon, a title and a line of text, with a plain row of
icon and label for the details. There are no filled buttons and no cards. The controls are icons only: a back chevron on the left, dots in
the middle that show how many screens there are and which one you are on, and a forward chevron on the right that becomes a check on the last
screen. Skip is a plain text link on every screen, and nothing has to be answered.
The last screen offers a few kinds of place (beaches, mountains, castles and so on) as icon and label with an underline when picked, and an
underlined search field for dream places. Place tiles have square corners, because the photo is the shape. Tapping one adds it to the
wishlist straight away, so there is nothing to confirm. It can be replayed from the menu ("Take the tour again").
Motion: the pages follow the finger and resist at the ends, the icon and the text slide at different speeds, the dots stretch as the page
changes, each page fades as it leaves, the arrow turns into a check with a blur crossfade, and the check pulses to confirm.

**The map needs location.** The Explore map is not drawn until location is allowed. The first time the tab opens the system asks; until
then the page is one question and one button (Fitts, Hick). If it was refused and the system will not ask again, the button opens Settings.
Once allowed, the map opens on your surroundings: the list is the nearest places, and the radius widens until about fourteen places are
inside so the map is never empty. Zooming out shows more, because the map holds every place and only groups them by zoom. A search or
a filter fits the results instead, and the locate button brings you back.

## Concentric corners

Every rounded corner is part of a circle, and a rounded box inside a padded rounded box shares that circle's centre. So the inner radius is the outer
radius minus the gap between them (`innerRadius(outer, inset)` in `src/theme/index.tsx`), and never below half the outer radius, so a deep inset
does not make the inner corner look square. Used for: the icon or photo box in a card (Trips, You, trip stops, the Next up card, the save-a-place rows),
the bookmark in the corner of a big place card, the close button and action buttons in the place preview and sheets, and the two buttons in the
place page action bar (outer 32, inner 26). `Button`, `IconButton` and `MarkButton` take a `corner` for this. Pills inside pills (the tab bar and its
highlight, the stepper, the segmented control, progress bars) were already concentric, because they are half their height at both levels.
Free-standing circles, such as the floating map buttons, are their own shape and are left round.


## Loading

One loader everywhere: the Gate Shift dot grid (`src/components/DotLoader.tsx`), a 5x5 circle of 21 dots whose opacity follows three overlapping waves. Its maths lives in `src/lib/dotLoader.ts` as a pure function, so it is tested without a screen. Source and licence notes are in `docs/THIRD_PARTY.md`.

- **One clock:** every loader on screen reads the same shared value, so twenty photo tiles loading at once cost one animation, not twenty. It runs only while at least one loader is mounted.
- **Seamless loop:** the clock covers 20 base cycles, the common multiple of the three wave speeds, so the pattern never jumps when it wraps.
- **Where it shows:** a photo that has not arrived (tiles, cards, heroes, in the contour art), the place page while its colours are read (only if that takes longer than 140 ms, so a quick page never flashes it), the full-screen photo viewer, the "From the map" and search placeholders, and any button that is busy (the label stays, the icon turns into the loader and the press is disabled).
- **When it stops:** it leaves when the photo arrives, or when the photo has failed its last retry, so a dead link shows the contour art and not a loader that never ends.
- **Reduce motion:** shows one still frame.
- **Colour:** the surrounding text colour, so it works in light and dark and on a place page's own palette.

## Motion graphics

Small line drawings that move, used where a page used to show a static icon. They are drawn in code (`src/components/graphics/index.tsx`), so they follow light and dark mode and a place page's own colour, and they cost no image files. Four scenes, one idea each:

| Scene | What happens | Where |
|---|---|---|
| `pin` | Contour lines draw, a pin falls onto them, a ring spreads from where it lands | Welcome page |
| `reel` | A reel card draws, a line carries from it to a map, a pin lands there | Save a reel page; empty Feed and empty reels |
| `nearby` | You are the dot, rings spread out, places pop up around you | See what is around you; the location gate; Explore with nothing to show |
| `route` | A plane flies a route and each stop fills in as it is reached | Plan the whole trip page; empty Trips |

Also: the line between the airports on a ticket (`ArcRoute`) draws and a plane flies it once when the trip page opens, and the first second of the app (`LaunchMark`) drops a pin that lands, then opens the screen like an iris from that spot.

How they follow the principles:
- **Staging:** each scene is one number, progress 0 to 1, and every part plays in its own window of it (`seg`), so the thing you know comes first, then the line, then the pin.
- **Slow in, slow out and arcs:** lines draw with an eased curve and the plane follows a curved path, turning to face where it is going.
- **Squash and stretch, follow through, exaggeration:** a pin stretches tall as it falls, lands squashed wide, and rings back to shape (`pinDrop`). Small pins pop with an overshoot.
- **Anticipation and secondary action:** a card or contour draws before the line leaves it; the ring that spreads when a pin lands is secondary to the landing.
- **Timing and Doherty:** scenes take 1.5 to 2.2 s, never delay content (the text is already on screen), and the launch lasts about 1.1 s and never blocks a tap.
- **Interruptible:** a scene plays when its page becomes the current one and runs back in 180 ms when it is not, as one re-targeted timing, so swiping away mid-drawing carries on from where it is.
- **Reveal with a mask and origin awareness:** the launch opens as a growing circle from the pin's own spot, so the eye never loses it.
- **Peak-end:** the first screen and the empty states are what people remember, so that is where the motion goes. Nothing loops.
- **Reduce motion:** every scene shows its finished drawing and the launch is skipped.
- **Maths:** `src/lib/graphicsMath.ts` holds the pure functions (windows, easings, curve length and heading, the pin drop). They are tested in `graphicsMath.test.ts`.

## A travelling journal

The app is a traveller's notebook, not a dashboard. The structure is the clean one (photo cards, a real map, itinerary cards with a
time column, solid buttons with soft shadows) and the journal lives in the type, the lines and the motion. This section replaces the
earlier type and palette notes where they disagree.

**Type.** Three faces, all open-licence and loaded in `app/_layout.tsx`: Fraunces for titles and place names (`fonts.extra`,
`fonts.bold`, italic), Patrick Hand for everything you read (`fonts.regular`), and Caveat for small handwritten notes (`variant="note"`,
the `Note` component). Patrick Hand runs small, so the type scale is about 20% larger than it was.

**Paper.** Warm paper (`#F3EEE3`), ink (`#1B1916`) and a quiet dot grid (`PaperGrid`, drawn by `Screen`). Dark mode is "night paper":
the same ink turned cream on a deep warm brown. Per-place colour from the photo is unchanged.

**Hand-drawn lines.** Icons come from `src/data/iconGlyphs.json` and are drawn twice with a repeatable wobble (`wobblePath`), one bold
pass and one faint pass a hair off, so they look pen-drawn. Rules, connectors and doodles (`DashedRule`, `DottedLine`, `DoodleArrow`)
are dashed or dotted. Nothing is outlined or hatched, and buttons stay solid.

**Page turns.** Pushed screens (a place, a trip, a legal page) arrive as a leaf hinged on its left edge (`SwipeBack`, `lib/pageTurn.ts`):
it stands up, turns flat and carries a shade and a paper edge. Going back, by button, edge swipe or hardware key, turns it back.
Tab swipes are not page turns, because they happen far too often (frequency of use). A turn is about 380 ms, can be grabbed and
released mid-way (interruptible), and holds back until the next page's colours are ready so the old page never flashes blank.
Reduce motion cuts instead. A short paper sound (`assets/sounds/page-turn.wav`, synthesised by `scripts/make-page-sound.mjs`, no
third-party samples) plays with each turn. **Settings, in the drawer, has a "Page-turn sound" switch**, on by default, and it follows
the phone's silent switch.

**Stop motion.** Motion graphics change at 10 frames a second (`STOP_FPS`, shot on twos) and the whole drawing trembles a hair between
frames, like redrawn ink. The clock underneath stays smooth, so interrupted scenes continue from where they are. Stills and finished
drawings do not shimmer. Reduce motion shows the finished drawing.

**Stamps.** Every country has a stamp (`CountryStamp`, `lib/stampStyle.ts`): its code, name and, once visited, the date. The shape (round,
oval, squared, hexagonal) and tilt depend only on the country, so a country always stamps the same way. On a place page it sits at the top
of the photo: a faint dashed outline marked "not yet" until you have been there, then inked. Marking a place visited slams the large
stamp onto the screen, and the small one follows it onto the page, squashing wide on impact and springing back. There is no passport screen for now.

## Polish pass: the "looks AI made" checklist and small interactions

Two lists were checked against the app one item at a time. What changed, and where it lives:

- **Left-aligned text:** the location gate and empty states read from the left. The first-run pages stay centred on purpose.
- **One icon set:** all 142 icon names the app uses are drawn by hand (`Icon.tsx`); the stock set is only a fallback and nothing reaches it.
- **One-line titles, names wrap:** `displayName()` (`lib/names.ts`) drops a name's tail when it only repeats the place's own city, district or country. Titles are at most two lines and lists wrap to two lines instead of cutting with "...". The full name stays in search and shared text.
- **Short labels:** buttons, hints and empty states are one short line ("Back up", "Restore", "Open in Maps").
- **Equal spacing:** gaps and padding are on the 4, 8, 12, 16, 24, 32 scale (`space`); stray 2, 3, 5, 6, 10 and 14 were moved onto it.
- **Fewer lines:** no hairline under list rows, around the stats or around empty states. Dashed rules remain only between sections of a page.
- **No gradients:** the glass edge is one flat line, and the place hero has a flat scrim, not a fade. No wash under the hero.
- **Same crop:** every photo tile is 4:5 (`TILE_RATIO`) and every thumbnail is a square.
- **Status bar:** white over a place's photo hero, otherwise it follows the theme.
- **Grouped settings:** the drawer has three groups: Look and feel, Your data, Help and about.
- **Human dates:** `fmtDay` writes "Sat 5 Sep" (year only if not this year), `humanDay` says Today, Tomorrow or Yesterday, and `tripRange` folds a range to "5 to 7 Sep, 3 days".
- **Pressed states:** the tab slots, the `+` and its menu rows dim and sink while pressed; everything else already used `Tap`.
- **Real app icon:** drawn by `scripts/make-icon.py` (a pin on contour rings, no letters, so a rename does not touch it). Adaptive, themed (monochrome), splash and favicon versions.

Small interactions, all in `components/micro.tsx` unless noted:

| Interaction | What it does |
|---|---|
| **Letter roll** (`RollNumber`) | Digits roll like an odometer when a count changes (place counts, stats, the drawer). They do not roll when first shown. |
| **Viewfinder** | Saving a place frames its tile with four corner brackets that snap in like a camera focusing. |
| **To Sent** | The Post button turns to "Sent" with a tick before the sheet closes. The post is saved first, and the button cannot post twice. |
| **Colour select** (`Chip`) | A chip floods with colour as a wipe from the left, the label turning light behind its edge. |
| **Square fill** (`TickButton`) | The stop check is a square box that fills from its centre with overshoot, then the tick crossfades in. Corners are concentric. |
| **Arrow relay** | On a section's round arrow, the arrow slides out and a fresh one slides in. |
| **Wide ticket** | A flight or train ticket is narrow at rest (route, legs, price) and opens to its legs and layovers on tap. |
| **Pen underline** | The chosen option in a segmented control is underlined with a pen stroke that draws in and pulls back. |

Left out on purpose: cursor tricks that only make sense with a mouse (drag cursor, cursor ring), one card style across the app, and the keyboard check on a real phone.


## Simpler structure (three tabs)

The app was cluttered: four tabs, a push-over drawer, a preview panel in front of every place, and long pages of cards that were empty for most people. What changed, with nothing deleted:

- **Three tabs, Home, Map, Trips.** "You" is part of Home (the three numbers and the Wishlist / Visited / Reels list). Settings is a page of its own behind the gear on Home, so the push-over drawer and its pull gesture are gone.
- **Home** is: search, the next trip, your places, reels waiting for a place, then one "Ideas for you" section with a chip each (best this month, near you, countries, what you love, from travellers). A chip with nothing behind it is not shown.
- **A card opens its place page directly.** The preview panel in between is removed.
- **Empty blocks are hidden.** "No ratings yet", "No votes yet" and "No posts yet" are gone; where the traveller can add something there is one quiet line ("Know the best time to go? Add it").
- **Place page:** "Set the exact pin" lives in the ... menu, and credits are at the very bottom.
- **Trip page:** the days and stops come first. Status, flights, budget, split and notes follow them. Share, rename, finish or reopen, recap and delete live in one menu; delete asks twice.
- **First launch** is one screen (what you love, with Skip). The four-page tour is under Settings, "Take the tour again".
- **Trips are easy to start and to write down afterwards.** A new trip starts with dates later and planning. "Log a trip you already took" takes a typed date (day/month/year) and saves the trip as done, so what you add to it starts as done with its real price.
- **The map works without location.** "Search a city or place" opens the map there; "Back to my location" returns.
- **Recap card** after finishing a trip: name, dates, flags, photos, the route you did, days, things done, and what it cost. Skipped stops never appear on it.
