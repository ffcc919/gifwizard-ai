import test from 'node:test';
import assert from 'node:assert/strict';

import { buildCanvasFilterString } from '../../utils/filterUtils.ts';

test('buildCanvasFilterString keeps the base filters even when optional effects are disabled', () => {
  const filterString = buildCanvasFilterString({
    brightness: 100,
    contrast: 100,
    saturation: 100,
    hueRotate: 0,
    blur: 0,
    grayscale: 0,
    sepia: 0,
    invert: 0
  });

  assert.equal(
    filterString,
    'brightness(100%) contrast(100%) saturate(100%) hue-rotate(0deg)'
  );
});

test('buildCanvasFilterString appends optional effects in the existing order', () => {
  const filterString = buildCanvasFilterString({
    brightness: 120,
    contrast: 95,
    saturation: 140,
    hueRotate: 45,
    blur: 2,
    grayscale: 30,
    sepia: 40,
    invert: 15
  });

  assert.equal(
    filterString,
    'brightness(120%) contrast(95%) saturate(140%) hue-rotate(45deg) blur(2px) grayscale(30%) sepia(40%) invert(15%)'
  );
});
