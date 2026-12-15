import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { hit, radius, space, useTheme } from '@/theme';
import type { Place } from '@/data/types';
import { KIND_BY_KEY } from '@/lib/kinds';
import { flagEmoji } from '@/lib/flags';
import { buildFacets, norm } from '@/lib/search';
import { RubberSheet, SheetFooter } from './RubberSheet';
import { Button, Chip, Input, Segmented, Tap, Text } from './ui';

export interface Filters { iso: string[]; region?: string; kinds: string[] }
export const NO_FILTERS: Filters = { iso: [], region: undefined, kinds: [] };
export const filterCount = (f: Filters) => f.iso.length + (f.region ? 1 : 0) + f.kinds.length;

/**
 * Two tabs only (Hick's law): Where and What. Everything is multi-select and the footer always says
 * how many places the current choice shows, so nobody has to guess what a filter will do.
 */
export function FilterSheet({
  open, onClose, all, value, onChange, countFor,
}: {
  open: boolean; onClose: () => void; all: Place[]; value: Filters; onChange: (f: Filters) => void; countFor: (f: Filters) => number;
}) {
  const { c } = useTheme();
  const [tab, setTab] = useState<'where' | 'what'>('where');
  const [q, setQ] = useState('');
  const facets = useMemo(() => buildFacets(all), [all]);
  const n = countFor(value);

  const countries = useMemo(() => {
    const t = norm(q);
    return t ? facets.countries.filter((x) => norm(x.name).includes(t)) : facets.countries;
  }, [facets, q]);
  const regions = value.iso.length === 1 ? facets.regionsByIso[value.iso[0]] ?? [] : [];

  const toggleIso = (iso: string) => {
    const has = value.iso.includes(iso);
    const next = has ? value.iso.filter((x) => x !== iso) : [...value.iso, iso];
    onChange({ ...value, iso: next, region: next.length === 1 ? value.region : undefined });
  };
  const toggleKind = (k: string) =>
    onChange({ ...value, kinds: value.kinds.includes(k) ? value.kinds.filter((x) => x !== k) : [...value.kinds, k] });

  return (
    <RubberSheet open={open} onClose={onClose} title="Filters" maxFraction={0.9}>
      <Segmented
        value={tab} onChange={setTab}
        options={[
          { value: 'where', label: 'Where', count: value.iso.length + (value.region ? 1 : 0) || undefined },
          { value: 'what', label: 'What', count: value.kinds.length || undefined },
        ]}
      />

      {tab === 'where' ? (
        <>
          <Input value={q} onChangeText={setQ} placeholder="Search countries" autoCorrect={false} />
          {regions.length > 1 && (
            <View style={{ gap: space.sm }}>
              <Text variant="tiny" faint>REGION IN {facets.countries.find((x) => x.iso === value.iso[0])?.name.toUpperCase()}</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
                {regions.map((r) => (
                  <Chip key={r.name} label={`${r.name} · ${r.count}`} active={value.region === r.name} onPress={() => onChange({ ...value, region: value.region === r.name ? undefined : r.name })} />
                ))}
              </View>
            </View>
          )}
          <View style={{ gap: 2 }}>
            {countries.map((x) => {
              const on = value.iso.includes(x.iso);
              return (
                <Tap
                  key={x.iso} onPress={() => toggleIso(x.iso)} accessibilityRole="checkbox" accessibilityState={{ checked: on }}
                  accessibilityLabel={`${x.name}, ${x.count} places`}
                  style={{ minHeight: hit.min, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.sm, borderRadius: radius.md, backgroundColor: on ? c.accentSoft : 'transparent' }}
                >
                  <Text variant="title">{flagEmoji(x.iso)}</Text>
                  <Text variant="bodyStrong" style={{ flex: 1 }} numberOfLines={1}>{x.name}</Text>
                  <Text variant="small" faint>{x.count}</Text>
                  <Ionicons name={on ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={on ? c.accent : c.textFaint} />
                </Tap>
              );
            })}
            {countries.length === 0 && <Text variant="small" muted>No country matches “{q}”.</Text>}
          </View>
        </>
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {facets.kinds.map((k) => (
            <Chip key={k.key} label={`${KIND_BY_KEY[k.key]?.label ?? k.key} · ${k.count}`} icon={KIND_BY_KEY[k.key]?.icon} active={value.kinds.includes(k.key)} onPress={() => toggleKind(k.key)} />
          ))}
        </View>
      )}

      <SheetFooter>
        <View style={{ gap: space.sm }}>
          <Button label={n === 0 ? 'No places match' : `Show ${n} ${n === 1 ? 'place' : 'places'}`} onPress={onClose} disabled={n === 0} full />
          {filterCount(value) > 0 && <Button label="Clear filters" kind="soft" size="md" onPress={() => onChange(NO_FILTERS)} full />}
        </View>
      </SheetFooter>
    </RubberSheet>
  );
}
