/**
 * Capture a frame from a video element at a specific time.
 */
export const captureFrame = (video: HTMLVideoElement): string | null => {
  // 检查视频尺寸有效性
  if (video.videoWidth <= 0 || video.videoHeight <= 0) {
    console.error('Invalid video dimensions for frame capture');
    return null;
  }

  const canvas = document.createElement('canvas');
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  try {
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
    // Remove prefix for API consumption
    const parts = dataUrl.split(',');
    return parts.length > 1 ? parts[1] : null;
  } catch (error) {
    console.error('Failed to capture frame:', error);
    return null;
  }
};

/**
 * Format seconds into MM:SS
 */
export const formatTime = (seconds: number): string => {
  // 处理无效输入
  if (!isFinite(seconds) || isNaN(seconds) || seconds < 0) {
    return '0:00';
  }
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
};

/**
 * 安全获取图像数据的辅助函数
 * 减少重复的错误处理代码
 */
const safeGetImageData = (
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  operationName: string
): { imageData: ImageData; original: Uint8ClampedArray } | null => {
  try {
    const imageData = ctx.getImageData(0, 0, width, height);
    const original = new Uint8ClampedArray(imageData.data);
    return { imageData, original };
  } catch (error) {
    console.error(`Failed to get image data for ${operationName}:`, error);
    return null;
  }
};

/**
 * 钳制像素值到 0-255 范围
 */
const clampPixel = (value: number): number =>
  value < 0 ? 0 : (value > 255 ? 255 : value);

/**
 * 水印配置接口
 */
interface WatermarkOptions {
  text: string;
  position: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'center';
  fontSize: number;
  color: string;
  opacity: number;
}

/**
 * 在 Canvas 上绘制文字水印
 * @param ctx Canvas 2D 上下文
 * @param width 画布宽度
 * @param height 画布高度
 * @param options 水印配置
 */
export const applyWatermark = (
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  options: WatermarkOptions
): void => {
  if (!options.text) return;

  const { text, position, fontSize, color, opacity } = options;
  const padding = 10;

  // 设置字体和样式
  ctx.save();
  ctx.font = `bold ${fontSize}px Arial, sans-serif`;
  ctx.fillStyle = color;
  ctx.globalAlpha = opacity / 100;
  ctx.textBaseline = 'top';

  // 文字高度
  const textHeight = fontSize;

  // 计算位置
  let x: number, y: number;

  switch (position) {
    case 'top-left':
      x = padding;
      y = padding;
      ctx.textAlign = 'left';
      break;
    case 'top-right':
      x = width - padding;
      y = padding;
      ctx.textAlign = 'right';
      break;
    case 'bottom-left':
      x = padding;
      y = height - textHeight - padding;
      ctx.textAlign = 'left';
      break;
    case 'bottom-right':
      x = width - padding;
      y = height - textHeight - padding;
      ctx.textAlign = 'right';
      break;
    case 'center':
      x = width / 2;
      y = height / 2 - textHeight / 2;
      ctx.textAlign = 'center';
      break;
    default:
      x = width - padding;
      y = height - textHeight - padding;
      ctx.textAlign = 'right';
  }

  // 绘制文字阴影（增加可读性）
  ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
  ctx.shadowBlur = 4;
  ctx.shadowOffsetX = 1;
  ctx.shadowOffsetY = 1;

  // 绘制文字
  ctx.fillText(text, x, y);

  ctx.restore();
};

/**
 * 应用锐化滤镜（优化版：使用辅助函数减少重复代码）
 * @param ctx Canvas 2D 上下文
 * @param width 画布宽度
 * @param height 画布高度
 */
export const applySharpen = (
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
): void => {
  // 检查最小尺寸要求
  if (width < 3 || height < 3) return;

  const result = safeGetImageData(ctx, width, height, 'sharpening');
  if (!result) return;

  const { imageData, original } = result;
  const data = imageData.data;
  const rowBytes = width << 2; // width * 4

  // 锐化卷积核: center=5, neighbors=-1
  try {
    for (let y = 1; y < height - 1; y++) {
      const rowStart = y * rowBytes;
      for (let x = 1; x < width - 1; x++) {
        const idx = rowStart + (x << 2);
        const topIdx = idx - rowBytes;
        const bottomIdx = idx + rowBytes;

        for (let c = 0; c < 3; c++) {
          const center = original[idx + c] * 5;
          const neighbors = original[topIdx + c] + original[bottomIdx + c] +
                           original[idx - 4 + c] + original[idx + 4 + c];
          data[idx + c] = clampPixel(center - neighbors);
        }
      }
    }

    ctx.putImageData(imageData, 0, 0);
  } catch (error) {
    console.error('Error during sharpening operation:', error);
  }
};

