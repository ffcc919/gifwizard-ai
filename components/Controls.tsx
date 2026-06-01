import React, { useState, useCallback, memo } from 'react';
import { GifSettings } from '../types';
import { MAX_WIDTH, MIN_WIDTH, PRESET_WIDTHS, QUALITY_PRESETS } from '../constants';
import { Sun, Contrast, Zap, Timer, Monitor, RotateCcw, Droplets, Palette, CircleDot, Eye, EyeOff, Gauge, Image as ImageIcon, Info } from 'lucide-react';
import { DebouncedSlider } from './ui/Slider';

interface ControlsProps {
  settings: GifSettings;
  updateSetting: <K extends keyof GifSettings>(key: K, value: GifSettings[K]) => void;
  onReset: () => void;
  disabled: boolean;
  imageMode?: boolean; // 图片模式：只显示视觉调整参数
}

// 预设宽度选项

// ============ 主组件 ============

const Controls: React.FC<ControlsProps> = ({ settings, updateSetting, onReset, disabled, imageMode = false }) => {
  const [customWidth, setCustomWidth] = useState<string>('');
  const [showCustomWidth, setShowCustomWidth] = useState(false);

  const containerClass = `space-y-5 p-6 glass-effect rounded-xl border border-slate-700/50 card-hover ${disabled ? 'opacity-50 pointer-events-none' : ''}`;

  // 处理自定义宽度输入
  const handleCustomWidthChange = (value: string) => {
    setCustomWidth(value);
    const numValue = parseInt(value, 10);
    if (!isNaN(numValue) && numValue >= MIN_WIDTH && numValue <= MAX_WIDTH) {
      const evenWidth = numValue % 2 === 0 ? numValue : numValue - 1;
      const finalWidth = Math.max(MIN_WIDTH, evenWidth);
      updateSetting('width', finalWidth);
    }
  };

  // 处理宽度选择
  const handleWidthSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const value = e.target.value;
    if (value === 'custom') {
      setShowCustomWidth(true);
      setCustomWidth(String(settings.width));
    } else {
      setShowCustomWidth(false);
      updateSetting('width', Number(value));
    }
  };

  // 判断当前宽度是否是预设值
  const isPresetWidth = (PRESET_WIDTHS as readonly number[]).includes(settings.width);

  // 创建更新函数
  const updateBrightness = useCallback((v: number) => updateSetting('brightness', v), [updateSetting]);
  const updateContrast = useCallback((v: number) => updateSetting('contrast', v), [updateSetting]);
  const updateSaturation = useCallback((v: number) => updateSetting('saturation', v), [updateSetting]);
  const updateHueRotate = useCallback((v: number) => updateSetting('hueRotate', v), [updateSetting]);
  const updateBlur = useCallback((v: number) => updateSetting('blur', v), [updateSetting]);
  const updateGrayscale = useCallback((v: number) => updateSetting('grayscale', v), [updateSetting]);
  const updateSepia = useCallback((v: number) => updateSetting('sepia', v), [updateSetting]);
  const updateInvert = useCallback((v: number) => updateSetting('invert', v), [updateSetting]);
  const updateClarity = useCallback((v: number) => updateSetting('clarity', v), [updateSetting]);
  const updatePlaybackSpeed = useCallback((v: number) => updateSetting('playbackSpeed', v), [updateSetting]);
  const updateFps = useCallback((v: number) => updateSetting('fps', v), [updateSetting]);
  const updateQuality = useCallback((v: number) => {
    const rounded = Math.round(v);
    updateSetting('quality', rounded);

    const preset = rounded <= 2
      ? QUALITY_PRESETS.find((item) => item.id === 'fast')
      : rounded <= 5
        ? QUALITY_PRESETS.find((item) => item.id === 'balanced')
        : rounded <= 7
          ? QUALITY_PRESETS.find((item) => item.id === 'high')
          : rounded <= 9
            ? QUALITY_PRESETS.find((item) => item.id === 'ultra')
            : QUALITY_PRESETS.find((item) => item.id === 'lossless');

    if (!preset) return;

    updateSetting('enableDither', preset.enableDither);
    updateSetting('enhanceSharpness', preset.enhanceSharpness);
    updateSetting('useLocalPalette', preset.useLocalPalette);
  }, [updateSetting]);

  return (
    <div className={containerClass}>
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-lg font-semibold text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-purple-400 flex items-center gap-2">
          <Zap className="w-5 h-5 text-indigo-400" /> {imageMode ? '图像调整' : '调整参数'}
        </h3>
        <button
          onClick={onReset}
          className="p-1.5 hover:bg-slate-700/50 rounded-full transition-all text-slate-400 hover:text-indigo-400 hover:scale-110"
          title="重置设置"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>

      {/* Brightness */}
      <div className="space-y-1">
        <div className="flex justify-between text-sm">
          <label className="flex items-center gap-2 text-slate-300">
            <Sun className="w-4 h-4" /> 亮度
            {settings.brightness > 250 && (
              <span className="text-xs text-amber-400 animate-pulse">⚠️</span>
            )}
          </label>
          <span className="text-indigo-300 font-mono">{settings.brightness}%</span>
        </div>
        <DebouncedSlider
          min={10}
          max={250}
          value={Math.max(10, Math.min(250, settings.brightness))}
          onChange={updateBrightness}
        />
        {settings.brightness > 200 && (
          <p className="text-xs text-amber-400">高亮度可能导致过曝，建议控制在200%以下</p>
        )}
      </div>

      {/* Contrast */}
      <div className="space-y-1">
        <div className="flex justify-between text-sm">
          <label className="flex items-center gap-2 text-slate-300">
            <Contrast className="w-4 h-4" /> 对比度
            {settings.contrast > 200 && (
              <span className="text-xs text-amber-400 animate-pulse">⚠️</span>
            )}
          </label>
          <span className="text-indigo-300 font-mono">{settings.contrast}%</span>
        </div>
        <DebouncedSlider
          min={50}
          max={200}
          value={Math.max(50, Math.min(200, settings.contrast))}
          onChange={updateContrast}
        />
        {settings.contrast > 180 && (
          <p className="text-xs text-amber-400">高对比度可能导致细节丢失，建议控制在180%以下</p>
        )}
      </div>

      {/* Saturation */}
      <div className="space-y-1">
        <div className="flex justify-between text-sm">
          <label className="flex items-center gap-2 text-slate-300">
            <Droplets className="w-4 h-4" /> 饱和度
          </label>
          <span className="text-indigo-300 font-mono">{settings.saturation}%</span>
        </div>
        <DebouncedSlider
          min={0}
          max={200}
          value={settings.saturation}
          onChange={updateSaturation}
        />
      </div>

      {/* Hue Rotate */}
      <div className="space-y-1">
        <div className="flex justify-between text-sm">
          <label className="flex items-center gap-2 text-slate-300">
            <Palette className="w-4 h-4" /> 色调旋转
          </label>
          <span className="text-indigo-300 font-mono">{settings.hueRotate}°</span>
        </div>
        <DebouncedSlider
          min={0}
          max={360}
          value={settings.hueRotate}
          onChange={updateHueRotate}
        />
      </div>

      {/* Grayscale */}
      <div className="space-y-1">
        <div className="flex justify-between text-sm">
          <label className="flex items-center gap-2 text-slate-300">
            <Eye className="w-4 h-4" /> 灰度
          </label>
          <span className="text-indigo-300 font-mono">{settings.grayscale}%</span>
        </div>
        <DebouncedSlider
          min={0}
          max={100}
          value={settings.grayscale}
          onChange={updateGrayscale}
        />
      </div>

      {/* Invert */}
      <div className="space-y-1">
        <div className="flex justify-between text-sm">
          <label className="flex items-center gap-2 text-slate-300">
            反色
          </label>
          <span className="text-indigo-300 font-mono">{settings.invert}%</span>
        </div>
        <DebouncedSlider
          min={0}
          max={100}
          value={settings.invert}
          onChange={updateInvert}
        />
      </div>

      {/* 以下控件仅在视频模式显示 */}
      {!imageMode && (
        <>
          {/* Blur */}
          <div className="space-y-1">
            <div className="flex justify-between text-sm">
              <label className="flex items-center gap-2 text-slate-300">
                <CircleDot className="w-4 h-4" /> 模糊
              </label>
              <span className="text-indigo-300 font-mono">{settings.blur}px</span>
            </div>
            <DebouncedSlider
              min={0}
              max={10}
              step={0.5}
              value={settings.blur}
              onChange={updateBlur}
            />
          </div>

          {/* Sepia */}
          <div className="space-y-1">
            <div className="flex justify-between text-sm">
              <label className="flex items-center gap-2 text-slate-300">
                <EyeOff className="w-4 h-4" /> 复古色调
              </label>
              <span className="text-indigo-300 font-mono">{settings.sepia}%</span>
            </div>
            <DebouncedSlider
              min={0}
              max={100}
              value={settings.sepia}
              onChange={updateSepia}
            />
          </div>

          {/* Clarity - 清晰度增强 */}
          <div className="space-y-1">
            <div className="flex justify-between text-sm">
              <label className="flex items-center gap-2 text-slate-300">
                <Zap className="w-4 h-4" /> 清晰度
              </label>
              <span className="text-indigo-300 font-mono">{settings.clarity}%</span>
            </div>
            <DebouncedSlider
              min={0}
              max={100}
              value={settings.clarity}
              onChange={updateClarity}
            />
          </div>

          {/* Speed */}
          <div className="space-y-1">
            <div className="flex justify-between text-sm">
              <label className="flex items-center gap-2 text-slate-300">
                <Timer className="w-4 h-4" /> 播放速度
              </label>
              <span className="text-indigo-300 font-mono">{settings.playbackSpeed}x</span>
            </div>
            <DebouncedSlider
              min={0.5}
              max={2.0}
              step={0.1}
              value={settings.playbackSpeed}
              onChange={updatePlaybackSpeed}
            />
          </div>

          {/* Output FPS */}
          <div className="space-y-1">
            <div className="flex justify-between text-sm">
              <label className="flex items-center gap-2 text-slate-300">
                <Gauge className="w-4 h-4" /> 输出 FPS
              </label>
              <span className="text-indigo-300 font-mono">{settings.fps}fps</span>
            </div>
            <DebouncedSlider
              min={2}
              max={30}
              value={settings.fps}
              onChange={updateFps}
            />
          </div>

          {/* Quality */}
          <div className="space-y-1">
            <div className="flex justify-between text-sm">
              <label className="flex items-center gap-2 text-slate-300">
                <ImageIcon className="w-4 h-4" /> 质量
                {settings.quality >= 9 && (
                  <span className="text-xs text-green-400 animate-pulse">✨ 超高</span>
                )}
                {settings.quality >= 7 && settings.quality < 9 && (
                  <span className="text-xs text-blue-400">高质量</span>
                )}
              </label>
              <span className="text-indigo-300 font-mono">{settings.quality}/10</span>
            </div>
            <DebouncedSlider
              min={1}
              max={10}
              value={settings.quality}
              onChange={updateQuality}
            />
            <div className="text-xs text-slate-500">
              {settings.quality <= 2 && "快速模式：64色网格，适合预览"}
              {settings.quality >= 3 && settings.quality <= 5 && "平衡模式：128色网格，速度与质量平衡"}
              {settings.quality >= 6 && settings.quality <= 7 && "高质量：增强锐化+抖动，保留更多细节"}
              {settings.quality >= 8 && settings.quality <= 9 && "超高质量：全精度+抖动+局部调色板"}
              {settings.quality >= 10 && "无损级：全像素采样+局部调色板，最佳画质"}
            </div>
          </div>

          {/* Width / Sharpen */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
               <label className="block text-sm text-slate-300 flex items-center gap-2">
                 <Monitor className="w-4 h-4" /> 宽度
               </label>
               <select
                 value={showCustomWidth || !isPresetWidth ? 'custom' : settings.width}
                 onChange={handleWidthSelect}
                 className="w-full bg-slate-800 border border-slate-700 text-slate-200 text-sm rounded-lg focus:ring-indigo-500 focus:border-indigo-500 block p-2.5"
               >
                 {PRESET_WIDTHS.map(w => (
                   <option key={w} value={w}>{w}px</option>
                 ))}
                 <option value="custom">自定义...</option>
               </select>
               {(showCustomWidth || !isPresetWidth) && (
                 <div className="flex items-center gap-2">
                   <input
                     type="number"
                     min={MIN_WIDTH}
                     max={MAX_WIDTH}
                     step="2"
                     value={customWidth || settings.width}
                     onChange={(e) => handleCustomWidthChange(e.target.value)}
                     className="w-full bg-slate-800 border border-slate-700 text-slate-200 text-sm rounded-lg focus:ring-indigo-500 focus:border-indigo-500 block p-2"
                     placeholder={`${MIN_WIDTH}-${MAX_WIDTH}`}
                   />
                   <span className="text-slate-400 text-xs">px</span>
                 </div>
               )}
               <p className="text-xs text-slate-500 flex items-center gap-1">
                 <Info className="w-3 h-3" />
                 宽度越大文件越大
               </p>
            </div>

            <div className="space-y-2">
               <label className="block text-sm text-slate-300">锐化</label>
               <button
                 onClick={() => updateSetting('sharpen', !settings.sharpen)}
                 className={`w-full p-2.5 rounded-lg text-sm font-medium transition-colors border ${
                   settings.sharpen
                     ? 'bg-indigo-600 border-indigo-500 text-white'
                     : 'bg-slate-800 border-slate-700 text-slate-400 hover:bg-slate-700'
                 }`}
               >
                 {settings.sharpen ? '已开启' : '关闭'}
               </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default memo(Controls);
