import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { useUI } from '@/store/ui';
import { drawerP, hLock, tabPos, setPillShrunk } from '@/lib/chrome';
import { rubberBand } from '@/components/motion';

/** Width of the drawer when it is pushed open, as a share of the screen. */
export const DRAWER_FRACTION = 0.78;
const EDGE = 30;

type Page = { key: string; node: React.ReactNode; /** Pages that own sideways drags (the map) only swipe from the screen edge. */ edgeOnly?: boolean };

/**
 * Swipe between tabs. The pages sit side by side and follow your finger one-to-one.
 * - Past the last tab it rubber-bands, so the end of the row is felt.
 * - Past the first tab it pulls the push-over drawer out instead.
 * - Pages mount the first time you reach them and then stay alive, so scroll position and state survive.
 */
export function Pager({ pages }: { pages: Page[] }) {
  const win = useWindowDimensions();
  const W = win.width;
  const tab = useUI((s) => s.tab);
  const setTab = useUI((s) => s.setTab);
  const [mounted, setMounted] = useState<boolean[]>(() => pages.map((_, i) => i === tab));

  const pos = tabPos;
  const start = useSharedValue(0);
  const ignore = useSharedValue(0);
  const dragging = useSharedValue(0);
  const edgeOnly = pages.map((p) => !!p.edgeOnly);
  const last = pages.length - 1;
  const lastTab = useRef(tab);

  // Tab changes from the pill (or anything else) glide the pager there.
  useEffect(() => {
    lastTab.current = tab;
    setMounted((m) => (m[tab] ? m : m.map((v, i) => v || i === tab)));
    if (dragging.value) return;
    pos.value = withSpring(tab, { damping: 28, stiffness: 300, mass: 0.85 });
  }, [tab]); // eslint-disable-line react-hooks/exhaustive-deps

  // Mount the other pages one by one shortly after first paint, so swiping never waits for a screen to build.
  useEffect(() => {
    const timers = pages.map((_, i) => setTimeout(() => setMounted((m) => (m[i] ? m : m.map((v, j) => v || j === i))), 700 + i * 450));
    return () => timers.forEach(clearTimeout);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const pan = usePanGesture({
    activeOffsetX: [-14, 14],
    failOffsetY: [-18, 18],
    onBegin: (e) => {
      'worklet';
      const p = Math.round(pos.value);
      const inEdge = e.absoluteX < EDGE || e.absoluteX > W - EDGE;
      ignore.value = hLock.value || (edgeOnly[p] && !inEdge) ? 1 : 0;
    },
    onActivate: () => {
      'worklet';
      if (ignore.value) return;
      cancelAnimation(pos);
      cancelAnimation(drawerP);
      start.value = pos.value;
      dragging.value = 1;
      setPillShrunk(false);
    },
    onUpdate: (e) => {
      'worklet';
      if (ignore.value) return;
      const raw = start.value - e.translationX / W;
      if (raw < 0) {
        // Pulling right past the first tab drags the drawer out, 1:1 with the finger.
        pos.value = 0;
        drawerP.value = start.value <= 0.001 ? Math.max(0, Math.min(1, e.translationX / (W * DRAWER_FRACTION))) : 0;
      } else if (raw > last) {
        // Past the last tab the row resists like a rubber band.
        pos.value = last + rubberBand((raw - last) * W, W, 0.5) / W;
      } else {
        pos.value = raw;
        drawerP.value = 0;
      }
    },
    onDeactivate: (e) => {
      'worklet';
      if (ignore.value) return;
      dragging.value = 0;
      if (drawerP.value > 0) {
        const open = drawerP.value > 0.4 || e.velocityX > 600;
        drawerP.value = withSpring(open ? 1 : 0, { damping: 26, stiffness: 240, mass: 0.9, velocity: e.velocityX / (W * DRAWER_FRACTION) });
        return;
      }
      const projected = pos.value - (e.velocityX / W) * 0.22;
      const target = Math.max(0, Math.min(last, Math.round(projected)));
      pos.value = withSpring(target, { damping: 28, stiffness: 300, mass: 0.85, velocity: -e.velocityX / W });
      scheduleOnRN(setTab, target);
    },
    onFinalize: () => {
      'worklet';
      dragging.value = 0;
    },
  });

  return (
    <GestureDetector gesture={pan} touchAction="pan-y">
      <View style={StyleSheet.absoluteFill}>
        {pages.map((p, i) => (
          <PageFrame key={p.key} index={i} W={W} pos={pos}>
            {mounted[i] ? p.node : null}
          </PageFrame>
        ))}
      </View>
    </GestureDetector>
  );
}

function PageFrame({ index, W, pos, children }: { index: number; W: number; pos: typeof tabPos; children: React.ReactNode }) {
  const style = useAnimatedStyle(() => {
    const d = index - pos.value;
    const away = Math.min(1, Math.abs(d));
    return {
      opacity: 1 - 0.5 * away,
      transform: [{ translateX: d * W }, { scale: 1 - 0.04 * away }],
    };
  });
  const hidden = useAnimatedStyle(() => ({ display: Math.abs(index - pos.value) >= 1.01 ? 'none' : 'flex' }));
  return <Animated.View style={[StyleSheet.absoluteFill, style, hidden]}>{children}</Animated.View>;
}
