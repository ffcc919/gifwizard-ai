import type { GifSettings, DrawingDefaultStyles } from './types.ts';

// ============ 文件类型配置 ============
export const VALID_VIDEO_TYPES = [
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/x-msvideo',
  'video/x-matroska'
] as const;

export const VALID_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'image/bmp'
] as const;

export const VALID_VIDEO_EXTENSIONS = /\.(mp4|webm|mov|avi|mkv)$/i;
export const VALID_IMAGE_EXTENSIONS = /\.(jpg|jpeg|png|gif|webp|bmp)$/i;

// ============ 尺寸配置 ============
export const PRESET_WIDTHS = [320, 480, 640, 800, 1024, 1280, 1920] as const;
export const MIN_WIDTH = 100;
export const MAX_WIDTH = 1920;
export const AUTO_OUTPUT_MAX_WIDTH = 1024;
export const MIN_CROP_SIZE = 10;

// ============ GIF 编码配置 ============
export const MAX_FRAMES = 36000; // 36000 帧 ÷ 10fps = 3600 秒（1小时）- 无实际限制
export const MAX_PIXELS_PER_FRAME = 3840 * 2160; // 支持 4K
export const MAX_OUTPUT_SIZE = 0; // 0 表示无限制

// 质量预设配置
export const MAX_CAPTURE_FRAME_MEMORY_BYTES = 512 * 1024 * 1024;

export interface QualityPreset {
  id: string;
  name: string;
  description: string;
  colorBits: number;      // 颜色量化位数 5-8
  sampleRate: number;     // 调色板采样率
  enhanceSharpness: number; // 锐化强度 0-1
  enableDither: boolean;  // 是否启用抖动
  useLocalPalette: boolean; // 是否启用局部调色板
}

export const QUALITY_PRESETS: QualityPreset[] = [
  {
    id: 'fast',
    name: '快速',
    description: '最快速度，适合预览',
    colorBits: 5,
    sampleRate: 20000,
    enhanceSharpness: 0.3,
    enableDither: false,
    useLocalPalette: false
  },
  {
    id: 'balanced',
    name: '平衡',
    description: '速度与质量平衡',
    colorBits: 6,
    sampleRate: 40000,
    enhanceSharpness: 0.5,
    enableDither: false,
    useLocalPalette: false
  },
  {
    id: 'high',
    name: '高质量',
    description: '更好的色彩还原与细节保留',
    colorBits: 7,
    sampleRate: 80000,
    enhanceSharpness: 0.7,
    enableDither: true,
    useLocalPalette: false
  },
  {
    id: 'ultra',
    name: '超高质量',
    description: '增强细节与颜色层次，适合高清素材',
    colorBits: 8,
    sampleRate: 120000,
    enhanceSharpness: 0.8,
    enableDither: true,
    useLocalPalette: false
  },
  {
    id: 'lossless',
    name: '无损级',
    description: '最大程度保留细节',
    colorBits: 8,
    sampleRate: 200000,
    enhanceSharpness: 0.8,
    enableDither: true,
    useLocalPalette: true
  }
];

// ============ 渲染配置 ============
export const RENDER_THROTTLE_MS = 16.67; // ~60fps
export const TIME_UPDATE_THROTTLE_MS = 100;
export const SEEK_TOLERANCE = 0.02; // 20ms
export const FRAME_WAIT_TIMEOUT_READY = 250;
export const FRAME_WAIT_TIMEOUT_LOADING = 600;

// ============ UI 配置 ============
export const SLIDER_DEBOUNCE_MS = 32;
export const CALIBRATION_MIN_LENGTH = 0.02; // 相对坐标最小长度

// ============ 颜色配置 ============
export const COLORS = {
  measure: '#22d3ee',      // cyan-400
  calibrate: '#f59e0b',    // amber-500
  crop: '#facc15',         // yellow-400
  cropConfirmed: '#4ade80' // green-400
} as const;

// ============ 绘图工具默认样式 ============
export const DEFAULT_DRAWING_STYLES: DrawingDefaultStyles = {
  strokeColor: '#ff0000',
  strokeWidth: 3,
  fillColor: 'transparent',
  opacity: 100,
  fontSize: 24,
  fontFamily: 'Arial, sans-serif',
  textColor: '#ffffff',
  highlightColor: '#ffff00',
  arrowSize: 12
};

// ============ 可用字体列表 ============
export const AVAILABLE_FONTS = [
  { value: 'Arial, sans-serif', label: 'Arial' },
  { value: 'Helvetica, sans-serif', label: 'Helvetica' },
  { value: 'Georgia, serif', label: 'Georgia' },
  { value: 'Times New Roman, serif', label: 'Times New Roman' },
  { value: 'Courier New, monospace', label: 'Courier New' },
  { value: 'Verdana, sans-serif', label: 'Verdana' },
  { value: 'Impact, sans-serif', label: 'Impact' },
  { value: 'Comic Sans MS, cursive', label: 'Comic Sans' },
  { value: 'Microsoft YaHei, sans-serif', label: '微软雅黑' },
  { value: 'SimHei, sans-serif', label: '黑体' },
  { value: 'SimSun, serif', label: '宋体' },
  { value: 'KaiTi, serif', label: '楷体' },
] as const;

