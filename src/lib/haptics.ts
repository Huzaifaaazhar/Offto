import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

const on = Platform.OS !== 'web';

/** Light tap for presses. Fire-and-forget; never blocks the UI. */
export const tick = () => {
  if (on) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
};

/** Success confirmation, paired with a visual pulse. */
export const success = () => {
  if (on) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
};

/** A heavy single thud, for the moment something lands with weight (the Visited stamp). */
export const thud = () => {
  if (on) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
};
