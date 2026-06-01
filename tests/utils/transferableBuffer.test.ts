import test from 'node:test';
import assert from 'node:assert/strict';

import { toTransferableArrayBuffer } from '../../utils/transferableBuffer.ts';

test('reuses the original buffer when the full typed array is transferable', () => {
  const rgba = new Uint8ClampedArray([10, 20, 30, 40]);
  const buffer = toTransferableArrayBuffer(rgba);

  assert.equal(buffer, rgba.buffer);
});

test('copies only the visible byte range for offset views', () => {
  const source = new Uint8ClampedArray([0, 1, 2, 3, 4, 5]);
  const rgbaView = source.subarray(1, 5);
  const buffer = toTransferableArrayBuffer(rgbaView);

  assert.notEqual(buffer, source.buffer);
  assert.deepEqual(Array.from(new Uint8ClampedArray(buffer)), [1, 2, 3, 4]);
});
