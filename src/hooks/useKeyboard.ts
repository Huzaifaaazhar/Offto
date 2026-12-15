import { useEffect } from 'react';
import { Keyboard, Platform } from 'react-native';
import { useSharedValue, withTiming } from 'react-native-reanimated';

/** Keyboard height as a shared value, so bars that dock above it can follow it without re-rendering. */
export function useKeyboardHeight() {
  const h = useSharedValue(0);
  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', (e) => {
      h.value = withTiming(e.endCoordinates.height, { duration: Platform.OS === 'ios' ? (e.duration ?? 250) : 180 });
    });
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => {
      h.value = withTiming(0, { duration: 180 });
    });
    return () => { show.remove(); hide.remove(); };
  }, [h]);
  return h;
}
