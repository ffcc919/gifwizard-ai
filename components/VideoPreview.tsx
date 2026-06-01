import React, { useRef, useEffect, useCallback, useState, memo } from 'react';
import { Upload, Film, Play, Pause } from 'lucide-react';
import {
  CropArea,
  MeasureMode,
  LineMeasurement,
  RectMeasurement,
  CalibrationLine,
  PhysicalCoordConfig,
  DrawingElement,
  DrawingTool,
  HTMLVideoElementWithVFC
} from '../types';
import MeasureOverlay from './MeasureOverlay';
import DrawingCanvas from './DrawingCanvas';

interface VideoPreviewProps {
  videoRef: React.RefObject<HTMLVideoElement>;
  videoContainerRef: React.RefObject<HTMLDivElement>;
  onCanvasRefChange?: (canvas: HTMLCanvasElement | null) => void;
  videoSrc: string | null;
  filterString: string;
  isPlaying: boolean;

  // 拖拽
  isDragging: boolean;

  // 裁剪
  isCropping: boolean;
  tempCropArea: CropArea | null;
  cropEnabled: boolean;
  cropArea: CropArea | null;

  // 测量
  measureMode: MeasureMode;
  measureStart: { x: number; y: number } | null;
  tempMeasureEnd: { x: number; y: number } | null;
  lineMeasurement: LineMeasurement | null;
  rectMeasurement: RectMeasurement | null;
  calibrationLine: CalibrationLine | null;
  physicalCoord: PhysicalCoordConfig;

  // 绘图标注
  drawingElements?: DrawingElement[];
  drawingTool?: DrawingTool;
  drawingSelectedId?: string | null;
  drawingIsDrawing?: boolean;
  onDrawingSelectElement?: (id: string | null) => void;
  onDrawingStartDrawing?: () => void;
  onDrawingStopDrawing?: () => void;
  onDrawingCreateText?: (x: number, y: number) => void;
  onDrawingCreateRect?: (x: number, y: number, width: number, height: number) => void;
  onDrawingCreateCircle?: (x: number, y: number, radiusX: number, radiusY: number) => void;
  onDrawingCreateArrow?: (x: number, y: number, endX: number, endY: number) => void;
  onDrawingCreateLine?: (x: number, y: number, endX: number, endY: number) => void;
  onDrawingCreateFreehand?: (points: Array<{ x: number; y: number }>) => void;
  onDrawingCreateHighlight?: (x: number, y: number, width: number, height: number) => void;
  onDrawingCreateBlur?: (x: number, y: number, width: number, height: number) => void;
  onDrawingUpdateElement?: (id: string, updates: Partial<DrawingElement>) => void;

  // 事件处理
  onMouseDown: (e: React.MouseEvent<HTMLDivElement>) => void;
  onMouseMove: (e: React.MouseEvent<HTMLDivElement>) => void;
  onMouseUp: () => void;
  onMouseLeave: () => void;
  onLoadedMetadata: () => void;
  onTimeUpdate: () => void;
  onEnded: () => void;
  onPause: () => void;
  onPlay: () => void;
  onTogglePlay: () => void;
  onFileSelect: () => void;
}

