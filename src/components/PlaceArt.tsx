import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import type { Category, Place } from '@/data/types';

export const CATEGORY: Record<Category, { label: string; icon: React.ComponentProps<typeof Ionicons>['name']; colors: [string, string] }> = {
  landmark: { label: 'Landmark', icon: 'business-outline', colors: ['#FF9A62', '#E8553A'] },
  nature: { label: 'Nature', icon: 'leaf-outline', colors: ['#3DBE8B', '#0F6B6D'] },
  food: { label: 'Food', icon: 'restaurant-outline', colors: ['#FFB347', '#E8553A'] },
  beach: { label: 'Beach', icon: 'sunny-outline', colors: ['#4CC9F0', '#3A86FF'] },
  culture: { label: 'Culture', icon: 'color-palette-outline', colors: ['#B388EB', '#6A4C93'] },
  stay: { label: 'Stay', icon: 'bed-outline', colors: ['#7DD3C0', '#2A7F7A'] },
  adventure: { label: 'Adventure', icon: 'trail-sign-outline', colors: ['#FF8FA3', '#C9184A'] },
};

/**
 * Hero visual for a place. Uses the real photo when we have one (Google Places photo or
 * imported URL); otherwise a category gradient, so nothing ever looks broken or empty.
 */
export function PlaceArt({
  place, style, iconSize = 44, children,
}: { place: Pick<Place, 'photoUrl' | 'category'>; style?: StyleProp<ViewStyle>; iconSize?: number; children?: React.ReactNode }) {
  const cat = CATEGORY[place.category];
  return (
    <View style={[{ overflow: 'hidden' }, style]}>
      <LinearGradient colors={cat.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
        <Ionicons name={cat.icon} size={iconSize} color="rgba(255,255,255,0.55)" />
      </View>
      {place.photoUrl ? (
        <Image source={{ uri: place.photoUrl }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
      ) : null}
      {children}
    </View>
  );
}
