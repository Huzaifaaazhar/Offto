import React, { useEffect } from 'react';
import {
  Pressable, StyleSheet, Text as RNText, TextInput as RNTextInput, View,
  type PressableProps, type StyleProp, type TextInputProps, type TextProps, type TextStyle, type ViewStyle,
} from 'react-native';
import Animated, {
  Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming,
} from 'react-native-reanimated';
import { Icon, type IconName } from '@/components/Icon';
import { elevation, hit, radius, resolveFontFamily, space, type, useTheme } from '@/theme';
import { tick } from '@/lib/haptics';
import { CrossfadeIcon } from './motion';
import { DotLoader } from './DotLoader';
import { MotionScene, type SceneKind } from './graphics';
import { DashedRule } from './Doodle';
import { ArrowRelay, PenUnderline } from './micro';
import { useUI } from '@/store/ui';

export type { IconName };

/* ---------------------------------- Text ---------------------------------- */

type Variant = keyof typeof type;
export function Text({
  variant = 'body', muted, faint, color, style, ...rest
}: TextProps & { variant?: Variant; muted?: boolean; faint?: boolean; color?: string; style?: StyleProp<TextStyle> }) {
  const { c } = useTheme();
  const flat = (StyleSheet.flatten([type[variant], style]) ?? {}) as TextStyle;
  const { fontWeight, fontStyle, ...clean } = flat;
  return (
    <RNText
      {...rest}
      style={[clean, { fontFamily: resolveFontFamily(flat.fontFamily, fontWeight, fontStyle), color: color ?? (faint ? c.textFaint : muted ? c.textMuted : c.text) }]}
    />
  );
}

export function Input({ style, ...rest }: TextInputProps) {
  const { c } = useTheme();
  return (
    <RNTextInput
      placeholderTextColor={c.textFaint}
      {...rest}
      style={[
        type.body,
        {
          minHeight: hit.min, borderRadius: radius.md, paddingHorizontal: space.lg,
          backgroundColor: c.surfaceAlt, color: c.text,
        },
        style,
      ]}
    />
  );
}

/* ----------------------------------- Tap ---------------------------------- */

/**
 * Every tappable thing in Offto goes through Tap: instant press feedback (scale + haptic),
 * and a hit area of at least 48pt (Fitts's law) even when the visual is smaller.
 */
const OUTER_KEYS = new Set([
  'flex', 'flexGrow', 'flexShrink', 'flexBasis', 'alignSelf', 'position', 'top', 'left', 'right', 'bottom', 'zIndex',
  'margin', 'marginTop', 'marginBottom', 'marginLeft', 'marginRight', 'marginHorizontal', 'marginVertical',
]);

export function Tap({
  children, style, onPress, haptic = true, scaleTo = 0.94, minSize = true, ...rest
}: Omit<PressableProps, 'style' | 'children'> & {
  children: React.ReactNode; style?: StyleProp<ViewStyle>; haptic?: boolean; scaleTo?: number; minSize?: boolean;
}) {
  const s = useSharedValue(1);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  // Layout props (flex, margin, position…) belong on the outer Pressable so the pressable itself sizes
  // correctly inside rows and columns; everything else styles the animated surface.
  const flat = (StyleSheet.flatten(style) ?? {}) as Record<string, any>;
  const outer: Record<string, any> = {};
  const inner: Record<string, any> = {};
  for (const k of Object.keys(flat)) {
    if (OUTER_KEYS.has(k) || (k === 'width' && typeof flat[k] === 'string')) outer[k] = flat[k];
    else inner[k] = flat[k];
  }
  return (
    <Pressable
      {...rest}
      style={outer}
      // Anticipation: the press winds the control back a little (fast, no overshoot)...
      onPressIn={() => { s.value = withTiming(scaleTo, { duration: 80, easing: Easing.out(Easing.quad) }); }}
      // ...and releasing springs it past rest and back (follow through). A new press re-targets from wherever it is.
      onPressOut={() => { s.value = withSpring(1, { damping: 9, stiffness: 300, mass: 0.8 }); }}
      onPress={(e) => { if (haptic) tick(); onPress?.(e); }}
      hitSlop={minSize ? 8 : 0}
    >
      <Animated.View style={[a, inner, outer.flex !== undefined || outer.width !== undefined ? { flexGrow: 1 } : null]}>{children}</Animated.View>
    </Pressable>
  );
}

/* --------------------------------- Button --------------------------------- */

