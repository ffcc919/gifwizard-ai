import React from 'react';
import { Ruler, ChevronDown, ChevronUp } from 'lucide-react';
import { ScalebarConfig } from '../types';

interface ScalebarSettingsProps {
  scalebar: ScalebarConfig;
  onChange: (scalebar: ScalebarConfig) => void;
  physicalWidth?: number;  // 图像的物理宽度 (mm)，用于计算比例尺像素长度
  disabled?: boolean;
}

const ScalebarSettings: React.FC<ScalebarSettingsProps> = ({
  scalebar,
  onChange,
  physicalWidth,
  disabled = false
}) => {
  const [expanded, setExpanded] = React.useState(false);

  const updateField = <K extends keyof ScalebarConfig>(key: K, value: ScalebarConfig[K]) => {
    onChange({ ...scalebar, [key]: value });
  };

  // 单位转换到mm
  const getUnitMultiplier = (unit: string): number => {
    switch (unit) {
      case 'um': return 0.001;
      case 'mm': return 1;
      case 'cm': return 10;
      case 'm': return 1000;
      default: return 1;
    }
  };

  // 获取单位显示名称
  const getUnitLabel = (unit: string): string => {
    switch (unit) {
      case 'um': return 'μm';
      case 'mm': return 'mm';
      case 'cm': return 'cm';
      case 'm': return 'm';
      default: return unit;
    }
  };

  // 生成标签文本
  const getLabelText = (): string => {
    if (scalebar.label) return scalebar.label;
    return `${scalebar.length} ${getUnitLabel(scalebar.unit)}`;
  };

  return (
    <div className={`bg-slate-800/50 rounded-lg p-4 space-y-3 ${disabled ? 'opacity-50 pointer-events-none' : ''}`}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={scalebar.enabled}
            onChange={(e) => updateField('enabled', e.target.checked)}
            className="rounded border-slate-600 bg-slate-700 text-cyan-500"
          />
          <Ruler className="w-4 h-4 text-green-400" />
          <span className="text-sm text-slate-300 font-medium">比例尺</span>
        </label>

        {scalebar.enabled && (
          <button
            onClick={() => setExpanded(!expanded)}
            className="text-slate-400 hover:text-white p-1"
          >
            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        )}
      </div>

      {/* 提示：需要物理坐标 */}
      {scalebar.enabled && !physicalWidth && (
        <div className="bg-amber-900/30 border border-amber-500/30 rounded p-2">
          <p className="text-xs text-amber-300">
            请先在"坐标测量"面板中设置物理尺寸或进行校准
          </p>
        </div>
      )}

      {/* Settings */}
      {scalebar.enabled && (
        <div className="space-y-3 pt-2 border-t border-slate-700">
          {/* 长度和单位 */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-slate-400">长度</label>
              <input
                type="number"
                value={scalebar.length}
                onChange={(e) => updateField('length', Math.max(0.1, parseFloat(e.target.value) || 10))}
                step="1"
                min="0.1"
                className="w-full px-2 py-1.5 bg-slate-700 border border-slate-600 rounded text-sm text-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-slate-400">单位</label>
              <select
                value={scalebar.unit}
                onChange={(e) => updateField('unit', e.target.value as ScalebarConfig['unit'])}
                className="w-full px-2 py-1.5 bg-slate-700 border border-slate-600 rounded text-sm text-white"
              >
                <option value="um">μm (微米)</option>
                <option value="mm">mm (毫米)</option>
                <option value="cm">cm (厘米)</option>
                <option value="m">m (米)</option>
              </select>
            </div>
          </div>

          {/* 快捷预设 */}
          <div className="flex gap-2 flex-wrap">
            <button
              onClick={() => onChange({ ...scalebar, length: 1, unit: 'mm' })}
              className="px-2 py-1 text-xs bg-slate-700 hover:bg-slate-600 rounded transition-colors"
            >
              1 mm
            </button>
            <button
              onClick={() => onChange({ ...scalebar, length: 5, unit: 'mm' })}
              className="px-2 py-1 text-xs bg-slate-700 hover:bg-slate-600 rounded transition-colors"
            >
              5 mm
            </button>
            <button
              onClick={() => onChange({ ...scalebar, length: 10, unit: 'mm' })}
              className="px-2 py-1 text-xs bg-slate-700 hover:bg-slate-600 rounded transition-colors"
            >
              10 mm
            </button>
            <button
              onClick={() => onChange({ ...scalebar, length: 100, unit: 'um' })}
              className="px-2 py-1 text-xs bg-slate-700 hover:bg-slate-600 rounded transition-colors"
            >
              100 μm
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
                    scalebar.position === pos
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

          {/* 样式选择 */}
          <div className="space-y-1">
            <label className="text-xs text-slate-400">样式</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => updateField('style', 'bar')}
                className={`py-2 px-2 text-xs rounded transition-colors flex items-center justify-center gap-2 ${
                  scalebar.style === 'bar'
                    ? 'bg-cyan-600 text-white'
                    : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                }`}
              >
                <div className="w-8 h-2 bg-current rounded-sm" />
                实心条
              </button>
              <button
                onClick={() => updateField('style', 'line')}
                className={`py-2 px-2 text-xs rounded transition-colors flex items-center justify-center gap-2 ${
                  scalebar.style === 'line'
                    ? 'bg-cyan-600 text-white'
                    : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                }`}
              >
                <div className="flex items-center">
                  <div className="w-1 h-3 bg-current" />
                  <div className="w-6 h-0.5 bg-current" />
                  <div className="w-1 h-3 bg-current" />
                </div>
                线段
              </button>
            </div>
          </div>

          {/* 展开的详细设置 */}
          {expanded && (
            <>
              {/* 高度 */}
              <div className="space-y-1">
                <label className="text-xs text-slate-400">高度: {scalebar.height}px</label>
                <input
                  type="range"
                  value={scalebar.height}
                  onChange={(e) => updateField('height', parseInt(e.target.value))}
                  min={2}
                  max={20}
                  className="w-full accent-cyan-500"
                />
              </div>

              {/* 边距 */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs text-slate-400">水平边距 (px)</label>
                  <input
                    type="number"
                    value={scalebar.marginX}
                    onChange={(e) => updateField('marginX', Math.max(0, parseInt(e.target.value) || 15))}
                    min={0}
                    className="w-full px-2 py-1.5 bg-slate-700 border border-slate-600 rounded text-sm text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-slate-400">垂直边距 (px)</label>
                  <input
                    type="number"
                    value={scalebar.marginY}
                    onChange={(e) => updateField('marginY', Math.max(0, parseInt(e.target.value) || 15))}
                    min={0}
                    className="w-full px-2 py-1.5 bg-slate-700 border border-slate-600 rounded text-sm text-white"
                  />
                </div>
              </div>

              {/* 颜色设置 */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs text-slate-400">比例尺颜色</label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={scalebar.color}
                      onChange={(e) => updateField('color', e.target.value)}
                      className="w-8 h-8 rounded cursor-pointer bg-transparent"
                    />
                    <input
                      type="text"
                      value={scalebar.color}
                      onChange={(e) => updateField('color', e.target.value)}
                      className="flex-1 px-2 py-1 bg-slate-700 border border-slate-600 rounded text-xs text-white font-mono"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-slate-400">字体颜色</label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={scalebar.fontColor}
                      onChange={(e) => updateField('fontColor', e.target.value)}
                      className="w-8 h-8 rounded cursor-pointer bg-transparent"
                    />
                    <input
                      type="text"
                      value={scalebar.fontColor}
                      onChange={(e) => updateField('fontColor', e.target.value)}
                      className="flex-1 px-2 py-1 bg-slate-700 border border-slate-600 rounded text-xs text-white font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* 字体大小 */}
              <div className="space-y-1">
                <label className="text-xs text-slate-400">字体大小: {scalebar.fontSize}px</label>
                <input
                  type="range"
                  value={scalebar.fontSize}
                  onChange={(e) => updateField('fontSize', parseInt(e.target.value))}
                  min={8}
                  max={20}
                  className="w-full accent-cyan-500"
                />
              </div>

              {/* 自定义标签 */}
              <div className="space-y-1">
                <label className="text-xs text-slate-400">自定义标签 (留空自动生成)</label>
                <input
                  type="text"
                  value={scalebar.label}
                  onChange={(e) => updateField('label', e.target.value)}
                  placeholder={`${scalebar.length} ${getUnitLabel(scalebar.unit)}`}
                  className="w-full px-2 py-1.5 bg-slate-700 border border-slate-600 rounded text-sm text-white"
                />
              </div>

              {/* 显示标签 */}
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={scalebar.showLabel}
                  onChange={(e) => updateField('showLabel', e.target.checked)}
                  className="rounded border-slate-600 bg-slate-700 text-cyan-500"
                />
                <span className="text-xs text-slate-300">显示标签</span>
              </label>
            </>
          )}

          {/* 预览 */}
          <div className="bg-slate-900 rounded p-4 flex flex-col items-center gap-2">
            <div className="text-xs text-slate-500">预览:</div>
            <div className="flex flex-col items-center gap-1">
              {scalebar.style === 'bar' ? (
                <div
                  className="rounded-sm"
                  style={{
                    width: '60px',
                    height: `${scalebar.height}px`,
                    backgroundColor: scalebar.color
                  }}
                />
              ) : (
                <div className="flex items-center" style={{ color: scalebar.color }}>
                  <div style={{ width: '2px', height: `${scalebar.height + 4}px`, backgroundColor: scalebar.color }} />
                  <div style={{ width: '56px', height: '2px', backgroundColor: scalebar.color }} />
                  <div style={{ width: '2px', height: `${scalebar.height + 4}px`, backgroundColor: scalebar.color }} />
                </div>
              )}
              {scalebar.showLabel && (
                <span style={{ fontSize: `${scalebar.fontSize}px`, color: scalebar.fontColor }}>
                  {getLabelText()}
                </span>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ScalebarSettings;