const VideoPreview: React.FC<VideoPreviewProps> = ({
  videoRef,
  videoContainerRef,
  onCanvasRefChange,
  videoSrc,
  filterString,
  isPlaying,
  isDragging,
  isCropping,
  tempCropArea,
  cropEnabled,
  cropArea,
  measureMode,
  measureStart,
  tempMeasureEnd,
  lineMeasurement,
  rectMeasurement,
  calibrationLine,
  physicalCoord,
  // 绘图标注
  drawingElements = [],
  drawingTool = 'select',
  drawingSelectedId = null,
  drawingIsDrawing = false,
  onDrawingSelectElement,
  onDrawingStartDrawing,
  onDrawingStopDrawing,
  onDrawingCreateText,
  onDrawingCreateRect,
  onDrawingCreateCircle,
  onDrawingCreateArrow,
  onDrawingCreateLine,
  onDrawingCreateFreehand,
  onDrawingCreateHighlight,
  onDrawingCreateBlur,
  onDrawingUpdateElement,
  onMouseDown,
  onMouseMove,
  onMouseUp,
  onMouseLeave,
  onLoadedMetadata,
  onTimeUpdate,
  onEnded,
  onPause,
  onPlay,
  onTogglePlay,
  onFileSelect
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const canvasCtxRef = useRef<CanvasRenderingContext2D | null>(null);
  const offscreenCanvasRef = useRef<OffscreenCanvas | null>(null);
  const offscreenCtxRef = useRef<OffscreenCanvasRenderingContext2D | null>(null);
  const rafRef = useRef<number | null>(null);
  const videoFrameCallbackRef = useRef<number | null>(null);
  const isRenderingRef = useRef(false);
  const filterStringRef = useRef(filterString);
  const lastRenderTimeRef = useRef(0);
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });

  // 保持 filterString ref 最新
  useEffect(() => {
    filterStringRef.current = filterString;
  }, [filterString]);

  const setCanvasElement = useCallback((node: HTMLCanvasElement | null) => {
    canvasRef.current = node;
    canvasCtxRef.current = node
      ? node.getContext('2d', {
          alpha: false,
          desynchronized: true,
          willReadFrequently: false
        })
      : null;
    onCanvasRefChange?.(node);
  }, [onCanvasRefChange]);

  // 获取当前操作模式的光标样式
  const getCursorStyle = () => {
    if (isCropping) return 'cursor-crosshair';
    if (measureMode === 'line') return 'cursor-crosshair';
    if (measureMode === 'rect') return 'cursor-crosshair';
    if (measureMode === 'calibrate') return 'cursor-crosshair';
    return '';
  };

  // 初始化 OffscreenCanvas（如果支持）
  useEffect(() => {
    if (canvasSize.width > 0 && canvasSize.height > 0) {
      try {
        if (typeof OffscreenCanvas !== 'undefined') {
          offscreenCanvasRef.current = new OffscreenCanvas(canvasSize.width, canvasSize.height);
          offscreenCtxRef.current = offscreenCanvasRef.current.getContext('2d', {
            alpha: false,
            desynchronized: true
          });
        }
      } catch (e) {
        // OffscreenCanvas 不支持，使用普通 Canvas
        offscreenCanvasRef.current = null;
        offscreenCtxRef.current = null;
      }
    }
  }, [canvasSize]);

  // 渲染单帧到 Canvas（优化版：使用节流和 OffscreenCanvas）
  const renderFrame = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvasCtxRef.current;
    if (!video || !canvas || !ctx) return;
    if (video.readyState < 2) return;
    if (canvas.width === 0 || canvas.height === 0) return;

    // 节流：限制最大渲染频率为 60fps（仅在连续渲染时生效）
    const now = performance.now();
    const timeSinceLastRender = now - lastRenderTimeRef.current;
    if (timeSinceLastRender < 16.67 && timeSinceLastRender > 0) {
      return;
    }
    lastRenderTimeRef.current = now;

    // 使用 OffscreenCanvas 进行滤镜处理（如果可用）
    const offCtx = offscreenCtxRef.current;
    const offCanvas = offscreenCanvasRef.current;
    const filter = filterStringRef.current || 'none';

    if (
      filter !== 'none' &&
      offCtx &&
      offCanvas &&
      offCanvas.width === canvas.width &&
      offCanvas.height === canvas.height
    ) {
      // 在 OffscreenCanvas 上应用滤镜
      offCtx.filter = filter;
      offCtx.drawImage(video, 0, 0, canvas.width, canvas.height);
      // 将结果复制到主 Canvas（不带滤镜）
      ctx.filter = 'none';
      ctx.drawImage(offCanvas, 0, 0);
    } else {
      // 直接在主 Canvas 上渲染
      ctx.filter = filter;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    }
  }, [videoRef]);

  // 停止渲染循环
  const stopRenderLoop = useCallback(() => {
    isRenderingRef.current = false;

    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (videoFrameCallbackRef.current !== null && videoRef.current) {
      const videoWithVFC = videoRef.current as HTMLVideoElementWithVFC;
      if (videoWithVFC.cancelVideoFrameCallback) {
        videoWithVFC.cancelVideoFrameCallback(videoFrameCallbackRef.current);
      }
      videoFrameCallbackRef.current = null;
    }
  }, [videoRef]);

  // 使用 requestVideoFrameCallback 的渲染循环（更高效）
  const startVideoFrameLoop = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;

    // 防止重复启动
    if (isRenderingRef.current) return;
    isRenderingRef.current = true;

    const videoWithVFC = video as HTMLVideoElementWithVFC;
    const supportsVFC = typeof videoWithVFC.requestVideoFrameCallback === 'function';

    if (supportsVFC) {
      const callback = () => {
        if (!isRenderingRef.current) return;

        renderFrame();

        // 检查视频状态，继续渲染
        const currentVideo = videoRef.current;
        if (currentVideo && !currentVideo.paused && !currentVideo.ended && isRenderingRef.current) {
          const currentVideoWithVFC = currentVideo as HTMLVideoElement & HTMLVideoElementWithVFC;
          if (currentVideoWithVFC.requestVideoFrameCallback) {
            videoFrameCallbackRef.current = currentVideoWithVFC.requestVideoFrameCallback(callback);
          }
        } else {
          isRenderingRef.current = false;
        }
      };
      videoFrameCallbackRef.current = videoWithVFC.requestVideoFrameCallback!(callback);
    } else {
      // 后备方案：使用 requestAnimationFrame
      const loop = () => {
        if (!isRenderingRef.current) return;

        renderFrame();

        if (videoRef.current && !videoRef.current.paused && !videoRef.current.ended && isRenderingRef.current) {
          rafRef.current = requestAnimationFrame(loop);
        } else {
          isRenderingRef.current = false;
        }
      };
      rafRef.current = requestAnimationFrame(loop);
    }
  }, [videoRef, renderFrame]);

  // 视频源变化时重置状态
  useEffect(() => {
    if (!videoSrc) {
      setCanvasSize({ width: 0, height: 0 });
      stopRenderLoop();
    }
  }, [videoSrc, stopRenderLoop]);

  // 监听视频元数据加载，设置 Canvas 尺寸
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !videoSrc) return;

    const handleLoadedMetadata = () => {
      const newWidth = video.videoWidth;
      const newHeight = video.videoHeight;

      if (newWidth > 0 && newHeight > 0) {
        setCanvasSize({ width: newWidth, height: newHeight });
      }
    };

    const handleLoadedData = () => {
      // 视频数据加载完成后渲染首帧
      requestAnimationFrame(() => {
        renderFrame();
      });
    };

    video.addEventListener('loadedmetadata', handleLoadedMetadata);
    video.addEventListener('loadeddata', handleLoadedData);

    // 如果视频已经加载
    if (video.readyState >= 1 && video.videoWidth > 0) {
      handleLoadedMetadata();
    }
    if (video.readyState >= 2) {
      handleLoadedData();
    }

    return () => {
      video.removeEventListener('loadedmetadata', handleLoadedMetadata);
      video.removeEventListener('loadeddata', handleLoadedData);
    };
  }, [videoRef, videoSrc, renderFrame]);

  // 监听播放状态
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !videoSrc) return;

    const handlePlay = () => {
      startVideoFrameLoop();
    };

    const handlePause = () => {
      stopRenderLoop();
      // 暂停时渲染当前帧确保显示正确
      requestAnimationFrame(() => {
        renderFrame();
      });
    };

    const handleSeeked = () => {
      // seek 后渲染当前帧
      requestAnimationFrame(() => {
        renderFrame();
      });
    };

    const handleEnded = () => {
      stopRenderLoop();
    };

    video.addEventListener('play', handlePlay);
    video.addEventListener('pause', handlePause);
    video.addEventListener('seeked', handleSeeked);
    video.addEventListener('ended', handleEnded);

    // 如果视频正在播放，启动渲染循环
    if (!video.paused && !video.ended) {
      startVideoFrameLoop();
    }

    return () => {
      video.removeEventListener('play', handlePlay);
      video.removeEventListener('pause', handlePause);
      video.removeEventListener('seeked', handleSeeked);
      video.removeEventListener('ended', handleEnded);
      stopRenderLoop();
    };
  }, [videoRef, videoSrc, startVideoFrameLoop, stopRenderLoop, renderFrame]);

  // 当滤镜变化时重新渲染
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !videoSrc) return;

    // 无论播放还是暂停都渲染一帧，确保滤镜变化立即可见
    // 如果正在播放，渲染循环会自动使用最新的 filterString（通过 ref）
    // 如果暂停，需要手动渲染一帧
    if (video.paused && video.readyState >= 2) {
      requestAnimationFrame(() => {
        renderFrame();
      });
    }
  }, [filterString, videoRef, videoSrc, renderFrame]);

  // 组件卸载时清理
  useEffect(() => {
    return () => {
      stopRenderLoop();
    };
  }, [stopRenderLoop]);

  return (
    <div
      ref={videoContainerRef}
      className={`relative group min-h-[400px] flex items-center justify-center bg-black/40 rounded-lg ${getCursorStyle()}`}
      onMouseDown={onMouseDown}
      onMouseMove={onMouseMove}
      onMouseUp={onMouseUp}
      onMouseLeave={onMouseLeave}
    >
      {/* 拖拽上传提示 */}
      {isDragging && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-indigo-900/80 rounded-lg backdrop-blur-sm">
          <div className="text-center text-white space-y-3">
            <Upload className="w-16 h-16 mx-auto animate-bounce" />
            <p className="text-xl font-semibold">释放鼠标上传视频</p>
            <p className="text-sm text-indigo-200">支持 MP4、WebM、MOV、AVI、MKV</p>
          </div>
        </div>
      )}

      {/* 空状态 */}
      {!videoSrc && !isDragging && (
        <div
          className="text-center text-slate-500 space-y-4 cursor-pointer hover:text-slate-400 transition-colors"
          onClick={onFileSelect}
        >
          <Film className="w-16 h-16 mx-auto opacity-30" />
          <div>
            <p className="text-lg">拖拽视频到此处</p>
            <p className="text-sm mt-1">或点击选择文件</p>
          </div>
        </div>
      )}

      {/* 视频播放器 */}
      {videoSrc && (
        <>
          <div className="relative inline-block">
            {/* 隐藏的原始视频元素 */}
            <video
              ref={videoRef}
              src={videoSrc}
              className="absolute pointer-events-none opacity-0 w-px h-px overflow-hidden"
              onLoadedMetadata={onLoadedMetadata}
              onTimeUpdate={onTimeUpdate}
              onEnded={onEnded}
              onPause={onPause}
              onPlay={onPlay}
              playsInline
            />

            {/* Canvas 显示滤镜效果 */}
            <canvas
              ref={setCanvasElement}
              width={canvasSize.width || 1}
              height={canvasSize.height || 1}
              className="max-h-[500px] w-auto rounded-lg shadow-2xl block"
              style={{
                // 隐藏未加载的 canvas
                display: canvasSize.width > 0 ? 'block' : 'none',
                // 保持与原视频相同的宽高比
                aspectRatio: canvasSize.width && canvasSize.height
                  ? `${canvasSize.width} / ${canvasSize.height}`
                  : 'auto'
              }}
            />

            {/* 加载占位符 */}
            {canvasSize.width === 0 && (
              <div className="w-[400px] h-[300px] flex items-center justify-center bg-slate-800/50 rounded-lg">
                <div className="text-slate-400 text-sm">加载中...</div>
              </div>
            )}

            {/* 裁剪区域显示 - 临时 */}
            {isCropping && tempCropArea && tempCropArea.width > 0 && (
              <div
                className="absolute border-2 border-dashed border-yellow-400 bg-yellow-400/20 pointer-events-none"
                style={{
                  left: `${tempCropArea.x * 100}%`,
                  top: `${tempCropArea.y * 100}%`,
                  width: `${tempCropArea.width * 100}%`,
                  height: `${tempCropArea.height * 100}%`,
                }}
              />
            )}

            {/* 裁剪区域显示 - 已确认 */}
            {cropEnabled && cropArea && !isCropping && (
              <div
                className="absolute border-2 border-green-400 bg-green-400/10 pointer-events-none"
                style={{
                  left: `${cropArea.x * 100}%`,
                  top: `${cropArea.y * 100}%`,
                  width: `${cropArea.width * 100}%`,
                  height: `${cropArea.height * 100}%`,
                }}
              >
                <span className="absolute -top-6 left-0 text-xs text-green-400 bg-black/50 px-1 rounded">
                  裁剪区域
                </span>
              </div>
            )}

            {/* 测量覆盖层 */}
            <MeasureOverlay
              measureMode={measureMode}
              measureStart={measureStart}
              tempMeasureEnd={tempMeasureEnd}
              lineMeasurement={lineMeasurement}
              rectMeasurement={rectMeasurement}
              calibrationLine={calibrationLine}
              physicalCoord={physicalCoord}
            />

            {/* 绘图标注画布 */}
            {onDrawingSelectElement && onDrawingStartDrawing && onDrawingStopDrawing && (
              <DrawingCanvas
                elements={drawingElements}
                currentTool={drawingTool}
                selectedElementId={drawingSelectedId}
                isDrawing={drawingIsDrawing}
                onSelectElement={onDrawingSelectElement}
                onStartDrawing={onDrawingStartDrawing}
                onStopDrawing={onDrawingStopDrawing}
                onCreateText={onDrawingCreateText || (() => {})}
                onCreateRect={onDrawingCreateRect || (() => {})}
                onCreateCircle={onDrawingCreateCircle || (() => {})}
                onCreateArrow={onDrawingCreateArrow || (() => {})}
                onCreateLine={onDrawingCreateLine || (() => {})}
                onCreateFreehand={onDrawingCreateFreehand || (() => {})}
                onCreateHighlight={onDrawingCreateHighlight || (() => {})}
                onCreateBlur={onDrawingCreateBlur || (() => {})}
                onUpdateElement={onDrawingUpdateElement || (() => {})}
                disabled={isCropping || measureMode !== 'none'}
              />
            )}
          </div>

          {/* 播放按钮悬浮层 */}
          {!isCropping && measureMode === 'none' && !calibrationLine && (
            <div className="absolute inset-0 z-30 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
              <button
                onClick={onTogglePlay}
                className="bg-black/60 hover:bg-black/80 text-white p-4 rounded-full backdrop-blur-sm transform hover:scale-110 transition-all pointer-events-auto"
              >
                {isPlaying ? <Pause className="w-8 h-8" /> : <Play className="w-8 h-8" />}
              </button>
            </div>
          )}

          {/* 操作模式提示 */}
          {isCropping && (
            <div className="absolute top-2 left-2 bg-yellow-500 text-black px-3 py-1 rounded-full text-sm font-medium">
              拖动鼠标选择裁剪区域
            </div>
          )}

          {measureMode !== 'none' && (
            <div className={`absolute top-2 left-2 ${measureMode === 'calibrate' ? 'bg-amber-500' : 'bg-cyan-500'} text-black px-3 py-1 rounded-full text-sm font-medium`}>
              {measureMode === 'line' ? '拖动鼠标画线段' : measureMode === 'rect' ? '拖动鼠标选择区域' : '拖动鼠标画校准线'}
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default memo(VideoPreview);
