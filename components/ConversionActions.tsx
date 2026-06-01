import React, { memo } from 'react';
import { Wand2, Film, Loader2 } from 'lucide-react';
import { ProcessingState } from '../types';

interface ConversionActionsProps {
  videoSrc: string | null;
  state: ProcessingState;
  statusText: string;
  onAiMagic: () => void;
  onConvert: () => void;
  onCancel: () => void;
}

const ConversionActions: React.FC<ConversionActionsProps> = ({
  videoSrc,
  state,
  statusText,
  onAiMagic,
  onConvert,
  onCancel,
}) => {
  return (
    <div className="space-y-3">
      <button
        onClick={onAiMagic}
        disabled={!videoSrc || state.isAnalysing || state.isProcessing}
        className="w-full py-3 px-4 bg-gradient-to-r from-purple-600 to-indigo-600 rounded-lg font-semibold flex items-center justify-center gap-2 hover:opacity-90 disabled:opacity-50 transition-all shadow-lg shadow-indigo-900/20"
      >
        {state.isAnalysing ? (
          <Loader2 className="w-5 h-5 animate-spin" />
        ) : (
          <Wand2 className="w-5 h-5" />
        )}
        {state.isAnalysing ? "AI 分析中..." : "生成 AI 标题"}
      </button>

      {/* 转换按钮 + 进度条 */}
      {state.isProcessing ? (
        <div className="space-y-3 p-4 bg-slate-900/50 rounded-xl border border-slate-800">
          {/* 进度条 */}
          <div className="relative w-full bg-slate-700/50 rounded-full h-2.5 overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300 ease-out bg-gradient-to-r from-indigo-500 via-purple-500 to-emerald-500"
              style={{ width: `${state.progress}%` }}
            />
          </div>

          {/* 阶段指示器 */}
          <div className="flex justify-between text-xs">
            <span
              className={`flex items-center gap-1 ${state.progress < 45 ? "text-indigo-400 font-medium" : "text-slate-500"}`}
            >
              {state.progress < 45 && (
                <Loader2 className="w-3 h-3 animate-spin" />
              )}
              捕获帧
            </span>
            <span
              className={`flex items-center gap-1 ${state.progress >= 45 && state.progress < 100 ? "text-purple-400 font-medium" : "text-slate-500"}`}
            >
              {state.progress >= 45 && state.progress < 100 && (
                <Loader2 className="w-3 h-3 animate-spin" />
              )}
              编码
            </span>
            <span
              className={`${state.progress >= 100 ? "text-emerald-400 font-medium" : "text-slate-500"}`}
            >
              完成
            </span>
          </div>

          {/* 状态文本 */}
          <p className="text-xs text-slate-400 text-center truncate">
            {statusText || `${state.progress}%`}
          </p>

          {/* 取消按钮 */}
          <button
            onClick={onCancel}
            className="w-full py-2 px-4 bg-red-600/20 hover:bg-red-600/40 border border-red-500/30 text-red-300 rounded-lg text-sm font-medium transition-colors"
          >
            取消转换
          </button>
        </div>
      ) : (
        <button
          onClick={onConvert}
          disabled={!videoSrc}
          className="w-full py-3 px-4 rounded-lg font-semibold flex items-center justify-center gap-2 transition-all shadow-lg bg-emerald-600 hover:bg-emerald-500 shadow-emerald-900/20 disabled:opacity-50"
        >
          <Film className="w-5 h-5" />
          转换为 GIF
        </button>
      )}
    </div>
  );
};

export default memo(ConversionActions);