/**
 * 应用 USM（Unsharp Mask）锐化增强清晰度（优化版：使用辅助函数）
 * @param ctx Canvas 2D 上下文
 * @param width 画布宽度
 * @param height 画布高度
 * @param amount 锐化强度 (0-100)
 */
export const applyClarity = (
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  amount: number
): void => {
  if (amount <= 0 || width < 3 || height < 3) return;

  const result = safeGetImageData(ctx, width, height, 'clarity');
  if (!result) return;

  const { imageData, original } = result;
  const data = imageData.data;
  const rowBytes = width << 2;
  const strength = amount / 100;
  const blendFactor = Math.min(strength * 1.5, 1);

  // 根据强度选择卷积核权重
  const useStrong = strength > 0.5;
  const centerWeight = useStrong ? 9 : 5;
  const neighborWeight = -1;
  const cornerWeight = useStrong ? -1 : 0;

  try {
    for (let y = 1; y < height - 1; y++) {
      const rowStart = y * rowBytes;
      for (let x = 1; x < width - 1; x++) {
        const idx = rowStart + (x << 2);
        const topIdx = idx - rowBytes;
        const bottomIdx = idx + rowBytes;

        for (let c = 0; c < 3; c++) {
          let sum = original[idx + c] * centerWeight;
          // 上下左右
          sum += (original[topIdx + c] + original[bottomIdx + c] +
                  original[idx - 4 + c] + original[idx + 4 + c]) * neighborWeight;
          // 四角（仅强模式）
          if (useStrong) {
            sum += (original[topIdx - 4 + c] + original[topIdx + 4 + c] +
                    original[bottomIdx - 4 + c] + original[bottomIdx + 4 + c]) * cornerWeight;
          }

          // 混合原始和锐化后的值
          const blended = original[idx + c] * (1 - blendFactor) + sum * blendFactor;
          data[idx + c] = clampPixel(blended);
        }
      }
    }

    ctx.putImageData(imageData, 0, 0);
  } catch (error) {
    console.error('Error during clarity enhancement:', error);
  }
};

/**
 * 时间戳配置接口
 */
interface TimestampOptions {
  position: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
  fontSize: number;
  color: string;
  backgroundColor: string;
  backgroundOpacity: number;
  format: 'seconds' | 'milliseconds' | 'timecode' | 'custom';
  prefix: string;
  suffix: string;
  decimals: number;
  startFrom: number;
  fontFamily: string;
}

/**
 * 格式化时间戳文本
 */
const formatTimestampText = (
  currentTime: number,
  options: TimestampOptions
): string => {
  const time = currentTime + options.startFrom;

  let timeStr: string;

  switch (options.format) {
    case 'milliseconds':
      timeStr = Math.round(time * 1000).toString();
      break;
    case 'timecode': {
      const mins = Math.floor(time / 60);
      const secs = time % 60;
      timeStr = `${mins.toString().padStart(2, '0')}:${secs.toFixed(options.decimals).padStart(options.decimals + 3, '0')}`;
      break;
    }
    case 'seconds':
    case 'custom':
    default:
      timeStr = time.toFixed(options.decimals);
      break;
  }

  return `${options.prefix}${timeStr}${options.suffix}`;
};

/**
 * 在 Canvas 上绘制时间戳
 * @param ctx Canvas 2D 上下文
 * @param width 画布宽度
 * @param height 画布高度
 * @param currentTime 当前时间（秒）
 * @param options 时间戳配置
 */
export const applyTimestamp = (
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  currentTime: number,
  options: TimestampOptions
): void => {
  const text = formatTimestampText(currentTime, options);
  const { position, fontSize, color, backgroundColor, backgroundOpacity, fontFamily } = options;
  const padding = 8;
  const innerPadding = 4;

  ctx.save();

  // 设置字体
  ctx.font = `${fontSize}px ${fontFamily}`;
  ctx.textBaseline = 'top';

  // 测量文字尺寸
  const metrics = ctx.measureText(text);
  const textWidth = metrics.width;
  const textHeight = fontSize;

  // 背景框尺寸
  const boxWidth = textWidth + innerPadding * 2;
  const boxHeight = textHeight + innerPadding * 2;

  // 计算位置
  let x: number, y: number;

  switch (position) {
    case 'top-left':
      x = padding;
      y = padding;
      break;
    case 'top-right':
      x = width - boxWidth - padding;
      y = padding;
      break;
    case 'bottom-left':
      x = padding;
      y = height - boxHeight - padding;
      break;
    case 'bottom-right':
      x = width - boxWidth - padding;
      y = height - boxHeight - padding;
      break;
    default:
      x = padding;
      y = padding;
  }

  // 绘制背景
  const bgAlpha = backgroundOpacity / 100;
  ctx.fillStyle = backgroundColor;
  ctx.globalAlpha = bgAlpha;
  ctx.fillRect(x, y, boxWidth, boxHeight);

  // 绘制文字
  ctx.globalAlpha = 1;
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.fillText(text, x + innerPadding, y + innerPadding);

  ctx.restore();
};

