import { Platform } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';

/**
 * Android draws its native map with Google Maps, which needs a Maps SDK key baked into the build. A build without
 * one throws the first time a map view is created, so the app would close on opening Explore. Such builds use the
 * plain pin canvas instead (the one the web preview uses). iOS uses Apple Maps and needs no key, and Expo Go on
 * Android brings its own key.
 */
export function nativeMapAvailable(opts: { os: string; expoGo: boolean; hasKey: boolean }): boolean {
  return opts.os !== 'android' || opts.expoGo || opts.hasKey;
}

export const HAS_NATIVE_MAP = nativeMapAvailable({
  os: Platform.OS,
  expoGo: Constants.executionEnvironment === ExecutionEnvironment.StoreClient,
  hasKey: Constants.expoConfig?.extra?.hasMapsKey === true,
});
