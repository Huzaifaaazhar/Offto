import React from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';

/**
 * Frosted glass: the surface that floats above content and lets it show through, blurred.
 * One light source from the top, like every other surface in the app, so the upper edge catches light.
 *
 * iOS and web blur what is behind. Android's blur needs a target view wrapped around everything behind
 * it, so there the glass is a plain translucent wash. It reads the same, just without the blur.
 */
export type GlassTone = 'dark' | 'light';

const WASH: Record<GlassTone, string> = {
  dark: Platform.OS === 'android' ? 'rgba(43,42,107,0.9)' : 'rgba(43,42,107,0.58)',
  light: Platform.OS === 'android' ? 'rgba(233,232,248,0.9)' : 'rgba(233,232,248,0.55)',
};

export function Glass({ tone, intensity = 45, style }: { tone: GlassTone; intensity?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>
      {Platform.OS !== 'android' && <BlurView tint={tone} intensity={intensity} style={StyleSheet.absoluteFill} />}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: WASH[tone] }]} />
      <LinearGradient
        colors={[tone === 'dark' ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.7)', 'rgba(255,255,255,0)']}
        style={[StyleSheet.absoluteFill, { height: '55%' }]}
      />
    </View>
  );
}
