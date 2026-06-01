export interface CropArea {
  x: number;
  y: number;
  width: number;
  height: number;
}

// 物理坐标系配置
export interface PhysicalCoordConfig {
  enabled: boolean;
  width: number;  // 物理宽度 (mm)
  height: number; // 物理高度 (mm)
}

// 测量模式
export type MeasureMode = 'none' | 'line' | 'rect' | 'calibrate';

// 校准线段（用于推算图片物理尺寸）
export interface CalibrationLine {
  startRel: { x: number; y: number };  // 相对坐标 (0-1)
  endRel: { x: number; y: number };    // 相对坐标 (0-1)
  knownLength: number;                  // 用户输入的已知长度 (mm)
}

// 物理坐标点 (左下角为原点)
export interface PhysicalPoint {
  x: number; // mm
  y: number; // mm
}

// 线段测量结果
export interface LineMeasurement {
  start: PhysicalPoint;
  end: PhysicalPoint;
  length: number; // mm
}

// 矩形区域测量结果
export interface RectMeasurement {
  bottomLeft: PhysicalPoint;
  topRight: PhysicalPoint;
  width: number;  // mm
  height: number; // mm
  area: number;   // mm2
}

// GIF 循环模式
export type LoopMode = 'normal' | 'reverse' | 'boomerang';

// 抖动算法
export type DitherMode = 'none' | 'floyd-steinberg' | 'ordered';

// 文字水印配置
export interface WatermarkConfig {
  enabled: boolean;
  text: string;
  position: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'center';
  fontSize: number;
  color: string;
  opacity: number;
}

// 时间戳配置
export interface TimestampConfig {
  enabled: boolean;
  position: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
  fontSize: number;
  color: string;
  backgroundColor: string;
  backgroundOpacity: number;
  format: 'seconds' | 'milliseconds' | 'timecode' | 'custom';
  prefix: string;        // 前缀，如 "t = "
  suffix: string;        // 后缀，如 " s" 或 " ms"
  decimals: number;      // 小数位数
  startFrom: number;     // 起始时间偏移 (秒)
  fontFamily: string;    // 字体
}

// 色标条颜色映射
export type ColormapType = 'jet' | 'viridis' | 'coolwarm' | 'grayscale' | 'hot' | 'rainbow';

// 色标条配置
export interface ColorbarConfig {
  enabled: boolean;
  position: 'left' | 'right';
  width: number;          // 色标条宽度 (px)
  height: number;         // 色标条高度 (百分比，相对于图像高度)
  marginX: number;        // 水平边距 (px)
  marginY: number;        // 垂直边距 (px)
  minValue: number;       // 最小值
  maxValue: number;       // 最大值
  label: string;          // 标签文字，如 "FTLE (s⁻¹)"
  colormap: ColormapType; // 颜色映射
  fontSize: number;       // 字体大小
  fontColor: string;      // 字体颜色
  tickCount: number;      // 刻度数量
  decimals: number;       // 数值小数位数
  backgroundColor: string;     // 背景颜色
  backgroundOpacity: number;   // 背景透明度
  showBorder: boolean;    // 是否显示边框
}

// 比例尺配置
export interface ScalebarConfig {
  enabled: boolean;
  position: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
  length: number;         // 比例尺代表的物理长度 (mm)
  height: number;         // 比例尺高度 (px)
  marginX: number;        // 水平边距 (px)
  marginY: number;        // 垂直边距 (px)
  color: string;          // 颜色
  fontSize: number;       // 字体大小
  fontColor: string;      // 字体颜色
  label: string;          // 自定义标签，留空则自动生成如 "10 mm"
  unit: 'mm' | 'um' | 'cm' | 'm';  // 单位
  showLabel: boolean;     // 是否显示标签
  style: 'bar' | 'line';  // 样式：实心条或线段
  physicalWidth?: number; // 图像的物理宽度 (mm)，由外部传入
}

// 预设模板
export interface Preset {
  id: string;
  name: string;
  settings: Partial<GifSettings>;
}

