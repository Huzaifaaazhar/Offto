import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing, useAnimatedProps, useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withDelay, withTiming, type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';
import { useTheme } from '@/theme';
import {
  STOP_FPS, ellipseLength, inOutCubic, outBack, outCubic, pinDrop, quadAngle, quadLength, quadPoint, seg,
} from '@/lib/graphicsMath';

/**
 * Line-drawn motion graphics. Each scene is one drawing on a 240 x 200 canvas driven by a single number, `progress`, from 0 to 1.
 * Its parts play in windows of that range, so a scene is staged like a short film: the thing you know first (a reel, the map), then the
 * line that joins it to the next, then the pin that lands. Pins drop with squash and stretch, lines draw themselves with slow-in slow-out,
 * and rings pulse once to say "arrived". Nothing loops. A scene plays when it becomes active and runs back quickly when it is not, and
 * because that is a plain re-targeted timing, it can be interrupted at any point and carries on from where it is.
 */

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedEllipse = Animated.createAnimatedComponent(Ellipse);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedRect = Animated.createAnimatedComponent(Rect);

const W = 240;
const H = 200;
const STROKE = 2.5;

export type SceneKind = 'pin' | 'reel' | 'nearby' | 'route';

/**
 * Plays 0 to 1 when `active`, and back to 0 quickly when not. With reduce motion on it simply shows the finished drawing.
 * The value it returns moves in steps, one per frame at STOP_FPS, so everything drawn from it holds still between frames and jumps on the
 * next, like cels under a camera. The clock underneath stays smooth, so a scene that is interrupted still carries on from where it is.
 */
export function useScenePlay(active: boolean, ms = 1400, delay = 0): SharedValue<number> {
  const raw = useSharedValue(0);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (reduce) { raw.value = active ? 1 : 0; return; }
    raw.value = active ? withDelay(delay, withTiming(1, { duration: ms, easing: Easing.linear })) : withTiming(0, { duration: 180, easing: Easing.linear });
  }, [active, reduce, ms, delay, raw]);
  const steps = Math.max(4, Math.round((ms / 1000) * STOP_FPS));
  return useDerivedValue(() => {
    const v = raw.value;
    return v <= 0 || v >= 1 ? v : Math.round(v * steps) / steps;
  });
}

/**
 * The small tremble of redrawn ink: each frame the whole drawing sits a hair off from the one before, as if every cel were traced again by
 * hand. It is still at the start and at the end, so a finished drawing never shimmers.
 */
function useBoil(p: SharedValue<number>, steps: number) {
  return useAnimatedStyle(() => {
    const v = p.value;
    if (v <= 0 || v >= 1) return { transform: [{ translateX: 0 }, { translateY: 0 }, { rotate: '0deg' }] };
    const f = Math.round(v * steps);
    const h = (n: number) => { const s = Math.sin(f * 12.9898 + n * 78.233) * 43758.5453; return s - Math.floor(s) - 0.5; };
    return { transform: [{ translateX: h(1) * 1.6 }, { translateY: h(2) * 1.6 }, { rotate: `${h(3) * 0.9}deg` }] };
  });
}

/** A line that draws itself between two points of progress. `len` is its true length, so the pen moves at an even speed. */
function useDraw(p: SharedValue<number>, a: number, b: number, len: number) {
  return useAnimatedProps(() => {
    const t = outCubic(seg(p.value, a, b));
    return { strokeDashoffset: len * (1 - t), strokeOpacity: t > 0 ? 1 : 0 };
  });
}

function Draw({ p, a, b, len, d, color, width = STROKE }: { p: SharedValue<number>; a: number; b: number; len: number; d: string; color: string; width?: number }) {
  const props = useDraw(p, a, b, len);
  return <AnimatedPath d={d} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={[len, len]} animatedProps={props} />;
}

function DrawEllipse({ p, a, b, cx, cy, rx, ry, rot = 0, color, width = 1.8 }: { p: SharedValue<number>; a: number; b: number; cx: number; cy: number; rx: number; ry: number; rot?: number; color: string; width?: number }) {
  const len = ellipseLength(rx, ry);
  const props = useDraw(p, a, b, len);
  return <AnimatedEllipse cx={cx} cy={cy} rx={rx} ry={ry} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeDasharray={[len, len]} transform={`rotate(${rot} ${cx} ${cy})`} animatedProps={props} />;
}

