import React from 'react';
import { Palette, ChevronDown, ChevronUp } from 'lucide-react';
import { ColorbarConfig, ColormapType } from '../types';

interface ColorbarSettingsProps {
  colorbar: ColorbarConfig;
  onChange: (colorbar: ColorbarConfig) => void;
  disabled?: boolean;
}

// 颜色映射预览
const COLORMAP_PREVIEWS: Record<ColormapType, string[]> = {
  jet: ['#00007F', '#0000FF', '#00FFFF', '#FFFF00', '#FF0000', '#7F0000'],
  viridis: ['#440154', '#414487', '#2A788E', '#22A884', '#7AD151', '#FDE725'],
  coolwarm: ['#3B4CC0', '#7092D0', '#AABFDF', '#DDDDDD', '#E6A987', '#D6604D', '#B40426'],
  grayscale: ['#000000', '#404040', '#808080', '#C0C0C0', '#FFFFFF'],
  hot: ['#000000', '#E60000', '#FF8000', '#FFFF00', '#FFFFFF'],
  rainbow: ['#FF0000', '#FF8000', '#FFFF00', '#00FF00', '#00FFFF', '#0000FF', '#8000FF']
};

const ColorbarSettings: React.FC<ColorbarSettingsProps> = ({
  colorbar,
  onChange,
  disabled = false
}) => {
  const [expanded, setExpanded] = React.useState(false);

  const updateField = <K extends keyof ColorbarConfig>(key: K, value: ColorbarConfig[K]) => {
    onChange({ ...colorbar, [key]: value });
  };

  // 渲染颜色映射预览条
  const renderColormapPreview = (colors: string[]) => {
    return (
      <div className="h-3 rounded flex overflow-hidden">
        {colors.map((color, i) => (
          <div key={i} className="flex-1" style={{ backgroundColor: color }} />
        ))}
      </div>
    );
  };

  return (
    <div className={`bg-slate-800/50 rounded-lg p-4 space-y-3 ${disabled ? 'opacity-50 pointer-events-none' : ''}`}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={colorbar.enabled}
            onChange={(e) => updateField('enabled', e.target.checked)}
            className="rounded border-slate-600 bg-slate-700 text-cyan-500"
          />
          <Palette className="w-4 h-4 text-orange-400" />
          <span className="text-sm text-slate-300 font-medium">色标条</span>
        </label>

        {colorbar.enabled && (
          <button
            onClick={() => setExpanded(!expanded)}
            className="text-slate-400 hover:text-white p-1"
          >
            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        )}
      </div>

      {/* Settings */}
      {colorbar.enabled && (
        <div className="space-y-3 pt-2 border-t border-slate-700">
          {/* 数值范围 */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-slate-400">最小值</label>
              <input
                type="number"
                value={colorbar.minValue}
                onChange={(e) => updateField('minValue', parseFloat(e.target.value) || 0)}
                step="0.1"
                className="w-full px-2 py-1.5 bg-slate-700 border border-slate-600 rounded text-sm text-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-slate-400">最大值</label>
              <input
                type="number"
                value={colorbar.maxValue}
                onChange={(e) => updateField('maxValue', parseFloat(e.target.value) || 1)}
                step="0.1"
                className="w-full px-2 py-1.5 bg-slate-700 border border-slate-600 rounded text-sm text-white"
              />
            </div>
          </div>

          {/* 标签 */}
          <div className="space-y-1">
            <label className="text-xs text-slate-400">标签 (如 "FTLE (s⁻¹)")</label>
            <input
              type="text"
              value={colorbar.label}
              onChange={(e) => updateField('label', e.target.value)}
              placeholder="FTLE (s⁻¹)"
              className="w-full px-2 py-1.5 bg-slate-700 border border-slate-600 rounded text-sm text-white"
            />
          </div>

          {/* 颜色映射选择 */}
          <div className="space-y-2">
            <label className="text-xs text-slate-400">颜色映射</label>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(COLORMAP_PREVIEWS) as ColormapType[]).map((cmap) => (
                <button
                  key={cmap}
                  onClick={() => updateField('colormap', cmap)}
                  className={`p-2 rounded border transition-colors ${
                    colorbar.colormap === cmap
                      ? 'border-cyan-500 bg-cyan-900/30'
                      : 'border-slate-600 hover:border-slate-500'
                  }`}
                >
                  <div className="text-xs text-slate-300 mb-1 capitalize">{cmap}</div>
                  {renderColormapPreview(COLORMAP_PREVIEWS[cmap])}
                </button>
              ))}
            </div>
          </div>

          {/* 位置 */}
          <div className="space-y-1">
            <label className="text-xs text-slate-400">位置</label>
            <div className="grid grid-cols-2 gap-2">
              {(['left', 'right'] as const).map((pos) => (
                <button
                  key={pos}
                  onClick={() => updateField('position', pos)}
                  className={`py-1.5 px-2 text-xs rounded transition-colors ${
                    colorbar.position === pos
                      ? 'bg-cyan-600 text-white'
                      : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                  }`}
                >
                  {pos === 'left' ? '左侧' : '右侧'}
                </button>
              ))}
            </div>
          </div>

          {/* 展开的详细设置 */}
          {expanded && (
            <>
              {/* 尺寸 */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs text-slate-400">宽度 (px)</label>
                  <input
                    type="number"
                    value={colorbar.width}
                    onChange={(e) => updateField('width', Math.max(10, parseInt(e.target.value) || 20))}
                    min={10}
                    max={50}
                    className="w-full px-2 py-1.5 bg-slate-700 border border-slate-600 rounded text-sm text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-slate-400">高度 (%)</label>
                  <input
                    type="number"
                    value={colorbar.height}
                    onChange={(e) => updateField('height', Math.max(20, Math.min(90, parseInt(e.target.value) || 60)))}
                    min={20}
                    max={90}
                    className="w-full px-2 py-1.5 bg-slate-700 border border-slate-600 rounded text-sm text-white"
                  />
                </div>
              </div>

              {/* 边距 */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs text-slate-400">水平边距 (px)</label>
                  <input
                    type="number"
                    value={colorbar.marginX}
                    onChange={(e) => updateField('marginX', Math.max(0, parseInt(e.target.value) || 10))}
                    min={0}
                    className="w-full px-2 py-1.5 bg-slate-700 border border-slate-600 rounded text-sm text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-slate-400">垂直边距 (px)</label>
                  <input
                    type="number"
                    value={colorbar.marginY}
                    onChange={(e) => updateField('marginY', Math.max(0, parseInt(e.target.value) || 20))}
                    min={0}
                    className="w-full px-2 py-1.5 bg-slate-700 border border-slate-600 rounded text-sm text-white"
                  />
                </div>
              </div>

              {/* 刻度和小数位 */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs text-slate-400">刻度数量</label>
                  <input
                    type="number"
                    value={colorbar.tickCount}
                    onChange={(e) => updateField('tickCount', Math.max(2, Math.min(10, parseInt(e.target.value) || 5)))}
                    min={2}
                    max={10}
                    className="w-full px-2 py-1.5 bg-slate-700 border border-slate-600 rounded text-sm text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-slate-400">小数位数</label>
                  <input
                    type="number"
                    value={colorbar.decimals}
                    onChange={(e) => updateField('decimals', Math.max(0, Math.min(4, parseInt(e.target.value) || 2)))}
                    min={0}
                    max={4}
                    className="w-full px-2 py-1.5 bg-slate-700 border border-slate-600 rounded text-sm text-white"
                  />
                </div>
              </div>

              {/* 字体大小 */}
              <div className="space-y-1">
                <label className="text-xs text-slate-400">字体大小: {colorbar.fontSize}px</label>
                <input
                  type="range"
                  value={colorbar.fontSize}
                  onChange={(e) => updateField('fontSize', parseInt(e.target.value))}
                  min={8}
                  max={16}
                  className="w-full accent-cyan-500"
                />
              </div>

              {/* 颜色设置 */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs text-slate-400">字体颜色</label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={colorbar.fontColor}
                      onChange={(e) => updateField('fontColor', e.target.value)}
                      className="w-8 h-8 rounded cursor-pointer bg-transparent"
                    />
                    <input
                      type="text"
                      value={colorbar.fontColor}
                      onChange={(e) => updateField('fontColor', e.target.value)}
                      className="flex-1 px-2 py-1 bg-slate-700 border border-slate-600 rounded text-xs text-white font-mono"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-slate-400">背景颜色</label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={colorbar.backgroundColor}
                      onChange={(e) => updateField('backgroundColor', e.target.value)}
                      className="w-8 h-8 rounded cursor-pointer bg-transparent"
                    />
                    <input
                      type="text"
                      value={colorbar.backgroundColor}
                      onChange={(e) => updateField('backgroundColor', e.target.value)}
                      className="flex-1 px-2 py-1 bg-slate-700 border border-slate-600 rounded text-xs text-white font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* 背景透明度 */}
              <div className="space-y-1">
                <label className="text-xs text-slate-400">背景透明度: {colorbar.backgroundOpacity}%</label>
                <input
                  type="range"
                  value={colorbar.backgroundOpacity}
                  onChange={(e) => updateField('backgroundOpacity', parseInt(e.target.value))}
                  min={0}
                  max={100}
                  className="w-full accent-cyan-500"
                />
              </div>

              {/* 边框 */}
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={colorbar.showBorder}
                  onChange={(e) => updateField('showBorder', e.target.checked)}
                  className="rounded border-slate-600 bg-slate-700 text-cyan-500"
                />
                <span className="text-xs text-slate-300">显示边框</span>
              </label>
            </>
          )}

          {/* 预览 */}
          <div className="bg-slate-900 rounded p-3">
            <div className="flex items-center justify-center gap-2">
              <div className="text-xs text-slate-500">预览:</div>
              <div className="flex items-center gap-1">
                <div
                  className="rounded"
                  style={{
                    width: `${colorbar.width}px`,
                    height: '80px',
                    background: `linear-gradient(to bottom, ${COLORMAP_PREVIEWS[colorbar.colormap].slice().reverse().join(', ')})`,
                    border: colorbar.showBorder ? '1px solid #666' : 'none'
                  }}
                />
                <div className="flex flex-col justify-between h-[80px] text-right">
                  <span style={{ fontSize: `${colorbar.fontSize}px`, color: colorbar.fontColor }}>
                    {colorbar.maxValue.toFixed(colorbar.decimals)}
                  </span>
                  <span style={{ fontSize: `${colorbar.fontSize}px`, color: colorbar.fontColor }}>
                    {colorbar.minValue.toFixed(colorbar.decimals)}
                  </span>
                </div>
              </div>
              {colorbar.label && (
                <div
                  className="writing-mode-vertical text-center"
                  style={{
                    fontSize: `${colorbar.fontSize}px`,
                    color: colorbar.fontColor,
                    writingMode: 'vertical-rl',
                    transform: 'rotate(180deg)'
                  }}
                >
                  {colorbar.label}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ColorbarSettings;
