import React, { memo, useState, useRef, useEffect, useCallback } from 'react';
import { Camera, ChevronLeft, ChevronRight, Download, Play, Pause, SkipBack, SkipForward } from 'lucide-react';

interface FramePreviewProps {
  videoRef: React.RefObject<HTMLVideoElement>;
  duration: number;
  startTime: number;
  endTime: number;
  fps: number;
  disabled?: boolean;
  filterString?: string;
}

const FramePreview: React.FC<FramePreviewProps> = ({
  videoRef,
  duration,
  startTime,
  endTime,
  fps,
  disabled = false,
  filterString = ''
}) => {
  const [frames, setFrames] = useState<string[]>([]);
  const [currentFrameIndex, setCurrentFrameIndex] = useState(0);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const playIntervalRef = useRef<number | null>(null);

  const effectiveEndTime = endTime > startTime ? endTime : duration;
  const clipDuration = effectiveEndTime - startTime;
  const frameInterval = 1 / fps;
  const totalFrames = Math.min(Math.ceil(clipDuration / frameInterval), 100); // 最多预览100帧

  // 生成帧预览
  const generateFrames = useCallback(async () => {
    if (!videoRef.current || !canvasRef.current || isGenerating) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    setIsGenerating(true);
    setFrames([]);

    const newFrames: string[] = [];
    const previewWidth = 160;
    const previewHeight = Math.round((video.videoHeight / video.videoWidth) * previewWidth);

    canvas.width = previewWidth;
    canvas.height = previewHeight;

    // 只生成关键帧预览（最多20帧）
    const step = Math.max(1, Math.floor(totalFrames / 20));
    const framesToGenerate = Math.min(20, totalFrames);

    for (let i = 0; i < framesToGenerate; i++) {
      const frameIndex = i * step;
      const time = startTime + frameIndex * frameInterval;

      if (time > effectiveEndTime) break;

      try {
        await new Promise<void>((resolve) => {
          const onSeeked = () => {
            video.removeEventListener('seeked', onSeeked);
            ctx.filter = filterString || 'none';
            ctx.drawImage(video, 0, 0, previewWidth, previewHeight);
            newFrames.push(canvas.toDataURL('image/jpeg', 0.7));
            resolve();
          };
          video.addEventListener('seeked', onSeeked);
          video.currentTime = time;
        });
      } catch {
        break;
      }
    }

    setFrames(newFrames);
    setCurrentFrameIndex(0);
    setIsGenerating(false);
  }, [videoRef, startTime, effectiveEndTime, frameInterval, totalFrames, filterString]);

  // 导出当前帧
  const exportCurrentFrame = useCallback(() => {
    if (!videoRef.current || !canvasRef.current) return;

    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.filter = filterString || 'none';
    ctx.drawImage(video, 0, 0);

    const link = document.createElement('a');
    link.download = `frame_${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }, [videoRef, filterString]);

  // 播放预览
  const togglePlay = useCallback(() => {
    if (isPlaying) {
      if (playIntervalRef.current) {
        clearInterval(playIntervalRef.current);
        playIntervalRef.current = null;
      }
      setIsPlaying(false);
    } else {
      setIsPlaying(true);
      playIntervalRef.current = window.setInterval(() => {
        setCurrentFrameIndex((prev) => (prev + 1) % frames.length);
      }, 1000 / fps);
    }
  }, [isPlaying, frames.length, fps]);

  // 清理
  useEffect(() => {
    return () => {
      if (playIntervalRef.current) {
        clearInterval(playIntervalRef.current);
      }
    };
  }, []);

  const goToFrame = (index: number) => {
    setCurrentFrameIndex(Math.max(0, Math.min(frames.length - 1, index)));
    if (isPlaying) {
      togglePlay();
    }
  };

  return (
    <div className={`glass-effect rounded-xl border border-slate-700/50 p-4 ${disabled ? 'opacity-50 pointer-events-none' : ''}`}>
      <div className="flex items-center justify-between mb-3">
        <h4 className="text-sm font-medium text-slate-200 flex items-center gap-2">
          <Camera className="w-4 h-4 text-cyan-400" />
          帧预览
        </h4>
        <div className="flex items-center gap-2">
          <button
            onClick={generateFrames}
            disabled={isGenerating}
            className="px-3 py-1 text-xs bg-cyan-600 hover:bg-cyan-500 rounded-md transition-colors disabled:opacity-50"
          >
            {isGenerating ? '生成中...' : '生成预览'}
          </button>
          <button
            onClick={exportCurrentFrame}
            disabled={frames.length === 0}
            className="p-1.5 bg-slate-700 hover:bg-slate-600 rounded-md transition-colors disabled:opacity-50"
            title="导出当前帧"
          >
            <Download className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 隐藏的 canvas 用于生成帧 */}
      <canvas ref={canvasRef} className="hidden" />

      {frames.length > 0 ? (
        <>
          {/* 当前帧显示 */}
          <div className="relative bg-black/50 rounded-lg overflow-hidden mb-3">
            <img
              src={frames[currentFrameIndex]}
              alt={`Frame ${currentFrameIndex + 1}`}
              className="w-full h-auto"
            />
            <div className="absolute bottom-2 right-2 px-2 py-1 bg-black/70 rounded text-xs text-white">
              {currentFrameIndex + 1} / {frames.length}
            </div>
          </div>

          {/* 控制栏 */}
          <div className="flex items-center justify-center gap-2 mb-3">
            <button
              onClick={() => goToFrame(0)}
              className="p-1.5 bg-slate-700 hover:bg-slate-600 rounded transition-colors"
              title="第一帧"
            >
              <SkipBack className="w-4 h-4" />
            </button>
            <button
              onClick={() => goToFrame(currentFrameIndex - 1)}
              className="p-1.5 bg-slate-700 hover:bg-slate-600 rounded transition-colors"
              title="上一帧"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={togglePlay}
              className={`p-2 rounded transition-colors ${
                isPlaying ? 'bg-amber-600 hover:bg-amber-500' : 'bg-indigo-600 hover:bg-indigo-500'
              }`}
              title={isPlaying ? '暂停' : '播放'}
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </button>
            <button
              onClick={() => goToFrame(currentFrameIndex + 1)}
              className="p-1.5 bg-slate-700 hover:bg-slate-600 rounded transition-colors"
              title="下一帧"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              onClick={() => goToFrame(frames.length - 1)}
              className="p-1.5 bg-slate-700 hover:bg-slate-600 rounded transition-colors"
              title="最后一帧"
            >
              <SkipForward className="w-4 h-4" />
            </button>
          </div>

          {/* 帧缩略图 */}
          <div className="flex gap-1 overflow-x-auto pb-2 scrollbar-thin scrollbar-thumb-slate-600">
            {frames.map((frame, index) => (
              <button
                key={index}
                onClick={() => goToFrame(index)}
                className={`flex-shrink-0 w-12 h-9 rounded overflow-hidden border-2 transition-all ${
                  index === currentFrameIndex
                    ? 'border-indigo-500 ring-1 ring-indigo-500'
                    : 'border-transparent hover:border-slate-500'
                }`}
              >
                <img src={frame} alt={`Thumb ${index}`} className="w-full h-full object-cover" />
              </button>
            ))}
          </div>
        </>
      ) : (
        <div className="text-center py-8 text-slate-500 text-sm">
          点击"生成预览"查看 GIF 帧效果
        </div>
      )}
    </div>
  );
};

export default memo(FramePreview);