export function Button({
  label, onPress, icon, kind = 'primary', size = 'lg', disabled, loading, style, full, corner,
}: {
  label: string; onPress?: () => void; icon?: IconName; kind?: 'primary' | 'soft' | 'ghost' | 'danger';
  /** Working on it: the loader takes the icon's place and the button ignores presses until it is done. */
  size?: 'md' | 'lg'; disabled?: boolean; loading?: boolean; style?: StyleProp<ViewStyle>; full?: boolean;
  /** Corner radius when the button sits inside a rounded panel, so its corners are concentric with the panel's (see `innerRadius`). */
  corner?: number;
}) {
  const { c } = useTheme();
  const bg = kind === 'primary' ? c.accent : kind === 'danger' ? c.favoriteSoft : kind === 'soft' ? c.surface : 'transparent';
  const fg = kind === 'primary' ? c.onAccent : kind === 'danger' ? c.favorite : c.text;
  return (
    <Tap
      onPress={disabled || loading ? undefined : onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy: !!loading, disabled: !!disabled }}
      style={[
        {
          height: size === 'lg' ? hit.primary : hit.min, borderRadius: corner ?? radius.pill, backgroundColor: bg,
          flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm,
          paddingHorizontal: space.xl, opacity: disabled ? 0.45 : 1, alignSelf: full ? 'stretch' : 'auto',
          borderWidth: kind === 'soft' ? StyleSheet.hairlineWidth : 0, borderColor: c.border,
        },
        style,
      ]}
    >
      {loading ? <DotLoader size={22} color={fg} /> : icon && <Icon name={icon} size={20} color={fg} />}
      <Text variant="bodyStrong" color={fg}>{label}</Text>
    </Tap>
  );
}

export function IconButton({
  name, onPress, label, size = 22, tone = 'plain', style, color, corner,
}: { name: IconName; onPress?: () => void; label: string; size?: number; tone?: 'plain' | 'filled'; style?: StyleProp<ViewStyle>; color?: string; corner?: number }) {
  const { c } = useTheme();
  return (
    <Tap
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[
        { width: hit.min, height: hit.min, borderRadius: corner ?? hit.min / 2, alignItems: 'center', justifyContent: 'center' },
        tone === 'filled' && { backgroundColor: c.surfaceAlt },
        style,
      ]}
    >
      <CrossfadeIcon name={name} size={size} color={color ?? c.text} />
    </Tap>
  );
}

/**
 * A switch drawn to match the notebook: a pill track with a round knob that springs across (follow through) and a
 * check that appears on it when it is on. Tapping anywhere on the row is the target, so the hit area is the whole row.
 */
export function Toggle({ value, onChange, label, hint }: { value: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  const { c } = useTheme();
  const x = useSharedValue(value ? 1 : 0);
  useEffect(() => { x.value = withSpring(value ? 1 : 0, { damping: 12, stiffness: 260, mass: 0.7 }); }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * 22 }] }));
  return (
    <Tap
      onPress={() => onChange(!value)} accessibilityRole="switch" accessibilityState={{ checked: value }} accessibilityLabel={label}
      style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 56 }} scaleTo={0.985}
    >
      <View style={{ flex: 1 }}>
        <Text variant="body">{label}</Text>
        {hint ? <Text variant="small" faint>{hint}</Text> : null}
      </View>
      <View style={{ width: 52, height: 30, borderRadius: 15, backgroundColor: value ? c.accent : c.surfaceAlt, padding: 4, borderWidth: StyleSheet.hairlineWidth, borderColor: c.border }}>
        <Animated.View style={[{ width: 24, height: 24, borderRadius: 12, backgroundColor: value ? c.onAccent : c.surface, alignItems: 'center', justifyContent: 'center' }, knob]}>
          {value ? <Icon name="checkmark" size={14} color={c.accent} weight={3} /> : null}
        </Animated.View>
      </View>
    </Tap>
  );
}

/* ---------------------------------- Chips --------------------------------- */

export function Chip({
  label, active, onPress, icon, tint,
}: { label: string; active?: boolean; onPress?: () => void; icon?: IconName; tint?: string }) {
  const { c, mode } = useTheme();
  const on = tint ?? c.text;
  const fg = tint ? c.onAccent : c.bg;
  const reduce = useReducedMotion();
  const fill = useSharedValue(active ? 1 : 0);
  useEffect(() => {
    // The colour floods in from the left as a wipe and drains the same way. The label is drawn twice in the same place, dark and light,
    // and the two trade places behind the edge of the wipe, so nothing has to be measured.
    fill.value = reduce ? (active ? 1 : 0) : withTiming(active ? 1 : 0, { duration: 220, easing: Easing.bezier(0.45, 0, 0.2, 1) });
  }, [active, reduce, fill]);
  const wipe = useAnimatedStyle(() => ({ transform: [{ scaleX: fill.value }] }));
  const dim = useAnimatedStyle(() => ({ opacity: 1 - fill.value }));
  const lit = useAnimatedStyle(() => ({ opacity: fill.value }));
  const layer = (col: string, style: any, over?: boolean) => (
    <Animated.View
      pointerEvents="none"
      style={[{ height: 44, paddingHorizontal: space.lg, flexDirection: 'row', alignItems: 'center', gap: 8 }, over ? { position: 'absolute', left: 0, top: 0, right: 0 } : null, style]}
    >
      {icon && <Icon name={icon} size={16} color={over ? col : c.textMuted} />}
      <Text variant="small" color={col} numberOfLines={1} style={{ fontWeight: '600', flexShrink: 0 }}>{label}</Text>
    </Animated.View>
  );
  return (
    <Tap
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      style={{ borderRadius: radius.pill, ...elevation(1, mode === 'dark') }}
    >
      <View style={{ borderRadius: radius.pill, overflow: 'hidden', backgroundColor: c.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: active ? on : c.border }}>
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, bottom: 0, right: 0, backgroundColor: on, transformOrigin: 'left center' } as any, wipe]} />
        {layer(c.text, dim)}
        {layer(fg, lit, true)}
      </View>
    </Tap>
  );
}

