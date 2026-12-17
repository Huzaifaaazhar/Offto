import React from 'react';
import { StyleSheet, View } from 'react-native';
import { SaveSheetHost } from './SaveSheet';
import { PlacePreviewHost } from './PlacePreview';
import { AddToTripHost, ComposeHost, NewTripHost, RateHost, StopEditorHost } from './Sheets';
import { ToastHost } from './Toast';
import { Coachmark } from './Coachmark';
import { FlightHost, StampHost } from './Flight';
import { PhotoViewerHost } from './PhotoViewer';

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
      <RateHost />
      <StopEditorHost />
      <PhotoViewerHost />
      <FlightHost />
      <StampHost />
      <ToastHost />
    </View>
  );
}