/** A ring that grows out of a point and fades, once, to say a thing has arrived. */
function Pulse({ p, a, b, cx, cy, rx, ry, color }: { p: SharedValue<number>; a: number; b: number; cx: number; cy: number; rx: number; ry: number; color: string }) {
  const props = useAnimatedProps(() => {
    const t = outCubic(seg(p.value, a, b));
    return { rx: rx * (0.15 + 0.85 * t), ry: ry * (0.15 + 0.85 * t), strokeOpacity: t <= 0 ? 0 : 0.55 * (1 - t) };
  });
  return <AnimatedEllipse cx={cx} cy={cy} fill="none" stroke={color} strokeWidth={2} animatedProps={props} />;
}

const PIN_W = 28;
const PIN_H = 38;
const PIN_PATH = 'M14 1 C6.8 1 1.5 6.4 1.5 13.2 C1.5 22.5 14 36.5 14 36.5 C14 36.5 26.5 22.5 26.5 13.2 C26.5 6.4 21.2 1 14 1 Z';

/** A map pin. Its tip is at (x, y) on the canvas. It falls in, stretches as it speeds up, and lands squashed (squash and stretch). */
function PinMark({ p, a, b, x, y, k, color, hole, scale = 1, height = 70, pop = false }: {
  p: SharedValue<number>; a: number; b: number; x: number; y: number; k: number; color: string; hole: string; scale?: number; height?: number; pop?: boolean;
}) {
  const w = PIN_W * scale * k;
  const h = PIN_H * scale * k;
  const style = useAnimatedStyle(() => {
    const t = seg(p.value, a, b);
    if (pop) {
      // Small pins pop up from their tip with a little overshoot instead of falling.
      const s = t <= 0 ? 0 : outBack(t);
      return { opacity: t > 0 ? 1 : 0, transform: [{ scale: s }] };
    }
    const d = pinDrop(t, height);
    return { opacity: t > 0 ? 1 : 0, transform: [{ translateY: d.y * k }, { scaleX: d.sx }, { scaleY: d.sy }] };
  });
  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: 'absolute', left: (x - (PIN_W * scale) / 2) * k, top: (y - PIN_H * scale) * k, width: w, height: h, transformOrigin: '50% 100%' } as any, style]}
    >
      <Svg width={w} height={h} viewBox={`0 0 ${PIN_W} ${PIN_H}`}>
        <Path d={PIN_PATH} fill={color} />
        <Circle cx={14} cy={13.5} r={5} fill={hole} />
      </Svg>
    </Animated.View>
  );
}

/** A small paper plane that flies along a path, turning to face the way it is going. */
function Plane({ p, k, color, pos }: { p: SharedValue<number>; k: number; color: string; pos: (v: number) => { x: number; y: number; r: number; o: number } }) {
  const style = useAnimatedStyle(() => {
    const s = pos(p.value);
    return { opacity: s.o, transform: [{ translateX: s.x * k }, { translateY: s.y * k }, { rotate: `${s.r}deg` }] };
  });
  const size = 22 * k;
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: -size / 2, top: -size / 2, width: size, height: size }, style]}>
      <Svg width={size} height={size} viewBox="0 0 22 22">
        <Path d="M19.5 11 L3 3.5 L7.5 11 L3 18.5 Z" fill={color} />
      </Svg>
    </Animated.View>
  );
}

/* ------------------------------------------------------------------------------------------------ scenes */

type SceneProps = { progress: SharedValue<number>; size: number };

/** A pin drops onto contour lines and a ring spreads from where it lands. */
export function PinScene({ progress: p, size }: SceneProps) {
  const { c } = useTheme();
  const k = size / W;
  return (
    <View style={{ width: size, height: size * (H / W) }}>
      <Svg width={size} height={size * (H / W)} viewBox={`0 0 ${W} ${H}`}>
        <DrawEllipse p={p} a={0} b={0.34} cx={120} cy={138} rx={92} ry={36} rot={-6} color={c.textFaint} />
        <DrawEllipse p={p} a={0.1} b={0.44} cx={120} cy={138} rx={64} ry={25} rot={-6} color={c.textFaint} />
        <DrawEllipse p={p} a={0.2} b={0.54} cx={120} cy={138} rx={36} ry={14} rot={-6} color={c.textFaint} />
        <Pulse p={p} a={0.72} b={1} cx={120} cy={138} rx={52} ry={20} color={c.accentInk} />
      </Svg>
      <PinMark p={p} a={0.4} b={0.76} x={120} y={138} k={k} color={c.accentInk} hole={c.bg} height={90} scale={1.5} />
    </View>
  );
}

