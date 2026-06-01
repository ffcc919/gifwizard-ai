import { useState, useCallback, useRef, useEffect } from 'react';
import { GifSettings, ProcessingState, GifExportStats, HTMLVideoElementWithVFC } from '../types';
import { FRAME_WAIT_TIMEOUT_LOADING, FRAME_WAIT_TIMEOUT_READY, SEEK_TOLERANCE } from '../constants';
import { MAX_FRAMES, estimateGifSize, formatFileSize } from '../utils/gifEncoder';
import { buildCanvasFilterString } from '../utils/filterUtils';
import {
  applySharpen,
  applyClarity,
  applyWatermark,
  applyTimestamp,
  applyColorbar,
  applyScalebar,
  applyDrawingElements
} from '../utils/videoUtils';
import { type GifEncoderWorkerWrapper } from '../utils/workerWrapper';
import { createGifEncoderWorker } from '../utils/createGifWorker';
import { toTransferableArrayBuffer } from '../utils/transferableBuffer';
import { getCaptureFrameBudget } from '../utils/gifSizing';

interface UseGifConverterReturn {
  state: ProcessingState;
  statusText: string;
  convert: (video: HTMLVideoElement, settings: GifSettings) => Promise<void>;
  cancelConvert: () => void;
  resetState: () => void;
  setError: (error: string | null) => void;
  setAiCaption: (caption: string | null) => void;
  setIsAnalysing: (isAnalysing: boolean) => void;
}

const initialState: ProcessingState = {
  isProcessing: false,
  progress: 0,
  error: null,
  resultUrl: null,
  aiCaption: null,
  isAnalysing: false,
  savedPath: null,
  resultStats: null
};

const supportsImageBitmap = typeof createImageBitmap === 'function';

function isCancelledError(error: unknown): boolean {
  return error instanceof Error && (error.message === 'Cancelled' || error.message === '转换已取消');
}

async function waitForSeekedFrame(
  video: HTMLVideoElement,
  targetTime: number
): Promise<void> {
  await new Promise<void>((resolve) => {
    let resolved = false;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    const hasVFC = !!(video as HTMLVideoElementWithVFC).requestVideoFrameCallback;

    const finish = () => {
      if (resolved) return;
      resolved = true;
      video.removeEventListener('seeked', onSeek);
      video.removeEventListener('error', onError);
      if (timeoutId) clearTimeout(timeoutId);
      resolve();
    };

    const maybeWaitForVideoFrame = () => {
      const videoWithVFC = video as HTMLVideoElementWithVFC;
      if (!videoWithVFC.requestVideoFrameCallback) return;
      try {
        videoWithVFC.requestVideoFrameCallback(() => {
          if (Math.abs(video.currentTime - targetTime) < SEEK_TOLERANCE) {
            finish();
          } else {
            maybeWaitForVideoFrame();
          }
        });
      } catch {
        // Fall back to timeout.
      }
    };

    const onSeek = () => {
      if (hasVFC) {
        maybeWaitForVideoFrame();
        timeoutId = setTimeout(finish, 200);
      } else {
        timeoutId = setTimeout(finish, 20);
      }
    };

    const onError = () => finish();

    video.addEventListener('seeked', onSeek, { once: true });
    video.addEventListener('error', onError, { once: true });

    if (Math.abs(video.currentTime - targetTime) < SEEK_TOLERANCE) {
      onSeek();
      return;
    }

    video.currentTime = targetTime;
    const timeout = video.readyState >= 3 ? FRAME_WAIT_TIMEOUT_READY : FRAME_WAIT_TIMEOUT_LOADING;
    timeoutId = setTimeout(finish, timeout);
  });
}

