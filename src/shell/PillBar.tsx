import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing, Extrapolation, interpolate, useAnimatedStyle, useDerivedValue, useSharedValue, withSequence, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '@/components/Icon';
import { elevation, radius, space, useTheme } from '@/theme';
import { useUI } from '@/store/ui';
import { tabBump, tabPos, pillHidden, pillShrink, setPillShrunk } from '@/lib/chrome';
import { tick } from '@/lib/haptics';
import { CrossfadeIcon, Scrim, easeExit } from '@/components/motion';
import { Text } from '@/components/ui';
import { Glass } from '@/components/Glass';
import { TabIcon, type TabKind } from './TabIcon';

const TABS: { key: TabKind; label: string }[] = [
  { key: 'feed', label: 'Feed' },
  { key: 'explore', label: 'Explore' },
  { key: 'trips', label: 'Trips' },
  { key: 'you', label: 'You' },
];

const GAP = 10;
const SIDE = 16;
const PILL_H = 64, PILL_H_SMALL = 48;
const PLUS = 62, PLUS_SMALL = 50;
const MENU_W = 236, ROW_H = 54;

const MENU = [
  { key: 'save', icon: 'bookmark-outline', label: 'Save a reel' },
  { key: 'trip', icon: 'map-outline', label: 'Plan a trip' },
  { key: 'find', icon: 'search-outline', label: 'Find a place' },
] as const;

function Slot({ index, label, kind, pillW, onPress }: { index: number; label: string; kind: TabKind; pillW: SharedValue<number>; onPress: () => void }) {
  const { c } = useTheme();
  const a = useDerivedValue(() => Math.max(0, 1 - Math.abs(tabPos.value - index)));
  const labelStyle = useAnimatedStyle(() => ({
    height: interpolate(pillShrink.value, [0, 1], [13, 0], Extrapolation.CLAMP),
    opacity: interpolate(pillShrink.value, [0, 0.6], [1, 0], Extrapolation.CLAMP),
    marginTop: interpolate(pillShrink.value, [0, 1], [3, 0], Extrapolation.CLAMP),
  }));
  const labelColor = useAnimatedStyle(() => ({ opacity: 0.55 + 0.45 * a.value }));
  const width = useAnimatedStyle(() => ({ width: pillW.value / 4 }));
  // Secondary action: when a saved place lands in this tab, its icon pops (squash and stretch) and hops.
  const pop = useAnimatedStyle(() => {
    const b = tabBump[index].value;
    return { transform: [{ translateY: -5 * b }, { scaleX: 1 - 0.12 * b }, { scaleY: 1 + 0.3 * b }] };
  });
  return (
    <Animated.View style={[{ alignItems: 'center', justifyContent: 'center' }, width]}>
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityLabel={label}
      // Pressed: the whole slot sinks a little and dims, at once, so a tap is felt before the page answers.
      style={({ pressed }) => ({ width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1, transform: [{ scale: pressed ? 0.92 : 1 }] })}
    >
      <Animated.View style={pop}><TabIcon kind={kind} a={a} off={c.onPillMuted} on={c.onPill} /></Animated.View>
      <Animated.View style={[{ overflow: 'hidden', alignItems: 'center' }, labelStyle]}>
        <Animated.View style={labelColor}>
          <Text variant="tiny" color={c.onPill} numberOfLines={1} style={{ fontSize: 10.5, letterSpacing: 0 }}>{label}</Text>
        </Animated.View>
      </Animated.View>
    </Pressable>
    </Animated.View>
  );
}

/**
 * The floating pill. A detached, rounded bar that sits over the content instead of reserving a strip of screen.
 * - Shrinks while you scroll down (labels fold away) and opens again when you scroll up.
 * - The accent capsule tracks your finger while you swipe between tabs.
 * - The "+" is the same element that grows into the quick-actions menu.
 */