const REEL = { x: 26, y: 40, w: 56, h: 98, r: 10 };
const REEL_LEN = 2 * (REEL.w - 2 * REEL.r) + 2 * (REEL.h - 2 * REEL.r) + 2 * Math.PI * REEL.r;
const PLAY = 'M46 82 L64 91 L46 100 Z';
const PLAY_LEN = 2 * Math.hypot(18, 9) + 18;
const REEL_ARC = { x0: 84, y0: 90, cx: 128, cy: 22, x1: 180, y1: 104 };
const REEL_ARC_LEN = quadLength(REEL_ARC.x0, REEL_ARC.y0, REEL_ARC.cx, REEL_ARC.cy, REEL_ARC.x1, REEL_ARC.y1);

/** A reel becomes a place: the card draws, a line carries from it to a map, and a pin lands there. */
export function ReelScene({ progress: p, size }: SceneProps) {
  const { c } = useTheme();
  const k = size / W;
  const rect = useAnimatedProps(() => {
    const t = outCubic(seg(p.value, 0, 0.3));
    return { strokeDashoffset: REEL_LEN * (1 - t), strokeOpacity: t > 0 ? 1 : 0 };
  });
  const head = useAnimatedProps(() => {
    const t = inOutCubic(seg(p.value, 0.28, 0.62));
    const q = quadPoint(t, REEL_ARC.x0, REEL_ARC.y0, REEL_ARC.cx, REEL_ARC.cy, REEL_ARC.x1, REEL_ARC.y1);
    return { cx: q.x, cy: q.y, r: t > 0 && t < 1 ? 3.6 : 0 };
  });
  const arcProps = useAnimatedProps(() => {
    const t = inOutCubic(seg(p.value, 0.28, 0.62));
    return { strokeDashoffset: REEL_ARC_LEN * (1 - t), strokeOpacity: t > 0 ? 1 : 0 };
  });
  return (
    <View style={{ width: size, height: size * (H / W) }}>
      <Svg width={size} height={size * (H / W)} viewBox={`0 0 ${W} ${H}`}>
        <AnimatedRect x={REEL.x} y={REEL.y} width={REEL.w} height={REEL.h} rx={REEL.r} fill="none" stroke={c.text} strokeWidth={STROKE} strokeDasharray={[REEL_LEN, REEL_LEN]} animatedProps={rect} />
        <Draw p={p} a={0.22} b={0.4} len={PLAY_LEN} d={PLAY} color={c.text} />
        <AnimatedPath d={`M${REEL_ARC.x0} ${REEL_ARC.y0} Q${REEL_ARC.cx} ${REEL_ARC.cy} ${REEL_ARC.x1} ${REEL_ARC.y1}`} fill="none" stroke={c.textFaint} strokeWidth={2} strokeLinecap="round" strokeDasharray={[REEL_ARC_LEN, REEL_ARC_LEN]} animatedProps={arcProps} />
        <AnimatedCircle fill={c.accentInk} animatedProps={head} />
        <DrawEllipse p={p} a={0.5} b={0.74} cx={180} cy={140} rx={44} ry={17} rot={-6} color={c.textFaint} />
        <DrawEllipse p={p} a={0.58} b={0.8} cx={180} cy={140} rx={24} ry={9} rot={-6} color={c.textFaint} />
        <Pulse p={p} a={0.86} b={1} cx={180} cy={140} rx={40} ry={15} color={c.accentInk} />
      </Svg>
      <PinMark p={p} a={0.62} b={0.92} x={180} y={140} k={k} color={c.accentInk} hole={c.bg} height={80} scale={1.15} />
    </View>
  );
}

const NEAR_PINS = [
  { x: 74, y: 98 }, { x: 170, y: 82 }, { x: 98, y: 156 }, { x: 160, y: 152 }, { x: 196, y: 116 },
];

