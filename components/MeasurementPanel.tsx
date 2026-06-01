import React from 'react';
import { Ruler, Move, Square, X } from 'lucide-react';
import {
  PhysicalCoordConfig,
  MeasureMode,
  PhysicalPoint,
  LineMeasurement,
  RectMeasurement,
  CalibrationLine
} from '../types';

interface MeasurementPanelProps {
  physicalCoord: PhysicalCoordConfig;
  measureMode: MeasureMode;
  lineMeasurement: LineMeasurement | null;
  rectMeasurement: RectMeasurement | null;
  cursorPhysicalPos: PhysicalPoint | null;
  calibrationLine: CalibrationLine | null;
  calibrationInputLength: string;
  disabled?: boolean;

  onPhysicalCoordChange: (config: PhysicalCoordConfig) => void;
  onMeasureModeChange: (mode: MeasureMode) => void;
  onCalibrationInputChange: (value: string) => void;
  onApplyCalibration: (length: number) => void;
  onClearCalibration: () => void;
  onClearLineMeasurement: () => void;
  onClearRectMeasurement: () => void;
  onDisableCropping?: () => void;
}

const MeasurementPanel: React.FC<MeasurementPanelProps> = ({
  physicalCoord,
  measureMode,
  lineMeasurement,
  rectMeasurement,
  cursorPhysicalPos,
  calibrationLine,
  calibrationInputLength,
  disabled = false,

  onPhysicalCoordChange,
  onMeasureModeChange,
  onCalibrationInputChange,
  onApplyCalibration,
  onClearCalibration,
  onClearLineMeasurement,
  onClearRectMeasurement,
  onDisableCropping
}) => {
  const handleMeasureModeClick = (mode: MeasureMode) => {
    const isEnteringMode = measureMode !== mode;
    onMeasureModeChange(isEnteringMode ? mode : 'none');
    onDisableCropping?.();
    // 只有在进入新模式时才清除对应的测量结果
    if (isEnteringMode) {
      if (mode === 'line') {
        onClearLineMeasurement();
      } else if (mode === 'rect') {
        onClearRectMeasurement();
      }
    }
  };

  const handleCalibrateModeClick = () => {
    if (measureMode === 'calibrate') {
      // 如果已经在校准模式，退出
      onMeasureModeChange('none');
      onClearCalibration();
    } else {
      // 进入校准模式，清除所有相关状态
      onClearCalibration();
      onClearLineMeasurement();
      onClearRectMeasurement();
      onMeasureModeChange('calibrate');
    }
    onDisableCropping?.();
  };

  const handlePhysicalCoordToggle = (enabled: boolean) => {
    onPhysicalCoordChange({ ...physicalCoord, enabled });
    if (!enabled) {
      onMeasureModeChange('none');
      onClearLineMeasurement();
      onClearRectMeasurement();
      onClearCalibration();
    }
  };

  const handleDimensionChange = (dimension: 'width' | 'height', value: number) => {
    if (value > 0) {
      onPhysicalCoordChange({ ...physicalCoord, [dimension]: value });
      onClearLineMeasurement();
      onClearRectMeasurement();
    }
  };

  return (
    <div className={`bg-slate-800/50 rounded-lg p-4 space-y-4 ${disabled ? 'opacity-50 pointer-events-none' : ''}`}>
      <div className="flex items-center gap-2 text-sm text-slate-300">
        <Ruler className="w-4 h-4" />
        <span className="font-medium">坐标测量</span>
        {physicalCoord.enabled && (
          <span className="text-xs text-cyan-400 ml-auto">已启用</span>
        )}
      </div>

      <div className="space-y-3">
        {/* 比例尺校准功能 */}
        <div className="bg-amber-900/20 border border-amber-500/30 rounded p-3 space-y-3">
          <p className="text-xs text-amber-300 font-medium">比例尺校准（推荐）</p>
          <p className="text-xs text-slate-400">在图片上画一条已知长度的线，自动计算图片的物理尺寸</p>

          <button
            onClick={handleCalibrateModeClick}
            className={`w-full py-2 px-3 text-sm rounded transition-colors flex items-center justify-center gap-2 ${
              measureMode === 'calibrate'
                ? 'bg-amber-600 text-white'
                : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
            }`}
          >
            <Ruler className="w-4 h-4" />
            {measureMode === 'calibrate' ? '正在画校准线...' : '画校准线'}
          </button>

          {/* 校准线绘制完成后，显示输入框 */}
          {calibrationLine && (
            <div className="space-y-2">
              <p className="text-xs text-amber-200">校准线已画好，请输入这条线的实际长度：</p>
              <div className="flex gap-2">
                <input
                  type="number"
                  value={calibrationInputLength}
                  onChange={(e) => onCalibrationInputChange(e.target.value)}
                  placeholder="实际长度"
                  className="flex-1 px-3 py-2 bg-slate-700 border border-slate-600 rounded text-sm text-white"
                  min="0.1"
                  step="0.1"
                />
                <span className="py-2 text-sm text-slate-400">mm</span>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    const len = parseFloat(calibrationInputLength);
                    if (len > 0) {
                      onApplyCalibration(len);
                    }
                  }}
                  disabled={!calibrationInputLength || parseFloat(calibrationInputLength) <= 0}
                  className="flex-1 py-2 px-3 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm rounded transition-colors"
                >
                  应用校准
                </button>
                <button
                  onClick={onClearCalibration}
                  className="py-2 px-3 border border-slate-600 hover:border-slate-500 text-slate-400 hover:text-white text-sm rounded transition-colors"
                >
                  取消
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="border-t border-slate-700 pt-3">
          <p className="text-xs text-slate-500 mb-2">或手动输入尺寸：</p>
        </div>

        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={physicalCoord.enabled}
            onChange={(e) => handlePhysicalCoordToggle(e.target.checked)}
            className="rounded border-slate-600 bg-slate-700 text-cyan-500"
          />
          <span className="text-sm text-slate-300">启用物理坐标系</span>
        </label>

        {physicalCoord.enabled && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs text-slate-400">宽度 (mm)</label>
                <input
                  type="number"
                  value={physicalCoord.width}
                  onChange={(e) => handleDimensionChange('width', Number(e.target.value))}
                  className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded text-sm text-white"
                  min="1"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-slate-400">高度 (mm)</label>
                <input
                  type="number"
                  value={physicalCoord.height}
                  onChange={(e) => handleDimensionChange('height', Number(e.target.value))}
                  className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded text-sm text-white"
                  min="1"
                />
              </div>
            </div>
            <p className="text-xs text-slate-500">左下角为原点 (0, 0)</p>

            {/* 测量模式选择 */}
            <div className="flex gap-2">
              <button
                onClick={() => handleMeasureModeClick('line')}
                className={`flex-1 py-2 px-3 text-sm rounded transition-colors flex items-center justify-center gap-2 ${
                  measureMode === 'line'
                    ? 'bg-cyan-600 text-white'
                    : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                }`}
              >
                <Move className="w-4 h-4" />
                画线段
              </button>
              <button
                onClick={() => handleMeasureModeClick('rect')}
                className={`flex-1 py-2 px-3 text-sm rounded transition-colors flex items-center justify-center gap-2 ${
                  measureMode === 'rect'
                    ? 'bg-cyan-600 text-white'
                    : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                }`}
              >
                <Square className="w-4 h-4" />
                选区域
              </button>
            </div>

            {/* 光标位置显示 */}
            {cursorPhysicalPos && (
              <div className="bg-slate-900/50 rounded p-2 text-xs font-mono text-cyan-300">
                光标: ({cursorPhysicalPos.x.toFixed(2)}, {cursorPhysicalPos.y.toFixed(2)}) mm
              </div>
            )}

            {/* 线段测量结果 */}
            {lineMeasurement && (
              <div className="bg-cyan-900/30 border border-cyan-500/30 rounded p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-cyan-300 font-medium">线段测量结果</span>
                  <button
                    onClick={onClearLineMeasurement}
                    className="text-slate-400 hover:text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="text-xs font-mono text-white space-y-1">
                  <p>起点: ({lineMeasurement.start.x.toFixed(2)}, {lineMeasurement.start.y.toFixed(2)}) mm</p>
                  <p>终点: ({lineMeasurement.end.x.toFixed(2)}, {lineMeasurement.end.y.toFixed(2)}) mm</p>
                  <p className="text-cyan-400 font-bold">长度: {lineMeasurement.length.toFixed(2)} mm</p>
                </div>
              </div>
            )}

            {/* 矩形测量结果 */}
            {rectMeasurement && (
              <div className="bg-cyan-900/30 border border-cyan-500/30 rounded p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-cyan-300 font-medium">矩形区域测量结果</span>
                  <button
                    onClick={onClearRectMeasurement}
                    className="text-slate-400 hover:text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="text-xs font-mono text-white space-y-1">
                  <p>左下角: ({rectMeasurement.bottomLeft.x.toFixed(2)}, {rectMeasurement.bottomLeft.y.toFixed(2)}) mm</p>
                  <p>右上角: ({rectMeasurement.topRight.x.toFixed(2)}, {rectMeasurement.topRight.y.toFixed(2)}) mm</p>
                  <p>宽度: {rectMeasurement.width.toFixed(2)} mm</p>
                  <p>高度: {rectMeasurement.height.toFixed(2)} mm</p>
                  <p className="text-cyan-400 font-bold">面积: {rectMeasurement.area.toFixed(2)} mm²</p>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default MeasurementPanel;
