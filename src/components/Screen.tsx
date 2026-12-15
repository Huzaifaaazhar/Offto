import React from 'react';
import { ScrollView, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { space, useTheme } from '@/theme';
import { MaskReveal } from './motion';
import { Text } from './ui';

/** Large title that is uncovered by a mask on mount, over a bouncing scroll area. */
export function Screen({
  title, subtitle, right, children, contentStyle, scroll = true,
}: {
  title: string; subtitle?: string; right?: React.ReactNode; children: React.ReactNode;
  contentStyle?: StyleProp<ViewStyle>; scroll?: boolean;
}) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const header = (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', paddingHorizontal: space.lg, paddingTop: insets.top + space.md, paddingBottom: space.lg }}>
      <View style={{ flex: 1, gap: 2 }}>
        <MaskReveal mode="rise">
          <Text variant="display">{title}</Text>
        </MaskReveal>
        {subtitle ? <Text variant="body" muted>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
  if (!scroll) {
    return <View style={{ flex: 1, backgroundColor: c.bg }}>{header}<View style={[{ flex: 1 }, contentStyle]}>{children}</View></View>;
  }
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.bg }}
      contentContainerStyle={[{ paddingBottom: space.xxl * 2 }, contentStyle]}
      showsVerticalScrollIndicator={false}
      bounces
      alwaysBounceVertical
      overScrollMode="always"
    >
      {header}
      {children}
    </ScrollView>
  );
}

export function HScroll({ children, gap = space.md }: { children: React.ReactNode; gap?: number }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} bounces alwaysBounceHorizontal overScrollMode="always"
      contentContainerStyle={{ paddingHorizontal: space.lg, gap }}>
      {children}
    </ScrollView>
  );
}
