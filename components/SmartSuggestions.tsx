import React, { useMemo } from 'react';
import { Lightbulb, Zap, FileDown, Film, Sparkles } from 'lucide-react';
import { GifSettings } from '../types';

interface SmartSuggestionsProps {
  videoWidth: number;
  videoHeight: number;
  videoDuration: number;
  currentSettings: GifSettings;
  onApplySuggestion: (settings: Partial<GifSettings>) => void;
  disabled: boolean;
}

interface Suggestion {
  id: string;
  label: string;
  description: string;
  icon: React.ReactNode;
  settings: Partial<GifSettings>;
  highlight?: boolean;
}

const SmartSuggestions: React.FC<SmartSuggestionsProps> = ({
  videoWidth,
  videoHeight,
  videoDuration,
  currentSettings,
  onApplySuggestion,
  disabled
}) => {
  // 根据视频特性生成智能建议
  const suggestions = useMemo<Suggestion[]>(() => {
    const result: Suggestion[] = [];

    // 防止除零错误
    if (videoWidth <= 0 || videoHeight <= 0) {
      return result;
    }

    const aspectRatio = videoWidth / videoHeight;
    const isLongVideo = videoDuration > 10;
    const isShortVideo = videoDuration <= 3;
    const isHighRes = videoWidth >= 1920;
    const isWidescreen = aspectRatio > 2;
    const isVertical = aspectRatio < 0.7;
    const needsClarityBoost =
      !isLongVideo && (
        isHighRes ||
        isShortVideo ||
        currentSettings.quality < 9 ||
        currentSettings.clarity < 25 ||
        !currentSettings.enableDither ||
        currentSettings.enhanceSharpness < 0.75 ||
        !currentSettings.useLocalPalette
      );

    if (needsClarityBoost) {
      result.push({
        id: 'clarity-first',
        label: '清晰度优先',
        description: '优先提升边缘细节与颜色层次，适合短片和高清源',
        icon: <Sparkles className="w-4 h-4" />,
        settings: {
          quality: 10,
          clarity: Math.max(currentSettings.clarity, 30),
          enableDither: true,
          enhanceSharpness: Math.max(currentSettings.enhanceSharpness, 0.75),
          useLocalPalette: true
        },
        highlight: true
      });
    }

    // 基于视频长度的建议
    if (isLongVideo) {
      result.push({
        id: 'long-video',
        label: '长视频优化',
        description: `视频较长(${Math.round(videoDuration)}秒)，建议降低帧率和分辨率`,
        icon: <Film className="w-4 h-4" />,
        settings: {
          fps: 8,
          width: 400,
          quality: 6,
          playbackSpeed: 1.5
        },
        highlight: true
      });
    }

    if (isShortVideo) {
      result.push({
        id: 'short-video',
        label: '短视频高质量',
        description: '视频很短，可以使用高质量设置',
        icon: <Sparkles className="w-4 h-4" />,
        settings: {
          fps: 15,
          width: 640,
          quality: 10,
          clarity: 25
        }
      });
    }

    // 基于分辨率的建议
    if (isHighRes) {
      result.push({
        id: 'high-res',
        label: '高清视频',
        description: '源视频分辨率高，建议适当缩小输出',
        icon: <FileDown className="w-4 h-4" />,
        settings: {
          width: 640,
          quality: 8
        }
      });
    }

    // 基于宽高比的建议
    if (isWidescreen) {
      result.push({
        id: 'widescreen',
        label: '超宽屏适配',
        description: '超宽视频，建议使用较大宽度',
        icon: <Zap className="w-4 h-4" />,
        settings: {
          width: 800
        }
      });
    }

    if (isVertical) {
      result.push({
        id: 'vertical',
        label: '竖屏视频',
        description: '竖屏视频，建议使用较小宽度',
        icon: <Zap className="w-4 h-4" />,
        settings: {
          width: 320
        }
      });
    }

    // 通用建议 - 文件大小优化
    const estimatedFrames = Math.ceil(videoDuration * currentSettings.fps);
    const heightOverWidth = videoWidth > 0 ? videoHeight / videoWidth : 1;
    const estimatedSize = (estimatedFrames * currentSettings.width * (currentSettings.width * heightOverWidth) * 0.5) / 1024 / 1024;

    if (estimatedSize > 10) {
      result.push({
        id: 'size-warning',
        label: '文件过大警告',
        description: `预估文件约${estimatedSize.toFixed(1)}MB，建议优化`,
        icon: <FileDown className="w-4 h-4" />,
        settings: {
          width: Math.min(400, currentSettings.width),
          fps: Math.min(10, currentSettings.fps),
          quality: 6
        },
        highlight: true
      });
    }

    // 平衡建议
    result.push({
      id: 'balanced',
      label: '均衡推荐',
      description: '平衡质量和文件大小',
      icon: <Lightbulb className="w-4 h-4" />,
      settings: {
        width: videoWidth > 0 ? Math.min(480, Math.max(320, Math.floor(videoWidth / 3))) : 480,
        fps: isLongVideo ? 10 : 12,
        quality: 7,
        playbackSpeed: 1.0
      }
    });

    return result;
  }, [videoWidth, videoHeight, videoDuration, currentSettings]);

  if (suggestions.length === 0) return null;

  const containerClass = `p-4 glass-effect rounded-xl border border-amber-500/30 card-hover ${disabled ? 'opacity-50 pointer-events-none' : ''}`;

  return (
    <div className={containerClass}>
      <h3 className="text-lg font-semibold text-transparent bg-clip-text bg-gradient-to-r from-amber-400 to-orange-400 flex items-center gap-2 mb-3">
        <Lightbulb className="w-5 h-5 text-amber-400 animate-pulse" /> 智能建议
      </h3>
      <div className="space-y-2">
        {suggestions.slice(0, 3).map(suggestion => (
          <button
            key={suggestion.id}
            onClick={() => onApplySuggestion(suggestion.settings)}
            className={`w-full p-3 rounded-lg text-left transition-all hover:scale-[1.02] ${
              suggestion.highlight
                ? 'bg-gradient-to-br from-amber-900/40 to-orange-900/40 border border-amber-500/50 hover:shadow-glow'
                : 'bg-slate-800/50 hover:bg-slate-700/50 border border-slate-700/30 hover:border-indigo-500/30'
            }`}
          >
            <div className="flex items-center gap-2 mb-1">
              <span className={suggestion.highlight ? 'text-amber-400' : 'text-indigo-400'}>
                {suggestion.icon}
              </span>
              <span className={`font-medium text-sm ${suggestion.highlight ? 'text-amber-300' : 'text-slate-200'}`}>
                {suggestion.label}
              </span>
            </div>
            <p className="text-xs text-slate-500">{suggestion.description}</p>
          </button>
        ))}
      </div>
    </div>
  );
};

export default SmartSuggestions;
