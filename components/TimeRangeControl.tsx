import React from 'react';
import { Clock, Scissors } from 'lucide-react';
import { formatTime } from '../utils/videoUtils';

interface TimeRangeControlProps {
  currentTime: number;
  duration: number;
  startTime: number;
  endTime: number;
  disabled?: boolean;

  onSeek: (time: number) => void;
  onSetStartTime: () => void;
  onSetEndTime: () => void;
  onResetTimeRange: () => void;
}

const TimeRangeControl: React.FC<TimeRangeControlProps> = ({
  currentTime,
  duration,
  startTime,
  endTime,
  disabled = false,
  onSeek,
  onSetStartTime,
  onSetEndTime,
  onResetTimeRange
}) => {
  return (
    <div className="px-4 pb-4 space-y-4">
      {/* 进度条 */}
      <div className="px-4 pb-2">
        <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
          <span>{formatTime(currentTime)}</span>
          <span>{formatTime(duration)}</span>
        </div>
        <div className="relative">
          <input
            type="range"
            min={0}
            max={duration || 100}
            step={0.01}
            value={currentTime}
            onChange={(e) => onSeek(Number(e.target.value))}
            disabled={disabled}
            className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-500"
          />
          {duration > 0 && (
            <div
              className="absolute top-0 h-1.5 bg-indigo-500/30 rounded-lg pointer-events-none"
              style={{
                left: `${(startTime / duration) * 100}%`,
                width: `${((endTime - startTime) / duration) * 100}%`
              }}
            />
          )}
        </div>
      </div>

      {/* 时间范围设置 */}
      <div className="bg-slate-800/50 rounded-lg p-3 space-y-3">
        <div className="flex items-center gap-2 text-sm text-slate-300">
          <Clock className="w-4 h-4" />
          <span className="font-medium">时间范围</span>
          <span className="text-slate-500 text-xs ml-auto">
            时长: {formatTime(endTime - startTime)}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-xs text-slate-400">开始时间</label>
            <div className="flex items-center gap-2">
              <span className="text-sm font-mono text-indigo-300 bg-slate-700 px-2 py-1 rounded flex-1">
                {formatTime(startTime)}
              </span>
              <button
                onClick={onSetStartTime}
                disabled={disabled}
                className="px-3 py-1 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs rounded transition-colors"
              >
                设为当前
              </button>
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs text-slate-400">结束时间</label>
            <div className="flex items-center gap-2">
              <span className="text-sm font-mono text-indigo-300 bg-slate-700 px-2 py-1 rounded flex-1">
                {formatTime(endTime)}
              </span>
              <button
                onClick={onSetEndTime}
                disabled={disabled}
                className="px-3 py-1 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs rounded transition-colors"
              >
                设为当前
              </button>
            </div>
          </div>
        </div>
        <button
          onClick={onResetTimeRange}
          disabled={disabled}
          className="w-full py-1.5 text-xs text-slate-400 hover:text-white border border-slate-600 hover:border-slate-500 rounded transition-colors"
        >
          重置为完整视频
        </button>
      </div>
    </div>
  );
};

interface CropControlProps {
  isCropping: boolean;
  cropEnabled: boolean;
  tempCropArea: { width: number } | null;
  disabled?: boolean;

  onStartCrop: () => void;
  onApplyCrop: () => void;
  onCancelCrop: () => void;
  onClearCrop: () => void;
}

export const CropControl: React.FC<CropControlProps> = ({
  isCropping,
  cropEnabled,
  tempCropArea,
  disabled = false,
  onStartCrop,
  onApplyCrop,
  onCancelCrop,
  onClearCrop
}) => {
  return (
    <div className="bg-slate-800/50 rounded-lg p-3 space-y-3">
      <div className="flex items-center gap-2 text-sm text-slate-300">
        <Scissors className="w-4 h-4" />
        <span className="font-medium">画面裁剪</span>
        {cropEnabled && (
          <span className="text-xs text-green-400 ml-auto">已启用</span>
        )}
      </div>
      {!isCropping ? (
        <div className="flex gap-2">
          <button
            onClick={onStartCrop}
            disabled={disabled}
            className="flex-1 py-2 px-3 bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-sm rounded transition-colors flex items-center justify-center gap-2"
          >
            <Scissors className="w-4 h-4" />
            {cropEnabled ? '重新裁剪' : '开始裁剪'}
          </button>
          {cropEnabled && (
            <button
              onClick={onClearCrop}
              disabled={disabled}
              className="py-2 px-3 border border-slate-600 hover:border-red-500 hover:text-red-400 text-slate-400 text-sm rounded transition-colors"
            >
              清除
            </button>
          )}
        </div>
      ) : (
        <div className="flex gap-2">
          <button
            onClick={onApplyCrop}
            disabled={!tempCropArea || tempCropArea.width < 0.05}
            className="flex-1 py-2 px-3 bg-green-600 hover:bg-green-500 disabled:opacity-50 text-white text-sm rounded transition-colors"
          >
            确认裁剪
          </button>
          <button
            onClick={onCancelCrop}
            className="py-2 px-3 border border-slate-600 hover:border-slate-500 text-slate-400 hover:text-white text-sm rounded transition-colors"
          >
            取消
          </button>
        </div>
      )}
    </div>
  );
};

export default TimeRangeControl;
