/**
 * 纯浏览器 GIF 编码器
 * 基于 GIF89a 规范实现，优化内存使用
 * 使用全局调色板 + 最近邻量化 (无抖动) 以消除视频闪烁
 */

import { MAX_FRAMES } from '../constants.ts';

// 重新导出 MAX_FRAMES 以保持向后兼容
export { MAX_FRAMES };

// 单帧最大像素数 - 支持 4K
const MAX_PIXELS_PER_FRAME = 3840 * 2160;

export interface GifEncodeOptions {
  quality?: number; // 1-10
  abortSignal?: AbortSignal;
  enableDither?: boolean; // 是否启用抖动
  enhanceSharpness?: number; // 锐化强度 0-1
  useLocalPalette?: boolean; // 是否使用局部调色板（更高质量但文件更大）
}

export interface GifEncodeStats {
  inputFrames: number;
  framesAfterLimit: number;
  encodedFrames: number;
  mergedDuplicateFrames: number;
  deltaFrames: number;
  frameSkip: number;
  quality: number;
  colorBits: number;
  inputDelayMs: number;
  baseDelayMs: number;
}

export interface GifEncodeResult {
  bytes: Uint8Array;
  stats: GifEncodeStats;
}

export interface GifStreamEncoderOptions extends GifEncodeOptions {
  totalFrames?: number;
  encodedFrameCount?: number;
}

export interface GifStreamEncoder {
  sampleFrame(frame: RGBAFrame): void;
  finishSampling(): void;
  encodeFrame(frame: RGBAFrame): void;
  finish(): GifEncodeResult;
  getEncodedProgress(): number;
}

export type RGBAFrame = {
  rgba: Uint8ClampedArray;
  width: number;
  height: number;
};

/**
 * 预估 GIF 文件大小（字节）
 * @param width 宽度
 * @param height 高度
 * @param frameCount 帧数
 * @param quality 质量 1-10
 * @returns 预估大小（字节）
 */
export function estimateGifSize(
  width: number,
  height: number,
  frameCount: number,
  quality: number
): number {
  // GIF 压缩率大约在 0.3-0.8 之间，取决于图像复杂度
  // 质量越高，颜色越多，压缩率越低
  const compressionRatio = 0.3 + (quality / 10) * 0.4;

  // 每帧原始大小 = 宽 * 高 * 1字节（索引色）
  const rawFrameSize = width * height;

  // 压缩后每帧大小
  const compressedFrameSize = rawFrameSize * compressionRatio;

  // 头部 + 调色板 + 帧数据
  const headerSize = 800; // GIF 头部 + 全局调色板
  const frameOverhead = 20; // 每帧的控制块开销

  return Math.round(headerSize + frameCount * (compressedFrameSize + frameOverhead));
}

/**
 * 格式化文件大小
 */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

const clampQuality = (q: number) => Math.max(1, Math.min(10, Math.round(q)));

const qualityToColorBits = (quality: number) => {
  // 高质量模式始终使用 8-bit 全精度
  // 低质量模式使用降采样加速
  if (quality <= 2) return 6;  // 64 级 - 快速模式
  if (quality <= 5) return 7;  // 128 级 - 平衡模式
  return 8; // 256 级 - 高质量始终使用全精度
};

const qualityToTargetSamples = (quality: number) => {
  // 高质量时采样所有像素（返回 Infinity 表示全采样）
  if (quality <= 2) return 50000;       // 快速模式
  if (quality <= 5) return 150000;      // 平衡模式
  if (quality <= 7) return 500000;      // 高质量
  if (quality <= 9) return 2000000;     // 超高质量
  return Infinity; // 质量10：采样所有像素
};

// 颜色查找缓存管理器
// 封装全局状态，提供更好的生命周期管理
class ColorLUTManager {
  private lut: Map<number, number> | null = null;

  get(): Map<number, number> {
    if (!this.lut) {
      this.lut = new Map();
    }
    return this.lut;
  }

  reset(): void {
    if (this.lut) {
      this.lut.clear();
      this.lut = null;
    }
  }

  has(): boolean {
    return this.lut !== null;
  }
}

// 单例实例
const colorLUTManager = new ColorLUTManager();

