// app.json holds the static config. This adds what has to come from the environment, so no key lives in the repo.
//
// GOOGLE_MAPS_API_KEY: a Google Maps SDK for Android key. Without it the map is blank in a store build on Android
// (Expo Go has its own key). Set it for builds with `eas env:create` or in a local .env file. Not the same key as
// EXPO_PUBLIC_GOOGLE_PLACES_KEY, which is for Places search and is optional.
module.exports = ({ config }) => {
  const mapsKey = process.env.GOOGLE_MAPS_API_KEY;
  return {
    ...config,
    // The app reads this to know whether Android's Google map can be drawn (see src/lib/nativeMaps.ts).
    extra: { ...(config.extra ?? {}), hasMapsKey: Boolean(mapsKey) },
    plugins: [
      ...(config.plugins ?? []),
      // Test builds only (OFFTO_CRASH_SCREEN=1): shows a crash on screen with its details. See plugins/withCrashScreen.js.
      './plugins/withCrashScreen',
      ...(mapsKey ? [['react-native-maps', { androidGoogleMapsApiKey: mapsKey }]] : []),
    ],
  };
};