export function PillBar() {
  const { c, mode } = useTheme();
  const win = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const setTab = useUI((s) => s.setTab);
  const menuOpen = useUI((s) => s.menuOpen);
  const setMenuOpen = useUI((s) => s.setMenuOpen);
  const openSave = useUI((s) => s.openSave);
  const setFabRect = useUI((s) => s.setFabRect);
  const setNewTrip = useUI((s) => s.setNewTrip);
  const focusSearch = useUI((s) => s.focusSearch);

  const menuP = useSharedValue(0);
  const [menuMounted, setMenuMounted] = useState(false);
  const plusRef = useRef<any>(null);

  const bottom = insets.bottom + 12;
  const pillFull = win.width - SIDE * 2 - GAP - PLUS;
  const pillSmall = pillFull - 36;

  useEffect(() => {
    if (menuOpen) {
      setMenuMounted(true);
      setPillShrunk(false);
      // Anticipation: the "+" first winds back a touch (the value dips below 0, so the circle squeezes), then springs open
      // past its full size and settles (follow through). Both phases re-target from wherever it is if you tap again mid-way.
      menuP.value = withSequence(
        withTiming(-0.1, { duration: 70, easing: Easing.out(Easing.quad) }),
        withSpring(1, { damping: 14, stiffness: 200, mass: 0.9 }),
      );
    } else {
      // Leaving is quicker than arriving and accelerates (ease-in), so the menu doesn't linger.
      menuP.value = withTiming(0, { duration: 160, easing: easeExit });
      const t = setTimeout(() => setMenuMounted(false), 180);
      return () => clearTimeout(t);
    }
  }, [menuOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  const measurePlus = () =>
    plusRef.current?.measureInWindow((x: number, y: number, width: number, height: number) => { if (width) setFabRect({ x, y, width, height }); });
  useEffect(() => { const t = setTimeout(measurePlus, 400); return () => clearTimeout(t); }, [win.width]); // eslint-disable-line react-hooks/exhaustive-deps

  const wrap = useAnimatedStyle(() => ({
    opacity: interpolate(pillHidden.value, [0, 1], [1, 0]),
    transform: [{ translateY: interpolate(pillHidden.value, [0, 1], [0, 120]) }],
  }));
  const pillW = useDerivedValue(() => interpolate(pillShrink.value, [0, 1], [pillFull, pillSmall]));
  const plusSize = useDerivedValue(() => interpolate(pillShrink.value, [0, 1], [PLUS, PLUS_SMALL]));
  const pillStyle = useAnimatedStyle(() => ({
    width: pillW.value,
    height: interpolate(pillShrink.value, [0, 1], [PILL_H, PILL_H_SMALL]),
    borderRadius: interpolate(pillShrink.value, [0, 1], [PILL_H, PILL_H_SMALL]) / 2,
  }));
  const clusterLeft = useDerivedValue(() => (win.width - (pillW.value + GAP + plusSize.value)) / 2);
  const pillPos = useAnimatedStyle(() => ({ left: clusterLeft.value }));
  const capsule = useAnimatedStyle(() => {
    const slot = pillW.value / 4;
    const h = interpolate(pillShrink.value, [0, 1], [PILL_H, PILL_H_SMALL]) - 12;
    // Squash and stretch: the further the capsule is from a resting tab (0 at rest, 0.5 half-way), the longer and
    // thinner it gets, so it reads as a soft blob travelling between tabs, not a box sliding.
    const d = Math.abs(tabPos.value - Math.round(tabPos.value));
    const stretch = d * slot * 0.9;
    return {
      width: slot - 8 + stretch, height: h - d * 10, borderRadius: (h - d * 10) / 2,
      transform: [{ translateX: 4 + tabPos.value * slot - stretch / 2 }, { translateY: d * 5 }],
    };
  });

  // The "+" / menu: one element. Closed it is a circle at the pill's right; open it has grown up and left.
  const menuH = PLUS + MENU.length * ROW_H + 10;
  const plusStyle = useAnimatedStyle(() => {
    const closed = plusSize.value;
    const rightClosed = clusterLeft.value;
    const rightOpen = SIDE;
    const m = menuP.value;
    return {
      width: interpolate(m, [0, 1], [closed, MENU_W]),
      height: interpolate(m, [0, 1], [closed, menuH]),
      borderRadius: interpolate(m, [0, 1], [closed / 2, 28]),
      right: interpolate(m, [0, 1], [rightClosed, rightOpen]),
      bottom: bottom + (PILL_H - interpolate(m, [0, 1], [closed, PLUS])) / 2,
      opacity: 1 - pillHidden.value,
    };
  });
  const glyphBox = useAnimatedStyle(() => {
    const s = interpolate(menuP.value, [0, 1], [plusSize.value, PLUS]);
    // Secondary action: the glyph turns a quarter as the menu opens, so the plus visibly becomes the close mark.
    return { width: s, height: s, transform: [{ rotate: `${interpolate(menuP.value, [0, 1], [0, 90])}deg` }] };
  });

  const go = (i: number) => { tick(); setMenuOpen(false); setTab(i); };
  const act = (key: (typeof MENU)[number]['key']) => {
    setMenuOpen(false);
    if (key === 'save') openSave();
    else if (key === 'trip') { setTab(2); setNewTrip(true); }
    else focusSearch();
  };

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {menuMounted && <Scrim progress={menuP} color={c.scrim} onPress={() => setMenuOpen(false)} />}

      <Animated.View style={[{ position: 'absolute', left: 0, right: 0, bottom, height: PILL_H, justifyContent: 'center' }, wrap]} pointerEvents="box-none">
        <Animated.View
          style={[
            {
              position: 'absolute', flexDirection: 'row', alignItems: 'center', overflow: 'hidden',
              ...elevation(4, mode === 'dark'),
              borderWidth: StyleSheet.hairlineWidth, borderColor: c.pillEdge,
            },
            pillStyle, pillPos,
          ]}
        >
          <Glass tone={mode === 'dark' ? 'dark' : 'light'} intensity={55} />
          <Animated.View style={[{ position: 'absolute', left: 0, top: 6, backgroundColor: c.pillActive }, capsule]} />
          {TABS.map((t, i) => (
            <Slot key={t.key} index={i} kind={t.key} label={t.label} pillW={pillW} onPress={() => go(i)} />
          ))}
        </Animated.View>
      </Animated.View>

      <Animated.View
        ref={plusRef}
        collapsable={false}
        onLayout={() => setTimeout(measurePlus, 60)}
        style={[
          {
            position: 'absolute', backgroundColor: c.accent, overflow: 'hidden',
            shadowColor: c.shadow, shadowOpacity: 0.3, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 8,
          },
          plusStyle,
        ]}
      >
        {MENU.map((m, i) => (
          <MenuRow key={m.key} i={i} progress={menuP} icon={m.icon} label={m.label} onPress={() => act(m.key)} />
        ))}
        <Animated.View style={[{ position: 'absolute', right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }, glyphBox]}>
          <Pressable
            onPress={() => { tick(); setMenuOpen(!menuOpen); }}
            accessibilityRole="button"
            accessibilityLabel={menuOpen ? 'Close menu' : 'Add'}
            style={({ pressed }) => ({ width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.8 : 1, transform: [{ scale: pressed ? 0.92 : 1 }] })}
          >
            <CrossfadeIcon name={menuOpen ? 'close' : 'add'} size={30} color={c.onAccent} />
          </Pressable>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

function MenuRow({ i, progress, icon, label, onPress }: { i: number; progress: any; icon: IconName; label: string; onPress: () => void }) {
  const { c } = useTheme();
  const st = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0.3 + (2 - i) * 0.08, 0.75 + (2 - i) * 0.06], [0, 1], Extrapolation.CLAMP),
    // Arcs: each row rises out of the "+" corner on a curve. Its y runs ahead and its x lags (squared), so the path bows
    // instead of being a straight line, and the lower rows (nearer the "+") travel a shorter way than the upper ones.
    transform: [
      { translateY: interpolate(progress.value, [0.2, 1], [16 + (2 - i) * 10, 0]) },
      { translateX: Math.pow(Math.max(0, 1 - progress.value), 2) * (26 + (2 - i) * 10) },
    ],
  }));
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, right: 0, bottom: PLUS + (MENU.length - 1 - i) * ROW_H, height: ROW_H }, st]}>
      <Pressable
        onPress={() => { tick(); onPress(); }}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={({ pressed }) => ({ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.xl, opacity: pressed ? 0.6 : 1 })}
      >
        <Icon name={icon} size={22} color={c.onAccent} />
        <Text variant="heading" color={c.onAccent} numberOfLines={1}>{label}</Text>
      </Pressable>
    </Animated.View>
  );
}
void radius;