/** You are the dot in the middle; rings spread out from you and places pop up around you. */
export function NearbyScene({ progress: p, size }: SceneProps) {
  const { c } = useTheme();
  const k = size / W;
  const ring = (r: number, a: number, b: number, target: number) => {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    return useAnimatedProps(() => {
      const t = outCubic(seg(p.value, a, b));
      return { r: r * (0.55 + 0.45 * t), strokeOpacity: target * t };
    });
  };
  const r1 = ring(30, 0.06, 0.36, 0.6);
  const r2 = ring(56, 0.14, 0.44, 0.4);
  const r3 = ring(82, 0.22, 0.52, 0.24);
  const me = useAnimatedProps(() => ({ r: 6 * Math.max(0, outBack(seg(p.value, 0, 0.2))) }));
  const halo = useAnimatedProps(() => {
    const t = outCubic(seg(p.value, 0.12, 0.34));
    return { r: 6 + 12 * t, fillOpacity: 0.16 * (1 - t) };
  });
  return (
    <View style={{ width: size, height: size * (H / W) }}>
      <Svg width={size} height={size * (H / W)} viewBox={`0 0 ${W} ${H}`}>
        <AnimatedCircle cx={120} cy={112} fill="none" stroke={c.text} strokeWidth={1.8} animatedProps={r3} />
        <AnimatedCircle cx={120} cy={112} fill="none" stroke={c.text} strokeWidth={1.8} animatedProps={r2} />
        <AnimatedCircle cx={120} cy={112} fill="none" stroke={c.text} strokeWidth={1.8} animatedProps={r1} />
        <AnimatedCircle cx={120} cy={112} fill={c.accentInk} animatedProps={halo} />
        <AnimatedCircle cx={120} cy={112} fill={c.accentInk} animatedProps={me} />
      </Svg>
      {NEAR_PINS.map((pt, i) => (
        <PinMark key={i} p={p} a={0.4 + i * 0.09} b={0.62 + i * 0.09} x={pt.x} y={pt.y} k={k} color={c.accentInk} hole={c.bg} scale={0.62} pop />
      ))}
    </View>
  );
}

const STOPS = [{ x: 34, y: 152 }, { x: 120, y: 70 }, { x: 206, y: 140 }];
const LEG1 = { x0: 34, y0: 152, cx: 52, cy: 62, x1: 120, y1: 70 };
const LEG2 = { x0: 120, y0: 70, cx: 188, cy: 40, x1: 206, y1: 140 };
const LEG1_LEN = quadLength(LEG1.x0, LEG1.y0, LEG1.cx, LEG1.cy, LEG1.x1, LEG1.y1);
const LEG2_LEN = quadLength(LEG2.x0, LEG2.y0, LEG2.cx, LEG2.cy, LEG2.x1, LEG2.y1);

/** A trip: a plane flies the route and each stop fills in as it is reached. The pen and the plane share one clock, so they never part. */
export function RouteScene({ progress: p, size }: SceneProps) {
  const { c } = useTheme();
  const k = size / W;
  const leg1 = useAnimatedProps(() => {
    const t = seg(inOutCubic(seg(p.value, 0.06, 0.88)), 0, 0.5);
    return { strokeDashoffset: LEG1_LEN * (1 - t), strokeOpacity: t > 0 ? 1 : 0 };
  });
  const leg2 = useAnimatedProps(() => {
    const t = seg(inOutCubic(seg(p.value, 0.06, 0.88)), 0.5, 1);
    return { strokeDashoffset: LEG2_LEN * (1 - t), strokeOpacity: t > 0 ? 1 : 0 };
  });
  const dot = (i: number) => {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    return useAnimatedProps(() => {
      const u = inOutCubic(seg(p.value, 0.06, 0.88));
      const at = i === 0 ? 0 : i === 1 ? 0.5 : 1;
      const t = i === 0 ? seg(p.value, 0, 0.1) : seg(u, at - 0.02, at + 0.06);
      return { r: 4.6 * Math.max(0, outBack(t)) };
    });
  };
  const d0 = dot(0);
  const d1 = dot(1);
  const d2 = dot(2);
  const pos = (v: number) => {
    'worklet';
    const u = inOutCubic(seg(v, 0.06, 0.88));
    if (v <= 0.02) return { x: LEG1.x0, y: LEG1.y0, r: 0, o: 0 };
    const first = u < 0.5;
    const t = first ? u * 2 : (u - 0.5) * 2;
    const L = first ? LEG1 : LEG2;
    const q = quadPoint(t, L.x0, L.y0, L.cx, L.cy, L.x1, L.y1);
    // The plane lands and goes quiet: it fades out once it is on the last stop, so the finished drawing is just the route.
    const o = u >= 1 ? Math.max(0, 1 - seg(v, 0.88, 0.97)) : 1;
    return { x: q.x, y: q.y, r: quadAngle(t, L.x0, L.y0, L.cx, L.cy, L.x1, L.y1), o };
  };
  return (
    <View style={{ width: size, height: size * (H / W) }}>
      <Svg width={size} height={size * (H / W)} viewBox={`0 0 ${W} ${H}`}>
        <AnimatedPath d={`M${LEG1.x0} ${LEG1.y0} Q${LEG1.cx} ${LEG1.cy} ${LEG1.x1} ${LEG1.y1}`} fill="none" stroke={c.text} strokeWidth={STROKE} strokeLinecap="round" strokeDasharray={[LEG1_LEN, LEG1_LEN]} animatedProps={leg1} />
        <AnimatedPath d={`M${LEG2.x0} ${LEG2.y0} Q${LEG2.cx} ${LEG2.cy} ${LEG2.x1} ${LEG2.y1}`} fill="none" stroke={c.text} strokeWidth={STROKE} strokeLinecap="round" strokeDasharray={[LEG2_LEN, LEG2_LEN]} animatedProps={leg2} />
        {STOPS.map((s, i) => <Circle key={i} cx={s.x} cy={s.y} r={8} fill={c.bg} stroke={c.textFaint} strokeWidth={1.6} />)}
        <AnimatedCircle cx={STOPS[0].x} cy={STOPS[0].y} fill={c.accentInk} animatedProps={d0} />
        <AnimatedCircle cx={STOPS[1].x} cy={STOPS[1].y} fill={c.accentInk} animatedProps={d1} />
        <AnimatedCircle cx={STOPS[2].x} cy={STOPS[2].y} fill={c.accentInk} animatedProps={d2} />
      </Svg>
      <Plane p={p} k={k} color={c.accentInk} pos={pos} />
    </View>
  );
}

