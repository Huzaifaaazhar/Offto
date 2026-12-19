# Store privacy questionnaires: what to answer

> My reading of what the app does today, for you to check against the stores' current forms before you submit. The wording of the forms changes, and you are the one who signs the answers.

## What the app does, in store terms
- **Collects nothing on a server.** There are no accounts and no servers of ours. Trips, wishlist, photos you attach, reviews and pins stay on the phone. Nothing is sent to us.
- **No advertising, no analytics, no crash reporting, no tracking** and no identifiers used across apps.
- **Location:** read only while the app is open, on the phone, for "near me" and exact pins. Not sent to us.
- **Photos:** only photos you pick, copied into the app's own storage.
- **Other organisations receive ordinary web requests** (IP address and the request) when the app loads place photos (Wikimedia), searches beyond the built-in places (OpenStreetMap), fetches reference exchange rates (Frankfurter, only on tap), draws the map (Apple Maps on iPhone, Google Maps on Android), or uses Google Places (only if a key was built in).

## Apple App Store (App Privacy)
- **Data collection:** Apple asks what *you* and your third-party partners collect. The app's own answer is "Data Not Collected". Check whether Apple wants Apple Maps usage listed; the system map is Apple's own service.
- **Tracking:** No.
- **Privacy Policy URL:** the hosted `privacy.html`.
- **Location permission text** (already in the app): "Offto uses your location to show saved places near you."
- **Location is required for the map page.** The Explore map is drawn only after location is allowed, and the first time it opens the app asks. This is a location-based feature, so it fits the stores' rules, but say clearly in the review notes why the map needs it. The rest of the app works without location.

## Google Play (Data safety)
- **Does the app collect or share user data?** Answer for the app's own code: no data is collected by us. The Google Maps SDK on Android is third-party code that Google says collects some data (such as approximate location and diagnostics) to run the map. Read Google's current Data safety guidance for the Maps SDK and declare what it asks you to.
- **Is data encrypted in transit?** Yes: the app uses HTTPS for every request it makes.
- **Can people ask for their data to be deleted?** Nothing is held by us. Users delete everything with "Reset app data" or by uninstalling.
- **Privacy policy:** the hosted `privacy.html`.
- **Permissions declared:** fine and coarse location (foreground only). No background location.

## Age rating
The app has no user accounts, chat, in-app purchases, gambling or mature content. Place photos and descriptions come from Wikipedia and Wikimedia Commons, so complete the content questionnaire with that in mind (user-generated and web content questions in particular).