export function useGifConverter(): UseGifConverterReturn {
  const [state, setState] = useState<ProcessingState>(initialState);
  const [statusText, setStatusText] = useState<string>('');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const workerRef = useRef<GifEncoderWorkerWrapper | null>(null);
  const blobUrlRef = useRef<string | null>(null);

  const revokeBlobUrl = useCallback(() => {
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current);
      }
      if (workerRef.current) {
        workerRef.current.terminate();
        workerRef.current = null;
      }
    };
  }, []);

  const setError = useCallback((error: string | null) => {
    setState(prev => ({ ...prev, error }));
  }, []);

  const setAiCaption = useCallback((caption: string | null) => {
    setState(prev => ({ ...prev, aiCaption: caption }));
  }, []);

  const setIsAnalysing = useCallback((isAnalysing: boolean) => {
    setState(prev => ({ ...prev, isAnalysing }));
  }, []);

  const resetState = useCallback(() => {
    revokeBlobUrl();
    setState(initialState);
    setStatusText('');
  }, [revokeBlobUrl]);

  const cancelConvert = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    if (workerRef.current) {
      workerRef.current.terminate();
      workerRef.current = null;
    }
    setState(prev => ({
      ...prev,
      isProcessing: false,
      error: '转换已取消'
    }));
    setStatusText('');
  }, []);

  const convert = useCallback(async (video: HTMLVideoElement, settings: GifSettings) => {
    revokeBlobUrl();
    abortControllerRef.current = new AbortController();
    const abortSignal = abortControllerRef.current.signal;

    setState(prev => ({
      ...prev,
      isProcessing: true,
      error: null,
      resultUrl: null,
      progress: 0
    }));
    setStatusText('准备中...');

    if (!canvasRef.current) {
      canvasRef.current = document.createElement('canvas');
    }
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    if (!ctx) {
      setState(prev => ({ ...prev, isProcessing: false, error: 'Canvas 初始化失败' }));
      return;
    }

    const vHeight = video.videoHeight || 480;
    const vWidth = video.videoWidth || 640;

    let sourceX = 0;
    let sourceY = 0;
    let sourceW = vWidth;
    let sourceH = vHeight;
    if (settings.cropEnabled && settings.cropArea) {
      sourceX = Math.floor(settings.cropArea.x * vWidth);
      sourceY = Math.floor(settings.cropArea.y * vHeight);
      sourceW = Math.floor(settings.cropArea.width * vWidth);
      sourceH = Math.floor(settings.cropArea.height * vHeight);
      if (sourceW < 10 || sourceH < 10) {
        setState(prev => ({ ...prev, isProcessing: false, error: '裁剪区域太小，请重新选择' }));
        return;
      }
    }

    let width = Math.floor(settings.width);
    if (width % 2 !== 0) width -= 1;

    const ratio = sourceH / sourceW;
    let height = Math.floor(width * ratio);
    if (height % 2 !== 0) height -= 1;

    if (width <= 0 || height <= 0) {
      setState(prev => ({ ...prev, isProcessing: false, error: '视频尺寸无效，请稍后重试。' }));
      return;
    }

    canvas.width = width;
    canvas.height = height;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const outputFps = settings.fps || 10;
    const outputInterval = 1 / outputFps;
    const step = outputInterval / (settings.playbackSpeed || 1);
    const delayMs = (outputInterval * 1000) / (settings.playbackSpeed || 1);
    const startTime = settings.startTime || 0;
    const endTime = settings.endTime > startTime ? settings.endTime : (video.duration || 0);
    const clipDuration = endTime - startTime;

    video.pause();

      try {
      if (clipDuration <= 0) throw new Error('无效的时间范围');
      if (abortSignal.aborted) throw new Error('转换已取消');

      const requestedFrames = Math.ceil(clipDuration / step);
      const captureFrameSkip = requestedFrames > MAX_FRAMES ? Math.ceil(requestedFrames / MAX_FRAMES) : 1;
      const plannedEncodedFrames = Math.ceil(requestedFrames / captureFrameSkip);
      const frameBudget = getCaptureFrameBudget({
        requestedFrames,
        width,
        height,
        maxFrames: MAX_FRAMES
      });
      const estimatedSize = estimateGifSize(width, height, plannedEncodedFrames, settings.quality);
      const memoryNote = frameBudget.memoryLimited
        ? `，流式处理 ${formatFileSize(frameBudget.estimatedFrameMemoryBytes)} 原始帧数据`
        : '';
      setStatusText(`预估大小: ${formatFileSize(estimatedSize)}${memoryNote}，准备采样...`);

      let worker = workerRef.current;
      if (!worker || worker.terminated) {
        worker = createGifEncoderWorker();
        workerRef.current = worker;
      }

      const conversionStartTime = performance.now();

      worker.onProgress((progress) => {
        const totalProgress = 45 + Math.round(progress * 0.55);
        setState(prev => ({ ...prev, progress: totalProgress }));
        setStatusText(`正在编码: ${progress}%`);
      });

      const effectiveUseLocalPalette = settings.quality >= 10 && settings.useLocalPalette;
      await worker.start(width, height, delayMs, settings.quality, {
        timeout: 10000,
        enableDither: settings.enableDither,
        enhanceSharpness: settings.enhanceSharpness,
        useLocalPalette: effectiveUseLocalPalette,
        totalFrames: requestedFrames,
        encodedFrameCount: plannedEncodedFrames
      });

      if (abortSignal.aborted) throw new Error('转换已取消');

      let frameIndex = 0;
      const framesTruncated = requestedFrames > plannedEncodedFrames;
      const filterStr = buildCanvasFilterString(settings);

      const captureFrameBuffer = async (plannedFrameIndex: number): Promise<ArrayBuffer> => {
        const currentProcessTime = startTime + plannedFrameIndex * step;

        if (abortSignal.aborted) throw new Error('转换已取消');

        await waitForSeekedFrame(video, currentProcessTime);

        ctx.filter = filterStr;
        let bmp: ImageBitmap | null = null;
        if (supportsImageBitmap) {
          try {
            bmp = await createImageBitmap(video);
            ctx.drawImage(bmp, sourceX, sourceY, sourceW, sourceH, 0, 0, width, height);
          } catch {
            ctx.drawImage(video, sourceX, sourceY, sourceW, sourceH, 0, 0, width, height);
          } finally {
            try {
              bmp?.close();
            } catch {
              // ignore
            }
          }
        } else {
          ctx.drawImage(video, sourceX, sourceY, sourceW, sourceH, 0, 0, width, height);
        }
        ctx.filter = 'none';

        if (settings.sharpen) {
          applySharpen(ctx, width, height);
        }
        if (settings.clarity > 0) {
          applyClarity(ctx, width, height, settings.clarity);
        }
        if (settings.watermark?.enabled && settings.watermark.text) {
          applyWatermark(ctx, width, height, settings.watermark);
        }
        if (settings.timestamp?.enabled) {
          applyTimestamp(ctx, width, height, currentProcessTime - startTime, settings.timestamp);
        }
        if (settings.colorbar?.enabled) {
          applyColorbar(ctx, width, height, settings.colorbar);
        }
        if (settings.scalebar?.enabled && settings.scalebar.physicalWidth) {
          applyScalebar(ctx, width, height, settings.scalebar.physicalWidth, settings.scalebar);
        }
        if (settings.drawing?.enabled && settings.drawing.elements.length > 0) {
          applyDrawingElements(ctx, width, height, settings.drawing.elements, currentProcessTime - startTime);
        }

        const imageData = ctx.getImageData(0, 0, width, height);
        return toTransferableArrayBuffer(imageData.data);
      };

      for (let plannedFrameIndex = 0; plannedFrameIndex < requestedFrames; plannedFrameIndex += captureFrameSkip) {
        const currentProcessTime = startTime + plannedFrameIndex * step;
        if (currentProcessTime >= endTime) {
          break;
        }

        const progress = (currentProcessTime - startTime) / clipDuration;
        setStatusText(`正在采样调色板: ${Math.round(progress * 100)}% (${plannedFrameIndex + 1}/${requestedFrames} 帧)`);
        const rgbaBuffer = await captureFrameBuffer(plannedFrameIndex);
        await worker.sampleFrame(rgbaBuffer, width, height, { timeout: 30000 });

        if (abortSignal.aborted) throw new Error('转换已取消');

        setState(prev => ({
          ...prev,
          progress: Math.min(Math.round(progress * 20), 20)
        }));

        if ((plannedFrameIndex + 1) % 5 === 0) {
          await new Promise(resolve => setTimeout(resolve, 0));
        }
      }

      await worker.finishSampling({ timeout: 60000 });

      for (let plannedFrameIndex = 0; plannedFrameIndex < requestedFrames; plannedFrameIndex += captureFrameSkip) {
        const currentProcessTime = startTime + plannedFrameIndex * step;
        if (currentProcessTime >= endTime) {
          break;
        }

        const progress = (currentProcessTime - startTime) / clipDuration;
        setStatusText(`正在编码: ${Math.round(progress * 100)}% (${frameIndex} 帧)`);
        const rgbaBuffer = await captureFrameBuffer(plannedFrameIndex);
        await worker.addFrame(rgbaBuffer, width, height, { timeout: 30000 });

        if (abortSignal.aborted) throw new Error('转换已取消');

        frameIndex++;
        setState(prev => ({
          ...prev,
          progress: Math.max(prev.progress, 20 + Math.min(Math.round(progress * 25), 25))
        }));

        if (frameIndex % 5 === 0) {
          await new Promise(resolve => setTimeout(resolve, 0));
        }
      }

      if (frameIndex === 0) {
        throw new Error('未能捕获任何帧');
      }

      setStatusText(framesTruncated
        ? `已处理 ${frameIndex} 帧（达到硬性帧数上限），正在封装...`
        : `已处理完整片段 (${frameIndex} 帧)，正在封装...`);
      setState(prev => ({ ...prev, progress: 45 }));

      const encoded = await worker.finish({ timeout: 60000 });

      if (abortSignal.aborted) throw new Error('转换已取消');

      revokeBlobUrl();
      const bytes = new Uint8Array(encoded.bytes);
      const blob = new Blob([bytes], { type: 'image/gif' });
      const blobUrl = URL.createObjectURL(blob);
      blobUrlRef.current = blobUrl;
      const conversionTimeMs = Math.round(performance.now() - conversionStartTime);

      setState(prev => ({
        ...prev,
        isProcessing: false,
        resultUrl: blobUrl,
        resultSize: bytes.length,
        progress: 100,
        error: framesTruncated
          ? `注意：视频超过硬性帧数上限，已按 ${MAX_FRAMES} 帧上限抽帧保留完整时长。`
          : null,
        resultStats: encoded.stats as GifExportStats,
        conversionTimeMs
      }));
      setStatusText('');
    } catch (error: unknown) {
      if (workerRef.current) {
        workerRef.current.terminate();
        workerRef.current = null;
      }

      setState(prev => ({
        ...prev,
        isProcessing: false,
        error: isCancelledError(error)
          ? '转换已取消'
          : '处理错误: ' + (error instanceof Error ? error.message : '未知错误')
      }));
      setStatusText('');
    } finally {
      abortControllerRef.current = null;
    }
  }, [revokeBlobUrl]);

  return {
    state,
    statusText,
    convert,
    cancelConvert,
    resetState,
    setError,
    setAiCaption,
    setIsAnalysing
  };
}