/** One scene, played when `active`. Decorative, so hidden from screen readers. */
export function MotionScene({ kind, active = true, size = 240, delay = 0, ms }: { kind: SceneKind; active?: boolean; size?: number; delay?: number; ms?: number }) {
  const progress = useScenePlay(active, ms ?? (kind === 'route' ? 2200 : kind === 'reel' ? 1700 : 1500), delay);
  const Scene = kind === 'pin' ? PinScene : kind === 'reel' ? ReelScene : kind === 'nearby' ? NearbyScene : RouteScene;
  const boil = useBoil(progress, Math.max(4, Math.round(((ms ?? (kind === 'route' ? 2200 : kind === 'reel' ? 1700 : 1500)) / 1000) * STOP_FPS)));
  return (
    <Animated.View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={boil}>
      <Scene progress={progress} size={size} />
    </Animated.View>
  );
}

/* ------------------------------------------------------------------------------------------------ flight arc */

/** The line between two airports on a ticket: it draws, a plane flies it, and the ends fill. Plays once when it first appears. */
export function ArcRoute({ delay = 0 }: { delay?: number }) {
  const { c } = useTheme();
  const [w, setW] = useState(0);
  const p = useScenePlay(w > 0, 1500, delay);
  const h = 34;
  const a = { x0: 6, y0: h - 6, cx: Math.max(w, 12) / 2, cy: -h * 0.55, x1: Math.max(w, 12) - 6, y1: h - 6 };
  const len = quadLength(a.x0, a.y0, a.cx, a.cy, a.x1, a.y1);
  const line = useAnimatedProps(() => {
    const t = inOutCubic(seg(p.value, 0.05, 0.85));
    return { strokeDashoffset: len * (1 - t), strokeOpacity: t > 0 ? 1 : 0 };
  });
  const endA = useAnimatedProps(() => ({ r: 4 * Math.max(0, outBack(seg(p.value, 0, 0.12))) }));
  const endB = useAnimatedProps(() => ({ r: 4 * Math.max(0, outBack(seg(p.value, 0.8, 0.95))) }));
  const pos = (v: number) => {
    'worklet';
    const t = inOutCubic(seg(v, 0.05, 0.85));
    if (v <= 0.02) return { x: a.x0, y: a.y0, r: 0, o: 0 };
    const q = quadPoint(t, a.x0, a.y0, a.cx, a.cy, a.x1, a.y1);
    return { x: q.x, y: q.y, r: quadAngle(t, a.x0, a.y0, a.cx, a.cy, a.x1, a.y1), o: 1 - seg(v, 0.85, 0.95) };
  };
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height: h, alignSelf: 'stretch' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none">
      {w > 0 && (
        <>
          <Svg width={w} height={h}>
            <AnimatedPath d={`M${a.x0} ${a.y0} Q${a.cx} ${a.cy} ${a.x1} ${a.y1}`} fill="none" stroke={c.textFaint} strokeWidth={1.6} strokeLinecap="round" strokeDasharray={[len, len]} animatedProps={line} />
            <AnimatedCircle cx={a.x0} cy={a.y0} fill={c.accentInk} animatedProps={endA} />
            <AnimatedCircle cx={a.x1} cy={a.y1} fill={c.accentInk} animatedProps={endB} />
          </Svg>
          <Plane p={p} k={0.8} color={c.accentInk} pos={pos} />
        </>
      )}
    </View>
  );
}
