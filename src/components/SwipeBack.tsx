import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { router, useNavigation } from 'expo-router';
import Animated, {
  Easing, cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { useTheme } from '@/theme';
import { hLock } from '@/lib/chrome';
import { playPageTurn } from '@/lib/pageSound';
import { CLOSE_MS, TURN_MS, dragToProgress, shouldCommit, turnAngle, turnEdge, turnShade } from '@/lib/pageTurn';

/** The slice of the navigation object this needs; `beforeRemove` is in the stack's event map but not the core one that `useNavigation` is typed with. */
type Nav = {
  canGoBack: () => boolean;
  dispatch: (action: unknown) => void;
  addListener: (name: 'beforeRemove', cb: (e: { preventDefault: () => void; data: { action: unknown } }) => void) => () => void;
};

/**
 * A page that needs a moment before it looks right (the place page waits for the colours of its photo) can hold the turn:
 * the old page stays in view until the new one is ready, so the leaf that turns down always carries the finished page.
 * It lets go on its own after the cap, so a slow photo never leaves the old page stuck on screen.
 */
const HoldContext = createContext<(hold: boolean) => void>(() => {});
const HOLD_CAP_MS = 450;
export function useTurnHold(hold: boolean) {
  const set = useContext(HoldContext);
  useLayoutEffect(() => { set(hold); return () => set(false); }, [hold, set]);
}

const OPEN_EASE = Easing.bezier(0.2, 0.75, 0.2, 1);
const CLOSE_EASE = Easing.bezier(0.4, 0, 0.7, 0.4);

/**
 * Pages turn. A screen pushed onto the stack is a leaf hinged on its left edge: it lays down onto the page beneath with a
 * paper sound, and going back lifts it again. Drag it from anywhere to turn it back by hand; it follows your finger, and
 * past a third of the width, or a quick flick, it keeps going. Back by button, by swipe and by the phone's own back key all
 * take the same turn, because the turn waits in front of the navigator's "remove this screen" and lets it through at the end.
 * Vertical scrolling and carousels still win when you move that way first. Reduce motion turns it into a plain cut.
 */
export function SwipeBack({ children }: { children: React.ReactNode }) {
  const { c } = useTheme();
  const { width: W } = useWindowDimensions();
  const navigation = useNavigation() as unknown as Nav;
  const reduce = useReducedMotion();
  // 0 = the leaf stands up on its hinge, 1 = it lies flat.
  const p = useSharedValue(0);
  // The leaf is not drawn until its turn begins, so a page that is held back never shows as a sliver on the edge of the old one.
  const shown = useSharedValue(0);
  const ignore = useSharedValue(0);
  const closing = useRef(false);
  const leaving = useRef(false);

  // Arrive: a screen pushed over another one turns down onto it. The first screen of a session (a deep link) just appears.
  const holding = useRef(false);
  const arrived = useRef(false);
  const arrive = () => {
    if (arrived.current) return;
    arrived.current = true;
    shown.value = 1;
    if (reduce || !navigation.canGoBack()) { p.value = 1; return; }
    playPageTurn();
    p.value = withTiming(1, { duration: TURN_MS, easing: OPEN_EASE });
  };
  const arriveRef = useRef(arrive);
  useLayoutEffect(() => { arriveRef.current = arrive; });
  // Stable, so a re-render of this component never looks like a page letting go of its hold.
  const hold = useCallback((h: boolean) => { holding.current = h; if (!h) arriveRef.current(); }, []);
  useEffect(() => {
    if (!holding.current) { arrive(); return; }
    const t = setTimeout(arrive, HOLD_CAP_MS);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Leave: hold the removal back, turn the leaf up, then let the same action through.
  useEffect(() => {
    const finish = (action: unknown) => { leaving.current = true; navigation.dispatch(action); };
    return navigation.addListener('beforeRemove', (e) => {
      if (leaving.current || reduce) return;
      e.preventDefault();
      if (closing.current) return;
      closing.current = true;
      ignore.value = 1;
      playPageTurn();
      const action = e.data.action;
      cancelAnimation(p);
      p.value = withTiming(0, { duration: CLOSE_MS, easing: CLOSE_EASE }, () => { scheduleOnRN(finish, action); });
    });
  }, [navigation, reduce]); // eslint-disable-line react-hooks/exhaustive-deps

  const goBack = () => { if (router.canGoBack()) router.back(); else router.replace('/'); };

  const pan = usePanGesture({
    activeOffsetX: 14,
    failOffsetX: -14,
    failOffsetY: [-16, 16],
    onBegin: () => { 'worklet'; ignore.value = hLock.value || (closing.current ? 1 : 0); cancelAnimation(p); },
    onUpdate: (e) => {
      'worklet';
      if (ignore.value) return;
      p.value = dragToProgress(Math.max(0, e.translationX - 14), W);
    },
    onDeactivate: (e) => {
      'worklet';
      if (ignore.value) return;
      if (shouldCommit(e.translationX - 14, e.velocityX, W)) scheduleOnRN(goBack);
      else p.value = withSpring(1, { damping: 22, stiffness: 260 });
    },
  });

  const leaf = useAnimatedStyle(() => ({
    opacity: shown.value,
    transform: [{ perspective: 1500 }, { rotateY: `${turnAngle(p.value)}deg` }],
    shadowOpacity: turnShade(p.value) * 0.9,
  }));
  const shade = useAnimatedStyle(() => ({ opacity: turnShade(p.value) }));
  const edge = useAnimatedStyle(() => ({ opacity: turnEdge(p.value) }));

  return (
    <HoldContext.Provider value={hold}>
    <View style={{ flex: 1 }}>
      <GestureDetector gesture={pan} touchAction="pan-y">
        <Animated.View
          style={[{ flex: 1, backgroundColor: c.bg, transformOrigin: 'left center', shadowColor: '#2A2318', shadowRadius: 26, shadowOffset: { width: -10, height: 0 } } as never, leaf]}
        >
          {children}
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: '#1E150A' }, shade]} />
          <Animated.View pointerEvents="none" style={[{ position: 'absolute', right: 0, top: 0, bottom: 0, width: 5, backgroundColor: c.border }, edge]} />
        </Animated.View>
      </GestureDetector>
    </View>
    </HoldContext.Provider>
  );
}
