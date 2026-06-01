import React, {
  useState,
  useRef,
  useEffect,
  useCallback,
  useMemo,
  lazy,
  Suspense,
} from "react";
import {
  Upload,
  Film,
  Loader2,
  Image as ImageIcon,
  GitCompare,
} from "lucide-react";
import { GifSettings, DrawingElement } from "./types";
import { AUTO_OUTPUT_MAX_WIDTH, DEFAULT_SETTINGS, MAX_WIDTH, TIME_UPDATE_THROTTLE_MS } from "./constants";
import VideoPreview from "./components/VideoPreview";
import TimeRangeControl, { CropControl } from "./components/TimeRangeControl";
import GifResult from "./components/GifResult";
import MeasureOverlay from "./components/MeasureOverlay";
import FramePreview from "./components/FramePreview";
import LeftControlPanel from "./components/LeftControlPanel";
import { KeyboardShortcutsButton } from "./components/KeyboardShortcuts";
import { useMeasurement } from "./hooks/useMeasurement";
import { useGifConverter } from "./hooks/useGifConverter";
import { useDrawing } from "./hooks/useDrawing";
import { useDragDrop } from "./hooks/useDragDrop";
import { useCrop } from "./hooks/useCrop";
import { useMediaLoader } from "./hooks/useMediaLoader";
import { useKeyboardShortcuts } from "./hooks/useKeyboardShortcuts";
import { buildCanvasFilterString } from "./utils/filterUtils";
import { captureFrame } from "./utils/videoUtils";

// 懒加载不常用的组件
const GifCompare = lazy(() => import("./components/GifCompare"));
const loadGeminiService = () => import("./services/geminiService");

const SETTINGS_STORAGE_KEY = "gifwizard-settings";

// 不持久化的瞬态字段
const TRANSIENT_KEYS: (keyof GifSettings)[] = [
  "startTime",
  "endTime",
  "cropArea",
  "cropEnabled",
  "drawing",
];