// 细节增强算法 - 多级锐化 + 边缘增强 + 局部对比度增强
function enhanceDetails(pixels: Uint8ClampedArray, width: number, height: number, strength: number = 0.5, outputBuffer?: Uint8ClampedArray): Uint8ClampedArray {
  // 对于小图像或无效参数跳过增强
  if (width < 10 || height < 10 || strength <= 0) {
    return pixels;
  }

  const rowBytes = width * 4;
  const enhancedPixels = outputBuffer && outputBuffer.length === pixels.length
    ? outputBuffer
    : new Uint8ClampedArray(pixels.length);

  // 复制边缘像素
  enhancedPixels.set(pixels.subarray(0, rowBytes * 2));
  enhancedPixels.set(pixels.subarray((height - 2) * rowBytes), (height - 2) * rowBytes);

  // 锐化参数 - 根据强度动态调整
  const sharpAmount = 0.5 + strength * 0.8;      // 锐化量 0.5-1.3
  const edgeAmount = 0.3 + strength * 0.5;       // 边缘增强 0.3-0.8
  const clarityAmount = 0.2 + strength * 0.4;   // 清晰度增强 0.2-0.6
  const threshold = 2;                           // 降低阈值捕获更多细节

  // Laplacian 边缘检测核
  const laplacian = [
    0, -1, 0,
    -1, 4, -1,
    0, -1, 0
  ];

  for (let y = 2; y < height - 2; y++) {
    const rowStart = y * rowBytes;

    // 复制每行首尾像素
    for (let i = 0; i < 8; i++) {
      enhancedPixels[rowStart + i] = pixels[rowStart + i];
      enhancedPixels[rowStart + rowBytes - 8 + i] = pixels[rowStart + rowBytes - 8 + i];
    }

    for (let x = 2; x < width - 2; x++) {
      const idx = rowStart + x * 4;
      const topIdx = idx - rowBytes;
      const bottomIdx = idx + rowBytes;

      for (let c = 0; c < 3; c++) {
        const center = pixels[idx + c];

        // 1. 高斯模糊（用于 Unsharp Mask）
        const blur = (
          pixels[topIdx - 4 + c] + pixels[topIdx + c] * 2 + pixels[topIdx + 4 + c] +
          pixels[idx - 4 + c] * 2 + center * 4 + pixels[idx + 4 + c] * 2 +
          pixels[bottomIdx - 4 + c] + pixels[bottomIdx + c] * 2 + pixels[bottomIdx + 4 + c]
        ) / 16;

        // 2. Laplacian 边缘检测
        const edge = (
          pixels[topIdx + c] * laplacian[1] +
          pixels[idx - 4 + c] * laplacian[3] +
          center * laplacian[4] +
          pixels[idx + 4 + c] * laplacian[5] +
          pixels[bottomIdx + c] * laplacian[7]
        );

        // 3. 计算局部对比度（内联 min/max，零分配）
        let localMin = center, localMax = center;
        let n: number;
        n = pixels[topIdx - 4 + c]; if (n < localMin) localMin = n; if (n > localMax) localMax = n;
        n = pixels[topIdx + c];     if (n < localMin) localMin = n; if (n > localMax) localMax = n;
        n = pixels[topIdx + 4 + c]; if (n < localMin) localMin = n; if (n > localMax) localMax = n;
        n = pixels[idx - 4 + c];    if (n < localMin) localMin = n; if (n > localMax) localMax = n;
        n = pixels[idx + 4 + c];    if (n < localMin) localMin = n; if (n > localMax) localMax = n;
        n = pixels[bottomIdx - 4 + c]; if (n < localMin) localMin = n; if (n > localMax) localMax = n;
        n = pixels[bottomIdx + c];     if (n < localMin) localMin = n; if (n > localMax) localMax = n;
        n = pixels[bottomIdx + 4 + c]; if (n < localMin) localMin = n; if (n > localMax) localMax = n;
        const localContrast = localMax - localMin;

        // 4. Unsharp Mask 高频细节
        const highFreq = center - blur;
        const absHighFreq = highFreq < 0 ? -highFreq : highFreq;

        // 5. 组合增强
        let enhanced = center;

        // Unsharp Mask 锐化
        if (absHighFreq > threshold) {
          enhanced += highFreq * sharpAmount;
        }

        // 边缘增强（仅在边缘区域）
        if (localContrast > 15) {
          enhanced += edge * edgeAmount * 0.1;
        }

        // 局部对比度增强（清晰度）
        if (localContrast > 5 && localContrast < 100) {
          const midPoint = (localMax + localMin) / 2;
          const deviation = center - midPoint;
          enhanced += deviation * clarityAmount;
        }

        // Uint8ClampedArray 自动 clamp 到 0-255
        enhancedPixels[idx + c] = (enhanced + 0.5) | 0;
      }

      // Alpha 通道直接复制
      enhancedPixels[idx + 3] = pixels[idx + 3];
    }
  }

  return enhancedPixels;
}

// 有序抖动矩阵 (Bayer 4x4)
const BAYER_4X4 = [
  [ 0,  8,  2, 10],
  [12,  4, 14,  6],
  [ 3, 11,  1,  9],
  [15,  7, 13,  5]
];

// 颜色量化算法 - 支持可选的有序抖动
function quantizeColors(
  pixels: Uint8ClampedArray,
  palette: number[][],
  flatPalette: Uint8Array,
  colorBits: number,
  width: number,
  height: number,
  enableDither: boolean = false
): { palette: number[][]; indexed: Uint8Array } {

  const lut = colorLUTManager.get();
  const pixelCount = pixels.length >> 2;
  const indexed = new Uint8Array(pixelCount);
  const shift = 8 - colorBits;
  const levels = 1 << colorBits;
  const scale = levels > 1 ? 255 / (levels - 1) : 0;
  const colorBits2 = colorBits << 1;
  const paletteCount = palette.length;

  if (enableDither) {
    const ditherStrength = 10;

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = y * width + x;
        const dataIdx = i << 2;

        const ditherValue = (BAYER_4X4[y & 3][x & 3] / 16 - 0.5) * ditherStrength;

        let r = (pixels[dataIdx] + ditherValue + 0.5) | 0;
        let g = (pixels[dataIdx + 1] + ditherValue + 0.5) | 0;
        let b = (pixels[dataIdx + 2] + ditherValue + 0.5) | 0;

        r = r < 0 ? 0 : (r > 255 ? 255 : r);
        g = g < 0 ? 0 : (g > 255 ? 255 : g);
        b = b < 0 ? 0 : (b > 255 ? 255 : b);

        const ri = r >> shift;
        const gi = g >> shift;
        const bi = b >> shift;

        const lutIndex = (ri << colorBits2) | (gi << colorBits) | bi;
        let paletteIndex = lut.get(lutIndex);
        if (paletteIndex === undefined) {
          const rQ = (ri * scale + 0.5) | 0;
          const gQ = (gi * scale + 0.5) | 0;
          const bQ = (bi * scale + 0.5) | 0;
          paletteIndex = findNearestColorFlat(rQ, gQ, bQ, flatPalette, paletteCount);
          lut.set(lutIndex, paletteIndex);
        }
        indexed[i] = paletteIndex;
      }
    }
  } else {
    for (let i = 0, dataIdx = 0; i < pixelCount; i++, dataIdx += 4) {
      const r = pixels[dataIdx];
      const g = pixels[dataIdx + 1];
      const b = pixels[dataIdx + 2];

      const ri = r >> shift;
      const gi = g >> shift;
      const bi = b >> shift;

      const lutIndex = (ri << colorBits2) | (gi << colorBits) | bi;
      let paletteIndex = lut.get(lutIndex);
      if (paletteIndex === undefined) {
        const rQ = (ri * scale + 0.5) | 0;
        const gQ = (gi * scale + 0.5) | 0;
        const bQ = (bi * scale + 0.5) | 0;
        paletteIndex = findNearestColorFlat(rQ, gQ, bQ, flatPalette, paletteCount);
        lut.set(lutIndex, paletteIndex);
      }
      indexed[i] = paletteIndex;
    }
  }

  return { palette, indexed };
}

