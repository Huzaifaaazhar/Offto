import React from 'react';
import { View } from 'react-native';
import { hit, radius, space, useTheme } from '@/theme';
import { MONTHS } from '@/lib/format';
import { CrossfadeIcon } from './motion';
import { IconButton, Tap, Text } from './ui';

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: space.sm }}>
      <Text variant="tiny" faint>{label.toUpperCase()}</Text>
      {children}
    </View>
  );
}

/** Big − / + targets with the value between them. Used for time, duration, days. */
export function Stepper({
  value, onChange, step, format, min = 0, max = Infinity,
}: { value: number; onChange: (v: number) => void; step: number; format: (v: number) => string; min?: number; max?: number }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: c.surfaceAlt, borderRadius: radius.pill, padding: 4 }}>
      <IconButton name="remove" label="Decrease" onPress={() => onChange(Math.max(min, value - step))} tone="filled" style={{ backgroundColor: c.surface }} />
      <View style={{ flex: 1, alignItems: 'center' }}>
        <Text variant="heading">{format(value)}</Text>
      </View>
      <IconButton name="add" label="Increase" onPress={() => onChange(Math.min(max, value + step))} tone="filled" style={{ backgroundColor: c.surface }} />
    </View>
  );
}

export function MonthGrid({ value, onChange }: { value: number[]; onChange: (v: number[]) => void }) {
  const { c } = useTheme();
  const toggle = (m: number) => onChange(value.includes(m) ? value.filter((x) => x !== m) : [...value, m].sort((a, b) => a - b));
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
      {MONTHS.map((label, i) => {
        const on = value.includes(i + 1);
        return (
          <Tap
            key={label} onPress={() => toggle(i + 1)} accessibilityState={{ selected: on }}
            style={{ width: '23%', height: hit.min, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.accent : c.surfaceAlt }}
          >
            <Text variant="small" color={on ? c.onAccent : c.text} style={{ fontWeight: '700' }}>{label}</Text>
          </Tap>
        );
      })}
    </View>
  );
}

export function Stars({ value, onChange, size = 30 }: { value: number; onChange?: (v: number) => void; size?: number }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 2 }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Tap key={n} onPress={onChange ? () => onChange(n) : undefined} minSize={!!onChange} accessibilityRole={onChange ? 'button' : undefined} accessibilityLabel={onChange ? `${n} ${n === 1 ? 'star' : 'stars'}` : undefined} style={{ width: onChange ? hit.min : size, height: onChange ? hit.min : size, alignItems: 'center', justifyContent: 'center' }}>
          <CrossfadeIcon name={n <= Math.round(value) ? 'star' : 'star-outline'} size={size} color={n <= Math.round(value) ? '#F5A524' : c.textFaint} />
        </Tap>
      ))}
    </View>
  );
}