export interface GifSettings {
  brightness: number; // 0 to 300, default 100
  contrast: number; // 0 to 300, default 100
  saturation: number; // 0 to 200, default 100
  hueRotate: number; // 0 to 360, default 0
  blur: number; // 0 to 10, default 0
  grayscale: number; // 0 to 100, default 0
  sepia: number; // 0 to 100, default 0
  invert: number; // 0 to 100, default 0
  sharpen: boolean; // toggle
  clarity: number; // 0 to 100, default 0 - 清晰度增强
  playbackSpeed: number; // 0.5 to 2.0
  fps: number; // output FPS, default 10
  quality: number; // 1 to 10 (10 is best)
  width: number;
  // Crop settings
  cropEnabled: boolean;
  cropArea: CropArea | null;
  // Time range settings
  startTime: number;
  endTime: number;
  // Loop mode
  loopMode: LoopMode;
  // Watermark
  watermark: WatermarkConfig;
  // Timestamp
  timestamp: TimestampConfig;
  // Colorbar
  colorbar: ColorbarConfig;
  // Scalebar
  scalebar: ScalebarConfig;
  // 压缩优化
  colorCount: number; // 颜色数量 16-256
  dither: DitherMode; // 抖动算法
  lossy: number; // 有损压缩程度 0-100
  // 绘图标注
  drawing: DrawingConfig;
  // 高级编码选项
  enableDither: boolean; // 是否启用抖动（提升渐变质量）
  enhanceSharpness: number; // 锐化强度 0-1
  useLocalPalette: boolean; // 是否使用局部调色板（每帧独立调色板，更高质量）
}

