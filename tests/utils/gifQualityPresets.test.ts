import test from 'node:test';
import assert from 'node:assert/strict';

import { DEFAULT_SETTINGS, PRESET_WIDTHS, QUALITY_PRESETS } from '../../constants.ts';

test('default settings favor clarity-first GIF export', () => {
  assert.equal(DEFAULT_SETTINGS.width, 1024);
  assert.equal(DEFAULT_SETTINGS.quality, 9);
  assert.equal(DEFAULT_SETTINGS.fps, 12);
  assert.equal(DEFAULT_SETTINGS.clarity, 20);
  assert.equal(DEFAULT_SETTINGS.enableDither, true);
  assert.equal(DEFAULT_SETTINGS.useLocalPalette, false);
  assert.equal(DEFAULT_SETTINGS.enhanceSharpness, 0.7);
});

test('width presets include high-resolution export sizes', () => {
  assert.ok(PRESET_WIDTHS.includes(1280));
  assert.ok(PRESET_WIDTHS.includes(1920));
});

test('quality presets cover clarity-related encoder toggles', () => {
  const fastPreset = QUALITY_PRESETS.find((preset) => preset.id === 'fast');
  const ultraPreset = QUALITY_PRESETS.find((preset) => preset.id === 'ultra');
  const losslessPreset = QUALITY_PRESETS.find((preset) => preset.id === 'lossless');

  const highPreset = QUALITY_PRESETS.find((preset) => preset.id === 'high');

  assert.ok(fastPreset);
  assert.equal(fastPreset.enableDither, false);
  assert.equal(fastPreset.enhanceSharpness, 0.3);

  assert.ok(highPreset);
  assert.equal(highPreset.enableDither, true);
  assert.equal(highPreset.enhanceSharpness, 0.7);
  assert.equal(highPreset.useLocalPalette, false);

  assert.ok(ultraPreset);
  assert.equal(ultraPreset.enableDither, true);
  assert.equal(ultraPreset.enhanceSharpness, 0.8);
  assert.equal(ultraPreset.useLocalPalette, false);

  assert.ok(losslessPreset);
  assert.equal(losslessPreset.enableDither, true);
  assert.equal(losslessPreset.enhanceSharpness, 0.8);
  assert.equal(losslessPreset.useLocalPalette, true);
});
