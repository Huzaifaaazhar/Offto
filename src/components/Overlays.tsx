import React from 'react';
import { StyleSheet, View } from 'react-native';
import { SaveSheetHost } from './SaveSheet';
import { PlacePreviewHost } from './PlacePreview';
import { AddToTripHost, ComposeHost, NewTripHost, StopEditorHost } from './Sheets';
import { ToastHost } from './Toast';
import { Coachmark } from './Coachmark';

/** All global overlays live here, above every screen. Each one animates from the element that opened it. */
export function Overlays() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Coachmark />
      <PlacePreviewHost />
      <SaveSheetHost />
      <AddToTripHost />
      <NewTripHost />
      <ComposeHost />
      <StopEditorHost />
      <ToastHost />
    </View>
  );
}
