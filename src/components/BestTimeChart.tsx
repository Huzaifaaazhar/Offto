import React from 'react';
import { View } from 'react-native';
import { MONTHS } from '@/lib/format';
import { radius, useTheme } from '@/theme';
import { Text } from './ui';
import { MaskReveal } from './motion';

/** 12-month bars. Bar height = how many people (and the seed data) recommend that month. */
export function BestTimeChart({ votes, highlightNow = true }: { votes: number[]; highlightNow?: boolean }) {
  const { c } = useTheme();
  const max = Math.max(...votes, 1);
  const now = new Date().getMonth();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: 96 }}>
      {votes.map((v, i) => {
        const h = 10 + (v / max) * 56;
        const good = v >= Math.max(1, max * 0.6);
        return (
          <View key={i} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: 96 }}>
            <MaskReveal mode="wipe" delay={i * 25} style={{ width: '100%' }}>
              <View
                style={{
                  width: '100%', height: h, borderRadius: radius.sm,
                  backgroundColor: v === 0 ? c.surfaceAlt : good ? c.accent : c.accentSoft,
                  borderWidth: highlightNow && i === now ? 2 : 0, borderColor: c.text,
                }}
              />
            </MaskReveal>
            <Text variant="tiny" color={highlightNow && i === now ? c.text : c.textFaint} style={{ marginTop: 6, fontWeight: i === now ? '800' : '600' }}>
              {MONTHS[i][0]}
            </Text>
          </View>
        );
      })}
    </View>
  );
}