/** Max 3-4 options keeps choices fast to scan (Hick's law). The chosen one is underlined with a pen stroke that draws in. */
export function Segmented<T extends string>({
  options, value, onChange,
}: { options: { value: T; label: string; count?: number }[]; value: T; onChange: (v: T) => void }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row' }}>
      {options.map((o, i) => {
        const on = o.value === value;
        return (
          <Tap
            key={o.value}
            onPress={() => onChange(o.value)}
            haptic
            scaleTo={0.98}
            style={{ flex: 1, height: 44, alignItems: 'center', justifyContent: 'center' }}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View>
                <Text variant="body" color={on ? c.text : c.textMuted} style={{ fontWeight: '700' }}>{o.label}</Text>
                <PenUnderline active={on} color={c.accentInk} seed={i + 2} />
              </View>
              {o.count !== undefined && <Text variant="tiny" faint>{o.count}</Text>}
            </View>
          </Tap>
        );
      })}
    </View>
  );
}

/* ---------------------------------- Layout -------------------------------- */

/**
 * A box for things that are objects in their own right (a stop, an expense, the budget). Supporting information on a page
 * is `flat`: no box, only a hairline above it, so a page reads as a sequence of sections and not as a stack of cards.
 */
export function Card({ children, style, flat }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; flat?: boolean }) {
  const { c } = useTheme();
  return (
    <View style={[flat
      ? null
      : { backgroundColor: c.surface, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: c.border }, style]}>
      {flat ? <DashedRule style={{ position: 'absolute', top: 0, left: 0, right: 0 }} /> : null}
      {children}
    </View>
  );
}

export function SectionHeader({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  const { c } = useTheme();
  const [relay, setRelay] = React.useState(0);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.lg, marginBottom: space.sm }}>
      <Text variant="title">{title}</Text>
      {action && (
        <Tap onPress={() => { setRelay((n) => n + 1); onAction?.(); }} accessibilityRole="button" accessibilityLabel={action} style={{ width: hit.min, height: hit.min, alignItems: 'flex-end', justifyContent: 'center' }}>
          <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: c.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
            <ArrowRelay play={relay} size={18} color={c.text} render={(s, col) => <Icon name="arrow-forward" size={s} color={col} />} />
          </View>
        </Tap>
      )}
    </View>
  );
}

/** No icon in a circle, no decorative rule. An empty place says what is missing and offers one way forward. */
export function EmptyState({ title, body, action, onAction, scene, tab }: {
  icon?: IconName; title: string; body: string; action?: string; onAction?: () => void;
  /** A small drawing that plays once when the empty page is on screen. `tab` is the tab it lives on, so it waits until you get there. */
  scene?: SceneKind; tab?: number;
}) {
  const current = useUI((s) => s.tab);
  return (
    <View style={{ padding: space.xl, gap: space.sm, alignItems: 'flex-start' }}>
      {scene && <View style={{ marginBottom: space.sm, marginLeft: -space.sm }}><MotionScene kind={scene} active={tab === undefined || current === tab} size={188} delay={200} /></View>}
      <Text variant="title">{title}</Text>
      <Text variant="body" muted style={{ maxWidth: 320 }}>{body}</Text>
      {action && <Button label={action} onPress={onAction} size="md" style={{ marginTop: space.md }} />}
    </View>
  );
}

/* ---------------------------------- Skeleton ------------------------------ */

/** Shown immediately while remote data loads so the UI never feels stalled (Doherty threshold): a quiet block with the loader in its middle. */
export function Skeleton({ style }: { style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  return (
    <View style={[{ backgroundColor: c.surfaceAlt, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', minHeight: 56 }, style]}>
      <DotLoader size={28} color={c.textMuted} />
    </View>
  );
}
