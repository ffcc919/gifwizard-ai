import React, { useState, useCallback } from 'react';
import {
  PhysicalCoordConfig,
  MeasureMode,
  PhysicalPoint,
  LineMeasurement,
  RectMeasurement,
  CalibrationLine
} from '../types';

interface UseMeasurementOptions {
  onError?: (error: string) => void;
  onClearError?: () => void;
}

export interface UseMeasurementReturn {
  // 状态
  physicalCoord: PhysicalCoordConfig;
  measureMode: MeasureMode;
  measureStart: { x: number; y: number } | null;
  tempMeasureEnd: { x: number; y: number } | null;
  lineMeasurement: LineMeasurement | null;
  rectMeasurement: RectMeasurement | null;
  cursorPhysicalPos: PhysicalPoint | null;
  calibrationLine: CalibrationLine | null;
  calibrationInputLength: string;

  // 方法
  setPhysicalCoord: React.Dispatch<React.SetStateAction<PhysicalCoordConfig>>;
  setMeasureMode: (mode: MeasureMode) => void;
  setCalibrationInputLength: React.Dispatch<React.SetStateAction<string>>;
  setLineMeasurement: React.Dispatch<React.SetStateAction<LineMeasurement | null>>;
  setRectMeasurement: React.Dispatch<React.SetStateAction<RectMeasurement | null>>;

  // 坐标转换
  toPhysicalCoord: (relX: number, relY: number) => PhysicalPoint;
  calcDistance: (p1: PhysicalPoint, p2: PhysicalPoint) => number;

  // 事件处理
  handleMeasureStart: (x: number, y: number) => void;
  handleMeasureMove: (x: number, y: number) => void;
  handleMeasureEnd: () => void;
  handleMouseLeave: () => void;

  // 校准
  applyCalibration: (knownLength: number, videoWidth: number, videoHeight: number) => void;
  clearCalibration: () => void;

  // 重置
  resetMeasurement: () => void;
}

