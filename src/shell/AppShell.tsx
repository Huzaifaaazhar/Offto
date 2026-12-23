import React from 'react';
import { View } from 'react-native';
import { useTheme } from '@/theme';
import { Pager } from './Pager';
import { PillBar } from './PillBar';
import Feed from '@/screens/Feed';
import Explore from '@/screens/Explore';
import Trips from '@/screens/Trips';

/** One screen holds the three tabs: Home, Map and Trips. A pager moves between them and a floating pill sits over them. */
export function AppShell() {
  const { c } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Pager
        pages={[
          { key: 'feed', node: <Feed /> },
          { key: 'explore', node: <Explore />, edgeOnly: true },
          { key: 'trips', node: <Trips /> },
        ]}
      />
      <PillBar />
    </View>
  );
}