// ============ 预设颜色 ============
export const PRESET_COLORS = [
  '#ffffff', '#000000', '#ff0000', '#00ff00', '#0000ff',
  '#ffff00', '#ff00ff', '#00ffff', '#ff6600', '#9900ff',
  '#ff3366', '#33cc33', '#3366ff', '#ffcc00', '#cc33ff',
] as const;

// ============ 社交媒体平台预设 ============
export interface SocialMediaPreset {
  id: string;
  name: string;
  icon: string;
  description: string;
  settings: Partial<GifSettings>;
  maxFileSize?: number; // 最大文件大小 (bytes)
  maxDuration?: number; // 最大时长 (秒)
}

export const SOCIAL_MEDIA_PRESETS: SocialMediaPreset[] = [
  {
    id: 'wechat',
    name: '微信',
    icon: '💬',
    description: '适合微信聊天和朋友圈',
    settings: {
      width: 480,
      fps: 12,
      quality: 8,
      clarity: 20,
      playbackSpeed: 1.0
    },
    maxFileSize: 5 * 1024 * 1024, // 5MB
    maxDuration: 15
  },
  {
    id: 'weibo',
    name: '微博',
    icon: '🔥',
    description: '适合微博动图分享',
    settings: {
      width: 560,
      fps: 12,
      quality: 8,
      clarity: 20,
      playbackSpeed: 1.0
    },
    maxFileSize: 8 * 1024 * 1024, // 8MB
    maxDuration: 20
  },
  {
    id: 'douyin',
    name: '抖音/TikTok',
    icon: '🎵',
    description: '竖屏短视频风格',
    settings: {
      width: 640,
      fps: 15,
      quality: 9,
      clarity: 25,
      playbackSpeed: 1.0
    },
    maxFileSize: 10 * 1024 * 1024,
    maxDuration: 15
  },
  {
    id: 'bilibili',
    name: 'B站',
    icon: '📺',
    description: '适合B站评论和动态',
    settings: {
      width: 480,
      fps: 12,
      quality: 8,
      playbackSpeed: 1.0
    },
    maxFileSize: 5 * 1024 * 1024,
    maxDuration: 20
  },
  {
    id: 'discord',
    name: 'Discord',
    icon: '🎮',
    description: '适合 Discord 聊天',
    settings: {
      width: 480,
      fps: 15,
      quality: 7,
      clarity: 15,
      playbackSpeed: 1.0
    },
    maxFileSize: 8 * 1024 * 1024,
    maxDuration: 30
  },
  {
    id: 'twitter',
    name: 'Twitter/X',
    icon: '🐦',
    description: '适合推特分享',
    settings: {
      width: 560,
      fps: 12,
      quality: 8,
      clarity: 20,
      playbackSpeed: 1.0
    },
    maxFileSize: 15 * 1024 * 1024,
    maxDuration: 60
  },
  {
    id: 'telegram',
    name: 'Telegram',
    icon: '✈️',
    description: '适合 Telegram 贴纸和聊天',
    settings: {
      width: 560,
      fps: 12,
      quality: 8,
      clarity: 20,
      playbackSpeed: 1.0
    },
    maxFileSize: 10 * 1024 * 1024,
    maxDuration: 30
  },
  {
    id: 'emoji',
    name: '表情包',
    icon: '😂',
    description: '小尺寸表情包，适合各平台',
    settings: {
      width: 240,
      fps: 10,
      quality: 6,
      saturation: 120,
      contrast: 110,
      playbackSpeed: 1.0
    },
    maxFileSize: 1 * 1024 * 1024, // 1MB
    maxDuration: 5
  },
  {
    id: 'hd',
    name: '高清大图',
    icon: '🖼️',
    description: '高质量大尺寸 GIF',
    settings: {
      width: 1280,
      fps: 15,
      quality: 10,
      clarity: 35,
      playbackSpeed: 1.0
    },
    maxFileSize: 100 * 1024 * 1024,
    maxDuration: 60
  },
  {
    id: 'professional',
    name: '专业级',
    icon: '🎬',
    description: '最高质量，适合专业用途',
    settings: {
      width: 1920,
      fps: 20,
      quality: 10,
      clarity: 40,
      playbackSpeed: 1.0
    },
    maxFileSize: 300 * 1024 * 1024,
    maxDuration: 120
  },
  {
    id: 'longvideo',
    name: '长视频',
    icon: '📽️',
    description: '优化长视频转换，最大6分钟',
    settings: {
      width: 720,
      fps: 12,
      quality: 9,
      clarity: 30,
      playbackSpeed: 1.0
    },
    maxFileSize: 100 * 1024 * 1024,
    maxDuration: 360
  },
  {
    id: 'minimal',
    name: '极简小文件',
    icon: '📦',
    description: '最小文件大小，适合网页加载',
    settings: {
      width: 320,
      fps: 8,
      quality: 5,
      playbackSpeed: 1.2
    },
    maxFileSize: 500 * 1024, // 500KB
    maxDuration: 10
  }
];

