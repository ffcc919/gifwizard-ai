import test from 'node:test';
import assert from 'node:assert/strict';

import {
  estimateRgbaFrameBytes,
  getCaptureFrameBudget
} from '../../utils/gifSizing.ts';

test('estimateRgbaFrameBytes reports raw RGBA memory per frame', () => {
  assert.equal(estimateRgbaFrameBytes(1280, 720), 1280 * 720 * 4);
});

test('getCaptureFrameBudget does not cap frames by memory budget', () => {
  const budget = getCaptureFrameBudget({
    requestedFrames: 1_000,
    width: 1280,
    height: 720,
    maxFrames: 36_000,
    memoryBudgetBytes: 1280 * 720 * 4 * 10
  });

  assert.equal(budget.maxFramesPlanned, 1_000);
  assert.equal(budget.memoryLimited, true);
  assert.equal(budget.estimatedFrameMemoryBytes, 1280 * 720 * 4 * 1_000);
});