export interface GifExportStats {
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

export interface ProcessingState {
  isProcessing: boolean;
  progress: number;
  error: string | null;
  resultUrl: string | null;
  aiCaption: string | null;
  isAnalysing: boolean;
  savedPath: string | null;
  resultSize?: number;
  resultStats: GifExportStats | null;
  conversionTimeMs?: number;
}

// 媒体类型
export type MediaType = 'video' | 'image' | null;

// ============ GIF 对比功能类型 ============

// 对比布局模式
export type CompareLayout = 'side-by-side' | 'top-bottom' | 'overlay';

// 单个 GIF 项目
export interface GifItem {
  id: string;
  file: File | null;
  url: string | null;
  label: string;
  width?: number;
  height?: number;
}

// GIF 对比状态
export interface GifCompareState {
  leftGif: GifItem;
  rightGif: GifItem;
  layout: CompareLayout;
  syncPlayback: boolean;
  isPlaying: boolean;
  overlayOpacity: number;  // 0-100，叠加模式下的透明度
}

// 图片信息
export interface ImageInfo {
  width: number;
  height: number;
  src: string;
}

// PyWebView API 类型
export interface PyWebViewSaveResult {
  success: boolean;
  path?: string;
  error?: string;
  canceled?: boolean;
}

export interface PyWebViewAPI {
  save_gif: (dataUrl: string, suggestedName: string) => Promise<PyWebViewSaveResult>;
  // 桌面版设置持久化（localStorage 在 about:blank 下不可用）。可选：旧构建可能没有。
  save_settings?: (settingsJson: string) => Promise<{ success: boolean; error?: string }>;
}

// ============ 绘图标注功能类型 ============

// 绘图工具类型
export type DrawingTool =
  | 'select'      // 选择/移动
  | 'text'        // 文字
  | 'rect'        // 矩形
  | 'circle'      // 圆形/椭圆
  | 'arrow'       // 箭头
  | 'line'        // 直线
  | 'freehand'    // 自由画笔
  | 'highlight'   // 高亮标记
  | 'blur';       // 模糊区域

// 文字对齐方式
export type TextAlign = 'left' | 'center' | 'right';

// 线条样式
export type StrokeStyle = 'solid' | 'dashed' | 'dotted';

// 箭头样式
export type ArrowStyle = 'none' | 'end' | 'start' | 'both';

// 基础绘图元素
export interface DrawingElementBase {
  id: string;
  type: DrawingTool;
  // 相对坐标 (0-1)，相对于画布尺寸
  x: number;
  y: number;
  // 通用样式
  strokeColor: string;
  strokeWidth: number;
  fillColor: string;
  opacity: number;
  // 时间范围（可选，用于控制元素在特定时间段显示）
  startTime?: number;  // 开始显示时间 (秒)
  endTime?: number;    // 结束显示时间 (秒)
  // 动画效果
  animation?: DrawingAnimation;
  // 层级
  zIndex: number;
  // 是否锁定
  locked: boolean;
  // 是否可见
  visible: boolean;
}

// 文字元素
export interface TextElement extends DrawingElementBase {
  type: 'text';
  text: string;
  fontSize: number;
  fontFamily: string;
  fontWeight: 'normal' | 'bold';
  fontStyle: 'normal' | 'italic';
  textAlign: TextAlign;
  lineHeight: number;
  // 文字特效
  textShadow: boolean;
  textShadowColor: string;
  textShadowBlur: number;
  textOutline: boolean;
  textOutlineColor: string;
  textOutlineWidth: number;
  // 背景
  backgroundColor: string;
  backgroundOpacity: number;
  backgroundPadding: number;
  backgroundRadius: number;
}

// 矩形元素
export interface RectElement extends DrawingElementBase {
  type: 'rect';
  width: number;   // 相对宽度 (0-1)
  height: number;  // 相对高度 (0-1)
  borderRadius: number;
  strokeStyle: StrokeStyle;
}

// 圆形/椭圆元素
export interface CircleElement extends DrawingElementBase {
  type: 'circle';
  radiusX: number;  // 相对半径 (0-1)
  radiusY: number;  // 相对半径 (0-1)，与radiusX相同时为正圆
  strokeStyle: StrokeStyle;
}

// 箭头元素
export interface ArrowElement extends DrawingElementBase {
  type: 'arrow';
  endX: number;     // 终点相对坐标
  endY: number;
  arrowStyle: ArrowStyle;
  arrowSize: number;
  strokeStyle: StrokeStyle;
}

// 直线元素
export interface LineElement extends DrawingElementBase {
  type: 'line';
  endX: number;
  endY: number;
  strokeStyle: StrokeStyle;
}

// 自由画笔元素
export interface FreehandElement extends DrawingElementBase {
  type: 'freehand';
  // 路径点数组，每个点是相对坐标
  points: Array<{ x: number; y: number }>;
  smoothing: number;  // 平滑度 0-1
}

// 高亮标记元素
export interface HighlightElement extends DrawingElementBase {
  type: 'highlight';
  width: number;
  height: number;
  // 高亮特有属性
  highlightColor: string;
  highlightOpacity: number;
}

// 模糊区域元素
export interface BlurElement extends DrawingElementBase {
  type: 'blur';
  width: number;
  height: number;
  blurAmount: number;  // 模糊程度 1-20
  // 模糊类型
  blurType: 'gaussian' | 'pixelate';
  pixelSize?: number;  // 像素化大小
}

// 绘图元素联合类型
export type DrawingElement =
  | TextElement
  | RectElement
  | CircleElement
  | ArrowElement
  | LineElement
  | FreehandElement
  | HighlightElement
  | BlurElement;

// 动画类型
export type AnimationType =
  | 'none'
  | 'fadeIn'
  | 'fadeOut'
  | 'slideIn'
  | 'slideOut'
  | 'bounce'
  | 'pulse'
  | 'typewriter';  // 仅文字

// 动画配置
export interface DrawingAnimation {
  type: AnimationType;
  duration: number;     // 动画持续时间 (秒)
  delay: number;        // 延迟开始 (秒)
  direction?: 'left' | 'right' | 'up' | 'down';  // 滑动方向
  easing?: 'linear' | 'ease' | 'ease-in' | 'ease-out' | 'ease-in-out';
}

// 绘图状态
export interface DrawingState {
  // 当前工具
  currentTool: DrawingTool;
  // 所有绘图元素
  elements: DrawingElement[];
  // 当前选中的元素ID
  selectedElementId: string | null;
  // 是否正在绘制
  isDrawing: boolean;
  // 历史记录（用于撤销/重做）
  history: DrawingElement[][];
  historyIndex: number;
  // 默认样式
  defaultStyles: DrawingDefaultStyles;
}

// 默认样式配置
export interface DrawingDefaultStyles {
  strokeColor: string;
  strokeWidth: number;
  fillColor: string;
  opacity: number;
  fontSize: number;
  fontFamily: string;
  textColor: string;
  highlightColor: string;
  arrowSize: number;
}

// 绘图配置（保存到 GifSettings）
export interface DrawingConfig {
  enabled: boolean;
  elements: DrawingElement[];
}

// Video Frame Callback types (shared between VideoPreview and useGifConverter)
export type VideoFrameCallback = (now: DOMHighResTimeStamp, metadata: VideoFrameCallbackMetadata) => void;

export interface VideoFrameCallbackMetadata {
  presentationTime: DOMHighResTimeStamp;
  expectedDisplayTime: DOMHighResTimeStamp;
  width: number;
  height: number;
  mediaTime: number;
  presentedFrames: number;
  processingDuration?: number;
}

export type HTMLVideoElementWithVFC = HTMLVideoElement & {
  requestVideoFrameCallback?(callback: VideoFrameCallback): number;
  cancelVideoFrameCallback?(handle: number): void;
};

// Global declaration for the PyWebView bridge (desktop mode)
declare global {
  interface Window {
    pywebview?: {
      api?: PyWebViewAPI;
    };
    // 桌面版由 app.py 注入的已保存设置（JSON 字符串）
    __GW_DESKTOP_SETTINGS__?: string;
  }
}