// 重置颜色查找表
function resetGlobalCache() {
  colorLUTManager.reset();
}

// 扁平调色板版本 — 用于帧循环中的热路径
function findNearestColorFlat(r: number, g: number, b: number, flat: Uint8Array, count: number): number {
  let minDist = Infinity;
  let nearest = 0;

  for (let i = 0, off = 0; i < count; i++, off += 3) {
    const dr = r - flat[off];
    const dg = g - flat[off + 1];
    const db = b - flat[off + 2];
    const dist = dr * dr * 2 + dg * dg * 4 + db * db * 3;

    if (dist < minDist) {
      minDist = dist;
      nearest = i;
      if (dist === 0) return i;
    }
  }

  return nearest;
}

// 查找最近颜色（排除指定索引，用于 delta 编码中避免透明色冲突）
function findNearestColorExcluding(r: number, g: number, b: number, flat: Uint8Array, count: number, excludeIndex: number): number {
  let minDist = Infinity;
  let nearest = 0;

  for (let i = 0, off = 0; i < count; i++, off += 3) {
    if (i === excludeIndex) continue;
    const dr = r - flat[off];
    const dg = g - flat[off + 1];
    const db = b - flat[off + 2];
    const dist = dr * dr * 2 + dg * dg * 4 + db * db * 3;

    if (dist < minDist) {
      minDist = dist;
      nearest = i;
      if (dist === 0) return i;
    }
  }

  return nearest;
}

// 将 number[][] 调色板转为扁平 Uint8Array(count*3)
function flattenPalette(palette: number[][]): Uint8Array {
  const flat = new Uint8Array(palette.length * 3);
  for (let i = 0, off = 0; i < palette.length; i++, off += 3) {
    flat[off] = palette[i][0];
    flat[off + 1] = palette[i][1];
    flat[off + 2] = palette[i][2];
  }
  return flat;
}

// 快速选择算法 - O(n) 复杂度找到中位数位置
function quickSelectPartition(
  colors: Array<{ r: number; g: number; b: number; count: number }>,
  left: number,
  right: number,
  axis: 'r' | 'g' | 'b'
): number {
  const pivot = colors[right][axis];
  let i = left;
  for (let j = left; j < right; j++) {
    if (colors[j][axis] < pivot) {
      [colors[i], colors[j]] = [colors[j], colors[i]];
      i++;
    }
  }
  [colors[i], colors[right]] = [colors[right], colors[i]];
  return i;
}

function quickSelect(
  colors: Array<{ r: number; g: number; b: number; count: number }>,
  left: number,
  right: number,
  k: number,
  axis: 'r' | 'g' | 'b'
): void {
  // 迭代实现：quickSelect 只会进入一侧分区，可直接用循环替代递归，
  // 避免在已排序/渐变色（如色阶、colorbar）输入下递归深度达 O(n) 导致爆栈。
  // 分区逻辑与递归版完全一致，故调色板输出逐字节不变。
  while (left < right) {
    const pivotIndex = quickSelectPartition(colors, left, right, axis);
    if (k === pivotIndex) {
      return;
    } else if (k < pivotIndex) {
      right = pivotIndex - 1;
    } else {
      left = pivotIndex + 1;
    }
  }
}

