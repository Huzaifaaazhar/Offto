import React from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme';
import { SwipeBack } from '@/components/SwipeBack';
import { SettingsContent } from '@/components/SettingsContent';
import { PaperGrid } from '@/components/Doodle';
import { IconButton } from '@/components/ui';

/** Settings are a page of their own, opened by the gear on Home. It turns like any other page and goes back the same way. */
export default function SettingsPage() {
  return <SwipeBack><SettingsBody /></SwipeBack>;
}

function SettingsBody() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <PaperGrid />
      <SettingsContent />
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, height: insets.top + 56, backgroundColor: c.tabBar, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border }} />
      <View style={{ position: 'absolute', left: 8, top: insets.top + 4 }}>
        <IconButton name="chevron-back" label="Back" tone="filled" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      </View>
    </View>
  );
}
