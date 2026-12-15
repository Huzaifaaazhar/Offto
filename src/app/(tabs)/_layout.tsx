import React, { useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { TabList, TabSlot, TabTrigger, Tabs } from 'expo-router/ui';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { hit, space, useTheme } from '@/theme';
import { useUI } from '@/store/ui';
import { CrossfadeIcon } from '@/components/motion';
import { Tap, Text, type IconName } from '@/components/ui';
import { Ionicons } from '@expo/vector-icons';

/**
 * Five slots, no more (Hick's law). The two most-used destinations sit either side of the
 * centre "+", which is the most frequent action in the app (frequency of use) and the biggest
 * target, in the thumb's natural resting spot at the bottom edge (Fitts's law).
 */
function TabButton({ icon, active, label, isFocused, ...rest }: { icon: IconName; active: IconName; label: string; isFocused?: boolean } & any) {
  const { c } = useTheme();
  return (
    <Pressable
      {...rest}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!isFocused }}
      style={{ flex: 1, height: 64, alignItems: 'center', justifyContent: 'center', gap: 3 }}
    >
      <CrossfadeIcon name={isFocused ? active : icon} size={24} color={isFocused ? c.accent : c.textFaint} />
      <Text variant="tiny" color={isFocused ? c.accent : c.textFaint}>{label}</Text>
    </Pressable>
  );
}

function Fab() {
  const { c } = useTheme();
  const ref = useRef<any>(null);
  const openSave = useUI((s) => s.openSave);
  const setFabRect = useUI((s) => s.setFabRect);
  const measure = (cb: (r: { x: number; y: number; width: number; height: number }) => void) =>
    ref.current?.measureInWindow((x: number, y: number, width: number, height: number) => cb({ x, y, width, height }));
  return (
    <View
      ref={ref}
      collapsable={false}
      onLayout={() => setTimeout(() => measure(setFabRect), 50)}
      style={{ position: 'absolute', left: '50%', marginLeft: -30, top: -22, width: 60, height: 60, borderRadius: 30 }}
    >
      <Tap
        onPress={() => measure((r) => openSave(r))}
        scaleTo={0.92}
        accessibilityRole="button"
        accessibilityLabel="Save a place"
        style={{
          width: 60, height: 60, borderRadius: 30, backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center',
          shadowColor: c.accent, shadowOpacity: 0.45, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 8,
        }}
      >
        <Ionicons name="add" size={32} color={c.onAccent} />
      </Tap>
    </View>
  );
}

export default function TabsLayout() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Tabs style={{ flex: 1 }}>
      <TabSlot style={{ flex: 1 }} />
      <TabList
        style={{
          backgroundColor: c.tabBar, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border,
          paddingBottom: insets.bottom, paddingHorizontal: space.sm, height: 64 + insets.bottom, alignItems: 'flex-start',
        }}
      >
        <TabTrigger name="index" href="/" asChild><TabButton icon="home-outline" active="home" label="Feed" /></TabTrigger>
        <TabTrigger name="explore" href="/explore" asChild><TabButton icon="compass-outline" active="compass" label="Explore" /></TabTrigger>
        <View style={{ width: 72 }} />
        <TabTrigger name="trips" href="/trips" asChild><TabButton icon="map-outline" active="map" label="Trips" /></TabTrigger>
        <TabTrigger name="you" href="/you" asChild><TabButton icon="person-outline" active="person" label="You" /></TabTrigger>
        <Fab />
      </TabList>
    </Tabs>
  );
}
void hit;
