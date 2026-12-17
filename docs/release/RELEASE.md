# Release checklist

What is ready in the repo, and what only you can supply.

## Ready in the repo
- `eas.json` with `development`, `preview` and `production` profiles (`appVersionSource: remote`, `autoIncrement` for production).
- `app.config.js` adds the Android Google Maps key from the `GOOGLE_MAPS_API_KEY` environment variable at build time.
- Bundle id and package name `app.offto.mobile`, version `1.0.0`, location and photo permission texts.
- In-app **Privacy policy** and **Terms and conditions** (menu, top left, under "About"), with a version and date, written from `src/legal/*.json`. The same text is generated as web pages (`public/privacy.html`, `public/terms.html`) for the stores' URL fields. Drafts of both, a store listing and the store privacy answers are in this folder.
- Unit tests (`npm test`), typecheck and lint.

## Developer accounts: what to open, and where each detail goes
Nothing below can be created for you; each needs your identity, payment or sign-in.

| Account | Cost and notes | What you get, and where it goes |
|---|---|---|
| **Apple Developer Program** (developer.apple.com/programs) | Paid yearly. Individual, or organisation (an organisation needs a D-U-N-S number). Needs an Apple ID with two-factor sign-in. Approval can take days. | Your **Team ID** and an **App Store Connect** app record. The app's numeric id is the `ascAppId` in the `eas.json` submit block below. |
| **Google Play Console** (play.google.com/console) | One-time fee. Identity verification first. New personal accounts must run a closed test with a minimum number of testers for a set period before they can publish to production (check Play's current requirement). | A **service-account key** (JSON) with access to the Play Console API. Its path is `serviceAccountKeyPath` below. Never commit it. |
| **Expo account** (expo.dev) | Free tier is enough to start. | Run `npx eas-cli@latest login` and then `npx eas-cli@latest init`; that writes the project id into the app config. |

When you have them, the submit block in `eas.json` looks like this (your values, not mine):
```json
"submit": { "production": {
  "ios": { "appleTeamId": "YOURTEAMID", "ascAppId": "1234567890" },
  "android": { "serviceAccountKeyPath": "./play-service-account.json", "track": "internal" }
} }
```
Add `play-service-account.json` to `.gitignore` first. EAS can also create and store the iOS certificates and the Android upload key for you the first time you build.

**Identifiers that cannot change after you publish:** the iOS bundle id and the Android package, both `app.offto.mobile` in `app.json`. Confirm them before the first store upload.

## Versions
- **App version** (`version` in `app.json`, now `1.0.0`): what people see in the stores and in the menu ("Offto 1.0.0"). Raise it for each public release.
- **Build number:** EAS raises it by itself (`appVersionSource: remote` and `autoIncrement` for production). You do not edit it.
- **Policy and terms version** (`version` and `updated` in `src/config/legal.json`, now `1.0`, 17 December 2026): shown at the top of both documents and in the menu. Raise it and set the date whenever you change `src/legal/privacy.json` or `terms.json`, then run `node scripts/build-legal.mjs`.

## Publisher details and the hosted privacy policy
1. Fill in `src/config/legal.json`: `publisherName`, `contactEmail`, and `governingLaw` (for example "the laws of Pakistan"). Anything left empty is left out of the documents, so there are no blanks to fill in.
2. Run `node scripts/build-legal.mjs`. It rewrites `public/privacy.html`, `public/terms.html` and the two drafts in this folder.
3. Host them. `npx expo export --platform web` copies `public/` next to the web build, so deploying that folder to any static host (Vercel, Netlify, GitHub Pages) gives you `https://your-site/privacy.html` and `https://your-site/terms.html`.
4. Put `https://your-site/privacy.html` in **App Store Connect** (App Privacy, Privacy Policy URL) and **Play Console** (App content, Privacy policy). Both stores require a public URL. Set `hostedBaseUrl` in `legal.json` to your site for your own reference.
5. Answer the stores' privacy questionnaires from `store-privacy-answers.md`, and check them against the current forms.
6. Have someone qualified review the policy and terms. They describe what the app does today and are a plain-language draft, not legal advice. A test (`src/__tests__/legal.test.ts`) fails if the app starts contacting a web service the policy does not name, so the policy and the code stay in step.

## Needs you
1. **Developer accounts:** see the table above.
2. **Expo account and project link:** run `npx eas-cli@latest login`, then `npx eas-cli@latest init`. That writes the project id into the app config.
3. **Android map key:** create a *Maps SDK for Android* key in Google Cloud, restrict it to the package `app.offto.mobile` and your signing certificate, then store it for builds, for example `npx eas-cli@latest env:create` with the name `GOOGLE_MAPS_API_KEY`. Without it the map is blank in a store build on Android.
4. **Confirm the bundle id** `app.offto.mobile` is the one you want. It cannot be changed after you publish.
5. **Icon and splash:** the current files are placeholders. The Android adaptive icon background is still the template's pale blue (`#E6F4FE`). Supply your real artwork.
6. **Privacy policy URL:** see "Publisher details and the hosted privacy policy" above.
7. **Store screenshots from a real device** in each store's required sizes, and the age rating and content questionnaires.
8. **Photo rights:** most place photos are openly licensed from Wikimedia and credited in the app. The photos you supplied are your responsibility. Three need a decision before release: the Playerbox corridor photo has a visible Klook logo, the Katla Ice Cave third photo has a photographer's signature, and the third Billy's grave photo looks like a Street View capture.
9. **Test on real phones.** Nothing native has been run yet: the map, haptics, share sheet, file picker, photo picker, Android backup and the Android blur are untested. Build with `npx eas-cli@latest build --profile development --platform android` (or `ios`) and try the main flows first.

## Then
```bash
npx eas-cli@latest build --profile production --platform all
npx eas-cli@latest submit --platform ios      # needs your App Store Connect details
npx eas-cli@latest submit --platform android  # needs a Play service-account key
```
