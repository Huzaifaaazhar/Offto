import React from 'react';
import { Platform, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Extrapolation, interpolate, useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { space, useTheme } from '@/theme';
import { carouselLock, usePageScroll } from '@/lib/chrome';
import { MenuButton } from '@/shell/MenuButton';
import { MaskReveal } from './motion';
import { Text } from './ui';
import { PaperGrid } from './Doodle';

const BAR = 52;
const TITLE_H = 64;

/**
 * A page with a collapsing title. The big serif title scrolls away with the content while a slim bar
 * fades in with the same words, so you always know where you are without a fixed header eating screen.
 * Pulling past the top stretches the title (the scroll view bounces; the title follows).
 */
export function Screen({
  title, titleItalic, doodle, kicker, right, children, contentStyle, scroll = true,
}: {
  title: string; titleItalic?: string; doodle?: React.ReactNode; kicker?: string; right?: React.ReactNode; children: React.ReactNode;
  contentStyle?: StyleProp<ViewStyle>; scroll?: boolean;
}) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { y, handler } = usePageScroll();
  const top = insets.top;

  const barBg = useAnimatedStyle(() => ({ opacity: interpolate(y.value, [TITLE_H - 24, TITLE_H + 6], [0, 1], Extrapolation.CLAMP) }));
  const barTitle = useAnimatedStyle(() => ({
    opacity: interpolate(y.value, [TITLE_H - 8, TITLE_H + 14], [0, 1], Extrapolation.CLAMP),
    transform: [{ translateY: interpolate(y.value, [TITLE_H - 8, TITLE_H + 14], [8, 0], Extrapolation.CLAMP) }],
  }));
  const bigTitle = useAnimatedStyle(() => ({
    opacity: interpolate(y.value, [0, TITLE_H - 8], [1, 0.0], Extrapolation.CLAMP),
    transform: [
      { translateY: interpolate(y.value, [-120, 0, TITLE_H], [10, 0, 6], Extrapolation.CLAMP) },
      { scale: interpolate(y.value, [-160, 0], [1.18, 1], Extrapolation.CLAMP) },
    ],
  }));
  const blur: any = Platform.OS === 'web' ? { backdropFilter: 'blur(18px)' } : null;

  const head = (
    <View style={{ paddingTop: top + BAR, paddingHorizontal: space.lg, paddingBottom: space.lg }}>
      <Animated.View style={[{ transformOrigin: 'left center' } as any, bigTitle]}>
        <MaskReveal mode="rise">
          <Text variant="display">{title}{titleItalic ? <Text variant="display" style={{ fontStyle: 'italic' }}>{`\n${titleItalic}`}</Text> : null}</Text>
        </MaskReveal>
        {doodle}
      </Animated.View>
    </View>
  );

  const bar = (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, top: 0, height: top + BAR }}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: c.tabBar, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border }, blur, barBg]} />
      <View style={{ position: 'absolute', left: space.sm, right: space.sm, top, height: BAR, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <MenuButton />
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 64, right: 64, alignItems: 'center' }, barTitle]}>
          <Text variant="serifSm" numberOfLines={1}>{titleItalic ? `${title} ${titleItalic}` : title}</Text>
        </Animated.View>
        <View style={{ minWidth: 48, alignItems: 'flex-end' }}>{right}</View>
      </View>
    </View>
  );

  if (!scroll) {
    return <View style={{ flex: 1, backgroundColor: c.bg }}><PaperGrid />{head}<View style={[{ flex: 1 }, contentStyle]}>{children}</View>{bar}</View>;
  }
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <PaperGrid />
      <Animated.ScrollView
        onScroll={handler}
        scrollEventThrottle={16}
        style={{ flex: 1 }}
        contentContainerStyle={[{ paddingBottom: insets.bottom + 120 }, contentStyle]}
        showsVerticalScrollIndicator={false}
        bounces
        alwaysBounceVertical
        overScrollMode="always"
      >
        {head}
        {children}
      </Animated.ScrollView>
      {bar}
    </View>
  );
}

export function HScroll({ children, gap = space.md }: { children: React.ReactNode; gap?: number }) {
  return (
    <ScrollView
      horizontal showsHorizontalScrollIndicator={false} bounces alwaysBounceHorizontal overScrollMode="always"
      contentContainerStyle={{ paddingHorizontal: space.lg, gap }}
      {...carouselLock}
    >
      {children}
    </ScrollView>
  );
}
