import { thumbUri } from '@/components/PlaceArt';

jest.mock('@/theme', () => ({ useTheme: () => ({ mode: 'light' }) }));
jest.mock('react-native-svg', () => ({ __esModule: true, default: () => null, Circle: () => null, Path: () => null }));
jest.mock('expo-image', () => ({ Image: () => null }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@/data/localPhotos', () => ({ photoSource: (u: string) => ({ uri: u }) }));


const U = 'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4a/Salar_Uyuni_au01.jpg/960px-Salar_Uyuni_au01.jpg?utm_source=x';
describe('list thumbnails', () => {
  it('asks for a 330 px copy for small tiles only', () => {
    expect(thumbUri(U, 76)).toContain('/330px-Salar_Uyuni_au01.jpg');
    expect(thumbUri(U, 52)).toContain('/330px-');
    expect(thumbUri(U, 360)).toBe(U);
    expect(thumbUri(U, undefined)).toBe(U);
  });
  it('leaves originals and local photos alone', () => {
    const orig = 'https://upload.wikimedia.org/wikipedia/commons/4/4a/Foo.jpg';
    expect(thumbUri(orig, 48)).toBe(orig);
    expect(thumbUri('local:abc:0', 48)).toBe('local:abc:0');
  });
});
