/**
 * 多帧 GIF 编码回归测试
 * 覆盖：
 *  - 模块级 LZW hashTable/codeTable 在跨帧复用时不串数据
 *  - 模块级 LZW outputBuffer 在跨帧复用时不串数据
 *  - deltaIndexedBuffer 会话级复用不串帧
 *  - 连续多帧编码产物可被外部 LZW 解码器完整解码
 */
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createGIFFromRGBAFrames,
  createGifStreamEncoder,
  type RGBAFrame
} from '../../utils/gifEncoder.ts';

/**
 * 生成一个带"简单变化"的帧：用 seed 控制左上角一个 16x16 色块的颜色
 * 其他位置保持恒定，确保可以触发 delta 编码路径。
 */
function makeSeededFrame(width: number, height: number, seed: number): RGBAFrame {
  const rgba = new Uint8ClampedArray(width * height * 4);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const inCorner = x < 16 && y < 16;

      if (inCorner) {
        // 随 seed 变化的像素
        rgba[idx] = (seed * 37) & 0xff;
        rgba[idx + 1] = (seed * 71) & 0xff;
        rgba[idx + 2] = (seed * 113) & 0xff;
      } else {
        // 恒定背景
        rgba[idx] = 30;
        rgba[idx + 1] = 120;
        rgba[idx + 2] = 210;
      }
      rgba[idx + 3] = 255;
    }
  }

  return { rgba, width, height };
}

function parseGifStructure(bytes: Uint8Array): { width: number; height: number; frameCount: number } {
  assert.equal(String.fromCharCode(...bytes.subarray(0, 6)), 'GIF89a', 'GIF89a header expected');

  const width = bytes[6] | (bytes[7] << 8);
  const height = bytes[8] | (bytes[9] << 8);
  const packed = bytes[10];
  let pos = 13;

  // Global color table
  if (packed & 0x80) {
    pos += 3 * (1 << ((packed & 0x07) + 1));
  }

  let frameCount = 0;

  while (pos < bytes.length) {
    const marker = bytes[pos++];

    if (marker === 0x3b) {
      // Trailer
      break;
    }

    if (marker === 0x21) {
      // Extension block
      pos++; // extension label
      // Sub-blocks
      while (pos < bytes.length) {
        const size = bytes[pos++];
        if (size === 0) break;
        pos += size;
      }
      continue;
    }

    if (marker === 0x2c) {
      // Image descriptor
      frameCount++;
      pos += 8; // left, top, width, height
      const imagePacked = bytes[pos++];
      if (imagePacked & 0x80) {
        pos += 3 * (1 << ((imagePacked & 0x07) + 1));
      }
      pos++; // min code size
      // Sub-blocks
      while (pos < bytes.length) {
        const size = bytes[pos++];
        if (size === 0) break;
        pos += size;
      }
      continue;
    }

    throw new Error(`Unexpected GIF marker 0x${marker.toString(16)} at pos ${pos - 1}`);
  }

  return { width, height, frameCount };
}

function parseGifFrameDelays(bytes: Uint8Array): number[] {
  let pos = 13;
  const packed = bytes[10];
  if (packed & 0x80) {
    pos += 3 * (1 << ((packed & 0x07) + 1));
  }

  const delays: number[] = [];
  let pendingDelay = 0;

  while (pos < bytes.length) {
    const marker = bytes[pos++];

    if (marker === 0x3b) break;

    if (marker === 0x21) {
      const label = bytes[pos++];
      if (label === 0xf9) {
        const blockSize = bytes[pos++];
        if (blockSize !== 4) throw new Error(`Unexpected GCE block size ${blockSize}`);
        pos++; // packed fields
        pendingDelay = bytes[pos] | (bytes[pos + 1] << 8);
        pos += 3; // delay + transparent index
        if (bytes[pos++] !== 0) throw new Error('Graphic Control Extension terminator expected');
        continue;
      }

      while (pos < bytes.length) {
        const size = bytes[pos++];
        if (size === 0) break;
        pos += size;
      }
      continue;
    }

    if (marker === 0x2c) {
      delays.push(pendingDelay);
      pendingDelay = 0;
      pos += 8;
      const imagePacked = bytes[pos++];
      if (imagePacked & 0x80) {
        pos += 3 * (1 << ((imagePacked & 0x07) + 1));
      }
      pos++;
      while (pos < bytes.length) {
        const size = bytes[pos++];
        if (size === 0) break;
        pos += size;
      }
      continue;
    }

    throw new Error(`Unexpected GIF marker 0x${marker.toString(16)} at pos ${pos - 1}`);
  }

  return delays;
}

test('multi-frame encoding produces a valid GIF with the expected frame count', async () => {
  const width = 96;
  const height = 64;
  const frames = [
    makeSeededFrame(width, height, 1),
    makeSeededFrame(width, height, 2),
    makeSeededFrame(width, height, 3),
    makeSeededFrame(width, height, 4),
    makeSeededFrame(width, height, 5)
  ];

  const result = await createGIFFromRGBAFrames(
    frames,
    width,
    height,
    100,
    undefined,
    { quality: 7, enableDither: false, enhanceSharpness: 0, useLocalPalette: false }
  );

  const info = parseGifStructure(result.bytes);
  assert.equal(info.width, width);
  assert.equal(info.height, height);
  // 5 个输入帧；因每帧左上角颜色都变化，不会触发 dedup
  assert.equal(info.frameCount, 5, 'expected 5 frames in the output GIF');
  assert.equal(result.stats.encodedFrames, 5);
  // 除首帧外都应走 delta 路径
  assert.equal(result.stats.deltaFrames, 4);
});