// 中位切分法构建调色板 - 使用快速选择优化
function medianCutPalette(
  colorCounts: Map<number, number>,
  colorBits: number,
  targetColors: number = 256
): number[][] {
  const levels = 1 << colorBits;
  const scale = 255 / (levels - 1);
  const colorBits2 = colorBits << 1;

  // 将颜色转换为 RGB 数组
  interface ColorBox {
    colors: Array<{ r: number; g: number; b: number; count: number }>;
    start: number;
    end: number;
    rMin: number; rMax: number;
    gMin: number; gMax: number;
    bMin: number; bMax: number;
  }

  const allColors: Array<{ r: number; g: number; b: number; count: number }> = [];

  for (const [key, count] of colorCounts) {
    const ri = (key >> colorBits2) & (levels - 1);
    const gi = (key >> colorBits) & (levels - 1);
    const bi = key & (levels - 1);
    allColors.push({
      r: Math.round(ri * scale),
      g: Math.round(gi * scale),
      b: Math.round(bi * scale),
      count
    });
  }

  if (allColors.length === 0) {
    // 返回灰度调色板
    const palette: number[][] = [];
    for (let i = 0; i < 256; i++) {
      palette.push([i, i, i]);
    }
    return palette;
  }

  // 计算颜色盒子的边界
  const calcBounds = (colors: typeof allColors, start: number, end: number): Omit<ColorBox, 'colors' | 'start' | 'end'> => {
    let rMin = 255, rMax = 0, gMin = 255, gMax = 0, bMin = 255, bMax = 0;
    for (let i = start; i <= end; i++) {
      const c = colors[i];
      if (c.r < rMin) rMin = c.r;
      if (c.r > rMax) rMax = c.r;
      if (c.g < gMin) gMin = c.g;
      if (c.g > gMax) gMax = c.g;
      if (c.b < bMin) bMin = c.b;
      if (c.b > bMax) bMax = c.b;
    }
    return { rMin, rMax, gMin, gMax, bMin, bMax };
  };

  // 初始盒子包含所有颜色
  const initialBox: ColorBox = {
    colors: allColors,
    start: 0,
    end: allColors.length - 1,
    ...calcBounds(allColors, 0, allColors.length - 1)
  };

  const boxes: ColorBox[] = [initialBox];

  // 不断切分直到达到目标颜色数
  while (boxes.length < targetColors) {
    // 找到最大范围的盒子
    let maxRangeIdx = 0;
    let maxRange = 0;

    for (let i = 0; i < boxes.length; i++) {
      const box = boxes[i];
      if (box.end - box.start < 1) continue;

      const rRange = box.rMax - box.rMin;
      const gRange = box.gMax - box.gMin;
      const bRange = box.bMax - box.bMin;
      // 绿色权重更高
      const range = rRange * 2 + gRange * 4 + bRange * 3;

      if (range > maxRange) {
        maxRange = range;
        maxRangeIdx = i;
      }
    }

    const boxToSplit = boxes[maxRangeIdx];
    if (boxToSplit.end - boxToSplit.start < 1 || maxRange === 0) break;

    // 确定切分轴
    const rRange = boxToSplit.rMax - boxToSplit.rMin;
    const gRange = boxToSplit.gMax - boxToSplit.gMin;
    const bRange = boxToSplit.bMax - boxToSplit.bMin;

    let axis: 'r' | 'g' | 'b';
    if (gRange >= rRange && gRange >= bRange) {
      axis = 'g';
    } else if (rRange >= bRange) {
      axis = 'r';
    } else {
      axis = 'b';
    }

    // 使用快速选择找到中位数位置（O(n) 而不是 O(n log n)）
    const mid = Math.floor((boxToSplit.start + boxToSplit.end) / 2);
    quickSelect(boxToSplit.colors, boxToSplit.start, boxToSplit.end, mid, axis);

    // 创建两个新盒子
    const box1: ColorBox = {
      colors: boxToSplit.colors,
      start: boxToSplit.start,
      end: mid,
      ...calcBounds(boxToSplit.colors, boxToSplit.start, mid)
    };

    const box2: ColorBox = {
      colors: boxToSplit.colors,
      start: mid + 1,
      end: boxToSplit.end,
      ...calcBounds(boxToSplit.colors, mid + 1, boxToSplit.end)
    };

    if (box1.end >= box1.start && box2.end >= box2.start) {
      boxes.splice(maxRangeIdx, 1, box1, box2);
    } else {
      break;
    }
  }

  // 从每个盒子计算平均颜色（加权平均）
  const palette: number[][] = [];

  for (const box of boxes) {
    let totalR = 0, totalG = 0, totalB = 0, totalCount = 0;
    for (let i = box.start; i <= box.end; i++) {
      const c = box.colors[i];
      totalR += c.r * c.count;
      totalG += c.g * c.count;
      totalB += c.b * c.count;
      totalCount += c.count;
    }
    if (totalCount > 0) {
      palette.push([
        Math.round(totalR / totalCount),
        Math.round(totalG / totalCount),
        Math.round(totalB / totalCount)
      ]);
    }
  }

  // 填充到 256 色
  while (palette.length < 256) {
    palette.push([0, 0, 0]);
  }

  return palette.slice(0, 256);
}

// LZW 编码 - 优化版：使用双哈希替代线性探测，减少碰撞
// 哈希表/码表在模块级复用，避免每帧 ~98KB 的临时分配
const LZW_TABLE_SIZE = 16381; // 质数，双哈希探测友好
const lzwHashTable = new Int32Array(LZW_TABLE_SIZE);
const lzwCodeTable = new Uint16Array(LZW_TABLE_SIZE);
// 输出缓冲区也在模块级复用；必要时增长。调用方会立即消费结果，无跨帧持有风险。
let lzwOutputBuffer = new Uint8Array(65536);

function lzwEncode(indexed: Uint8Array, minCodeSize: number): Uint8Array {
  const clearCode = 1 << minCodeSize;
  const eoiCode = clearCode + 1;

  // 确保输出缓冲区足够大（复用模块级 buffer）
  const initialNeeded = Math.max((indexed.length * 1.5 + 1024) | 0, 8192);
  if (lzwOutputBuffer.length < initialNeeded) {
    lzwOutputBuffer = new Uint8Array(initialNeeded);
  }
  let outputBuffer = lzwOutputBuffer;
  let outputPos = 0;

  let codeSize = minCodeSize + 1;
  let nextCode = eoiCode + 1;
  let maxCode = 1 << codeSize;

  // 复用模块级哈希表（首次每次使用前重置）
  const TABLE_SIZE = LZW_TABLE_SIZE;
  const hashTable = lzwHashTable;
  const codeTable = lzwCodeTable;
  hashTable.fill(-1);

  let bitBuffer = 0;
  let bitCount = 0;

  const ensureCapacity = (needed: number) => {
    if (outputPos + needed > outputBuffer.length) {
      const newBuffer = new Uint8Array(Math.max(outputBuffer.length * 2, outputPos + needed + 4096));
      newBuffer.set(outputBuffer.subarray(0, outputPos));
      outputBuffer = newBuffer;
      lzwOutputBuffer = newBuffer;
    }
  };

  const writeCode = (code: number) => {
    bitBuffer |= code << bitCount;
    bitCount += codeSize;
    while (bitCount >= 8) {
      // 内联 ensureCapacity(1) 消除函数调用开销
      if (outputPos + 1 > outputBuffer.length) {
        const newBuffer = new Uint8Array(Math.max(outputBuffer.length * 2, outputPos + 4097));
        newBuffer.set(outputBuffer.subarray(0, outputPos));
        outputBuffer = newBuffer;
        lzwOutputBuffer = newBuffer;
      }
      outputBuffer[outputPos++] = bitBuffer & 0xff;
      bitBuffer >>>= 8;
      bitCount -= 8;
    }
  };

  // 优化的哈希函数 - 使用位运算
  const hash1 = (prefix: number, suffix: number): number => {
    return ((prefix << 8) ^ (suffix * 259)) % TABLE_SIZE;
  };

  const hash2 = (prefix: number, suffix: number): number => {
    // 第二个哈希函数，用于探测步长，必须与 TABLE_SIZE 互质
    return 1 + ((prefix ^ (suffix << 4)) % (TABLE_SIZE - 1));
  };

  const resetDictionary = () => {
    hashTable.fill(-1);
    codeSize = minCodeSize + 1;
    nextCode = eoiCode + 1;
    maxCode = 1 << codeSize;
  };

  // 写入 Clear Code
  writeCode(clearCode);

  if (indexed.length === 0) {
    writeCode(eoiCode);
    if (bitCount > 0) {
      ensureCapacity(1);
      outputBuffer[outputPos++] = bitBuffer & 0xff;
    }
    return outputBuffer.subarray(0, outputPos);
  }

  let prefix = indexed[0];

  for (let i = 1; i < indexed.length; i++) {
    const suffix = indexed[i];
    const key = (prefix << 8) | suffix;
    let hash = hash1(prefix, suffix);
    const step = hash2(prefix, suffix);

    // 双哈希探测查找
    let probeCount = 0;
    while (hashTable[hash] !== -1 && probeCount < TABLE_SIZE) {
      if (hashTable[hash] === key) {
        prefix = codeTable[hash];
        hash = -1; // 标记找到
        break;
      }
      hash = (hash + step) % TABLE_SIZE;
      probeCount++;
    }

    if (hash !== -1) {
      // 未找到，输出当前前缀码
      writeCode(prefix);

      if (nextCode < 4096) {
        // 添加新条目
        hashTable[hash] = key;
        codeTable[hash] = nextCode++;

        // 检查是否需要增加码长
        if (nextCode > maxCode && codeSize < 12) {
          codeSize++;
          maxCode = 1 << codeSize;
        }
      } else {
        // 字典满，重置
        writeCode(clearCode);
        resetDictionary();
      }

      prefix = suffix;
    }
  }

  // 输出最后的前缀码
  writeCode(prefix);
  writeCode(eoiCode);

  // 刷新剩余的位
  if (bitCount > 0) {
    ensureCapacity(1);
    outputBuffer[outputPos++] = bitBuffer & 0xff;
  }

  return outputBuffer.subarray(0, outputPos);
}