export function useMeasurement(options: UseMeasurementOptions = {}): UseMeasurementReturn {
  const { onError, onClearError } = options;

  // 物理坐标系配置
  const [physicalCoord, setPhysicalCoord] = useState<PhysicalCoordConfig>({
    enabled: false,
    width: 100,
    height: 100
  });

  // 测量模式
  const [measureMode, setMeasureModeState] = useState<MeasureMode>('none');
  const [measureStart, setMeasureStart] = useState<{ x: number; y: number } | null>(null);
  const [tempMeasureEnd, setTempMeasureEnd] = useState<{ x: number; y: number } | null>(null);

  // 测量结果
  const [lineMeasurement, setLineMeasurement] = useState<LineMeasurement | null>(null);
  const [rectMeasurement, setRectMeasurement] = useState<RectMeasurement | null>(null);
  const [cursorPhysicalPos, setCursorPhysicalPos] = useState<PhysicalPoint | null>(null);

  // 校准
  const [calibrationLine, setCalibrationLine] = useState<CalibrationLine | null>(null);
  const [calibrationInputLength, setCalibrationInputLength] = useState<string>('');

  // 坐标转换：屏幕相对坐标 (0-1) -> 物理坐标 (mm)，左下角为原点
  const toPhysicalCoord = useCallback((relX: number, relY: number): PhysicalPoint => {
    return {
      x: relX * physicalCoord.width,
      y: (1 - relY) * physicalCoord.height
    };
  }, [physicalCoord.width, physicalCoord.height]);

  // 计算两点间距离
  const calcDistance = useCallback((p1: PhysicalPoint, p2: PhysicalPoint): number => {
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    return Math.sqrt(dx * dx + dy * dy);
  }, []);

  // 设置测量模式
  const setMeasureMode = useCallback((mode: MeasureMode) => {
    setMeasureModeState(mode);
    // 切换模式时总是清除临时状态
    setMeasureStart(null);
    setTempMeasureEnd(null);
  }, []);

  // 开始测量
  const handleMeasureStart = useCallback((x: number, y: number) => {
    if (measureMode === 'none') return;

    setMeasureStart({ x, y });
    setTempMeasureEnd({ x, y });
    // 注意：清除之前的测量结果已在按钮点击时完成，这里不再重复清除
  }, [measureMode]);

  // 移动测量
  const handleMeasureMove = useCallback((x: number, y: number) => {
    // 更新光标位置的物理坐标
    if (physicalCoord.enabled) {
      setCursorPhysicalPos(toPhysicalCoord(x, y));
    }

    // 测量模式（校准模式不需要 physicalCoord.enabled）
    if (measureMode !== 'none' && measureStart) {
      if (measureMode === 'calibrate' || physicalCoord.enabled) {
        setTempMeasureEnd({ x, y });
      }
    }
  }, [measureMode, measureStart, physicalCoord.enabled, toPhysicalCoord]);

  // 结束测量
  const handleMeasureEnd = useCallback(() => {
    if (measureMode === 'none' || !measureStart || !tempMeasureEnd) return;

    // 校准模式 - 保存校准线等待用户输入长度
    if (measureMode === 'calibrate') {
      const dx = tempMeasureEnd.x - measureStart.x;
      const dy = tempMeasureEnd.y - measureStart.y;
      const relLength = Math.sqrt(dx * dx + dy * dy);

      if (relLength < 0.02) {
        onError?.('校准线太短，请画一条更长的线');
        setMeasureStart(null);
        setTempMeasureEnd(null);
        return;
      }

      setCalibrationLine({
        startRel: { x: measureStart.x, y: measureStart.y },
        endRel: { x: tempMeasureEnd.x, y: tempMeasureEnd.y },
        knownLength: 0
      });
      setMeasureStart(null);
      setTempMeasureEnd(null);
      return;
    }

    // 常规测量模式需要 physicalCoord.enabled
    if (physicalCoord.enabled) {
      const startPhys = toPhysicalCoord(measureStart.x, measureStart.y);
      const endPhys = toPhysicalCoord(tempMeasureEnd.x, tempMeasureEnd.y);

      if (measureMode === 'line') {
        const length = calcDistance(startPhys, endPhys);
        setLineMeasurement({
          start: startPhys,
          end: endPhys,
          length
        });
      } else if (measureMode === 'rect') {
        const minX = Math.min(startPhys.x, endPhys.x);
        const maxX = Math.max(startPhys.x, endPhys.x);
        const minY = Math.min(startPhys.y, endPhys.y);
        const maxY = Math.max(startPhys.y, endPhys.y);
        const width = maxX - minX;
        const height = maxY - minY;
        setRectMeasurement({
          bottomLeft: { x: minX, y: minY },
          topRight: { x: maxX, y: maxY },
          width,
          height,
          area: width * height
        });
      }
    }

    setMeasureStart(null);
    setTempMeasureEnd(null);
  }, [measureMode, measureStart, tempMeasureEnd, physicalCoord.enabled, toPhysicalCoord, calcDistance, onError]);

  // 鼠标离开
  const handleMouseLeave = useCallback(() => {
    setCursorPhysicalPos(null);
    if (measureMode !== 'none') {
      setMeasureStart(null);
      setTempMeasureEnd(null);
    }
  }, [measureMode]);

  // 应用校准
  const applyCalibration = useCallback((knownLength: number, videoWidth: number, videoHeight: number) => {
    if (!calibrationLine) {
      onError?.('请先画一条校准线');
      return;
    }

    const vWidth = videoWidth || 640;
    const vHeight = videoHeight || 480;

    // 计算校准线在像素空间中的长度
    const dx = (calibrationLine.endRel.x - calibrationLine.startRel.x) * vWidth;
    const dy = (calibrationLine.endRel.y - calibrationLine.startRel.y) * vHeight;
    const pixelLength = Math.sqrt(dx * dx + dy * dy);

    if (pixelLength < 1) {
      onError?.('校准线太短，无法计算');
      return;
    }

    // 计算比例尺：mm/像素
    const scale = knownLength / pixelLength;

    // 计算图片的物理尺寸
    const physicalWidth = vWidth * scale;
    const physicalHeight = vHeight * scale;

    // 更新物理坐标配置
    setPhysicalCoord({
      enabled: true,
      width: Math.round(physicalWidth * 100) / 100,
      height: Math.round(physicalHeight * 100) / 100
    });

    // 保存校准线信息
    setCalibrationLine({
      ...calibrationLine,
      knownLength
    });

    // 清除测量结果（因为坐标系变了）
    setLineMeasurement(null);
    setRectMeasurement(null);

    // 清除错误
    onClearError?.();

    // 退出校准模式
    setMeasureModeState('none');
  }, [calibrationLine, onError, onClearError]);

  // 清除校准（不改变测量模式）
  const clearCalibration = useCallback(() => {
    setCalibrationLine(null);
    setCalibrationInputLength('');
    onClearError?.();
  }, [onClearError]);

  // 重置所有测量状态
  const resetMeasurement = useCallback(() => {
    setMeasureModeState('none');
    setMeasureStart(null);
    setTempMeasureEnd(null);
    setLineMeasurement(null);
    setRectMeasurement(null);
    setCursorPhysicalPos(null);
    setCalibrationLine(null);
    setCalibrationInputLength('');
    setPhysicalCoord({ enabled: false, width: 100, height: 100 });
  }, []);

  return {
    physicalCoord,
    measureMode,
    measureStart,
    tempMeasureEnd,
    lineMeasurement,
    rectMeasurement,
    cursorPhysicalPos,
    calibrationLine,
    calibrationInputLength,

    setPhysicalCoord,
    setMeasureMode,
    setCalibrationInputLength,
    setLineMeasurement,
    setRectMeasurement,

    toPhysicalCoord,
    calcDistance,

    handleMeasureStart,
    handleMeasureMove,
    handleMeasureEnd,
    handleMouseLeave,

    applyCalibration,
    clearCalibration,
    resetMeasurement
  };
}
