import React, { memo, useState } from 'react';
import { GifSettings } from '../types';
import { SOCIAL_MEDIA_PRESETS, FILTER_PRESETS, SocialMediaPreset, FilterPreset } from '../constants';
import { formatFileSize } from '../utils/gifEncoder';
import { Smartphone, Palette, ChevronDown, ChevronUp, Check, Info } from 'lucide-react';

interface QuickPresetsProps {
  settings: GifSettings;
  onApplyPreset: (preset: Partial<GifSettings>) => void;
  disabled?: boolean;
  duration?: number; // 视频时长，用于警告
}

const getWarnings = (preset: SocialMediaPreset, duration: number): string[] => {
  const warnings: string[] = [];
  if (preset.maxDuration && duration > preset.maxDuration) {
    warnings.push(`建议时长 < ${preset.maxDuration}s`);
  }
  return warnings;
};

const QuickPresets: React.FC<QuickPresetsProps> = ({
  settings,
  onApplyPreset,
  disabled = false,
  duration = 0
}) => {
  const [expandedSection, setExpandedSection] = useState<'social' | 'filter' | null>('social');
  const [selectedSocial, setSelectedSocial] = useState<string | null>(null);
  const [selectedFilter, setSelectedFilter] = useState<string>('none');

  const handleSocialPreset = (preset: SocialMediaPreset) => {
    setSelectedSocial(preset.id);
    onApplyPreset(preset.settings);
  };

  const handleFilterPreset = (preset: FilterPreset) => {
    setSelectedFilter(preset.id);
    onApplyPreset(preset.settings);
  };

  return (
    <div className={`space-y-3 ${disabled ? 'opacity-50 pointer-events-none' : ''}`}>
      {/* 社交媒体预设 */}
      <div className="glass-effect rounded-xl border border-slate-700/50 overflow-hidden">
        <button
          onClick={() => setExpandedSection(expandedSection === 'social' ? null : 'social')}
          className="w-full flex items-center justify-between p-4 hover:bg-slate-800/30 transition-colors"
        >
          <div className="flex items-center gap-2">
            <Smartphone className="w-5 h-5 text-indigo-400" />
            <span className="font-medium text-slate-200">平台预设</span>
            <span className="text-xs text-slate-500">一键适配</span>
          </div>
          {expandedSection === 'social' ? (
            <ChevronUp className="w-5 h-5 text-slate-400" />
          ) : (
            <ChevronDown className="w-5 h-5 text-slate-400" />
          )}
        </button>

        {expandedSection === 'social' && (
          <div className="p-4 pt-0 grid grid-cols-2 gap-2">
            {SOCIAL_MEDIA_PRESETS.map((preset) => {
              const warnings = getWarnings(preset, duration);
              const isSelected = selectedSocial === preset.id;

              return (
                <button
                  key={preset.id}
                  onClick={() => handleSocialPreset(preset)}
                  className={`relative p-3 rounded-lg text-left transition-all ${
                    isSelected
                      ? 'bg-indigo-600/30 border-indigo-500 ring-1 ring-indigo-500'
                      : 'bg-slate-800/50 border-slate-700 hover:bg-slate-700/50'
                  } border`}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-lg">{preset.icon}</span>
                    <span className="font-medium text-sm text-slate-200">{preset.name}</span>
                    {isSelected && <Check className="w-4 h-4 text-indigo-400 ml-auto" />}
                  </div>
                  <p className="text-xs text-slate-400 mb-2">{preset.description}</p>
                  <div className="flex flex-wrap gap-1 text-xs">
                    <span className="px-1.5 py-0.5 bg-slate-700/50 rounded text-slate-300">
                      {preset.settings.width}px
                    </span>
                    <span className="px-1.5 py-0.5 bg-slate-700/50 rounded text-slate-300">
                      {preset.settings.fps}fps
                    </span>
                    {preset.maxFileSize && (
                      <span className="px-1.5 py-0.5 bg-slate-700/50 rounded text-slate-300">
                        &lt;{formatFileSize(preset.maxFileSize)}
                      </span>
                    )}
                  </div>
                  {warnings.length > 0 && (
                    <div className="mt-2 flex items-center gap-1 text-xs text-amber-400">
                      <Info className="w-3 h-3" />
                      {warnings[0]}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 滤镜预设 */}
      <div className="glass-effect rounded-xl border border-slate-700/50 overflow-hidden">
        <button
          onClick={() => setExpandedSection(expandedSection === 'filter' ? null : 'filter')}
          className="w-full flex items-center justify-between p-4 hover:bg-slate-800/30 transition-colors"
        >
          <div className="flex items-center gap-2">
            <Palette className="w-5 h-5 text-purple-400" />
            <span className="font-medium text-slate-200">滤镜效果</span>
            <span className="text-xs text-slate-500">一键调色</span>
          </div>
          {expandedSection === 'filter' ? (
            <ChevronUp className="w-5 h-5 text-slate-400" />
          ) : (
            <ChevronDown className="w-5 h-5 text-slate-400" />
          )}
        </button>

        {expandedSection === 'filter' && (
          <div className="p-4 pt-0">
            <div className="flex flex-wrap gap-2">
              {FILTER_PRESETS.map((preset) => {
                const isSelected = selectedFilter === preset.id;

                return (
                  <button
                    key={preset.id}
                    onClick={() => handleFilterPreset(preset)}
                    className={`px-3 py-2 rounded-lg text-sm transition-all flex items-center gap-1.5 ${
                      isSelected
                        ? 'bg-purple-600/30 border-purple-500 ring-1 ring-purple-500 text-purple-200'
                        : 'bg-slate-800/50 border-slate-700 hover:bg-slate-700/50 text-slate-300'
                    } border`}
                  >
                    <span>{preset.icon}</span>
                    <span>{preset.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default memo(QuickPresets);
