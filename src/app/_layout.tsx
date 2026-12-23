import Animated, { interpolate, useAnimatedStyle } from 'react-native-reanimated';
import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Stack } from 'expo-router';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Fraunces_600SemiBold } from '@expo-google-fonts/fraunces/600SemiBold';
import { Fraunces_600SemiBold_Italic } from '@expo-google-fonts/fraunces/600SemiBold_Italic';
import { Fraunces_700Bold } from '@expo-google-fonts/fraunces/700Bold';
import { Fraunces_800ExtraBold } from '@expo-google-fonts/fraunces/800ExtraBold';
import { PatrickHand_400Regular } from '@expo-google-fonts/patrick-hand/400Regular';
import { Caveat_500Medium } from '@expo-google-fonts/caveat/500Medium';
import { Caveat_700Bold } from '@expo-google-fonts/caveat/700Bold';
import { ThemeProvider, useTheme } from '@/theme';
import { Overlays } from '@/components/Overlays';
import { LaunchMark } from '@/components/LaunchMark';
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
        {/* These pages turn like a leaf of the notebook (see SwipeBack). The page beneath has to stay in view while the leaf is lifted,
            so they are transparent and the navigator adds no animation of its own. */}
        <Stack.Screen name="place/[id]" options={{ presentation: 'transparentModal', animation: 'none' }} />
        <Stack.Screen name="trip/[id]" options={{ presentation: 'transparentModal', animation: 'none' }} />
        <Stack.Screen name="legal/[doc]" options={{ presentation: 'transparentModal', animation: 'none' }} />
        <Stack.Screen name="settings" options={{ presentation: 'transparentModal', animation: 'none' }} />
      </Stack>
      </Animated.View>
      <Overlays />
      <LaunchMark />
    </View>
  );
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Fraunces_600SemiBold,
    Fraunces_600SemiBold_Italic,
    Fraunces_700Bold,
    Fraunces_800ExtraBold,
    PatrickHand_400Regular,
    Caveat_500Medium,
    Caveat_700Bold,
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
