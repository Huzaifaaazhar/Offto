import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { DotLoader } from './DotLoader';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useUI } from '@/store/ui';
import { IconButton, Text } from './ui';
import { ease, easeExit } from './motion';

/** Full-screen look at a stop's photos. Dark, so the pictures are the only thing lit (stage the focus). */
export function PhotoViewerHost() {
  const viewer = useUI((s) => s.viewer);
  const close = useUI((s) => s.closeViewer);
  const insets = useSafeAreaInsets();
  const win = useWindowDimensions();
  const [shown, setShown] = useState(viewer);
  const [index, setIndex] = useState(0);
  const scroller = useRef<{ scrollTo: (o: { x: number; y: number; animated: boolean }) => void } | null>(null);
  const p = useSharedValue(0);

  useEffect(() => {
    if (viewer) {
      setShown(viewer);
      setIndex(viewer.index);
      p.value = withTiming(1, { duration: 240, easing: ease });
      const x = viewer.index * win.width;
      setTimeout(() => scroller.current?.scrollTo({ x, y: 0, animated: false }), 30);
    } else {
      p.value = withTiming(0, { duration: 170, easing: easeExit }, (done) => { if (done) scheduleOnRN(setShown, null); });
    }
  }, [viewer]); // eslint-disable-line react-hooks/exhaustive-deps

  const style = useAnimatedStyle(() => ({ opacity: p.value, transform: [{ scale: 0.96 + 0.04 * p.value }] }));
  if (!shown) return null;
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#0C0B0A' }, style]}>
      <ScrollView
        ref={(r) => { scroller.current = r; }}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / win.width))}
        style={{ flex: 1 }}
      >
        {shown.photos.map((u, i) => (
          <View key={`${i}-${u.slice(-24)}`} style={{ width: win.width, height: win.height, alignItems: 'center', justifyContent: 'center' }}>
            <View pointerEvents="none" style={{ position: 'absolute', alignItems: 'center', justifyContent: 'center', width: win.width, height: win.height * 0.8 }}><DotLoader size={40} color="#F2F0EC" label="Loading photo" /></View>
            <Image source={{ uri: u }} style={{ width: win.width, height: win.height * 0.8 }} contentFit="contain" accessibilityLabel={`Photo ${i + 1} of ${shown.photos.length}`} />
          </View>
        ))}
      </ScrollView>
      <View style={{ position: 'absolute', top: insets.top + 8, right: 12, left: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text variant="tiny" color="#fff">{shown.photos.length > 1 ? `${index + 1} / ${shown.photos.length}` : ''}</Text>
        <IconButton name="close" label="Close photos" onPress={close} color="#fff" tone="plain" />
      </View>
    </Animated.View>
  );
}
