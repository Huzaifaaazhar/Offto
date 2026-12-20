import React from 'react';
import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme';

export type PinState = 'wishlist' | 'visited' | 'none';

/**
 * A map pin in black and white. Your relationship to the place is the shape, not a colour: a hollow ring for a place you have not
 * saved, a solid dot for your wishlist, and a solid dot with a tick for somewhere you have been.
 */
export function PinDot({ state, selected }: { state: PinState; selected?: boolean }) {
  const { c } = useTheme();
  const d = (selected ? 24 : 18) + (state === 'visited' ? 4 : 0);
  const solid = state !== 'none';
  return (
    <View
      style={{
        width: d, height: d, borderRadius: d / 2, alignItems: 'center', justifyContent: 'center',
        backgroundColor: solid ? c.accent : c.surface,
        borderWidth: solid ? 3 : 2.5, borderColor: solid ? c.surface : c.accent,
        shadowColor: c.shadow, shadowOpacity: 0.3, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 3,
      }}
    >
      {state === 'visited' && <Ionicons name="checkmark" size={d - 10} color={c.onAccent} />}
    </View>
  );
}
