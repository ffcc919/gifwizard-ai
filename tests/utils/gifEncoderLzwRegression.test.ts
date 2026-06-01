import test from 'node:test';
import assert from 'node:assert/strict';

import { createGIFFromRGBAFrames, type RGBAFrame } from '../../utils/gifEncoder.ts';

function makeFrame(width: number, height: number): RGBAFrame {
  const rgba = new Uint8ClampedArray(width * height * 4);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const inTopBand = y < height / 4;
      const inBlock = x >= width / 4 && x < width / 2 && y >= height / 2 && y < height * 0.75;

      rgba[idx] = inTopBand ? 255 : inBlock ? 30 : 0;
      rgba[idx + 1] = inTopBand ? 255 : inBlock ? 220 : 0;
      rgba[idx + 2] = inTopBand ? 255 : inBlock ? 60 : 0;
      rgba[idx + 3] = 255;
    }
  }

  return { rgba, width, height };
}

function readSubBlocks(bytes: Uint8Array, pos: number): { data: Uint8Array; next: number } {
  const chunks: Uint8Array[] = [];
  let total = 0;

  while (true) {
    const size = bytes[pos++];
    if (size === 0) break;
    chunks.push(bytes.subarray(pos, pos + size));
    total += size;
    pos += size;
  }

  const data = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    data.set(chunk, offset);
    offset += chunk.length;
  }

  return { data, next: pos };
}

function extractFirstImageData(bytes: Uint8Array): { width: number; height: number; minCodeSize: number; data: Uint8Array } {
  assert.equal(String.fromCharCode(...bytes.subarray(0, 6)), 'GIF89a');

  const width = bytes[6] | (bytes[7] << 8);
  const height = bytes[8] | (bytes[9] << 8);
  const packed = bytes[10];
  let pos = 13;

  if (packed & 0x80) {
    pos += 3 * (1 << ((packed & 0x07) + 1));
  }

  while (pos < bytes.length) {
    const marker = bytes[pos++];

    if (marker === 0x21) {
      pos++;
      pos = readSubBlocks(bytes, pos).next;
      continue;
    }

    if (marker === 0x2c) {
      pos += 8;
      const imagePacked = bytes[pos++];
      if (imagePacked & 0x80) {
        pos += 3 * (1 << ((imagePacked & 0x07) + 1));
      }
      const minCodeSize = bytes[pos++];
      const { data } = readSubBlocks(bytes, pos);
      return { width, height, minCodeSize, data };
    }

    throw new Error(`Unexpected GIF marker 0x${marker.toString(16)}`);
  }

  throw new Error('No image data found');
}

function decodeLzw(data: Uint8Array, minCodeSize: number, expectedPixels: number): Uint8Array {
  const clearCode = 1 << minCodeSize;
  const endCode = clearCode + 1;
  let codeSize = minCodeSize + 1;
  let nextCode = endCode + 1;
  let bitPos = 0;
  let previous: Uint8Array | null = null;
  let table = new Map<number, Uint8Array>();
  const output: number[] = [];

  const reset = () => {
    table = new Map();
    for (let i = 0; i < clearCode; i++) {
      table.set(i, Uint8Array.of(i));
    }
    codeSize = minCodeSize + 1;
    nextCode = endCode + 1;
    previous = null;
  };

  const readCode = () => {
    let code = 0;
    for (let bit = 0; bit < codeSize; bit++) {
      const byteIndex = (bitPos + bit) >> 3;
      if (byteIndex >= data.length) throw new Error('Unexpected end of LZW data');
      if (data[byteIndex] & (1 << ((bitPos + bit) & 7))) {
        code |= 1 << bit;
      }
    }
    bitPos += codeSize;
    return code;
  };

  reset();

  while (output.length < expectedPixels) {
    const code = readCode();

    if (code === clearCode) {
      reset();
      continue;
    }

    if (code === endCode) break;

    let entry = table.get(code);
    if (!entry && previous && code === nextCode) {
      entry = new Uint8Array(previous.length + 1);
      entry.set(previous);
      entry[previous.length] = previous[0];
    }

    if (!entry) {
      throw new Error(`Invalid LZW code ${code} at table index ${nextCode}`);
    }

    output.push(...entry);

    if (previous && nextCode < 4096) {
      const nextEntry = new Uint8Array(previous.length + 1);
      nextEntry.set(previous);
      nextEntry[previous.length] = entry[0];
      table.set(nextCode++, nextEntry);

      if (nextCode === (1 << codeSize) && codeSize < 12) {
        codeSize++;
      }
    }

    previous = entry;
  }

  return Uint8Array.from(output.slice(0, expectedPixels));
}

test('encoded GIF LZW data remains valid across code-size growth', async () => {
  const width = 640;
  const height = 400;
  const result = await createGIFFromRGBAFrames(
    [makeFrame(width, height)],
    width,
    height,
    80,
    undefined,
    {
      quality: 9,
      enableDither: true,
      enhanceSharpness: 0,
      useLocalPalette: true
    }
  );

  const { minCodeSize, data } = extractFirstImageData(result.bytes);
  const decoded = decodeLzw(data, minCodeSize, width * height);

  assert.equal(decoded.length, width * height);
  assert.notEqual(decoded[0], decoded[width * Math.floor(height / 2)]);
});
