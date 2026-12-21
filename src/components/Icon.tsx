import React from 'react';
import { type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle, Mask, Path, Rect } from 'react-native-svg';
import glyphs from '@/data/iconGlyphs.json';
import { wobblePath } from '@/lib/inkPath';

/** The names the app uses are the Ionicons names it grew up with; each is drawn here by hand when there is a drawing for it. */
export type IconName = React.ComponentProps<typeof Ionicons>['name'];

const G = glyphs as Record<string, string>;

/** Ionicons name -> hand-drawn glyph. A name missing here falls back to the stock icon rather than showing nothing. */
const ALIAS: Record<string, string> = {
  add: 'plus', 'add-circle-outline': 'plusCircle', airplane: 'plane', 'airplane-outline': 'plane', 'alert-circle-outline': 'alert',
  'arrow-down': 'arrowDown', 'arrow-forward': 'arrow', 'arrow-up': 'arrowUp', at: 'at', 'basket-outline': 'basket',
  'bed-outline': 'bed', 'beer-outline': 'beer', 'bicycle-outline': 'bike', 'boat-outline': 'boat', body: 'person',
  'book-outline': 'book', bookmark: 'bookmark', 'bookmark-outline': 'bookmark', bulb: 'bulb', 'bulb-outline': 'bulb',
  bus: 'bus', 'bus-outline': 'bus', business: 'building', 'business-outline': 'building', cafe: 'cafe', 'cafe-outline': 'cafe',
  calendar: 'cal', 'calendar-clear-outline': 'cal', 'calendar-outline': 'cal', 'call-outline': 'phone', 'camera-outline': 'camera',
  'car-outline': 'car', 'car-sport-outline': 'car', 'cash-outline': 'cash', 'chatbubble-ellipses-outline': 'chat',
  checkbox: 'checkbox', checkmark: 'check', 'checkmark-circle': 'checkCircle', 'checkmark-circle-outline': 'checkCircle',
  'checkmark-done': 'checkDone', 'chevron-back': 'chevL', 'chevron-down': 'chevD', 'chevron-forward': 'chevR', 'chevron-up': 'chevU',
  close: 'x', 'close-circle': 'xCircle', 'cloud-download-outline': 'cloudDown', 'cloud-upload-outline': 'cloudUp',
  'color-fill-outline': 'drop', 'color-palette-outline': 'palette', 'compass-outline': 'compass', 'create-outline': 'pencil',
  'document-text-outline': 'doc', 'download-outline': 'download', 'earth-outline': 'globe', 'ellipse-outline': 'ring',
  'ellipsis-horizontal': 'dots', 'eye-outline': 'eye', 'film-outline': 'film', 'flag-outline': 'flag', 'flame-outline': 'flame',
  'flash-outline': 'bolt', 'flower-outline': 'flower', 'git-compare-outline': 'compare', 'git-merge-outline': 'merge',
  'globe-outline': 'globe', 'happy-outline': 'happy', heart: 'heart', 'heart-outline': 'heart', home: 'home', 'home-outline': 'home',
  'hourglass-outline': 'hourglass', 'image-outline': 'image', images: 'image', 'information-circle-outline': 'info',
  key: 'key', 'key-outline': 'key', leaf: 'leaf', 'leaf-outline': 'leaf', library: 'library', 'library-outline': 'library',
  link: 'link', locate: 'locate', location: 'pin', 'location-outline': 'pin', 'logo-instagram': 'insta', 'logo-tiktok': 'tiktok',
  'logo-youtube': 'youtube', 'map-outline': 'map', 'moon-outline': 'moon', move: 'move', navigate: 'navigate',
  'navigate-outline': 'navigate', open: 'open', 'open-outline': 'open', 'options-outline': 'sliders', 'paper-plane': 'plane2',
  people: 'people', 'people-outline': 'people', person: 'person', 'person-outline': 'person', 'person-circle-outline': 'personCircle',
  pin: 'pin', 'pin-outline': 'pin', 'prism-outline': 'prism', 'receipt-outline': 'receipt', remove: 'minus',
  'remove-circle-outline': 'minusCircle', restaurant: 'fork', 'restaurant-outline': 'fork', 'ribbon-outline': 'ribbon',
  'rocket-outline': 'rocket', save: 'save', search: 'search', 'search-outline': 'search', settings: 'sliders',
  'shield-checkmark-outline': 'shieldCheck', 'shield-outline': 'shield', 'snow-outline': 'snow', square: 'square',
  star: 'star', 'star-outline': 'star', stop: 'stop', 'storefront-outline': 'store', 'subway-outline': 'train', sunny: 'sun',
  'sunny-outline': 'sun', 'swap-horizontal': 'swap', 'thermometer-outline': 'thermo', time: 'clock', 'time-outline': 'clock',
  'trail-sign-outline': 'trail', train: 'train', 'train-outline': 'train', 'trash-outline': 'trash', 'triangle-outline': 'triangle',
  walk: 'walk', 'walk-outline': 'walk', 'wallet-outline': 'wallet', warning: 'warning', water: 'drop', 'water-outline': 'drop',
};

/** The solid versions: the same drawing, filled in with the ink. */
const FILLED = new Set(['bookmark', 'heart', 'star', 'location', 'pin']);
/** A filled disc with the mark cut out of it. */
const DISC: Record<string, string> = {
  'checkmark-circle': 'M8 12.2 L11 15 L16.2 9',
  'close-circle': 'M9 9 L15 15 M15 9 L9 15',
};

const cache = new Map<string, { a: string; b: string }>();
function seedOf(key: string) {
  let h = 7;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0;
  return h;
}
/** Every glyph is drawn twice, a bold pass and a faint second pass a hair off, the way a pen goes over a line. */
function inked(key: string) {
  let v = cache.get(key);
  if (!v) {
    const d = G[key];
    v = { a: wobblePath(d, seedOf(key), 0.3), b: wobblePath(d, seedOf(key) + 97, 0.3) };
    cache.set(key, v);
  }
  return v;
}

export function hasInk(name: string) {
  return name in DISC || (ALIAS[name] !== undefined && G[ALIAS[name]] !== undefined);
}

export function Icon({ name, size = 24, color = '#000', style, weight }: {
  name: IconName; size?: number; color?: string; style?: StyleProp<ViewStyle>; weight?: number;
}) {
  const n = name as string;
  const w = weight ?? (size <= 18 ? 2.5 : size >= 30 ? 2 : 2.2);
  if (n in DISC) {
    const cut = DISC[n];
    const id = `cut-${n}`;
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" style={style}>
        <Mask id={id}>
          <Rect width={24} height={24} fill="#fff" />
          <Path d={wobblePath(cut, seedOf(n), 0.25)} stroke="#000" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </Mask>
        <Circle cx={12} cy={12} r={8.6} fill={color} mask={`url(#${id})`} />
      </Svg>
    );
  }
  const key = ALIAS[n];
  if (!key || !G[key]) return <Ionicons name={name} size={size} color={color} style={style as never} />;
  const { a, b } = inked(key);
  const filled = FILLED.has(n);
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
      <Path d={a} stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" fill={filled ? color : 'none'} fillRule="evenodd" />
      <Path d={b} stroke={color} strokeWidth={w * 0.55} strokeLinecap="round" strokeLinejoin="round" opacity={0.45} transform="translate(0.3 0.25) rotate(0.5 12 12)" fill="none" />
    </Svg>
  );
}