function accumulatePaletteSamples(
  colorCounts: Map<number, number>,
  pixels: Uint8ClampedArray,
  colorBits: number,
  quality: number
): void {
  const levels = 1 << colorBits;
  const shift = 8 - colorBits;
  const colorBits2 = colorBits << 1;

  if (levels <= 1) return;

  const targetSamples = qualityToTargetSamples(quality);
  const fullSample = !isFinite(targetSamples);

  if (fullSample) {
    for (let i = 0; i < pixels.length; i += 4) {
      const ri = pixels[i] >> shift;
      const gi = pixels[i + 1] >> shift;
      const bi = pixels[i + 2] >> shift;
      const key = (ri << colorBits2) | (gi << colorBits) | bi;
      colorCounts.set(key, (colorCounts.get(key) || 0) + 1);
    }
    return;
  }

  const totalPixels = pixels.length >> 2;
  const step = Math.max(1, Math.floor(totalPixels / targetSamples)) << 2;
  for (let i = 0; i < pixels.length; i += step) {
    const ri = pixels[i] >> shift;
    const gi = pixels[i + 1] >> shift;
    const bi = pixels[i + 2] >> shift;
    const key = (ri << colorBits2) | (gi << colorBits) | bi;
    colorCounts.set(key, (colorCounts.get(key) || 0) + 1);
  }
}

function buildGlobalPaletteFromRGBAFrames(
  frames: ReadonlyArray<RGBAFrame>,
  width: number,
  height: number,
  colorBits: number,
  quality: number
): number[][] {
  const colorCounts = new Map<number, number>();
  const levels = 1 << colorBits;
  const shift = 8 - colorBits;
  const colorBits2 = colorBits << 1;

  if (levels <= 1) {
    const defaultPalette: number[][] = [];
    for (let i = 0; i < 256; i++) defaultPalette.push([i, i, i]);
    return defaultPalette;
  }

  const targetSamples = qualityToTargetSamples(quality);
  const fullSample = !isFinite(targetSamples); // 质量10时全采样

  for (const frame of frames) {
    const pixels = frame.rgba;
    const totalPixels = pixels.length >> 2;

    if (fullSample) {
      // 全采样模式 - 遍历所有像素
      for (let i = 0; i < pixels.length; i += 4) {
        const ri = pixels[i] >> shift;
        const gi = pixels[i + 1] >> shift;
        const bi = pixels[i + 2] >> shift;
        const key = (ri << colorBits2) | (gi << colorBits) | bi;
        colorCounts.set(key, (colorCounts.get(key) || 0) + 1);
      }
    } else {
      // 采样模式
      const step = Math.max(1, Math.floor(totalPixels / targetSamples)) << 2;
      for (let i = 0; i < pixels.length; i += step) {
        const ri = pixels[i] >> shift;
        const gi = pixels[i + 1] >> shift;
        const bi = pixels[i + 2] >> shift;
        const key = (ri << colorBits2) | (gi << colorBits) | bi;
        colorCounts.set(key, (colorCounts.get(key) || 0) + 1);
      }
    }
  }

  return medianCutPalette(colorCounts, colorBits, 256);
}

class StreamingGifEncoderImpl implements GifStreamEncoder {
  private readonly width: number;
  private readonly height: number;
  private readonly delay: number;
  private readonly options: GifStreamEncoderOptions;
  private readonly quality: number;
  private readonly colorBits: number;
  private readonly enableDither: boolean;
  private readonly enhanceSharpness: number;
  private readonly useLocalPalette: boolean;
  private readonly totalFrames: number;
  private readonly expectedEncodedFrames: number;
  private readonly frameSkip: number;
  private readonly sampleStride: number;
  private readonly baseDelayMs: number;
  private readonly delayTime: number;
  private readonly pixelCount: number;
  private readonly colorCounts = new Map<number, number>();
  private readonly deltaIndexedBuffer: Uint8Array;

