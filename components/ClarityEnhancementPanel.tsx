import React, { memo } from 'react';
import { GifSettings } from '../types';

interface ClarityEnhancementPanelProps {
  settings: GifSettings;
  updateSetting: <K extends keyof GifSettings>(key: K, value: GifSettings[K]) => void;
  disabled: boolean;
}

const ClarityEnhancementPanel: React.FC<ClarityEnhancementPanelProps> = ({
  settings,
  updateSetting,
  disabled,
}) => {
  return (
    <div className="space-y-3 p-4 bg-slate-900/50 rounded-xl border border-slate-800">
      <h4 className="text-sm font-medium text-slate-200 flex items-center gap-2">
        <span className="text-yellow-400">✨</span> 清晰度增强
      </h4>

      {/* 抖动算法 */}
      <div className="flex items-center justify-between">
        <div>
          <span className="text-sm text-slate-300">抖动算法</span>
          <p className="text-xs text-slate-500">高质量档默认开启，减少色带并改善渐变</p>
        </div>
        <button
          onClick={() => updateSetting("enableDither", !settings.enableDither)}
          disabled={disabled}
          className={`px-3 py-1.5 rounded text-xs font-medium transition-colors ${
            settings.enableDither
              ? "bg-purple-600 text-white"
              : "bg-slate-700 text-slate-400"
          }`}
        >
          {settings.enableDither ? "已开启" : "关闭"}
        </button>
      </div>

      {/* 锐化强度 */}
      <div className="space-y-1">
        <div className="flex items-center justify-between">
          <span className="text-sm text-slate-300">锐化强度</span>
          <span className="text-xs text-yellow-400">
            {Math.round(settings.enhanceSharpness * 100)}%
          </span>
        </div>
        <input
          type="range"
          min="0"
          max="100"
          value={Math.round(settings.enhanceSharpness * 100)}
          onChange={(e) =>
            updateSetting("enhanceSharpness", Number(e.target.value) / 100)
          }
          disabled={disabled}
          className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-yellow-500"
        />
        <p className="text-xs text-slate-500">质量越高默认越强，增强边缘和细节清晰度</p>
      </div>

      {/* 局部调色板 */}
      <div className="flex items-center justify-between">
        <div>
          <span className="text-sm text-slate-300">局部调色板</span>
          <p className="text-xs text-slate-500">高质量档默认开启，每帧独立调色板以保留更多颜色细节</p>
        </div>
        <button
          onClick={() =>
            updateSetting("useLocalPalette", !settings.useLocalPalette)
          }
          disabled={disabled}
          className={`px-3 py-1.5 rounded text-xs font-medium transition-colors ${
            settings.useLocalPalette
              ? "bg-green-600 text-white"
              : "bg-slate-700 text-slate-400"
          }`}
        >
          {settings.useLocalPalette ? "已开启" : "关闭"}
        </button>
      </div>
    </div>
  );
};

export default memo(ClarityEnhancementPanel);