function loadPersistedSettings(): GifSettings {
  try {
    // 桌面版（PyWebView, about:blank）下 localStorage 抛 SecurityError，
    // 改读 app.py 注入的 window.__GW_DESKTOP_SETTINGS__；否则回退 localStorage。
    let raw: string | null =
      typeof window.__GW_DESKTOP_SETTINGS__ === "string"
        ? window.__GW_DESKTOP_SETTINGS__
        : null;
    if (raw === null) raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const saved = JSON.parse(raw);
    if (typeof saved !== "object" || saved === null) return DEFAULT_SETTINGS;
    // 验证关键数值字段，防止损坏数据传播
    for (const key of Object.keys(saved)) {
      const def = (DEFAULT_SETTINGS as any)[key];
      if (def !== undefined && typeof saved[key] !== typeof def) {
        delete saved[key];
      }
    }
    const merged = { ...DEFAULT_SETTINGS, ...saved };
    if (merged.quality < 10) {
      merged.useLocalPalette = false;
    }
    return merged;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function persistSettings(settings: GifSettings): void {
  try {
    const toSave: Partial<GifSettings> = { ...settings };
    for (const key of TRANSIENT_KEYS) {
      delete toSave[key];
    }
    const json = JSON.stringify(toSave);
    // 桌面版优先走 Python 文件存储（localStorage 在 about:blank 下不可用）
    const saveViaBridge = window.pywebview?.api?.save_settings;
    if (saveViaBridge) {
      void saveViaBridge(json).catch(() => {});
      return;
    }
    localStorage.setItem(SETTINGS_STORAGE_KEY, json);
  } catch {
    // localStorage full or unavailable — ignore
  }
}

const LEGACY_DEFAULT_WIDTH = 640;

function getAutoOutputWidth(sourceWidth: number): number {
  const clamped = Math.min(sourceWidth, AUTO_OUTPUT_MAX_WIDTH, MAX_WIDTH);
  return clamped % 2 === 0 ? clamped : clamped - 1;
}

// 应用模式
type AppMode = "convert" | "compare";

export default function App() {
  // 应用模式状态
  const [appMode, setAppMode] = useState<AppMode>("convert");

  // 设置 / 播放状态
  const [settings, setSettings] = useState<GifSettings>(loadPersistedSettings);
  const [isPlaying, setIsPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);

  // Refs
  const videoRef = useRef<HTMLVideoElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoContainerRef = useRef<HTMLDivElement>(null);
  const resultAreaRef = useRef<HTMLDivElement>(null);

  // 自定义 Hooks（先初始化，供 onMediaLoadSuccess 引用）
  const {
    state,
    statusText,
    convert,
    cancelConvert,
    resetState,
    setError,
    setAiCaption,
    setIsAnalysing,
  } = useGifConverter();

  const measurement = useMeasurement({
    onError: setError,
    onClearError: () => setError(null),
  });

  // 裁剪功能 Hook
  const crop = useCrop(() => measurement.setMeasureMode("none"));

  // 绘图功能 Hook
  const handleDrawingElementsChange = useCallback(
    (elements: DrawingElement[]) => {
      setSettings((prev) => ({
        ...prev,
        drawing: { ...prev.drawing, elements, enabled: elements.length > 0 },
      }));
    },
    [],
  );

  const drawing = useDrawing({
    onElementsChange: handleDrawingElementsChange,
  });

  // 持久化设置到 localStorage（500ms 防抖）
  const persistTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    clearTimeout(persistTimerRef.current);
    persistTimerRef.current = setTimeout(() => persistSettings(settings), 500);
    return () => clearTimeout(persistTimerRef.current);
  }, [settings]);

  // 媒体加载 Hook - 放在其他 hooks 后面，让回调能访问到它们
  // 使用 ref 避免因依赖项变化导致 useMediaLoader 重建
  const resetStateRef = useRef(resetState);
  const measurementResetRef = useRef(measurement.resetMeasurement);
  useEffect(() => {
    resetStateRef.current = resetState;
    measurementResetRef.current = measurement.resetMeasurement;
  });

  const onMediaLoadSuccess = useCallback(() => {
    resetStateRef.current();
    // 保留用户持久化的偏好（宽度、FPS、质量等），只重置瞬态字段
    setSettings((prev) => ({
      ...prev,
      startTime: DEFAULT_SETTINGS.startTime,
      endTime: DEFAULT_SETTINGS.endTime,
      cropArea: DEFAULT_SETTINGS.cropArea,
      cropEnabled: DEFAULT_SETTINGS.cropEnabled,
      drawing: DEFAULT_SETTINGS.drawing,
    }));
    setIsPlaying(false);
    measurementResetRef.current();
  }, []);

  const {
    mediaType,
    videoSrc,
    imageSrc,
    imageSize,
    loadMediaFile,
    error: mediaError,
  } = useMediaLoader(onMediaLoadSuccess);

  // 组件卸载时转换完成后自动滚动到结果区域
  useEffect(() => {
    if (state.resultUrl && !state.isProcessing) {
      setTimeout(() => {
        resultAreaRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "nearest",
        });
      }, 100);
    }
  }, [state.resultUrl, state.isProcessing]);

  // CSS 滤镜字符串 - 使用 useMemo 缓存
  const filterString = useMemo(() => {
    return buildCanvasFilterString(settings);
  }, [
    settings.brightness,
    settings.contrast,
    settings.saturation,
    settings.hueRotate,
    settings.blur,
    settings.grayscale,
    settings.sepia,
    settings.invert,
  ]);

  const getInteractionTargetElement = useCallback((): HTMLElement | null => {
    if (mediaType === "video") {
      return previewCanvasRef.current;
    }
    if (mediaType === "image") {
      return imageRef.current;
    }
    return null;
  }, [mediaType]);

  // 更新设置 - 使用稳定的回调引用
  const updateSetting = useCallback(
    <K extends keyof GifSettings>(key: K, value: GifSettings[K]) => {
      setSettings((prev) => {
        if (prev[key] === value) return prev; // 避免不必要的更新
        return { ...prev, [key]: value };
      });
    },
    [],
  );

  // 重置设置
  const resetSettings = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
  }, []);

  // 文件选择处理
  const handleFileChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (file) loadMediaFile(file);
      event.target.value = ""; // 允许重复选择同一文件
    },
    [loadMediaFile],
  );

  // 拖拽上传 Hook
  const { isDragging, handleDragEnter, handleDragLeave, handleDragOver, handleDrop } = useDragDrop(loadMediaFile);



  // 播放速度同步
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = settings.playbackSpeed;
    }
  }, [settings.playbackSpeed]);

  // 视频元数据加载
  const onLoadedMetadata = useCallback(() => {
    if (videoRef.current) {
      setDuration(videoRef.current.duration);
      videoRef.current.currentTime = 0.01;
      setCurrentTime(0.01);
      videoRef.current.playbackRate = settings.playbackSpeed;
      if (settings.endTime === 0) {
        updateSetting("endTime", videoRef.current.duration);
      }
      const autoWidth = getAutoOutputWidth(videoRef.current.videoWidth);
      const isDefaultOrLegacyWidth =
        settings.width === DEFAULT_SETTINGS.width || settings.width <= LEGACY_DEFAULT_WIDTH;
      if (autoWidth > settings.width && isDefaultOrLegacyWidth) {
        updateSetting("width", autoWidth);
      }
    }
  }, [settings.playbackSpeed, settings.endTime, settings.width, updateSetting]);

  // 时间更新 - 使用节流避免频繁更新
  const lastTimeUpdateRef = useRef<number>(0);
  const onTimeUpdate = useCallback(() => {
    if (videoRef.current) {
      const now = performance.now();
      // 节流：按共享配置限制更新时间频率
      if (now - lastTimeUpdateRef.current < TIME_UPDATE_THROTTLE_MS) return;
      lastTimeUpdateRef.current = now;

      const newTime = videoRef.current.currentTime;
      // 只有变化超过 0.05 秒才更新，减少渲染次数
      setCurrentTime((prev) =>
        Math.abs(prev - newTime) > 0.05 ? newTime : prev,
      );
    }
  }, []);

  // 跳转
  const handleSeek = useCallback((time: number) => {
    if (videoRef.current) {
      videoRef.current.currentTime = time;
      setCurrentTime(time);
    }
  }, []);

  // 播放/暂停
  const togglePlay = useCallback(() => {
    if (videoRef.current) {
      if (isPlaying) {
        videoRef.current.pause();
      } else {
        videoRef.current.play();
      }
      setIsPlaying(!isPlaying);
    }
  }, [isPlaying]);

  // 设置开始/结束时间
  const setStartTime = useCallback(() => {
    if (videoRef.current) {
      const time = videoRef.current.currentTime;
      updateSetting("startTime", time);
      if (time > settings.endTime) {
        updateSetting("endTime", duration);
      }
    }
  }, [settings.endTime, duration, updateSetting]);

  const setEndTime = useCallback(() => {
    if (videoRef.current) {
      const time = videoRef.current.currentTime;
      updateSetting("endTime", time);
      if (time < settings.startTime) {
        updateSetting("startTime", 0);
      }
    }
  }, [settings.startTime, updateSetting]);

  // 裁剪功能 - 使用 useCrop hook
  const handleApplyCrop = useCallback(() => {
    const area = crop.applyCrop();
    if (area) {
      updateSetting("cropEnabled", true);
      updateSetting("cropArea", area);
    }
  }, [crop, updateSetting]);

  const clearCrop = useCallback(() => {
    updateSetting("cropEnabled", false);
    updateSetting("cropArea", null);
  }, [updateSetting]);

  // 鼠标事件处理 - 支持视频和图片
  const handleMouseDown = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (!videoContainerRef.current) return;

      const targetElement = getInteractionTargetElement();
      if (!targetElement) return;

      const rect = targetElement.getBoundingClientRect();
      const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));

      if (crop.isCropping) {
        crop.handleCropMouseDown(x, y);
        return;
      }

      if (measurement.measureMode !== "none") {
        measurement.handleMeasureStart(x, y);
      }
    },
    [crop, getInteractionTargetElement, measurement],
  );

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (!videoContainerRef.current) return;

      const targetElement = getInteractionTargetElement();
      if (!targetElement) return;

      const rect = targetElement.getBoundingClientRect();
      const currentX = Math.max(
        0,
        Math.min(1, (e.clientX - rect.left) / rect.width),
      );
      const currentY = Math.max(
        0,
        Math.min(1, (e.clientY - rect.top) / rect.height),
      );

      if (!crop.isCropping) {
        measurement.handleMeasureMove(currentX, currentY);
      }

      crop.handleCropMouseMove(currentX, currentY);
    },
    [crop, getInteractionTargetElement, measurement],
  );

  const handleMouseUp = useCallback(() => {
    if (crop.isCropping) {
      crop.handleCropMouseUp();
      return;
    }

    measurement.handleMeasureEnd();
  }, [crop, measurement]);

  const handleMouseLeave = useCallback(() => {
    measurement.handleMouseLeave();
    if (crop.isCropping) {
      crop.handleCropMouseUp();
    }
  }, [crop, measurement]);

  // AI 分析
  const handleAiMagic = useCallback(async () => {
    if (!videoRef.current) return;

    videoRef.current.pause();
    setIsPlaying(false);

    setIsAnalysing(true);
    setError(null);

    try {
      const frameBase64 = captureFrame(videoRef.current);
      if (!frameBase64) throw new Error("Could not capture video frame");

      const { generateAiCaption } = await loadGeminiService();
      const caption = await generateAiCaption(frameBase64);
      setAiCaption(caption);
    } catch (err: any) {
      console.error(err);
      setError("AI 分析失败: " + (err.message || "未知错误"));
    } finally {
      setIsAnalysing(false);
    }
  }, [setIsAnalysing, setError, setAiCaption]);

  // GIF 转换
  const handleConvert = useCallback(async () => {
    if (!videoRef.current || !videoSrc) return;

    videoRef.current.pause();
    setIsPlaying(false);

    await convert(videoRef.current, settings);
  }, [videoSrc, settings, convert]);

  // 应用校准 - 支持视频和图片
  const handleApplyCalibration = useCallback(
    (length: number) => {
      if (mediaType === "video" && videoRef.current) {
        measurement.applyCalibration(
          length,
          videoRef.current.videoWidth,
          videoRef.current.videoHeight,
        );
      } else if (mediaType === "image" && imageSize) {
        measurement.applyCalibration(length, imageSize.width, imageSize.height);
      }
    },
    [measurement, mediaType, imageSize],
  );

  // 文件选择（供快捷键与按钮复用）
  const handleSelectFile = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  // 全局键盘快捷键（空格/Ctrl+Enter/Esc/Ctrl+R/Ctrl+O）
  useKeyboardShortcuts({
    onTogglePlay: togglePlay,
    onConvert: handleConvert,
    onCancel: cancelConvert,
    onReset: resetSettings,
    onSelectVideo: handleSelectFile,
    isProcessing: state.isProcessing,
    hasVideo: mediaType === "video" && !!videoSrc,
  });

  return (
    <div className="min-h-screen text-slate-200 font-sans p-4 md:p-8">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Header */}
        <header className="flex flex-col md:flex-row justify-between items-center gap-4 border-b border-slate-800 pb-6">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-indigo-600 rounded-xl shadow-lg shadow-indigo-500/20">
              <Film className="w-8 h-8 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-white to-slate-400">
                GifWizard AI
              </h1>
              <p className="text-sm text-slate-500">专业视频转 GIF 工具</p>
            </div>
          </div>

          <button
            onClick={handleSelectFile}
            className="flex items-center gap-2 px-6 py-3 bg-white text-slate-950 rounded-lg font-semibold hover:bg-slate-200 transition-all shadow-lg active:scale-95"
          >
            <Upload className="w-5 h-5" />
            选择文件
          </button>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept="video/mp4,video/webm,video/quicktime,video/x-msvideo,video/x-matroska,video/*,image/jpeg,image/png,image/gif,image/webp,image/bmp,image/tiff,.tif,.tiff,image/*"
            className="hidden"
          />
        </header>

        {/* Mode Tabs */}
        <div className="flex justify-center">
          <div className="inline-flex bg-slate-800/50 rounded-lg p-1">
            <button
              onClick={() => setAppMode("convert")}
              className={`flex items-center gap-2 px-6 py-2 rounded-md text-sm font-medium transition-all ${
                appMode === "convert"
                  ? "bg-indigo-600 text-white shadow-lg"
                  : "text-slate-400 hover:text-slate-200 hover:bg-slate-700/50"
              }`}
            >
              <Film className="w-4 h-4" />
              视频转 GIF
            </button>
            <button
              onClick={() => setAppMode("compare")}
              className={`flex items-center gap-2 px-6 py-2 rounded-md text-sm font-medium transition-all ${
                appMode === "compare"
                  ? "bg-indigo-600 text-white shadow-lg"
                  : "text-slate-400 hover:text-slate-200 hover:bg-slate-700/50"
              }`}
            >
              <GitCompare className="w-4 h-4" />
              GIF 对比
            </button>
          </div>
        </div>

        {/* Main Content */}
        {appMode === "compare" ? (
          /* GIF Compare Mode */
          <div className="glass-effect rounded-2xl p-6">
            <Suspense
              fallback={
                <div className="flex items-center justify-center h-64">
                  <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
                </div>
              }
            >
              <GifCompare />
            </Suspense>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Left Column: Controls - 已抽取到 LeftControlPanel */}
            <LeftControlPanel
              mediaType={mediaType}
              videoSrc={videoSrc}
              imageSrc={imageSrc}
              imageSize={imageSize}
              settings={settings}
              state={{ ...state, error: state.error || mediaError }}
              statusText={statusText}
              duration={duration}
              videoWidth={videoRef.current?.videoWidth || 640}
              videoHeight={videoRef.current?.videoHeight || 480}
              measurement={measurement}
              drawing={drawing}
              updateSetting={updateSetting}
              resetSettings={resetSettings}
              onApplyPreset={(preset) => {
                // 保留当前的 drawing 配置，避免被预设覆盖
                setSettings((prev) => ({
                  ...prev,
                  ...preset,
                  drawing: prev.drawing,
                }));
              }}
              onApplyCalibration={handleApplyCalibration}
              onCancelCrop={crop.cancelCrop}
              onAiMagic={handleAiMagic}
              onConvert={handleConvert}
              onCancel={cancelConvert}
              drawingElements={drawing.state.elements}
            />

            {/* Right Column: Preview */}
            <div className="lg:col-span-2 space-y-6">
              <div
                className={`bg-slate-900/50 rounded-xl border p-2 overflow-hidden flex flex-col gap-4 transition-all ${
                  isDragging
                    ? "border-indigo-500 border-2 bg-indigo-500/10"
                    : "border-slate-800"
                }`}
                onDragEnter={handleDragEnter}
                onDragLeave={handleDragLeave}
                onDragOver={handleDragOver}
                onDrop={handleDrop}
              >
                {/* 视频预览 */}
                {mediaType === "video" && (
                  <VideoPreview
                    videoRef={videoRef}
                    videoContainerRef={videoContainerRef}
                    onCanvasRefChange={(node) => {
                      previewCanvasRef.current = node;
                    }}
                    videoSrc={videoSrc}
                    filterString={filterString}
                    isPlaying={isPlaying}
                    isDragging={isDragging}
                    isCropping={crop.isCropping}
                    tempCropArea={crop.tempCropArea}
                    cropEnabled={settings.cropEnabled}
                    cropArea={settings.cropArea}
                    measureMode={measurement.measureMode}
                    measureStart={measurement.measureStart}
                    tempMeasureEnd={measurement.tempMeasureEnd}
                    lineMeasurement={measurement.lineMeasurement}
                    rectMeasurement={measurement.rectMeasurement}
                    calibrationLine={measurement.calibrationLine}
                    physicalCoord={measurement.physicalCoord}
                    // 绘图标注
                    drawingElements={drawing.state.elements}
                    drawingTool={drawing.state.currentTool}
                    drawingSelectedId={drawing.state.selectedElementId}
                    drawingIsDrawing={drawing.state.isDrawing}
                    onDrawingSelectElement={drawing.selectElement}
                    onDrawingStartDrawing={drawing.startDrawing}
                    onDrawingStopDrawing={drawing.stopDrawing}
                    onDrawingCreateText={drawing.createTextElement}
                    onDrawingCreateRect={drawing.createRectElement}
                    onDrawingCreateCircle={drawing.createCircleElement}
                    onDrawingCreateArrow={drawing.createArrowElement}
                    onDrawingCreateLine={drawing.createLineElement}
                    onDrawingCreateFreehand={drawing.createFreehandElement}
                    onDrawingCreateHighlight={drawing.createHighlightElement}
                    onDrawingCreateBlur={drawing.createBlurElement}
                    onDrawingUpdateElement={drawing.updateElement}
                    onMouseDown={handleMouseDown}
                    onMouseMove={handleMouseMove}
                    onMouseUp={handleMouseUp}
                    onMouseLeave={handleMouseLeave}
                    onLoadedMetadata={onLoadedMetadata}
                    onTimeUpdate={onTimeUpdate}
                    onEnded={() => setIsPlaying(false)}
                    onPause={() => setIsPlaying(false)}
                    onPlay={() => setIsPlaying(true)}
                    onTogglePlay={togglePlay}
                    onFileSelect={handleSelectFile}
                  />
                )}

                {/* 图片预览 */}
                {mediaType === "image" && (
                  <div
                    ref={videoContainerRef}
                    className={`relative group min-h-[400px] flex items-center justify-center bg-black/40 rounded-lg ${
                      measurement.measureMode !== "none"
                        ? "cursor-crosshair"
                        : ""
                    }`}
                    onMouseDown={handleMouseDown}
                    onMouseMove={handleMouseMove}
                    onMouseUp={handleMouseUp}
                    onMouseLeave={handleMouseLeave}
                  >
                    {imageSrc ? (
                      <div className="relative inline-block">
                        <img
                          ref={imageRef}
                          src={imageSrc}
                          alt="上传的图片"
                          className="max-h-[500px] w-auto rounded-lg shadow-2xl block"
                          style={{ filter: filterString }}
                          onError={() => setError("图片显示失败")}
                        />

                        {/* 测量覆盖层 */}
                        <MeasureOverlay
                          measureMode={measurement.measureMode}
                          measureStart={measurement.measureStart}
                          tempMeasureEnd={measurement.tempMeasureEnd}
                          lineMeasurement={measurement.lineMeasurement}
                          rectMeasurement={measurement.rectMeasurement}
                          calibrationLine={measurement.calibrationLine}
                          physicalCoord={measurement.physicalCoord}
                        />
                      </div>
                    ) : (
                      <div className="text-center text-slate-500">
                        <p>图片加载中...</p>
                      </div>
                    )}

                    {/* 操作模式提示 */}
                    {measurement.measureMode !== "none" && (
                      <div
                        className={`absolute top-2 left-2 ${measurement.measureMode === "calibrate" ? "bg-amber-500" : "bg-cyan-500"} text-black px-3 py-1 rounded-full text-sm font-medium`}
                      >
                        {measurement.measureMode === "line"
                          ? "拖动鼠标画线段"
                          : measurement.measureMode === "rect"
                            ? "拖动鼠标选择区域"
                            : "拖动鼠标画校准线"}
                      </div>
                    )}
                  </div>
                )}

                {/* 空状态 - 无媒体 */}
                {!mediaType && !isDragging && (
                  <div
                    className="relative group min-h-[400px] flex items-center justify-center bg-black/40 rounded-lg cursor-pointer hover:bg-black/30 transition-colors"
                    onClick={handleSelectFile}
                  >
                    <div className="text-center text-slate-500 space-y-4">
                      <div className="flex justify-center gap-4">
                        <Film className="w-12 h-12 opacity-30" />
                        <ImageIcon className="w-12 h-12 opacity-30" />
                      </div>
                      <div>
                        <p className="text-lg">拖拽视频或图片到此处</p>
                        <p className="text-sm mt-1">或点击选择文件</p>
                        <p className="text-xs mt-2 text-slate-600">
                          支持 MP4、WebM、MOV、AVI、MKV 视频
                        </p>
                        <p className="text-xs text-slate-600">
                          支持 JPG、PNG、GIF、WebP、BMP、TIF 图片
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* 拖拽上传提示 */}
                {isDragging && (
                  <div className="relative min-h-[400px] flex items-center justify-center bg-indigo-900/80 rounded-lg backdrop-blur-sm">
                    <div className="text-center text-white space-y-3">
                      <Upload className="w-16 h-16 mx-auto animate-bounce" />
                      <p className="text-xl font-semibold">释放鼠标上传文件</p>
                      <p className="text-sm text-indigo-200">支持视频和图片</p>
                    </div>
                  </div>
                )}

                {/* 视频时间控制 - 仅视频模式 */}
                {mediaType === "video" && videoSrc && (
                  <>
                    <TimeRangeControl
                      currentTime={currentTime}
                      duration={duration}
                      startTime={settings.startTime}
                      endTime={settings.endTime}
                      disabled={state.isProcessing}
                      onSeek={handleSeek}
                      onSetStartTime={setStartTime}
                      onSetEndTime={setEndTime}
                      onResetTimeRange={() => {
                        updateSetting("startTime", 0);
                        updateSetting("endTime", duration);
                      }}
                    />

                    <div className="px-4 pb-4">
                      <CropControl
                        isCropping={crop.isCropping}
                        cropEnabled={settings.cropEnabled}
                        tempCropArea={crop.tempCropArea}
                        disabled={state.isProcessing}
                        onStartCrop={crop.startCrop}
                        onApplyCrop={handleApplyCrop}
                        onCancelCrop={crop.cancelCrop}
                        onClearCrop={clearCrop}
                      />
                    </div>

                    {/* 帧预览 */}
                    <div className="px-4 pb-4">
                      <FramePreview
                        videoRef={videoRef}
                        duration={duration}
                        startTime={settings.startTime}
                        endTime={settings.endTime}
                        fps={settings.fps}
                        disabled={state.isProcessing}
                        filterString={filterString}
                      />
                    </div>
                  </>
                )}
              </div>

              {state.resultUrl && (
                <div ref={resultAreaRef}>
                  <GifResult
                    resultUrl={state.resultUrl}
                    aiCaption={state.aiCaption}
                    resultSize={state.resultSize}
                    resultStats={state.resultStats}
                    conversionTimeMs={state.conversionTimeMs}
                  />
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 键盘快捷键按钮 */}
      <KeyboardShortcutsButton />
    </div>
  );
}