/**
 * 颜色映射类型
 */
type ColormapType = 'jet' | 'viridis' | 'coolwarm' | 'grayscale' | 'hot' | 'rainbow';

/**
 * 色标条配置接口
 */
interface ColorbarOptions {
  position: 'left' | 'right';
  width: number;
  height: number;
  marginX: number;
  marginY: number;
  minValue: number;
  maxValue: number;
  label: string;
  colormap: ColormapType;
  fontSize: number;
  fontColor: string;
  tickCount: number;
  decimals: number;
  backgroundColor: string;
  backgroundOpacity: number;
  showBorder: boolean;
}

// 预计算的颜色映射查找表（256级）
const colormapLUTs: Map<ColormapType, Uint8Array> = new Map();

/**
 * 初始化颜色映射查找表
 */
function initColormapLUT(colormap: ColormapType): Uint8Array {
  if (colormapLUTs.has(colormap)) {
    return colormapLUTs.get(colormap)!;
  }

  const lut = new Uint8Array(256 * 3);

  for (let i = 0; i < 256; i++) {
    const v = i / 255;
    const [r, g, b] = getColormapColorRaw(v, colormap);
    lut[i * 3] = r;
    lut[i * 3 + 1] = g;
    lut[i * 3 + 2] = b;
  }

  colormapLUTs.set(colormap, lut);
  return lut;
}

/**
 * 颜色映射函数 - 将0-1的值映射到RGB颜色（内部使用）
 */
function getColormapColorRaw(value: number, colormap: ColormapType): [number, number, number] {
  const v = value < 0 ? 0 : (value > 1 ? 1 : value);

  switch (colormap) {
    case 'jet': {
      let r, g, b;
      if (v < 0.125) {
        r = 0; g = 0; b = 0.5 + v * 4;
      } else if (v < 0.375) {
        r = 0; g = (v - 0.125) * 4; b = 1;
      } else if (v < 0.625) {
        r = (v - 0.375) * 4; g = 1; b = 1 - (v - 0.375) * 4;
      } else if (v < 0.875) {
        r = 1; g = 1 - (v - 0.625) * 4; b = 0;
      } else {
        r = 1 - (v - 0.875) * 4; g = 0; b = 0;
      }
      return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
    }

    case 'viridis': {
      const colors = [
        [68, 1, 84], [72, 40, 120], [62, 74, 137], [49, 104, 142],
        [38, 130, 142], [31, 158, 137], [53, 183, 121], [109, 205, 89],
        [180, 222, 44], [253, 231, 37]
      ];
      const idx = v * (colors.length - 1);
      const i = Math.floor(idx);
      const t = idx - i;
      const c1 = colors[Math.min(i, colors.length - 1)];
      const c2 = colors[Math.min(i + 1, colors.length - 1)];
      return [
        Math.round(c1[0] + t * (c2[0] - c1[0])),
        Math.round(c1[1] + t * (c2[1] - c1[1])),
        Math.round(c1[2] + t * (c2[2] - c1[2]))
      ];
    }

    case 'coolwarm': {
      if (v < 0.5) {
        const t = v * 2;
        return [
          Math.round(59 + t * (221 - 59)),
          Math.round(76 + t * (221 - 76)),
          Math.round(192 + t * (221 - 192))
        ];
      } else {
        const t = (v - 0.5) * 2;
        return [
          Math.round(221 + t * (180 - 221)),
          Math.round(221 + t * (4 - 221)),
          Math.round(221 + t * (38 - 221))
        ];
      }
    }

    case 'grayscale': {
      const g = Math.round(v * 255);
      return [g, g, g];
    }

    case 'hot': {
      let r, g, b;
      if (v < 0.33) {
        r = v * 3; g = 0; b = 0;
      } else if (v < 0.67) {
        r = 1; g = (v - 0.33) * 3; b = 0;
      } else {
        r = 1; g = 1; b = (v - 0.67) * 3;
      }
      return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
    }

    case 'rainbow': {
      const h = (1 - v) * 270;
      const s = 1, l = 0.5;
      const c = (1 - Math.abs(2 * l - 1)) * s;
      const x = c * (1 - Math.abs((h / 60) % 2 - 1));
      const m = l - c / 2;
      let r = 0, g = 0, b = 0;
      if (h < 60) { r = c; g = x; }
      else if (h < 120) { r = x; g = c; }
      else if (h < 180) { g = c; b = x; }
      else if (h < 240) { g = x; b = c; }
      else if (h < 300) { r = x; b = c; }
      else { r = c; b = x; }
      return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
    }

    default:
      return [Math.round(v * 255), Math.round(v * 255), Math.round(v * 255)];
  }
}

