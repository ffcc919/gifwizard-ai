import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import VideoPreview from '../../components/VideoPreview';

function renderPreview() {
  const html = renderToStaticMarkup(
    <VideoPreview
      videoRef={{ current: null }}
      videoContainerRef={{ current: null }}
      videoSrc="blob:test"
      filterString="none"
      isPlaying={false}
      isDragging={false}
      isCropping={false}
      tempCropArea={null}
      cropEnabled={false}
      cropArea={null}
      measureMode="none"
      measureStart={null}
      tempMeasureEnd={null}
      lineMeasurement={null}
      rectMeasurement={null}
      calibrationLine={null}
      physicalCoord={{
        enabled: false,
        width: 100,
        height: 100
      }}
      drawingElements={[]}
      drawingTool="select"
      drawingSelectedId={null}
      drawingIsDrawing={false}
      onDrawingSelectElement={() => {}}
      onDrawingStartDrawing={() => {}}
      onDrawingStopDrawing={() => {}}
      onDrawingCreateText={() => {}}
      onDrawingCreateRect={() => {}}
      onDrawingCreateCircle={() => {}}
      onDrawingCreateArrow={() => {}}
      onDrawingCreateLine={() => {}}
      onDrawingCreateFreehand={() => {}}
      onDrawingCreateHighlight={() => {}}
      onDrawingCreateBlur={() => {}}
      onDrawingUpdateElement={() => {}}
      onMouseDown={() => {}}
      onMouseMove={() => {}}
      onMouseUp={() => {}}
      onMouseLeave={() => {}}
      onLoadedMetadata={() => {}}
      onTimeUpdate={() => {}}
      onEnded={() => {}}
      onPause={() => {}}
      onPlay={() => {}}
      onTogglePlay={() => {}}
      onFileSelect={() => {}}
    />
  );

  return html;
}

test('play overlay renders above drawing canvas layer', () => {
  const html = renderPreview();

  assert.match(html, /class="absolute inset-0 z-20"/);
  assert.match(html, /class="absolute inset-0 z-30 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none"/);
});

test('source video stays mounted without display none', () => {
  const html = renderPreview();

  assert.doesNotMatch(html, /class="hidden"/);
  assert.match(html, /class="absolute pointer-events-none opacity-0 w-px h-px overflow-hidden"/);
});
