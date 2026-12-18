import React from 'react';
import { View } from 'react-native';
import { Pager } from './Pager';
import { PillBar } from './PillBar';
import { dark } from '@/theme';
import { DrawerContent, PushedApp } from './Drawer';
import Feed from '@/screens/Feed';
import Explore from '@/screens/Explore';
import Trips from '@/screens/Trips';
import You from '@/screens/You';

/**
 * One screen holds the four tabs. A pager moves between them, a floating pill sits over them,
 * and a drawer waits underneath the whole thing.
 */
export function AppShell() {
  return (
    <View style={{ flex: 1, backgroundColor: dark.bg }}>
      <DrawerContent />
      <PushedApp>
        <Pager
          pages={[
            { key: 'feed', node: <Feed /> },
            { key: 'explore', node: <Explore />, edgeOnly: true },
            { key: 'trips', node: <Trips /> },
            { key: 'you', node: <You /> },
          ]}
        />
        <PillBar />
      </PushedApp>
    </View>
  );
}
