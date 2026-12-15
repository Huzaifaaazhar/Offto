import React from 'react';
import { View } from 'react-native';
import { radius, useTheme } from '@/theme';
import { MaskReveal } from './motion';

/** Spent vs budget. Turns warning-coloured past 85% and red when over. */
export function BudgetBar({ spent, budget, height = 8 }: { spent: number; budget: number; height?: number }) {
  const { c } = useTheme();
  const ratio = budget > 0 ? Math.min(spent / budget, 1) : 0;
  const color = budget > 0 && spent > budget ? c.favorite : ratio > 0.85 ? c.warning : c.visited;
  return (
    <View style={{ height, borderRadius: radius.pill, backgroundColor: c.surfaceAlt, overflow: 'hidden' }}>
      <MaskReveal mode="across" style={{ width: `${ratio * 100}%` as any, height }}>
        <View style={{ width: '100%', height, backgroundColor: color, borderRadius: radius.pill }} />
      </MaskReveal>
    </View>
  );
}