/**
 * 从查找表获取颜色（优化版）
 */
const getColormapColor = (value: number, colormap: ColormapType): [number, number, number] => {
  const lut = initColormapLUT(colormap);
  const idx = Math.round(Math.max(0, Math.min(1, value)) * 255) * 3;
  return [lut[idx], lut[idx + 1], lut[idx + 2]];
};

/**
 * 在 Canvas 上绘制色标条
 */
export const applyColorbar = (
  ctx: CanvasRenderingContext2D,
  canvasWidth: number,
  canvasHeight: number,
  options: ColorbarOptions
): void => {
  const {
    position, width: barWidth, height: barHeightPercent, marginX, marginY,
    minValue, maxValue, label, colormap, fontSize, fontColor,
    tickCount, decimals, backgroundColor, backgroundOpacity, showBorder
  } = options;

  const barHeight = Math.round(canvasHeight * barHeightPercent / 100);
  const padding = 5;
  const tickWidth = 40; // 刻度文字宽度
  const labelHeight = label ? fontSize + 5 : 0;

  // 计算总宽度和位置
  const totalWidth = barWidth + padding + tickWidth + (label ? fontSize + 5 : 0);
  const totalHeight = barHeight + 2 * padding;

  let boxX: number;
  if (position === 'left') {
    boxX = marginX;
  } else {
    boxX = canvasWidth - marginX - totalWidth;
  }
  const boxY = marginY + (canvasHeight - 2 * marginY - totalHeight) / 2;

  ctx.save();

  // 绘制背景
  if (backgroundOpacity > 0) {
    ctx.fillStyle = backgroundColor;
    ctx.globalAlpha = backgroundOpacity / 100;
    ctx.fillRect(boxX - padding, boxY - padding, totalWidth + 2 * padding, totalHeight + 2 * padding);
    ctx.globalAlpha = 1;
  }

  // 绘制色标条 - 使用 ImageData 批量绘制优化性能
  const barX = position === 'left' ? boxX : boxX;
  const barY = boxY;

  // 创建临时 canvas 用于色标条
  const barCanvas = document.createElement('canvas');
  barCanvas.width = barWidth;
  barCanvas.height = barHeight;
  const barCtx = barCanvas.getContext('2d');

  if (barCtx) {
    const imageData = barCtx.createImageData(barWidth, barHeight);
    const data = imageData.data;

    // 预获取颜色映射 LUT
    for (let i = 0; i < barHeight; i++) {
      const value = 1 - i / barHeight; // 从上到下，值从大到小
      const [r, g, b] = getColormapColor(value, colormap);

      // 填充整行
      for (let x = 0; x < barWidth; x++) {
        const idx = (i * barWidth + x) * 4;
        data[idx] = r;
        data[idx + 1] = g;
        data[idx + 2] = b;
        data[idx + 3] = 255;
      }
    }

    barCtx.putImageData(imageData, 0, 0);
    ctx.drawImage(barCanvas, barX, barY);
  }

  // 绘制边框
  if (showBorder) {
    ctx.strokeStyle = fontColor;
    ctx.lineWidth = 1;
    ctx.strokeRect(barX, barY, barWidth, barHeight);
  }

  // 绘制刻度和数值
  ctx.fillStyle = fontColor;
  ctx.font = `${fontSize}px monospace`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  const tickX = barX + barWidth + 3;

  for (let i = 0; i < tickCount; i++) {
    const t = i / (tickCount - 1);
    const y = barY + t * barHeight;
    const value = maxValue - t * (maxValue - minValue);

    // 刻度线
    ctx.beginPath();
    ctx.moveTo(barX + barWidth, y);
    ctx.lineTo(barX + barWidth + 3, y);
    ctx.strokeStyle = fontColor;
    ctx.stroke();

    // 数值
    ctx.fillText(value.toFixed(decimals), tickX, y);
  }

  // 绘制标签（垂直）
  if (label) {
    ctx.save();
    const labelX = tickX + tickWidth;
    const labelY = barY + barHeight / 2;
    ctx.translate(labelX, labelY);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(label, 0, 0);
    ctx.restore();
  }

  ctx.restore();
};

