import React from 'react';
import { Backdrop } from '@/components/Backdrop';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { space, useTheme } from '@/theme';
import { SwipeBack } from '@/components/SwipeBack';
import { MaskReveal } from '@/components/motion';
import { IconButton, Text } from '@/components/ui';
import { isLegalKind, legalDoc, runs } from '@/legal';

/** The privacy policy and the terms, shown inside the app. The same text is published as web pages from /public. */
export default function LegalPage() {
  return <SwipeBack><LegalBody /></SwipeBack>;
}

function Rich({ text, muted }: { text: string; muted?: boolean }) {
  return (
    <Text variant="body" muted={muted} style={{ lineHeight: 24 }}>
      {runs(text).map((r, i) => (r.b ? <Text key={i} variant="bodyStrong">{r.t}</Text> : r.t))}
    </Text>
  );
}

function LegalBody() {
  const { doc } = useLocalSearchParams<{ doc: string }>();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  if (!isLegalKind(doc)) return <Redirect href="/" />;
  const d = legalDoc(doc);
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Backdrop />
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + 56, paddingBottom: insets.bottom + space.xxl, paddingHorizontal: space.lg, gap: space.lg }}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ gap: space.sm }}>
          <Text variant="tiny" faint>Offto</Text>
          <MaskReveal mode="rise"><Text variant="display">{d.title}</Text></MaskReveal>
          {d.meta.map((m) => <Text key={m} variant="small" faint>{m}</Text>)}
        </View>
        <View style={{ backgroundColor: c.surfaceAlt, borderRadius: 16, padding: space.lg }}>
          <Rich text={d.summary} />
        </View>
        {d.sections.map((s) => (
          <View key={s.heading} style={{ gap: space.sm }}>
            <Text variant="heading">{s.heading}</Text>
            {s.body?.map((p) => <Rich key={p} text={p} muted />)}
            {s.bullets?.map((b) => (
              <View key={b} style={{ flexDirection: 'row', gap: space.sm }}>
                <Text variant="body" faint style={{ lineHeight: 24 }}>•</Text>
                <View style={{ flex: 1 }}><Rich text={b} muted /></View>
              </View>
            ))}
          </View>
        ))}
        {Platform.OS === 'web' ? null : <View style={{ height: space.lg }} />}
      </ScrollView>
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, height: insets.top + 56, backgroundColor: c.tabBar, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border }} />
      <View style={{ position: 'absolute', left: space.sm, top: insets.top + 4 }}>
        <IconButton name="chevron-back" label="Back" tone="filled" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      </View>
    </View>
  );
}
