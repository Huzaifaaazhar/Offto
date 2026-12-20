// The store persists to AsyncStorage; tests use its in-memory mock.
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
// The loader animates on the UI thread through Reanimated's native layer, which does not exist under Jest.
// Tests that pull it in through PlaceArt or the UI kit get an empty stand-in; the maths is tested in dotLoader.test.ts.
jest.mock('@/components/DotLoader', () => ({ DotLoader: () => null }));