  private sampleInputFrames = 0;
  private sampleFramesAfterLimit = 0;
  private encodeInputFrames = 0;
  private processedFramesAfterLimit = 0;
  private encodedFrames = 0;
  private mergedDuplicateFrames = 0;
  private deltaFrames = 0;
  private accumulatedDelay = 0;
  private outputBuffer = new Uint8Array(0);
  private outputPos = 0;
  private globalPalette: number[][] | null = null;
  private globalFlatPalette: Uint8Array | null = null;
  private prevIndexed: Uint8Array | null = null;
  private enhanceBuffer: Uint8ClampedArray | undefined = undefined;
  private samplingFinished = false;
  private finished = false;

  constructor(
    width: number,
    height: number,
    delay: number,
    options: GifStreamEncoderOptions = {}
  ) {
    this.width = width;
    this.height = height;
    this.delay = delay;
    this.options = options;

    resetGlobalCache();

    this.quality = clampQuality(options.quality ?? 8);
    this.colorBits = qualityToColorBits(this.quality);
    this.enableDither = options.enableDither ?? (this.quality >= 8);
    this.enhanceSharpness = options.enhanceSharpness ?? (this.quality >= 6 ? 0.7 : 0.5);
    this.useLocalPalette = options.useLocalPalette ?? (this.quality >= 9);

    if (width <= 0 || height <= 0) {
      throw new Error('Invalid size parameters');
    }

    if (!isFinite(delay) || delay <= 0) {
      throw new Error('Invalid delay parameter');
    }

    if (width * height > MAX_PIXELS_PER_FRAME) {
      throw new Error(`Resolution is too large (${width}x${height}); lower the output width`);
    }

    this.totalFrames = Math.max(0, Math.ceil(options.totalFrames ?? 0));
    const requestedEncodedFrames = Math.max(0, Math.ceil(options.encodedFrameCount ?? 0));
    this.frameSkip = requestedEncodedFrames > 0
      ? 1
      : this.totalFrames > MAX_FRAMES
        ? Math.ceil(this.totalFrames / MAX_FRAMES)
        : 1;
    this.expectedEncodedFrames = requestedEncodedFrames > 0
      ? requestedEncodedFrames
      : this.totalFrames > 0
        ? Math.ceil(this.totalFrames / this.frameSkip)
        : 0;
    this.sampleStride = this.quality >= 8
      ? 1
      : this.expectedEncodedFrames > 50
        ? Math.ceil(this.expectedEncodedFrames / 50)
        : 1;
    this.baseDelayMs = this.expectedEncodedFrames > 0
      ? delay * (this.totalFrames / this.expectedEncodedFrames)
      : delay * this.frameSkip;
    this.delayTime = Math.max(2, Math.min(0xffff, Math.round(this.baseDelayMs / 10)));
    this.pixelCount = width * height;
    this.deltaIndexedBuffer = new Uint8Array(this.pixelCount);
  }

  sampleFrame(frame: RGBAFrame): void {
    this.assertNotFinished();
    if (this.samplingFinished) {
      throw new Error('Sampling has already finished');
    }
    this.validateFrame(frame);

    const inputIndex = this.sampleInputFrames++;
    if (!this.shouldUseInputFrame(inputIndex)) return;

    const actualIndex = this.sampleFramesAfterLimit++;
    if (actualIndex % this.sampleStride !== 0) return;

    accumulatePaletteSamples(this.colorCounts, frame.rgba, this.colorBits, this.quality);
  }

  finishSampling(): void {
    this.assertNotFinished();
    if (this.samplingFinished) return;

    this.globalPalette = medianCutPalette(this.colorCounts, this.colorBits, 256);
    this.globalFlatPalette = flattenPalette(this.globalPalette);
    this.colorCounts.clear();
    colorLUTManager.reset();
    this.initializeOutput();
    this.samplingFinished = true;
  }

  encodeFrame(frame: RGBAFrame): void {
    this.assertNotFinished();
    if (!this.samplingFinished) {
      throw new Error('Sampling must finish before encoding');
    }
    if (this.options.abortSignal?.aborted) {
      throw new Error('Cancelled');
    }
    this.validateFrame(frame);

    const inputIndex = this.encodeInputFrames++;
    if (!this.shouldUseInputFrame(inputIndex)) return;

    const frameOrdinal = this.processedFramesAfterLimit++;
    const enhancedPixels = enhanceDetails(
      frame.rgba,
      this.width,
      this.height,
      this.enhanceSharpness,
      this.enhanceBuffer
    );
    if (!this.enhanceBuffer && enhancedPixels !== frame.rgba) {
      this.enhanceBuffer = enhancedPixels;
    }

    let framePalette: number[][];
    let frameFlatPalette: Uint8Array;
    if (this.useLocalPalette) {
      framePalette = this.buildLocalPalette(enhancedPixels);
      frameFlatPalette = flattenPalette(framePalette);
      colorLUTManager.reset();
    } else {
      framePalette = this.requireGlobalPalette();
      frameFlatPalette = this.requireGlobalFlatPalette();
    }

    const { indexed } = quantizeColors(
      enhancedPixels,
      framePalette,
      frameFlatPalette,
      this.colorBits,
      this.width,
      this.height,
      this.enableDither
    );

    const isFirstFrame = frameOrdinal === 0;
    const canDelta = !isFirstFrame && this.prevIndexed !== null && !this.useLocalPalette;

    if (canDelta) {
      const deltaIndexed = this.deltaIndexedBuffer;
      let unchangedCount = 0;

      for (let i = 0; i < this.pixelCount; i++) {
        if (indexed[i] === this.prevIndexed![i]) {
          deltaIndexed[i] = TRANSPARENT_INDEX;
          unchangedCount++;
        } else if (indexed[i] === TRANSPARENT_INDEX) {
          const dataIdx = i * 4;
          deltaIndexed[i] = findNearestColorExcluding(
            enhancedPixels[dataIdx],
            enhancedPixels[dataIdx + 1],
            enhancedPixels[dataIdx + 2],
            frameFlatPalette,
            framePalette.length,
            TRANSPARENT_INDEX
          );
        } else {
          deltaIndexed[i] = indexed[i];
        }
      }

      const changeRatio = 1 - (unchangedCount / this.pixelCount);
      if (changeRatio < DEDUP_THRESHOLD) {
        this.accumulatedDelay += this.delayTime;
        this.mergedDuplicateFrames++;
        return;
      }

      const totalDelay = this.delayTime + this.accumulatedDelay;
      this.accumulatedDelay = 0;
      this.writeFrameData(deltaIndexed, framePalette, totalDelay, false, true);
      this.deltaFrames++;
      this.encodedFrames++;
    } else {
      const totalDelay = this.delayTime + this.accumulatedDelay;
      this.accumulatedDelay = 0;
      this.writeFrameData(indexed, framePalette, totalDelay, isFirstFrame, false);
      this.encodedFrames++;
    }

    if (!this.useLocalPalette) {
      this.prevIndexed = indexed;
    }
  }

