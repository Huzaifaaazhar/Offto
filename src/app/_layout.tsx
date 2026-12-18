import Animated, { interpolate, useAnimatedStyle } from 'react-native-reanimated';
import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Stack } from 'expo-router';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { InstrumentSerif_400Regular } from '@expo-google-fonts/instrument-serif/400Regular';
import { InstrumentSerif_400Regular_Italic } from '@expo-google-fonts/instrument-serif/400Regular_Italic';
import { DMSans_400Regular } from '@expo-google-fonts/dm-sans/400Regular';
import { DMSans_500Medium } from '@expo-google-fonts/dm-sans/500Medium';
import { DMSans_600SemiBold } from '@expo-google-fonts/dm-sans/600SemiBold';
import { DMSans_700Bold } from '@expo-google-fonts/dm-sans/700Bold';
import { DMMono_500Medium } from '@expo-google-fonts/dm-mono/500Medium';
import { ThemeProvider, useTheme } from '@/theme';
import { Overlays } from '@/components/Overlays';
import { RECEDE, depth } from '@/lib/depth';

SplashScreen.preventAutoHideAsync().catch(() => {});

function Shell() {
  const { c, mode } = useTheme();
  // Spatial depth: while a sheet is open the whole app steps back, smaller and lower, as the sheet comes forward.
  const recede = useAnimatedStyle(() => ({
    borderRadius: interpolate(depth.value, [0, 1], [0, RECEDE.radius]),
    opacity: 1 - depth.value * RECEDE.dim * 0.5,
    transform: [{ translateY: depth.value * RECEDE.lift }, { scale: 1 - depth.value * RECEDE.scale }],
  }));
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      {/* Screens pop with our own swipe-anywhere gesture, so the stock edge-only one is off. */}
      <Animated.View style={[{ flex: 1, overflow: 'hidden', backgroundColor: c.bg }, recede]}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: 'transparent' }, animation: 'slide_from_right', gestureEnabled: false }}>
        <Stack.Screen name="index" options={{ contentStyle: { backgroundColor: c.bg } }} />
        <Stack.Screen name="place/[id]" />
        <Stack.Screen name="trip/[id]" />
        <Stack.Screen name="legal/[doc]" />
      </Stack>
      </Animated.View>
      <Overlays />
    </View>
  );
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    InstrumentSerif_400Regular,
    InstrumentSerif_400Regular_Italic,
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_600SemiBold,
    DMSans_700Bold,
    DMMono_500Medium,
  });
  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync().catch(() => {});
  }, [loaded, error]);
  if (!loaded && !error) return null;

  return (
    <GestureHandlerRootView style={StyleSheet.absoluteFill}>
      <SafeAreaProvider>
        <ThemeProvider>
          <Shell />
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