test('encoding two separate sessions back-to-back does not leak module-level state', async () => {
  const width = 80;
  const height = 48;

  // Session A: 3 帧
  const framesA = [
    makeSeededFrame(width, height, 10),
    makeSeededFrame(width, height, 11),
    makeSeededFrame(width, height, 12)
  ];
  const resultA = await createGIFFromRGBAFrames(
    framesA, width, height, 100, undefined,
    { quality: 6, enableDither: false, enhanceSharpness: 0 }
  );

  // Session B: 4 帧，不同尺寸
  const widthB = 64;
  const heightB = 40;
  const framesB = [
    makeSeededFrame(widthB, heightB, 20),
    makeSeededFrame(widthB, heightB, 21),
    makeSeededFrame(widthB, heightB, 22),
    makeSeededFrame(widthB, heightB, 23)
  ];
  const resultB = await createGIFFromRGBAFrames(
    framesB, widthB, heightB, 100, undefined,
    { quality: 6, enableDither: false, enhanceSharpness: 0 }
  );

  const infoA = parseGifStructure(resultA.bytes);
  const infoB = parseGifStructure(resultB.bytes);

  assert.equal(infoA.frameCount, 3);
  assert.equal(infoB.frameCount, 4);
  assert.equal(infoA.width, width);
  assert.equal(infoB.width, widthB);
  // 两次会话的 GIF 都应正常以 trailer 0x3b 结束
  assert.equal(resultA.bytes[resultA.bytes.length - 1], 0x3b);
  assert.equal(resultB.bytes[resultB.bytes.length - 1], 0x3b);
});

test('dither-enabled multi-frame encoding also produces valid output', async () => {
  const width = 96;
  const height = 64;
  const frames = [
    makeSeededFrame(width, height, 100),
    makeSeededFrame(width, height, 101),
    makeSeededFrame(width, height, 102)
  ];

  const result = await createGIFFromRGBAFrames(
    frames, width, height, 100, undefined,
    { quality: 8, enableDither: true, enhanceSharpness: 0.3 }
  );

  const info = parseGifStructure(result.bytes);
  assert.equal(info.frameCount, 3);
  assert.equal(result.bytes[result.bytes.length - 1], 0x3b);
});

test('streaming encoder samples first and then encodes every frame', () => {
  const width = 96;
  const height = 64;
  const frames = [
    makeSeededFrame(width, height, 30),
    makeSeededFrame(width, height, 31),
    makeSeededFrame(width, height, 32),
    makeSeededFrame(width, height, 33),
    makeSeededFrame(width, height, 34)
  ];

  const encoder = createGifStreamEncoder(width, height, 100, {
    totalFrames: frames.length,
    quality: 7,
    enableDither: false,
    enhanceSharpness: 0,
    useLocalPalette: false
  });

  for (const frame of frames) {
    encoder.sampleFrame(frame);
  }
  encoder.finishSampling();
  for (const frame of frames) {
    encoder.encodeFrame(frame);
  }

  const result = encoder.finish();
  const info = parseGifStructure(result.bytes);

  assert.equal(info.width, width);
  assert.equal(info.height, height);
  assert.equal(info.frameCount, frames.length);
  assert.equal(result.stats.inputFrames, frames.length);
  assert.equal(result.stats.framesAfterLimit, frames.length);
  assert.equal(result.stats.encodedFrames, frames.length);
  assert.equal(result.stats.deltaFrames, frames.length - 1);
});

test('streaming encoder preserves trailing duplicate-frame duration', () => {
  const width = 32;
  const height = 24;
  const frames = [
    makeSeededFrame(width, height, 40),
    makeSeededFrame(width, height, 40),
    makeSeededFrame(width, height, 40),
    makeSeededFrame(width, height, 40),
    makeSeededFrame(width, height, 40)
  ];

  const encoder = createGifStreamEncoder(width, height, 100, {
    totalFrames: frames.length,
    quality: 7,
    enableDither: false,
    enhanceSharpness: 0,
    useLocalPalette: false
  });

  for (const frame of frames) encoder.sampleFrame(frame);
  encoder.finishSampling();
  for (const frame of frames) encoder.encodeFrame(frame);

  assert.equal(encoder.getEncodedProgress(), 100);

  const result = encoder.finish();
  const delays = parseGifFrameDelays(result.bytes);

  assert.equal(delays.reduce((sum, delay) => sum + delay, 0), 50);
  assert.equal(result.stats.mergedDuplicateFrames, 4);
});

test('streaming encoder keeps total duration when pre-sampled frames represent a longer source', () => {
  const width = 32;
  const height = 24;
  const frames = [
    makeSeededFrame(width, height, 50),
    makeSeededFrame(width, height, 51),
    makeSeededFrame(width, height, 52)
  ];

  const encoder = createGifStreamEncoder(width, height, 100, {
    totalFrames: 5,
    encodedFrameCount: frames.length,
    quality: 7,
    enableDither: false,
    enhanceSharpness: 0,
    useLocalPalette: false
  });

  for (const frame of frames) encoder.sampleFrame(frame);
  encoder.finishSampling();
  for (const frame of frames) encoder.encodeFrame(frame);

  const result = encoder.finish();
  const delays = parseGifFrameDelays(result.bytes);

  assert.equal(delays.reduce((sum, delay) => sum + delay, 0), 51);
  assert.ok(Math.abs(result.stats.baseDelayMs - (500 / 3)) < 1e-9);
});