/**
 * 比例尺配置接口
 */
interface ScalebarOptions {
  position: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
  length: number;         // 物理长度
  height: number;         // 像素高度
  marginX: number;
  marginY: number;
  color: string;
  fontSize: number;
  fontColor: string;
  label: string;
  unit: 'mm' | 'um' | 'cm' | 'm';
  showLabel: boolean;
  style: 'bar' | 'line';
}

/**
 * 获取单位显示名称
 */
const getUnitLabel = (unit: string): string => {
  switch (unit) {
    case 'um': return 'μm';
    case 'mm': return 'mm';
    case 'cm': return 'cm';
    case 'm': return 'm';
    default: return unit;
  }
};

/**
 * 获取单位到mm的转换系数
 */
const getUnitToMm = (unit: string): number => {
  switch (unit) {
    case 'um': return 0.001;
    case 'mm': return 1;
    case 'cm': return 10;
    case 'm': return 1000;
    default: return 1;
  }
};

/**
 * 在 Canvas 上绘制比例尺
 * @param physicalWidth 图像的物理宽度 (mm)
 */
export const applyScalebar = (
  ctx: CanvasRenderingContext2D,
  canvasWidth: number,
  canvasHeight: number,
  physicalWidth: number,
  options: ScalebarOptions
): void => {
  if (physicalWidth <= 0) return;

  const {
    position, length, height, marginX, marginY,
    color, fontSize, fontColor, label, unit, showLabel, style
  } = options;

  // 计算比例尺的像素长度
  const lengthInMm = length * getUnitToMm(unit);
  const pixelsPerMm = canvasWidth / physicalWidth;
  const barLengthPx = Math.round(lengthInMm * pixelsPerMm);

  if (barLengthPx < 5 || barLengthPx > canvasWidth * 0.8) {
    // 比例尺太小或太大，跳过绘制
    return;
  }

  // 生成标签文本
  const labelText = label || `${length} ${getUnitLabel(unit)}`;

  ctx.save();

  // 测量文字宽度
  ctx.font = `${fontSize}px sans-serif`;
  const textWidth = ctx.measureText(labelText).width;
  const textHeight = fontSize;

  // 计算位置
  let x: number, y: number;
  const totalWidth = Math.max(barLengthPx, textWidth);
  const totalHeight = height + (showLabel ? textHeight + 4 : 0);

  switch (position) {
    case 'top-left':
      x = marginX;
      y = marginY;
      break;
    case 'top-right':
      x = canvasWidth - marginX - totalWidth;
      y = marginY;
      break;
    case 'bottom-left':
      x = marginX;
      y = canvasHeight - marginY - totalHeight;
      break;
    case 'bottom-right':
    default:
      x = canvasWidth - marginX - totalWidth;
      y = canvasHeight - marginY - totalHeight;
      break;
  }

  // 居中比例尺
  const barX = x + (totalWidth - barLengthPx) / 2;

  // 绘制比例尺
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;

  if (style === 'bar') {
    // 实心条
    ctx.fillRect(barX, y, barLengthPx, height);
  } else {
    // 线段样式 ├────┤
    const endCapHeight = height + 4;
    // 左端
    ctx.fillRect(barX, y - 2, 2, endCapHeight);
    // 中间线
    ctx.fillRect(barX, y + height / 2 - 1, barLengthPx, 2);
    // 右端
    ctx.fillRect(barX + barLengthPx - 2, y - 2, 2, endCapHeight);
  }

  // 绘制标签
  if (showLabel) {
    ctx.fillStyle = fontColor;
    ctx.font = `${fontSize}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';

    // 添加文字阴影增加可读性
    ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
    ctx.shadowBlur = 3;
    ctx.shadowOffsetX = 1;
    ctx.shadowOffsetY = 1;

    ctx.fillText(labelText, x + totalWidth / 2, y + height + 4);
  }

  ctx.restore();
};

/**
 * 绘图元素类型导入
 */
import type {
  DrawingElement,
  TextElement,
  RectElement,
  CircleElement,
  ArrowElement,
  LineElement,
  FreehandElement,
  HighlightElement,
  BlurElement
} from '../types';

/**
 * 在 Canvas 上渲染绘图标注元素
 * @param ctx Canvas 2D 上下文
 * @param width 画布宽度
 * @param height 画布高度
 * @param elements 绘图元素数组
 * @param currentTime 当前时间（秒），用于判断元素是否应该显示
 */
export const applyDrawingElements = (
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  elements: DrawingElement[],
  currentTime?: number
): void => {
  if (!elements || elements.length === 0) return;

  // 按 zIndex 排序
  const sortedElements = [...elements].sort((a, b) => a.zIndex - b.zIndex);

  for (const element of sortedElements) {
    // 检查可见性
    if (!element.visible) continue;

    // 检查时间范围（如果设置了）
    if (currentTime !== undefined) {
      if (element.startTime !== undefined && currentTime < element.startTime) continue;
      if (element.endTime !== undefined && currentTime > element.endTime) continue;
    }

    ctx.save();
    ctx.globalAlpha = element.opacity / 100;

    switch (element.type) {
      case 'text':
        renderTextElement(ctx, element as TextElement, width, height);
        break;
      case 'rect':
        renderRectElement(ctx, element as RectElement, width, height);
        break;
      case 'circle':
        renderCircleElement(ctx, element as CircleElement, width, height);
        break;
      case 'arrow':
        renderArrowElement(ctx, element as ArrowElement, width, height);
        break;
      case 'line':
        renderLineElement(ctx, element as LineElement, width, height);
        break;
      case 'freehand':
        renderFreehandElement(ctx, element as FreehandElement, width, height);
        break;
      case 'highlight':
        renderHighlightElement(ctx, element as HighlightElement, width, height);
        break;
      case 'blur':
        renderBlurElement(ctx, element as BlurElement, width, height);
        break;
    }

    ctx.restore();
  }
};

/**
 * 渲染文字元素
 */
const renderTextElement = (
  ctx: CanvasRenderingContext2D,
  element: TextElement,
  width: number,
  height: number
): void => {
  const x = element.x * width;
  const y = element.y * height;

  // 设置字体
  const fontStyle = element.fontStyle === 'italic' ? 'italic ' : '';
  const fontWeight = element.fontWeight === 'bold' ? 'bold ' : '';
  ctx.font = `${fontStyle}${fontWeight}${element.fontSize}px ${element.fontFamily}`;
  ctx.textAlign = element.textAlign;
  ctx.textBaseline = 'top';

  // 绘制背景（如果启用）
  if (element.backgroundOpacity > 0 && element.backgroundColor !== 'transparent') {
    const metrics = ctx.measureText(element.text);
    const textWidth = metrics.width;
    const textHeight = element.fontSize * element.lineHeight;
    const padding = element.backgroundPadding;

    ctx.save();
    ctx.globalAlpha = element.backgroundOpacity / 100;
    ctx.fillStyle = element.backgroundColor;

    // 根据对齐方式调整背景位置
    let bgX = x - padding;
    if (element.textAlign === 'center') {
      bgX = x - textWidth / 2 - padding;
    } else if (element.textAlign === 'right') {
      bgX = x - textWidth - padding;
    }

    if (element.backgroundRadius > 0) {
      roundRect(ctx, bgX, y - padding, textWidth + padding * 2, textHeight + padding * 2, element.backgroundRadius);
      ctx.fill();
    } else {
      ctx.fillRect(bgX, y - padding, textWidth + padding * 2, textHeight + padding * 2);
    }
    ctx.restore();
  }

  // 绘制文字阴影
  if (element.textShadow) {
    ctx.shadowColor = element.textShadowColor;
    ctx.shadowBlur = element.textShadowBlur;
    ctx.shadowOffsetX = element.textShadowBlur / 2;
    ctx.shadowOffsetY = element.textShadowBlur / 2;
  }

  // 绘制文字描边
  if (element.textOutline && element.textOutlineWidth > 0) {
    ctx.strokeStyle = element.textOutlineColor;
    ctx.lineWidth = element.textOutlineWidth * 2;
    ctx.lineJoin = 'round';
    ctx.strokeText(element.text, x, y);
  }

  // 绘制文字
  ctx.fillStyle = element.fillColor;
  ctx.fillText(element.text, x, y);
};

/**
 * 渲染矩形元素
 */
const renderRectElement = (
  ctx: CanvasRenderingContext2D,
  element: RectElement,
  width: number,
  height: number
): void => {
  const x = element.x * width;
  const y = element.y * height;
  const w = element.width * width;
  const h = element.height * height;

  // 设置线条样式
  setStrokeStyle(ctx, element.strokeStyle, element.strokeWidth);

  // 绘制填充
  if (element.fillColor !== 'transparent') {
    ctx.fillStyle = element.fillColor;
    if (element.borderRadius > 0) {
      roundRect(ctx, x, y, w, h, element.borderRadius);
      ctx.fill();
    } else {
      ctx.fillRect(x, y, w, h);
    }
  }

  // 绘制边框
  if (element.strokeWidth > 0) {
    ctx.strokeStyle = element.strokeColor;
    ctx.lineWidth = element.strokeWidth;
    if (element.borderRadius > 0) {
      roundRect(ctx, x, y, w, h, element.borderRadius);
      ctx.stroke();
    } else {
      ctx.strokeRect(x, y, w, h);
    }
  }
};

/**
 * 渲染圆形/椭圆元素
 */
const renderCircleElement = (
  ctx: CanvasRenderingContext2D,
  element: CircleElement,
  width: number,
  height: number
): void => {
  const cx = element.x * width;
  const cy = element.y * height;
  const rx = element.radiusX * width;
  const ry = element.radiusY * height;

  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);

  // 绘制填充
  if (element.fillColor !== 'transparent') {
    ctx.fillStyle = element.fillColor;
    ctx.fill();
  }

  // 绘制边框
  if (element.strokeWidth > 0) {
    setStrokeStyle(ctx, element.strokeStyle, element.strokeWidth);
    ctx.strokeStyle = element.strokeColor;
    ctx.lineWidth = element.strokeWidth;
    ctx.stroke();
  }
};

/**
 * 渲染箭头元素
 */
const renderArrowElement = (
  ctx: CanvasRenderingContext2D,
  element: ArrowElement,
  width: number,
  height: number
): void => {
  const x1 = element.x * width;
  const y1 = element.y * height;
  const x2 = element.endX * width;
  const y2 = element.endY * height;

  setStrokeStyle(ctx, element.strokeStyle, element.strokeWidth);
  ctx.strokeStyle = element.strokeColor;
  ctx.lineWidth = element.strokeWidth;
  ctx.lineCap = 'round';

  // 绘制线段
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  // 计算箭头角度
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const arrowLength = element.arrowSize;
  const arrowAngle = Math.PI / 6; // 30度

  // 绘制箭头（末端）
  if (element.arrowStyle === 'end' || element.arrowStyle === 'both') {
    ctx.fillStyle = element.strokeColor;
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(
      x2 - arrowLength * Math.cos(angle - arrowAngle),
      y2 - arrowLength * Math.sin(angle - arrowAngle)
    );
    ctx.lineTo(
      x2 - arrowLength * Math.cos(angle + arrowAngle),
      y2 - arrowLength * Math.sin(angle + arrowAngle)
    );
    ctx.closePath();
    ctx.fill();
  }

  // 绘制箭头（起点）
  if (element.arrowStyle === 'start' || element.arrowStyle === 'both') {
    const reverseAngle = angle + Math.PI;
    ctx.fillStyle = element.strokeColor;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(
      x1 - arrowLength * Math.cos(reverseAngle - arrowAngle),
      y1 - arrowLength * Math.sin(reverseAngle - arrowAngle)
    );
    ctx.lineTo(
      x1 - arrowLength * Math.cos(reverseAngle + arrowAngle),
      y1 - arrowLength * Math.sin(reverseAngle + arrowAngle)
    );
    ctx.closePath();
    ctx.fill();
  }
};

/**
 * 渲染直线元素
 */
const renderLineElement = (
  ctx: CanvasRenderingContext2D,
  element: LineElement,
  width: number,
  height: number
): void => {
  const x1 = element.x * width;
  const y1 = element.y * height;
  const x2 = element.endX * width;
  const y2 = element.endY * height;

  setStrokeStyle(ctx, element.strokeStyle, element.strokeWidth);
  ctx.strokeStyle = element.strokeColor;
  ctx.lineWidth = element.strokeWidth;
  ctx.lineCap = 'round';

  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
};

/**
 * 渲染自由画笔元素
 */
const renderFreehandElement = (
  ctx: CanvasRenderingContext2D,
  element: FreehandElement,
  width: number,
  height: number
): void => {
  if (element.points.length < 2) return;

  ctx.strokeStyle = element.strokeColor;
  ctx.lineWidth = element.strokeWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  const firstPoint = element.points[0];
  ctx.moveTo(firstPoint.x * width, firstPoint.y * height);

  for (let i = 1; i < element.points.length; i++) {
    const point = element.points[i];
    ctx.lineTo(point.x * width, point.y * height);
  }

  ctx.stroke();
};

/**
 * 渲染高亮元素
 */
const renderHighlightElement = (
  ctx: CanvasRenderingContext2D,
  element: HighlightElement,
  width: number,
  height: number
): void => {
  const x = element.x * width;
  const y = element.y * height;
  const w = element.width * width;
  const h = element.height * height;

  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = element.highlightOpacity / 100;
  ctx.fillStyle = element.highlightColor;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
};

/**
 * 渲染模糊元素
 * 注意：Canvas 2D 不支持局部模糊，这里使用像素化效果作为替代
 */
const renderBlurElement = (
  ctx: CanvasRenderingContext2D,
  element: BlurElement,
  width: number,
  height: number
): void => {
  const x = Math.floor(element.x * width);
  const y = Math.floor(element.y * height);
  const w = Math.floor(element.width * width);
  const h = Math.floor(element.height * height);

  if (w <= 0 || h <= 0) return;

  try {
    // 获取区域图像数据
    const imageData = ctx.getImageData(x, y, w, h);
    const data = imageData.data;

    if (element.blurType === 'pixelate') {
      // 像素化效果
      const pixelSize = element.pixelSize || 10;

      for (let py = 0; py < h; py += pixelSize) {
        for (let px = 0; px < w; px += pixelSize) {
          // 计算块的平均颜色
          let r = 0, g = 0, b = 0, count = 0;

          for (let dy = 0; dy < pixelSize && py + dy < h; dy++) {
            for (let dx = 0; dx < pixelSize && px + dx < w; dx++) {
              const idx = ((py + dy) * w + (px + dx)) * 4;
              r += data[idx];
              g += data[idx + 1];
              b += data[idx + 2];
              count++;
            }
          }

          r = Math.round(r / count);
          g = Math.round(g / count);
          b = Math.round(b / count);

          // 填充块
          for (let dy = 0; dy < pixelSize && py + dy < h; dy++) {
            for (let dx = 0; dx < pixelSize && px + dx < w; dx++) {
              const idx = ((py + dy) * w + (px + dx)) * 4;
              data[idx] = r;
              data[idx + 1] = g;
              data[idx + 2] = b;
            }
          }
        }
      }
    } else {
      // 高斯模糊效果（简化版：使用盒式模糊）
      const radius = Math.min(element.blurAmount, 10);
      boxBlur(data, w, h, radius);
    }

    ctx.putImageData(imageData, x, y);
  } catch (error) {
    console.error('Error applying blur effect:', error);
  }
};

/**
 * 盒式模糊算法
 */
const boxBlur = (data: Uint8ClampedArray, width: number, height: number, radius: number): void => {
  const temp = new Uint8ClampedArray(data);

  // 水平模糊
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let r = 0, g = 0, b = 0, count = 0;

      for (let dx = -radius; dx <= radius; dx++) {
        const nx = x + dx;
        if (nx >= 0 && nx < width) {
          const idx = (y * width + nx) * 4;
          r += temp[idx];
          g += temp[idx + 1];
          b += temp[idx + 2];
          count++;
        }
      }

      const idx = (y * width + x) * 4;
      data[idx] = Math.round(r / count);
      data[idx + 1] = Math.round(g / count);
      data[idx + 2] = Math.round(b / count);
    }
  }

  // 复制到临时数组
  temp.set(data);

  // 垂直模糊
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let r = 0, g = 0, b = 0, count = 0;

      for (let dy = -radius; dy <= radius; dy++) {
        const ny = y + dy;
        if (ny >= 0 && ny < height) {
          const idx = (ny * width + x) * 4;
          r += temp[idx];
          g += temp[idx + 1];
          b += temp[idx + 2];
          count++;
        }
      }

      const idx = (y * width + x) * 4;
      data[idx] = Math.round(r / count);
      data[idx + 1] = Math.round(g / count);
      data[idx + 2] = Math.round(b / count);
    }
  }
};

/**
 * 设置线条样式（实线/虚线/点线）
 */
const setStrokeStyle = (
  ctx: CanvasRenderingContext2D,
  style: 'solid' | 'dashed' | 'dotted',
  lineWidth: number
): void => {
  switch (style) {
    case 'dashed':
      ctx.setLineDash([lineWidth * 3, lineWidth * 2]);
      break;
    case 'dotted':
      ctx.setLineDash([lineWidth, lineWidth * 2]);
      break;
    default:
      ctx.setLineDash([]);
  }
};

/**
 * 绘制圆角矩形路径
 */
const roundRect = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
): void => {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
};