  finish(): GifEncodeResult {
    this.assertNotFinished();
    if (!this.samplingFinished) {
      this.finishSampling();
    }
    if (this.processedFramesAfterLimit === 0) {
      throw new Error('No frames to encode');
    }

    if (this.accumulatedDelay > 0 && this.prevIndexed && !this.useLocalPalette) {
      this.deltaIndexedBuffer.fill(TRANSPARENT_INDEX);
      this.writeFrameData(
        this.deltaIndexedBuffer,
        this.requireGlobalPalette(),
        this.accumulatedDelay,
        false,
        true
      );
      this.accumulatedDelay = 0;
      this.deltaFrames++;
      this.encodedFrames++;
    }

    this.writeByte(0x3b);

    const finalBytes = new Uint8Array(this.outputPos);
    finalBytes.set(this.outputBuffer.subarray(0, this.outputPos));
    resetGlobalCache();
    this.finished = true;

    return {
      bytes: finalBytes,
      stats: {
        inputFrames: this.getInputFrameCount(),
        framesAfterLimit: this.processedFramesAfterLimit,
        encodedFrames: this.encodedFrames,
        mergedDuplicateFrames: this.mergedDuplicateFrames,
        deltaFrames: this.deltaFrames,
        frameSkip: this.frameSkip,
        quality: this.quality,
        colorBits: this.colorBits,
        inputDelayMs: this.delay,
        baseDelayMs: this.baseDelayMs
      }
    };
  }

  getEncodedProgress(): number {
    const total = this.expectedEncodedFrames || this.getInputFrameCount();
    if (total <= 0) return 0;
    return Math.min(100, Math.round((this.encodeInputFrames / total) * 100));
  }

  private initializeOutput(): void {
    const estimatedFrames = Math.max(1, this.totalFrames || this.sampleFramesAfterLimit || 1);
    const estimatedFrameSize = Math.min(this.width * this.height * 0.8 + 100, 8 * 1024 * 1024);
    const estimatedTotalSize = 1000 + estimatedFrames * estimatedFrameSize;
    this.outputBuffer = new Uint8Array(Math.min(estimatedTotalSize, 50 * 1024 * 1024));
    this.outputPos = 0;

    this.writeBytes([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]);

    this.writeByte(this.width & 0xff);
    this.writeByte((this.width >> 8) & 0xff);
    this.writeByte(this.height & 0xff);
    this.writeByte((this.height >> 8) & 0xff);
    this.writeByte(0xf7);
    this.writeByte(0);
    this.writeByte(0);

    for (const color of this.requireGlobalPalette()) {
      this.writeByte(color[0]);
      this.writeByte(color[1]);
      this.writeByte(color[2]);
    }

    this.writeBytes([0x21, 0xff, 0x0b]);
    this.writeBytes([0x4e, 0x45, 0x54, 0x53, 0x43, 0x41, 0x50, 0x45, 0x32, 0x2e, 0x30]);
    this.writeBytes([0x03, 0x01, 0x00, 0x00, 0x00]);
  }

  private buildLocalPalette(pixels: Uint8ClampedArray): number[][] {
    const colorCounts = new Map<number, number>();
    const shift = 8 - this.colorBits;
    const levels = 1 << this.colorBits;
    const colorBits2 = this.colorBits << 1;

    for (let i = 0; i < pixels.length; i += 4) {
      const ri = pixels[i] >> shift;
      const gi = pixels[i + 1] >> shift;
      const bi = pixels[i + 2] >> shift;
      const key = (ri << colorBits2) | (gi << this.colorBits) | bi;
      colorCounts.set(key, (colorCounts.get(key) || 0) + 1);
    }

    return medianCutPalette(colorCounts, this.colorBits, 256);
  }

  private writeFrameData(
    frameIndexed: Uint8Array,
    framePalette: number[][],
    frameDelay: number,
    _isFirstFrame: boolean,
    isDelta: boolean
  ): void {
    this.writeBytes([0x21, 0xf9, 0x04]);
    this.writeByte(isDelta ? 0x05 : 0x04);
    const clampedDelay = Math.max(2, Math.min(0xffff, frameDelay));
    this.writeByte(clampedDelay & 0xff);
    this.writeByte((clampedDelay >> 8) & 0xff);
    this.writeByte(isDelta ? TRANSPARENT_INDEX : 0x00);
    this.writeByte(0x00);

    this.writeByte(0x2c);
    this.writeBytes([0x00, 0x00, 0x00, 0x00]);
    this.writeByte(this.width & 0xff);
    this.writeByte((this.width >> 8) & 0xff);
    this.writeByte(this.height & 0xff);
    this.writeByte((this.height >> 8) & 0xff);

    if (this.useLocalPalette) {
      this.writeByte(0x87);
      for (const color of framePalette) {
        this.writeByte(color[0]);
        this.writeByte(color[1]);
        this.writeByte(color[2]);
      }
    } else {
      this.writeByte(0x00);
    }

    const minCodeSize = 8;
    this.writeByte(minCodeSize);

    const lzwData = lzwEncode(frameIndexed, minCodeSize);
    let pos = 0;
    while (pos < lzwData.length) {
      const blockSize = Math.min(255, lzwData.length - pos);
      this.writeByte(blockSize);
      this.ensureCapacity(blockSize);
      this.outputBuffer.set(lzwData.subarray(pos, pos + blockSize), this.outputPos);
      this.outputPos += blockSize;
      pos += blockSize;
    }
    this.writeByte(0x00);
  }

