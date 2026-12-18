import { useEffect } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';
import { makeMutable } from 'react-native-reanimated';
import { DeviceMotion } from 'expo-sensors';
import { REST, stepTilt, tiltFromPointer } from './tiltMath';

/**
 * Tilt: where the viewer's head or hand is, as two numbers from -1 to 1 (x: left/right, y: up/down).
 * Layers of a screen slide against each other by these, the way things at different distances do when
 * you move your head: the far photo drifts the opposite way to the near title. 0 is at rest.
 *
 * Native: the phone's motion sensor, measured against a pose that slowly follows how you hold it, so
 * it reads "how far did I tilt" and not "is the phone upright". Web: the pointer position.
 * Off entirely when the person has asked their phone to reduce motion.
 */
export const tiltX = makeMutable(0);
export const tiltY = makeMutable(0);

export { FULL_TILT, REST, stepTilt, tiltFromPointer } from './tiltMath';

let users = 0;
let stop: (() => void) | null = null;

function start(): () => void {
  let dead = false;
  let sub: { remove: () => void } | null = null;
  let state = REST;
  const park = () => { tiltX.value = 0; tiltY.value = 0; };

  AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
    if (dead || reduce) return;
    if (Platform.OS === 'web') {
      const move = (e: PointerEvent) => {
        const t = tiltFromPointer(e.clientX, e.clientY, window.innerWidth, window.innerHeight);
        tiltX.value = t.x; tiltY.value = t.y;
      };
      window.addEventListener('pointermove', move);
      sub = { remove: () => window.removeEventListener('pointermove', move) };
      return;
    }
    DeviceMotion.isAvailableAsync().then((ok) => {
      if (dead || !ok) return;
      DeviceMotion.setUpdateInterval(33);
      sub = DeviceMotion.addListener((m) => {
        if (!m.rotation) return;
        state = stepTilt(state, m.rotation.beta, m.rotation.gamma);
        tiltX.value = state.x; tiltY.value = state.y;
      });
    }).catch(() => {});
  }).catch(() => {});

  return () => { dead = true; sub?.remove(); park(); };
}

/** Screens that use tilt call this. The sensor runs only while at least one of them is on screen. */
export function useTiltSource() {
  useEffect(() => {
    if (users++ === 0) stop = start();
    return () => { if (--users === 0) { stop?.(); stop = null; } };
  }, []);
}
