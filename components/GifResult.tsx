import React, { useState, useCallback } from 'react';
import { Download, Loader2, Copy, Check, Clock, Layers, Zap, BarChart3, FileDown } from 'lucide-react';
import { GifExportStats } from '../types';
import { formatFileSize } from '../utils/gifEncoder';
import { formatDurationMs } from '../utils/formatUtils';

interface GifResultProps {
  resultUrl: string;
  aiCaption: string | null;
  resultSize?: number;
  resultStats?: GifExportStats | null;
  conversionTimeMs?: number;
}

async function blobUrlToDataUrl(blobUrl: string): Promise<string> {
  const response = await fetch(blobUrl);
  const blob = await response.blob();
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

const GifResult: React.FC<GifResultProps> = ({ resultUrl, aiCaption, resultSize, resultStats, conversionTimeMs }) => {
  const [isSaving, setIsSaving] = useState(false);
  const [isCopied, setIsCopied] = useState(false);

  const suggestedName = aiCaption ? `${aiCaption}.gif` : 'converted.gif';

  const handleDownload = useCallback(async () => {
    if (window.pywebview?.api?.save_gif) {
      setIsSaving(true);
      try {
        const dataUrl = resultUrl.startsWith('blob:')
          ? await blobUrlToDataUrl(resultUrl)
          : resultUrl;

        const result = await window.pywebview.api.save_gif(dataUrl, suggestedName);
        if (result.success) {
          alert(`GIF 已保存到: ${result.path}`);
        } else if (!result.canceled) {
          alert(`保存失败: ${result.error}`);
        }
      } catch (err: any) {
        alert(`保存失败: ${err?.message || '未知错误'}`);
      } finally {
        setIsSaving(false);
      }
      return;
    }

    const a = document.createElement('a');
    a.href = resultUrl;
    a.download = suggestedName;
    a.click();
  }, [resultUrl, suggestedName]);

  const handleCopyToClipboard = useCallback(async () => {
    try {
      const response = await fetch(resultUrl);
      const blob = await response.blob();
      await navigator.clipboard.write([
        new ClipboardItem({ 'image/gif': blob })
      ]);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    } catch {
      try {
        const response = await fetch(resultUrl);
        const blob = await response.blob();
        const pngBlob = await convertGifToPngBlob(blob);
        await navigator.clipboard.write([
          new ClipboardItem({ 'image/png': pngBlob })
        ]);
        setIsCopied(true);
        setTimeout(() => setIsCopied(false), 2000);
      } catch {
        alert('当前浏览器不支持复制 GIF 到剪贴板');
      }
    }
  }, [resultUrl]);

  const deltaSavingsPercent = resultStats && resultStats.deltaFrames > 0
    ? Math.round((resultStats.deltaFrames / resultStats.encodedFrames) * 100)
    : 0;

  return (
    <div className="bg-gradient-to-br from-emerald-900/20 to-teal-900/10 border border-emerald-500/30 rounded-xl p-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between mb-5">
        <h3 className="text-lg font-semibold text-emerald-400 flex items-center gap-2">
          <Check className="w-5 h-5" /> 转换完成
        </h3>
        {resultSize !== undefined && (
          <div className="flex items-center gap-2">
            <FileDown className="w-4 h-4 text-emerald-400" />
            <span className="text-xl font-bold text-emerald-300">{formatFileSize(resultSize)}</span>
          </div>
        )}
      </div>

      <div className="flex flex-col lg:flex-row gap-6">
        {/* Preview */}
        <div className="flex-shrink-0 flex items-center justify-center">
          <img
            src={resultUrl}
            alt="Generated GIF"
            className="rounded-lg shadow-lg border border-slate-700 max-h-64 max-w-full object-contain"
          />
        </div>

        {/* Info & Actions */}
        <div className="flex-1 space-y-4 min-w-0">
          {/* Stats Grid */}
          {(resultStats || conversionTimeMs) && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {resultStats && (
                <div className="bg-slate-800/60 rounded-lg p-2.5 text-center">
                  <Layers className="w-3.5 h-3.5 text-slate-400 mx-auto mb-1" />
                  <div className="text-sm font-bold text-slate-200">{resultStats.encodedFrames}</div>
                  <div className="text-[10px] text-slate-500">编码帧</div>
                </div>
              )}
              {resultStats && deltaSavingsPercent > 0 && (
                <div className="bg-slate-800/60 rounded-lg p-2.5 text-center">
                  <Zap className="w-3.5 h-3.5 text-yellow-400 mx-auto mb-1" />
                  <div className="text-sm font-bold text-yellow-300">{deltaSavingsPercent}%</div>
                  <div className="text-[10px] text-slate-500">Delta 优化</div>
                </div>
              )}
              {resultStats && resultStats.mergedDuplicateFrames > 0 && (
                <div className="bg-slate-800/60 rounded-lg p-2.5 text-center">
                  <BarChart3 className="w-3.5 h-3.5 text-cyan-400 mx-auto mb-1" />
                  <div className="text-sm font-bold text-cyan-300">{resultStats.mergedDuplicateFrames}</div>
                  <div className="text-[10px] text-slate-500">跳过帧</div>
                </div>
              )}
              {conversionTimeMs !== undefined && (
                <div className="bg-slate-800/60 rounded-lg p-2.5 text-center">
                  <Clock className="w-3.5 h-3.5 text-indigo-400 mx-auto mb-1" />
                  <div className="text-sm font-bold text-indigo-300">{formatDurationMs(conversionTimeMs)}</div>
                  <div className="text-[10px] text-slate-500">耗时</div>
                </div>
              )}
            </div>
          )}

          {/* File name */}
          <div className="text-sm text-slate-400 truncate">
            {suggestedName}
          </div>

          {/* Actions */}
          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleDownload}
              disabled={isSaving}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 text-white rounded-lg font-semibold hover:bg-emerald-500 transition-colors disabled:opacity-50"
            >
              {isSaving ? (
                <><Loader2 className="w-4 h-4 animate-spin" /> 保存中...</>
              ) : (
                <><Download className="w-4 h-4" /> 下载</>
              )}
            </button>

            <button
              onClick={handleCopyToClipboard}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg font-medium transition-all border ${
                isCopied
                  ? 'bg-emerald-600/20 border-emerald-500 text-emerald-300'
                  : 'bg-slate-800/50 border-slate-700 text-slate-300 hover:bg-slate-700/50 hover:text-white'
              }`}
            >
              {isCopied ? (
                <><Check className="w-4 h-4" /> 已复制</>
              ) : (
                <><Copy className="w-4 h-4" /> 复制</>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

async function convertGifToPngBlob(gifBlob: Blob): Promise<Blob> {
  const url = URL.createObjectURL(gifBlob);
  const img = new Image();
  return new Promise((resolve, reject) => {
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) { reject(new Error('Canvas error')); return; }
      ctx.drawImage(img, 0, 0);
      canvas.toBlob((blob) => {
        URL.revokeObjectURL(url);
        blob ? resolve(blob) : reject(new Error('toBlob failed'));
      }, 'image/png');
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Image load failed')); };
    img.src = url;
  });
}

export default React.memo(GifResult);