  private ensureCapacity(needed: number): void {
    if (this.outputPos + needed > this.outputBuffer.length) {
      const newSize = Math.max(this.outputBuffer.length * 2, this.outputPos + needed + 65536);
      const newBuffer = new Uint8Array(newSize);
      newBuffer.set(this.outputBuffer.subarray(0, this.outputPos));
      this.outputBuffer = newBuffer;
    }
  }

  private writeByte(byte: number): void {
    this.ensureCapacity(1);
    this.outputBuffer[this.outputPos++] = byte;
  }

  private writeBytes(bytes: number[] | Uint8Array): void {
    this.ensureCapacity(bytes.length);
    if (bytes instanceof Uint8Array) {
      this.outputBuffer.set(bytes, this.outputPos);
      this.outputPos += bytes.length;
      return;
    }

    for (let i = 0; i < bytes.length; i++) {
      this.outputBuffer[this.outputPos++] = bytes[i];
    }
  }

  private shouldUseInputFrame(inputIndex: number): boolean {
    return inputIndex % this.frameSkip === 0;
  }

  private validateFrame(frame: RGBAFrame): void {
    if (frame.width !== this.width || frame.height !== this.height) {
      throw new Error(`Invalid frame size: got ${frame.width}x${frame.height}, expected ${this.width}x${this.height}`);
    }
    const expectedLength = this.width * this.height * 4;
    if (frame.rgba.length !== expectedLength) {
      throw new Error(`Invalid RGBA length: got ${frame.rgba.length}, expected ${expectedLength}`);
    }
  }

  private requireGlobalPalette(): number[][] {
    if (!this.globalPalette) {
      throw new Error('Global palette has not been built');
    }
    return this.globalPalette;
  }

  private requireGlobalFlatPalette(): Uint8Array {
    if (!this.globalFlatPalette) {
      throw new Error('Global palette has not been built');
    }
    return this.globalFlatPalette;
  }

  private getInputFrameCount(): number {
    return this.totalFrames || this.sampleInputFrames || this.encodeInputFrames;
  }

  private assertNotFinished(): void {
    if (this.finished) {
      throw new Error('Encoder has already finished');
    }
  }
}

const TRANSPARENT_INDEX = 255;
const DEDUP_THRESHOLD = 0.01;

export function createGifStreamEncoder(
  width: number,
  height: number,
  delay: number,
  options?: GifStreamEncoderOptions
): GifStreamEncoder {
  return new StreamingGifEncoderImpl(width, height, delay, options);
}

async function createGIFFromRGBAFramesInternal(
  frames: ReadonlyArray<RGBAFrame>,
  width: number,
  height: number,
  delay: number,
  onProgress?: (progress: number) => void,
  options?: GifEncodeOptions
): Promise<GifEncodeResult> {
  if (frames.length === 0) {
    throw new Error('No frames to encode');
  }

  const encoder = createGifStreamEncoder(width, height, delay, {
    ...options,
    totalFrames: frames.length
  });

  for (let i = 0; i < frames.length; i++) {
    if (options?.abortSignal?.aborted) {
      throw new Error('Cancelled');
    }
    encoder.sampleFrame(frames[i]);
    if (onProgress) {
      onProgress(Math.round(((i + 1) / frames.length) * 5));
    }
    if (i % 10 === 0) {
      await new Promise(resolve => setTimeout(resolve, 0));
    }
  }

  encoder.finishSampling();
  if (onProgress) onProgress(5);

  for (let i = 0; i < frames.length; i++) {
    if (options?.abortSignal?.aborted) {
      throw new Error('Cancelled');
    }
    encoder.encodeFrame(frames[i]);
    if (onProgress) {
      onProgress(10 + Math.round(((i + 1) / frames.length) * 90));
    }
    if (i % 5 === 0) {
      await new Promise(resolve => setTimeout(resolve, 0));
    }
  }

  return encoder.finish();
}

// 向后兼容包装：将 HTMLCanvasElement[] 转换为 RGBAFrame[] 后调用新实现
export async function createGIF(
  frames: HTMLCanvasElement[],
  width: number,
  height: number,
  delay: number,
  onProgress?: (progress: number) => void,
  options?: GifEncodeOptions
): Promise<GifEncodeResult> {
  const rgbaFrames: RGBAFrame[] = [];

  for (const canvas of frames) {
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;
    const imageData = ctx.getImageData(0, 0, width, height);
    rgbaFrames.push({
      rgba: imageData.data,
      width,
      height
    });
  }

  return createGIFFromRGBAFramesInternal(rgbaFrames, width, height, delay, onProgress, options);
}

// 新API：直接接受 RGBA 帧数据（供 worker 和流式编码使用）
export async function createGIFFromRGBAFrames(
  frames: ReadonlyArray<RGBAFrame>,
  width: number,
  height: number,
  delay: number,
  onProgress?: (progress: number) => void,
  options?: GifEncodeOptions
): Promise<GifEncodeResult> {
  return createGIFFromRGBAFramesInternal(frames, width, height, delay, onProgress, options);
}
