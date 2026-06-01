import { MAX_CAPTURE_FRAME_MEMORY_BYTES, MAX_FRAMES } from '../constants.ts';

export interface CaptureFrameBudgetInput {
  requestedFrames: number;
  width: number;
  height: number;
  maxFrames?: number;
  memoryBudgetBytes?: number;
}

export interface CaptureFrameBudget {
  maxFramesPlanned: number;
  frameBytes: number;
  estimatedFrameMemoryBytes: number;
  frameLimited: boolean;
  memoryLimited: boolean;
}

export function estimateRgbaFrameBytes(width: number, height: number): number {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return 0;
  }
  return Math.floor(width) * Math.floor(height) * 4;
}

export function getCaptureFrameBudget({
  requestedFrames,
  width,
  height,
  maxFrames = MAX_FRAMES,
  memoryBudgetBytes = MAX_CAPTURE_FRAME_MEMORY_BYTES
}: CaptureFrameBudgetInput): CaptureFrameBudget {
  const safeRequestedFrames = Math.max(0, Math.ceil(requestedFrames));
  const hardFrameLimit = Math.max(1, Math.floor(maxFrames));
  const frameBytes = estimateRgbaFrameBytes(width, height);
  const memoryFrameLimit = frameBytes > 0
    ? Math.max(1, Math.floor(memoryBudgetBytes / frameBytes))
    : hardFrameLimit;
  const maxFramesPlanned = Math.min(safeRequestedFrames, hardFrameLimit);

  return {
    maxFramesPlanned,
    frameBytes,
    estimatedFrameMemoryBytes: maxFramesPlanned * frameBytes,
    frameLimited: safeRequestedFrames > hardFrameLimit,
    memoryLimited: safeRequestedFrames > memoryFrameLimit
  };
}
