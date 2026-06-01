import React from 'react';
import { Clock, ChevronDown, ChevronUp } from 'lucide-react';
import { TimestampConfig } from '../types';

interface TimestampSettingsProps {
  timestamp: TimestampConfig;
  onChange: (timestamp: TimestampConfig) => void;
  disabled?: boolean;
}

const TimestampSettings: React.FC<TimestampSettingsProps> = ({
  timestamp,
  onChange,
  disabled = false
}) => {
  const [expanded, setExpanded] = React.useState(false);

  const updateField = <K extends keyof TimestampConfig>(key: K, value: TimestampConfig[K]) => {
    onChange({ ...timestamp, [key]: value });
  };

  return (
    <div className={`bg-slate-800/50 rounded-lg p-4 space-y-3 ${disabled ? 'opacity-50 pointer-events-none' : ''}`}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={timestamp.enabled}
            onChange={(e) => updateField('enabled', e.target.checked)}
            className="rounded border-slate-600 bg-slate-700 text-cyan-500"
          />
          <Clock className="w-4 h-4 text-cyan-400" />
          <span className="text-sm text-slate-300 font-medium">时间戳</span>
        </label>

        {timestamp.enabled && (
          <button
            onClick={() => setExpanded(!expanded)}
            className="text-slate-400 hover:text-white p-1"
          >
            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        )}
      </div>

      {/* Settings */}
      {timestamp.enabled && (
        <div className="space-y-3 pt-2 border-t border-slate-700">
          {/* 快捷预设 */}
          <div className="flex gap-2 flex-wrap">
            <button
              onClick={() => onChange({
                ...timestamp,
                format: 'seconds',
                prefix: 't = ',
                suffix: ' s',
                decimals: 2
              })}
              className="px-2 py-1 text-xs bg-slate-700 hover:bg-slate-600 rounded transition-colors"
            >
              科研 (t = 0.00 s)
            </button>
            <button
              onClick={() => onChange({
                ...timestamp,
                format: 'milliseconds',
                prefix: '',
                suffix: ' ms',
                decimals: 0
              })}
              className="px-2 py-1 text-xs bg-slate-700 hover:bg-slate-600 rounded transition-colors"
            >
              毫秒 (0 ms)
            </button>
            <button
              onClick={() => onChange({
                ...timestamp,
                format: 'timecode',
                prefix: '',
                suffix: '',
                decimals: 2
              })}
              className="px-2 py-1 text-xs bg-slate-700 hover:bg-slate-600 rounded transition-colors"
            >
              时间码 (00:00.00)
            </button>
          </div>

          {/* 位置选择 */}
          <div className="space-y-1">
            <label className="text-xs text-slate-400">位置</label>
            <div className="grid grid-cols-2 gap-2">
              {(['top-left', 'top-right', 'bottom-left', 'bottom-right'] as const).map((pos) => (
                <button
                  key={pos}
                  onClick={() => updateField('position', pos)}
                  className={`py-1.5 px-2 text-xs rounded transition-colors ${
                    timestamp.position === pos
                      ? 'bg-cyan-600 text-white'
                      : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                  }`}
                >
                  {pos === 'top-left' && '左上'}
                  {pos === 'top-right' && '右上'}
                  {pos === 'bottom-left' && '左下'}
                  {pos === 'bottom-right' && '右下'}
                </button>
              ))}
            </div>
          </div>

          {/* 展开的详细设置 */}
          {expanded && (
            <>
              {/* 前缀和后缀 */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs text-slate-400">前缀</label>
                  <input
                    type="text"
                    value={timestamp.prefix}
                    onChange={(e) => updateField('prefix', e.target.value)}
                    placeholder="t = "
                    className="w-full px-2 py-1.5 bg-slate-700 border border-slate-600 rounded text-sm text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-slate-400">后缀</label>
                  <input
                    type="text"
                    value={timestamp.suffix}
                    onChange={(e) => updateField('suffix', e.target.value)}
                    placeholder=" s"
                    className="w-full px-2 py-1.5 bg-slate-700 border border-slate-600 rounded text-sm text-white"
                  />
                </div>
              </div>

              {/* 小数位数和起始时间 */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs text-slate-400">小数位数</label>
                  <input
                    type="number"
                    value={timestamp.decimals}
                    onChange={(e) => updateField('decimals', Math.max(0, Math.min(4, parseInt(e.target.value) || 0)))}
                    min={0}
                    max={4}
                    className="w-full px-2 py-1.5 bg-slate-700 border border-slate-600 rounded text-sm text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-slate-400">起始时间 (s)</label>
                  <input
                    type="number"
                    value={timestamp.startFrom}
                    onChange={(e) => updateField('startFrom', parseFloat(e.target.value) || 0)}
                    step={0.1}
                    className="w-full px-2 py-1.5 bg-slate-700 border border-slate-600 rounded text-sm text-white"
                  />
                </div>
              </div>

              {/* 字体大小 */}
              <div className="space-y-1">
                <label className="text-xs text-slate-400">字体大小: {timestamp.fontSize}px</label>
                <input
                  type="range"
                  value={timestamp.fontSize}
                  onChange={(e) => updateField('fontSize', parseInt(e.target.value))}
                  min={10}
                  max={32}
                  className="w-full accent-cyan-500"
                />
              </div>

              {/* 颜色设置 */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs text-slate-400">文字颜色</label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={timestamp.color}
                      onChange={(e) => updateField('color', e.target.value)}
                      className="w-8 h-8 rounded cursor-pointer bg-transparent"
                    />
                    <input
                      type="text"
                      value={timestamp.color}
                      onChange={(e) => updateField('color', e.target.value)}
                      className="flex-1 px-2 py-1 bg-slate-700 border border-slate-600 rounded text-xs text-white font-mono"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-slate-400">背景颜色</label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={timestamp.backgroundColor}
                      onChange={(e) => updateField('backgroundColor', e.target.value)}
                      className="w-8 h-8 rounded cursor-pointer bg-transparent"
                    />
                    <input
                      type="text"
                      value={timestamp.backgroundColor}
                      onChange={(e) => updateField('backgroundColor', e.target.value)}
                      className="flex-1 px-2 py-1 bg-slate-700 border border-slate-600 rounded text-xs text-white font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* 背景透明度 */}
              <div className="space-y-1">
                <label className="text-xs text-slate-400">背景透明度: {timestamp.backgroundOpacity}%</label>
                <input
                  type="range"
                  value={timestamp.backgroundOpacity}
                  onChange={(e) => updateField('backgroundOpacity', parseInt(e.target.value))}
                  min={0}
                  max={100}
                  className="w-full accent-cyan-500"
                />
              </div>

              {/* 字体选择 */}
              <div className="space-y-1">
                <label className="text-xs text-slate-400">字体</label>
                <select
                  value={timestamp.fontFamily}
                  onChange={(e) => updateField('fontFamily', e.target.value)}
                  className="w-full px-2 py-1.5 bg-slate-700 border border-slate-600 rounded text-sm text-white"
                >
                  <option value="monospace">等宽字体 (Monospace)</option>
                  <option value="Arial, sans-serif">Arial</option>
                  <option value="'Courier New', monospace">Courier New</option>
                  <option value="'Times New Roman', serif">Times New Roman</option>
                </select>
              </div>
            </>
          )}

          {/* 预览 */}
          <div className="bg-slate-900 rounded p-3 flex items-center justify-center">
            <div
              className="px-2 py-1 rounded text-center"
              style={{
                fontFamily: timestamp.fontFamily,
                fontSize: `${timestamp.fontSize}px`,
                color: timestamp.color,
                backgroundColor: `${timestamp.backgroundColor}${Math.round(timestamp.backgroundOpacity * 2.55).toString(16).padStart(2, '0')}`
              }}
            >
              {timestamp.prefix}
              {timestamp.format === 'timecode'
                ? '00:01.23'
                : timestamp.format === 'milliseconds'
                  ? '1230'
                  : '1.23'}
              {timestamp.suffix}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TimestampSettings;
