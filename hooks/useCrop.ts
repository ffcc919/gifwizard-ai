import { useState, useCallback } from 'react';
import { CropArea } from '../types';

interface UseCropReturn {
  isCropping: boolean;
  cropStart: { x: number; y: number } | null;
  tempCropArea: CropArea | null;
  startCrop: () => void;
  cancelCrop: () => void;
  applyCrop: () => CropArea | null;
  handleCropMouseDown: (x: number, y: number) => void;
  handleCropMouseMove: (x: number, y: number) => void;
  handleCropMouseUp: () => void;
}

/**
 * 裁剪功能 Hook
 * 管理裁剪状态和交互逻辑
 */
export function useCrop(
  onMeasureModeReset?: () => void
): UseCropReturn {
  const [isCropping, setIsCropping] = useState(false);
  const [cropStart, setCropStart] = useState<{ x: number; y: number } | null>(null);
  const [tempCropArea, setTempCropArea] = useState<CropArea | null>(null);

  // 开始裁剪
  const startCrop = useCallback(() => {
    setIsCropping(true);
    setTempCropArea(null);
    setCropStart(null);
    onMeasureModeReset?.();
  }, [onMeasureModeReset]);

  // 取消裁剪
  const cancelCrop = useCallback(() => {
    setIsCropping(false);
    setTempCropArea(null);
    setCropStart(null);
  }, []);

  // 应用裁剪，返回裁剪区域
  const applyCrop = useCallback((): CropArea | null => {
    const result = tempCropArea;
    setIsCropping(false);
    setTempCropArea(null);
    setCropStart(null);
    return result;
  }, [tempCropArea]);

  // 鼠标按下
  const handleCropMouseDown = useCallback((x: number, y: number) => {
    if (!isCropping) return;
    setCropStart({ x, y });
    setTempCropArea({ x, y, width: 0, height: 0 });
  }, [isCropping]);

  // 鼠标移动
  const handleCropMouseMove = useCallback((currentX: number, currentY: number) => {
    if (!isCropping || !cropStart) return;

    const x = Math.min(cropStart.x, currentX);
    const y = Math.min(cropStart.y, currentY);
    const width = Math.abs(currentX - cropStart.x);
    const height = Math.abs(currentY - cropStart.y);
    setTempCropArea({ x, y, width, height });
  }, [isCropping, cropStart]);

  // 鼠标释放
  const handleCropMouseUp = useCallback(() => {
    setCropStart(null);
  }, []);

  return {
    isCropping,
    cropStart,
    tempCropArea,
    startCrop,
    cancelCrop,
    applyCrop,
    handleCropMouseDown,
    handleCropMouseMove,
    handleCropMouseUp
  };
}
