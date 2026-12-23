import React from 'react';
import { StyleSheet, View } from 'react-native';
import { SaveSheetHost } from './SaveSheet';
import { CitySearchHost } from './CitySearch';
import { AddToTripHost, ComposeHost, NewTripHost, RateHost, StopEditorHost } from './Sheets';
import { ToastHost } from './Toast';
import { Coachmark } from './Coachmark';
import { FlightHost, StampHost } from './Flight';
import { PhotoViewerHost } from './PhotoViewer';
import { useUI } from '@/store/ui';
import { depth } from '@/lib/depth';
import { withSpring } from 'react-native-reanimated';

/** All global overlays live here, above every screen. Each one animates from the element that opened it. */
export function Overlays() {
  // Bottom sheets bring the app behind them back a step. Overlays that grow out of a tapped element (the "+", a place card, the
  // rate button) don't, because the element they grow from has to stay exactly where the eye last saw it.
  const sheetOpen = useUI((s) => !!(s.compose || s.stopEditor || s.addToTrip || s.newTrip || s.citySearch));
  React.useEffect(() => { depth.value = withSpring(sheetOpen ? 1 : 0, { damping: 22, stiffness: 220, mass: 0.9 }); }, [sheetOpen]);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Coachmark />
      <SaveSheetHost />
      <AddToTripHost />
      <NewTripHost />
      <CitySearchHost />
      <ComposeHost />
      <RateHost />
      <StopEditorHost />
      <PhotoViewerHost />
      <FlightHost />
      <StampHost />
      <ToastHost />
    </View>
  );
}