// ============ 滤镜效果预设 ============
export interface FilterPreset {
  id: string;
  name: string;
  icon: string;
  settings: Partial<GifSettings>;
}

export const FILTER_PRESETS: FilterPreset[] = [
  {
    id: 'none',
    name: '原始',
    icon: '🔄',
    settings: {
      brightness: 100,
      contrast: 100,
      saturation: 100,
      hueRotate: 0,
      blur: 0,
      grayscale: 0,
      sepia: 0,
      invert: 0
    }
  },
  {
    id: 'vivid',
    name: '鲜艳',
    icon: '🌈',
    settings: {
      brightness: 105,
      contrast: 115,
      saturation: 140,
      hueRotate: 0
    }
  },
  {
    id: 'warm',
    name: '暖色调',
    icon: '🌅',
    settings: {
      brightness: 105,
      contrast: 105,
      saturation: 110,
      sepia: 20,
      hueRotate: -10
    }
  },
  {
    id: 'cool',
    name: '冷色调',
    icon: '❄️',
    settings: {
      brightness: 100,
      contrast: 105,
      saturation: 90,
      hueRotate: 180
    }
  },
  {
    id: 'vintage',
    name: '复古',
    icon: '📷',
    settings: {
      brightness: 95,
      contrast: 110,
      saturation: 80,
      sepia: 40
    }
  },
  {
    id: 'bw',
    name: '黑白',
    icon: '🎬',
    settings: {
      grayscale: 100,
      contrast: 110
    }
  },
  {
    id: 'dramatic',
    name: '戏剧',
    icon: '🎭',
    settings: {
      brightness: 95,
      contrast: 140,
      saturation: 120,
      clarity: 40
    }
  },
  {
    id: 'soft',
    name: '柔和',
    icon: '☁️',
    settings: {
      brightness: 105,
      contrast: 90,
      saturation: 90,
      blur: 0.5
    }
  },
  {
    id: 'cyberpunk',
    name: '赛博朋克',
    icon: '🌃',
    settings: {
      brightness: 95,
      contrast: 130,
      saturation: 150,
      hueRotate: 280
    }
  },
  {
    id: 'sunset',
    name: '日落',
    icon: '🌇',
    settings: {
      brightness: 100,
      contrast: 110,
      saturation: 130,
      sepia: 30,
      hueRotate: -20
    }
  },
  {
    id: 'negative',
    name: '负片',
    icon: '🔮',
    settings: {
      invert: 100
    }
  },
  {
    id: 'faded',
    name: '褪色',
    icon: '🌫️',
    settings: {
      brightness: 110,
      contrast: 85,
      saturation: 70
    }
  }
];

// ============ 默认设置 ============
export const DEFAULT_SETTINGS: GifSettings = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  hueRotate: 0,
  blur: 0,
  grayscale: 0,
  sepia: 0,
  invert: 0,
  sharpen: false,
  clarity: 20,
  playbackSpeed: 1.0,
  fps: 12,
  quality: 9,
  width: 1024,
  cropEnabled: false,
  cropArea: null,
  startTime: 0,
  endTime: 0,
  loopMode: 'normal',
  watermark: {
    enabled: false,
    text: '',
    position: 'bottom-right',
    fontSize: 16,
    color: '#ffffff',
    opacity: 80
  },
  timestamp: {
    enabled: false,
    position: 'top-left',
    fontSize: 14,
    color: '#ffffff',
    backgroundColor: '#000000',
    backgroundOpacity: 60,
    format: 'seconds',
    prefix: 't = ',
    suffix: ' s',
    decimals: 2,
    startFrom: 0,
    fontFamily: 'monospace'
  },
  colorbar: {
    enabled: false,
    position: 'right',
    width: 20,
    height: 60,
    marginX: 10,
    marginY: 20,
    minValue: 0,
    maxValue: 1,
    label: '',
    colormap: 'jet',
    fontSize: 11,
    fontColor: '#ffffff',
    tickCount: 5,
    decimals: 2,
    backgroundColor: '#000000',
    backgroundOpacity: 50,
    showBorder: true
  },
  scalebar: {
    enabled: false,
    position: 'bottom-right',
    length: 10,
    height: 6,
    marginX: 15,
    marginY: 15,
    color: '#ffffff',
    fontSize: 12,
    fontColor: '#ffffff',
    label: '',
    unit: 'mm',
    showLabel: true,
    style: 'bar'
  },
  colorCount: 256,
  dither: 'none',
  lossy: 0,
  drawing: {
    enabled: false,
    elements: []
  },
  // 高级编码选项
  enableDither: true,
  enhanceSharpness: 0.7,
  useLocalPalette: false
};
