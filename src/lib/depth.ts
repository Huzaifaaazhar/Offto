import { makeMutable } from 'react-native-reanimated';

/** 0 = the app is at rest, 1 = a sheet is open above it and the app has stepped back. */
export const depth = makeMutable(0);

/** How the layer under a sheet recedes: a little smaller, a little lower, a little dimmer. */
export const RECEDE = { scale: 0.04, lift: 10, dim: 0.16, radius: 26 } as const;
