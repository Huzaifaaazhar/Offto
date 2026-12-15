import { makeMutable, useAnimatedScrollHandler, useSharedValue, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { ease } from '@/components/motion';

/**
 * Shared "chrome" state. These live outside React so any screen, gesture or the floating pill
 * can read and write them on the UI thread without re-rendering anything.
 */

/** 1 while a finger is on a horizontal carousel: the tab pager and swipe-back stand down. */
export const hLock = makeMutable(0);
/** 0 = pill fully open, 1 = pill shrunk (shrink on scroll). */
export const pillShrink = makeMutable(0);
const shrinkTarget = makeMutable(0);
/** 1 slides the pill off the screen (bottom search focused). */
export const pillHidden = makeMutable(0);
/** 0 = app in front, 1 = app pushed aside to show the drawer. */
export const drawerP = makeMutable(0);
/** Continuous tab position in page units, 0..3. Drives the pill's indicator while you drag. */
export const tabPos = makeMutable(0);

/** One impulse per tab icon, 0 at rest. `bumpTab(i)` makes that icon pop: the secondary action when something lands there. */
export const tabBump = [makeMutable(0), makeMutable(0), makeMutable(0), makeMutable(0)];
export function bumpTab(i: number) {
  tabBump[i].value = withSequence(withTiming(1, { duration: 90, easing: ease }), withSpring(0, { damping: 6, stiffness: 300, mass: 0.7 }));
}

/** Push the app aside to reveal the drawer, or bring it back. */
export function setDrawer(open: boolean) {
  drawerP.value = withSpring(open ? 1 : 0, { damping: 26, stiffness: 240, mass: 0.9 });
}

export function setPillShrunk(on: boolean) {
  'worklet';
  const t = on ? 1 : 0;
  if (shrinkTarget.value === t) return;
  shrinkTarget.value = t;
  pillShrink.value = withTiming(t, { duration: 220, easing: ease });
}

/**
 * Scroll handler for a screen. It records the offset (for collapsing titles and shrinking
 * heroes) and shrinks the pill when you scroll down and brings it back when you scroll up.
 */
export function usePageScroll(): { y: SharedValue<number>; handler: ReturnType<typeof useAnimatedScrollHandler> } {
  const y = useSharedValue(0);
  const last = useSharedValue(0);
  const handler = useAnimatedScrollHandler({
    onScroll: (e) => {
      const cur = e.contentOffset.y;
      y.value = cur;
      const d = cur - last.value;
      if (cur < 40) setPillShrunk(false);
      else if (d > 5) setPillShrunk(true);
      else if (d < -5) setPillShrunk(false);
      last.value = cur;
    },
  });
  return { y, handler };
}

/** Props for a horizontal carousel so a sideways drag scrolls it instead of switching tabs. */
export const carouselLock = {
  onTouchStart: () => { hLock.value = 1; },
  onTouchEnd: () => { hLock.value = 0; },
  onTouchCancel: () => { hLock.value = 0; },
};
