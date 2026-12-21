import React, { useEffect, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, Mask, Path, Rect } from 'react-native-svg';
import { useTheme } from '@/theme';
import { outCubic, pinDrop, seg } from '@/lib/graphicsMath';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedEllipse = Animated.createAnimatedComponent(Ellipse);

/** True once the launch moment has played in this run of the app, so it never replays when a screen remounts. */
let played = false;

const PIN_PATH = 'M14 1 C6.8 1 1.5 6.4 1.5 13.2 C1.5 22.5 14 36.5 14 36.5 C14 36.5 26.5 22.5 26.5 13.2 C26.5 6.4 21.2 1 14 1 Z';
const TOTAL_MS = 1150;

/** True while the launch moment has not started yet, so a screen under it can hold its own animation until the iris has opened. */
export const launchPending = () => !played;

/** How long after the app starts the screen underneath is fully uncovered. */
export const LAUNCH_CLEAR_MS = TOTAL_MS + 150;

/**
 * The first second of the app. A pin falls onto the page and lands (squash and stretch), a ring spreads from where it landed, and then the
 * page opens like an iris from that same spot, so the screen behind is uncovered by a growing circle instead of fading in (reveal with
 * a mask, and the eye never loses the pin: it is the point the whole screen opens from). It never blocks a tap: the app underneath is
 * already running, and the overlay ignores touches the whole time. Reduce motion skips it.
 */
export function LaunchMark() {
  const { c } = useTheme();
  const win = useWindowDimensions();
  const reduce = useReducedMotion();
  const [alive, setAlive] = useState(!played);
  const p = useSharedValue(0);

  useEffect(() => {
    if (played) return;
    played = true;
    if (reduce) { setAlive(false); return; }
    p.value = withTiming(1, { duration: TOTAL_MS, easing: Easing.linear });
    const t = setTimeout(() => setAlive(false), TOTAL_MS + 60);
    return () => clearTimeout(t);
  }, [reduce, p]);

  const cx = win.width / 2;
  const cy = win.height * 0.46;
  const reach = Math.hypot(win.width, win.height);

  // The hole in the cover. It stays closed while the pin lands, then opens from the pin's own spot.
  const hole = useAnimatedProps(() => {
    const t = seg(p.value, 0.58, 1);
    const e = t * t * (3 - 2 * t);
    return { r: 2 + (reach - 2) * e * e };
  });
  const pin = useAnimatedStyle(() => {
    const t = seg(p.value, 0.04, 0.5);
    const d = pinDrop(t, 150);
    // The pin leaves with the opening: it shrinks away into the hole.
    const out = 1 - outCubic(seg(p.value, 0.62, 0.8));
    return { opacity: t > 0 ? out : 0, transform: [{ translateY: d.y }, { scaleX: d.sx * out }, { scaleY: d.sy * out }] };
  });
  const ring = useAnimatedProps(() => {
    const t = outCubic(seg(p.value, 0.46, 0.7));
    return { rx: 8 + 60 * t, ry: 3 + 22 * t, strokeOpacity: t <= 0 ? 0 : 0.5 * (1 - t) };
  });

  if (!alive) return null;
  const pw = 40;
  const ph = (pw * 38) / 28;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { zIndex: 200 }]}>
      <Svg width={win.width} height={win.height} style={StyleSheet.absoluteFill}>
        <Defs>
          <Mask id="launch-iris" x={0} y={0} width={win.width} height={win.height}>
            <Rect x={0} y={0} width={win.width} height={win.height} fill="white" />
            <AnimatedCircle cx={cx} cy={cy} fill="black" animatedProps={hole} />
          </Mask>
        </Defs>
        <Rect x={0} y={0} width={win.width} height={win.height} fill={c.bg} mask="url(#launch-iris)" />
        <AnimatedEllipse cx={cx} cy={cy} fill="none" stroke={c.text} strokeWidth={2} animatedProps={ring} />
      </Svg>
      <Animated.View style={[{ position: 'absolute', left: cx - pw / 2, top: cy - ph, width: pw, height: ph, transformOrigin: '50% 100%' } as any, pin]}>
        <Svg width={pw} height={ph} viewBox="0 0 28 38">
          <Path d={PIN_PATH} fill={c.accentInk} />
          <Circle cx={14} cy={13.5} r={5} fill={c.bg} />
        </Svg>
      </Animated.View>
    </View>
  );
}
