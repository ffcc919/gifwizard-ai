import React, { memo, useMemo } from 'react';
import { GifSettings } from '../types';
import { FileWarning, TrendingDown, TrendingUp, AlertTriangle, CheckCircle, Info } from 'lucide-react';
import { estimateGifSize, formatFileSize } from '../utils/gifEncoder';
import { getCaptureFrameBudget } from '../utils/gifSizing';

interface SizeEstimatorProps {
  settings: GifSettings;
  duration: number; // 视频总时长
  videoWidth: number;
  videoHeight: number;
  disabled?: boolean;
}

interface OptimizationTip {
  type: 'warning' | 'info' | 'success';
  message: string;
  action?: string;
}

const SizeEstimator: React.FC<SizeEstimatorProps> = ({
  settings,
  duration,
  videoWidth,
  videoHeight,
  disabled = false
}) => {
  const analysis = useMemo(() => {
    const startTime = settings.startTime || 0;
    const endTime = settings.endTime > startTime ? settings.endTime : duration;
    const clipDuration = endTime - startTime;

    if (clipDuration <= 0 || !videoWidth || !videoHeight) {
      return null;
    }

    const fps = settings.fps || 10;
    const width = settings.width || 480;
    const quality = settings.quality || 8;
    const playbackSpeed = settings.playbackSpeed || 1;

    // 计算实际帧数
    const frameInterval = 1 / fps;
    const step = frameInterval / playbackSpeed;
    const requestedFrames = Math.ceil(clipDuration / step);

    // 计算输出高度
    let sourceW = videoWidth;
    let sourceH = videoHeight;
    if (settings.cropEnabled && settings.cropArea) {
      sourceW = Math.floor(settings.cropArea.width * videoWidth);
      sourceH = Math.floor(settings.cropArea.height * videoHeight);
    }
    const ratio = sourceH / sourceW;
    const height = Math.floor(width * ratio);
    const frameBudget = getCaptureFrameBudget({
      requestedFrames,
      width,
      height
    });
    const estimatedFrames = frameBudget.maxFramesPlanned;

    // 预估文件大小
    const estimatedSize = estimateGifSize(width, height, estimatedFrames, quality);

    // 生成优化建议
    const tips: OptimizationTip[] = [];

    if (frameBudget.memoryLimited) {
      tips.push({
        type: 'info',
        message: `将流式处理 ${requestedFrames} 帧`,
        action: '不会因内存预算截断片段；高分辨率或高 FPS 会增加转换时间'
      });
    }

    // 文件大小提示 - 仅作为参考信息，无限制
    if (estimatedSize > 200 * 1024 * 1024) {
      tips.push({
        type: 'info',
        message: `预估文件较大 (${formatFileSize(estimatedSize)})`,
        action: '确保有足够内存，转换可能需要较长时间'
      });
    } else if (estimatedSize > 50 * 1024 * 1024) {
      tips.push({
        type: 'info',
        message: '文件较大，适合本地保存',
        action: '高质量输出，转换可能需要一些时间'
      });
    } else if (estimatedSize < 5 * 1024 * 1024) {
      tips.push({
        type: 'success',
        message: '文件大小适中，适合各种用途'
      });
    }

    // 帧率建议
    if (fps > 20 && clipDuration > 5) {
      tips.push({
        type: 'info',
        message: `高帧率 (${fps}fps) 会增加文件大小`,
        action: '对于长视频，建议使用 10-15fps'
      });
    }

    // 分辨率建议
    if (width > 960 && estimatedSize > 5 * 1024 * 1024) {
      tips.push({
        type: 'info',
        message: '高分辨率是文件大的主要原因',
        action: '优先尝试 640px 或 800px，在清晰度和体积之间更平衡'
      });
    }

    // 时长建议
    if (clipDuration > 30) {
      tips.push({
        type: 'warning',
        message: `视频较长 (${clipDuration.toFixed(1)}s)`,
        action: '建议截取精华片段，控制在 10s 以内'
      });
    }

    // 质量建议
    if (quality >= 9 && estimatedSize > 5 * 1024 * 1024) {
      tips.push({
        type: 'info',
        message: '超高质量设置',
        action: '质量 7-8 通常视觉差异不大'
      });
    }

    // 帧数提示 - 仅作为参考
    if (estimatedFrames >= 10000) {
      tips.push({
        type: 'info',
        message: `帧数较多 (${estimatedFrames}帧)`,
        action: '转换时间可能较长，请耐心等待'
      });
    }

    return {
      estimatedSize,
      estimatedFrames,
      width,
      height,
      clipDuration,
      fps,
      tips
    };
  }, [settings, duration, videoWidth, videoHeight]);

  if (!analysis || disabled) {
    return null;
  }

  const getSizeColor = (size: number) => {
    if (size > 500 * 1024 * 1024) return 'text-purple-400';
    if (size > 200 * 1024 * 1024) return 'text-blue-400';
    if (size > 50 * 1024 * 1024) return 'text-cyan-400';
    return 'text-green-400';
  };

  const getSizeIcon = (size: number) => {
    if (size > 200 * 1024 * 1024) return <TrendingUp className="w-4 h-4 text-purple-400" />;
    if (size > 50 * 1024 * 1024) return <TrendingUp className="w-4 h-4 text-blue-400" />;
    return <TrendingDown className="w-4 h-4 text-green-400" />;
  };

  return (
    <div className="glass-effect rounded-xl border border-slate-700/50 p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-medium text-slate-200 flex items-center gap-2">
          <FileWarning className="w-4 h-4 text-amber-400" />
          输出预估
        </h4>
        {getSizeIcon(analysis.estimatedSize)}
      </div>

      {/* 主要指标 */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-slate-800/50 rounded-lg p-3">
          <div className="text-xs text-slate-400 mb-1">预估大小</div>
          <div className={`text-lg font-bold ${getSizeColor(analysis.estimatedSize)}`}>
            {formatFileSize(analysis.estimatedSize)}
          </div>
        </div>
        <div className="bg-slate-800/50 rounded-lg p-3">
          <div className="text-xs text-slate-400 mb-1">总帧数</div>
          <div className="text-lg font-bold text-slate-200">
            {analysis.estimatedFrames}
            <span className="text-xs text-slate-400 ml-1">帧</span>
          </div>
        </div>
      </div>

      {/* 详细参数 */}
      <div className="flex flex-wrap gap-2 text-xs">
        <span className="px-2 py-1 bg-slate-800/50 rounded text-slate-300">
          {analysis.width} × {analysis.height}
        </span>
        <span className="px-2 py-1 bg-slate-800/50 rounded text-slate-300">
          {analysis.fps} fps
        </span>
        <span className="px-2 py-1 bg-slate-800/50 rounded text-slate-300">
          {analysis.clipDuration.toFixed(1)}s
        </span>
        <span className="px-2 py-1 bg-slate-800/50 rounded text-slate-300">
          质量 {settings.quality}
        </span>
      </div>

      {/* 优化建议 */}
      {analysis.tips.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-slate-700/50">
          {analysis.tips.map((tip, index) => (
            <div
              key={index}
              className={`flex items-start gap-2 text-xs p-2 rounded-lg ${
                tip.type === 'warning'
                  ? 'bg-amber-900/20 text-amber-200'
                  : tip.type === 'success'
                  ? 'bg-green-900/20 text-green-200'
                  : 'bg-slate-800/50 text-slate-300'
              }`}
            >
              {tip.type === 'warning' ? (
                <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              ) : tip.type === 'success' ? (
                <CheckCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              ) : (
                <Info className="w-4 h-4 flex-shrink-0 mt-0.5" />
              )}
              <div>
                <div>{tip.message}</div>
                {tip.action && (
                  <div className="text-slate-400 mt-0.5">{tip.action}</div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default memo(SizeEstimator);
