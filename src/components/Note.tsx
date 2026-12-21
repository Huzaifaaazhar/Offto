import React from 'react';
import { type StyleProp, View, type ViewStyle } from 'react-native';
import { Text } from './ui';

/** A margin note in a quick pen, turned a little off the line like it was written in a hurry. */
export function Note({ children, tilt = 0, size, color, faint = true, style }: {
  children: React.ReactNode; tilt?: number; size?: number; color?: string; faint?: boolean; style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[tilt ? { transform: [{ rotate: `${tilt}deg` }] } : null, style]}>
      <Text variant="note" faint={faint} color={color} style={size ? { fontSize: size, lineHeight: Math.round(size * 1.12) } : undefined}>{children}</Text>
    </View>
  );
}
