# Release checklist

What is ready in the repo, and what only you can supply.

## Ready in the repo
- `eas.json` with `development`, `preview` and `production` profiles (`appVersionSource: remote`, `autoIncrement` for production).
- `app.config.js` adds the Android Google Maps key from the `GOOGLE_MAPS_API_KEY` environment variable at build time.
- Bundle id and package name `app.offto.mobile`, version `1.0.0`, location and photo permission texts.
- Privacy policy and store listing drafts in this folder.
- Unit tests (`npm test`), typecheck and lint.

## Needs you
1. **Developer accounts:** Apple Developer Program (paid, yearly) and Google Play Console (one-time fee).
2. **Expo account and project link:** run `npx eas-cli@latest login`, then `npx eas-cli@latest init`. That writes the project id into the app config.
3. **Android map key:** create a *Maps SDK for Android* key in Google Cloud, restrict it to the package `app.offto.mobile` and your signing certificate, then store it for builds, for example `npx eas-cli@latest env:create` with the name `GOOGLE_MAPS_API_KEY`. Without it the map is blank in a store build on Android.
4. **Confirm the bundle id** `app.offto.mobile` is the one you want. It cannot be changed after you publish.
5. **Icon and splash:** the current files are placeholders. The Android adaptive icon background is still the template's pale blue (`#E6F4FE`). Supply your real artwork.
6. **Privacy policy URL:** fill in `privacy-policy.md`, host it publicly, and paste the link into both stores.
7. **Store screenshots from a real device** in each store's required sizes, and the age rating and content questionnaires.
8. **Photo rights:** most place photos are openly licensed from Wikimedia and credited in the app. The photos you supplied are your responsibility. Three need a decision before release: the Playerbox corridor photo has a visible Klook logo, the Katla Ice Cave third photo has a photographer's signature, and the third Billy's grave photo looks like a Street View capture.
9. **Test on real phones.** Nothing native has been run yet: the map, haptics, share sheet, file picker, photo picker, Android backup and the Android blur are untested. Build with `npx eas-cli@latest build --profile development --platform android` (or `ios`) and try the main flows first.

## Then
```bash
npx eas-cli@latest build --profile production --platform all
npx eas-cli@latest submit --platform ios      # needs your App Store Connect details
npx eas-cli@latest submit --platform android  # needs a Play service-account key
```
