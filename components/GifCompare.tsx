import React, { useCallback, useRef, useState } from 'react';
import {
  Upload,
  X,
  ArrowLeftRight,
  Columns,
  Rows,
  Layers,
  RotateCcw,
  Edit3,
  Check,
  Download,
  Loader2,
} from 'lucide-react';
import { useGifCompare } from '../hooks/useGifCompare';
import { CompareLayout } from '../types';

interface GifUploadZoneProps {
  position: 'left' | 'right';
  url: string | null;
  label: string;
  onDrop: (file: File) => void;
  onRemove: () => void;
  onLabelChange: (label: string) => void;
}

const GifUploadZone: React.FC<GifUploadZoneProps> = ({
  position,
  url,
  label,
  onDrop,
  onRemove,
  onLabelChange,
}) => {
  const [isDragOver, setIsDragOver] = useState(false);
  const [isEditingLabel, setIsEditingLabel] = useState(false);
  const [tempLabel, setTempLabel] = useState(label);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragOver(false);

      const file = e.dataTransfer.files[0];
      if (file && file.type === 'image/gif') {
        onDrop(file);
      }
    },
    [onDrop]
  );

  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
        onDrop(file);
      }
    },
    [onDrop]
  );

  const handleClick = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleLabelSubmit = useCallback(() => {
    onLabelChange(tempLabel);
    setIsEditingLabel(false);
  }, [tempLabel, onLabelChange]);

  const handleLabelKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter') {
        handleLabelSubmit();
      } else if (e.key === 'Escape') {
        setTempLabel(label);
        setIsEditingLabel(false);
      }
    },
    [handleLabelSubmit, label]
  );

  return (
    <div className="flex flex-col gap-2 flex-1 min-w-0">
      {/* Label */}
      <div className="flex items-center gap-2">
        {isEditingLabel ? (
          <div className="flex items-center gap-1">
            <input
              type="text"
              value={tempLabel}
              onChange={(e) => setTempLabel(e.target.value)}
              onKeyDown={handleLabelKeyDown}
              onBlur={handleLabelSubmit}
              className="px-2 py-1 bg-slate-800 border border-slate-600 rounded text-sm text-slate-200 focus:outline-none focus:border-indigo-500"
              autoFocus
            />
            <button
              onClick={handleLabelSubmit}
              className="p-1 text-emerald-400 hover:bg-slate-700 rounded"
            >
              <Check className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-slate-300">{label}</span>
            <button
              onClick={() => {
                setTempLabel(label);
                setIsEditingLabel(true);
              }}
              className="p-1 text-slate-500 hover:text-slate-300 hover:bg-slate-700 rounded transition-colors"
            >
              <Edit3 className="w-3 h-3" />
            </button>
          </div>
        )}
      </div>

      {/* Upload Zone / Preview */}
      <div
        className={`relative rounded-xl border-2 border-dashed transition-all overflow-hidden ${
          isDragOver
            ? 'border-indigo-400 bg-indigo-500/10'
            : url
            ? 'border-slate-600 bg-slate-800/30'
            : 'border-slate-700 bg-slate-800/50 hover:border-slate-600'
        }`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        style={{ minHeight: '200px' }}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/gif"
          onChange={handleFileChange}
          className="hidden"
        />

        {url ? (
          <div className="relative w-full h-full flex items-center justify-center p-4">
            <img
              src={url}
              alt={`${position} GIF`}
              className="max-w-full max-h-64 rounded-lg object-contain"
            />
            <button
              onClick={(e) => {
                e.stopPropagation();
                onRemove();
              }}
              className="absolute top-2 right-2 p-2 bg-red-500/80 hover:bg-red-500 text-white rounded-full transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <button
            onClick={handleClick}
            className="w-full h-full min-h-[200px] flex flex-col items-center justify-center gap-3 text-slate-400 hover:text-slate-300 transition-colors cursor-pointer"
          >
            <Upload className="w-10 h-10" />
            <span className="text-sm">拖拽 GIF 到这里</span>
            <span className="text-xs text-slate-500">或点击选择文件</span>
          </button>
        )}
      </div>
    </div>
  );
};

interface GifCompareProps {
  className?: string;
}

const GifCompare: React.FC<GifCompareProps> = ({ className = '' }) => {
  const {
    state,
    loadGif,
    removeGif,
    updateLabel,
    setLayout,
    setOverlayOpacity,
    swapGifs,
    reset,
  } = useGifCompare();

  const { leftGif, rightGif, layout, overlayOpacity } = state;
  const [isExporting, setIsExporting] = useState(false);

  const handleLoadGif = useCallback(
    (position: 'left' | 'right') => (file: File) => {
      const result = loadGif(position, file);
      if (!result.success && result.error) {
        alert(result.error);
      }
    },
    [loadGif]
  );

  // 导出合并的静态对比图
  const handleExportComparison = useCallback(async () => {
    if (!leftGif.url || !rightGif.url) return;

    setIsExporting(true);

    try {
      // 加载两个 GIF 图片
      const loadImage = (url: string): Promise<HTMLImageElement> => {
        return new Promise((resolve, reject) => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = reject;
          img.src = url;
        });
      };

      const [leftImg, rightImg] = await Promise.all([
        loadImage(leftGif.url),
        loadImage(rightGif.url),
      ]);

      // 计算合并后的尺寸
      let canvasWidth: number;
      let canvasHeight: number;
      let leftX = 0, leftY = 0;
      let rightX = 0, rightY = 0;
      const gap = 10; // 图片间距

      if (layout === 'side-by-side') {
        // 左右布局：高度取最大值，宽度相加
        canvasHeight = Math.max(leftImg.height, rightImg.height);
        canvasWidth = leftImg.width + gap + rightImg.width;
        leftX = 0;
        leftY = (canvasHeight - leftImg.height) / 2;
        rightX = leftImg.width + gap;
        rightY = (canvasHeight - rightImg.height) / 2;
      } else if (layout === 'top-bottom') {
        // 上下布局：宽度取最大值，高度相加
        canvasWidth = Math.max(leftImg.width, rightImg.width);
        canvasHeight = leftImg.height + gap + rightImg.height;
        leftX = (canvasWidth - leftImg.width) / 2;
        leftY = 0;
        rightX = (canvasWidth - rightImg.width) / 2;
        rightY = leftImg.height + gap;
      } else {
        // 叠加布局：取最大尺寸
        canvasWidth = Math.max(leftImg.width, rightImg.width);
        canvasHeight = Math.max(leftImg.height, rightImg.height);
        leftX = (canvasWidth - leftImg.width) / 2;
        leftY = (canvasHeight - leftImg.height) / 2;
        rightX = (canvasWidth - rightImg.width) / 2;
        rightY = (canvasHeight - rightImg.height) / 2;
      }

      // 创建 Canvas 并绘制
      const canvas = document.createElement('canvas');
      canvas.width = canvasWidth;
      canvas.height = canvasHeight;
      const ctx = canvas.getContext('2d');

      if (!ctx) {
        throw new Error('无法创建 Canvas 上下文');
      }

      // 填充背景
      ctx.fillStyle = '#1e293b'; // slate-800
      ctx.fillRect(0, 0, canvasWidth, canvasHeight);

      if (layout === 'overlay') {
        // 叠加模式：先画底层，再画带透明度的顶层
        ctx.drawImage(leftImg, leftX, leftY);
        ctx.globalAlpha = overlayOpacity / 100;
        ctx.drawImage(rightImg, rightX, rightY);
        ctx.globalAlpha = 1;
      } else {
        // 并排模式
        ctx.drawImage(leftImg, leftX, leftY);
        ctx.drawImage(rightImg, rightX, rightY);
      }

      // 添加标签
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.textBaseline = 'top';

      // 左侧标签
      const leftLabelWidth = ctx.measureText(leftGif.label).width + 16;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
      ctx.fillRect(leftX + 8, leftY + 8, leftLabelWidth, 24);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(leftGif.label, leftX + 16, leftY + 13);

      // 右侧标签（非叠加模式）
      if (layout !== 'overlay') {
        const rightLabelWidth = ctx.measureText(rightGif.label).width + 16;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.fillRect(rightX + 8, rightY + 8, rightLabelWidth, 24);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(rightGif.label, rightX + 16, rightY + 13);
      }

      // 导出为 PNG
      const dataUrl = canvas.toDataURL('image/png');

      // 下载
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `comparison_${leftGif.label}_vs_${rightGif.label}.png`;
      link.click();
    } catch (error) {
      console.error('导出失败:', error);
      alert('导出失败，请重试');
    } finally {
      setIsExporting(false);
    }
  }, [leftGif, rightGif, layout, overlayOpacity]);

  const layoutOptions: { layout: CompareLayout; icon: React.ReactNode; label: string }[] = [
    { layout: 'side-by-side', icon: <Columns className="w-4 h-4" />, label: '左右' },
    { layout: 'top-bottom', icon: <Rows className="w-4 h-4" />, label: '上下' },
    { layout: 'overlay', icon: <Layers className="w-4 h-4" />, label: '叠加' },
  ];

  const hasGifs = leftGif.url || rightGif.url;
  const hasBothGifs = leftGif.url && rightGif.url;

  return (
    <div className={`space-y-6 ${className}`}>
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-4">
        {/* Layout Switcher */}
        <div className="flex items-center gap-1 bg-slate-800/50 rounded-lg p-1">
          {layoutOptions.map((opt) => (
            <button
              key={opt.layout}
              onClick={() => setLayout(opt.layout)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm transition-colors ${
                layout === opt.layout
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-700'
              }`}
            >
              {opt.icon}
              <span>{opt.label}</span>
            </button>
          ))}
        </div>

        {/* Overlay Opacity Slider (only in overlay mode) */}
        {layout === 'overlay' && hasBothGifs && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400">透明度</span>
            <input
              type="range"
              min="0"
              max="100"
              value={overlayOpacity}
              onChange={(e) => setOverlayOpacity(Number(e.target.value))}
              className="w-24 accent-indigo-500"
            />
            <span className="text-xs text-slate-400 w-8">{overlayOpacity}%</span>
          </div>
        )}

        {/* Actions */}
        <div className="flex items-center gap-2 ml-auto">
          {hasBothGifs && (
            <button
              onClick={handleExportComparison}
              disabled={isExporting}
              className="flex items-center gap-1.5 px-3 py-1.5 text-sm bg-emerald-600 text-white hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors"
            >
              {isExporting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              <span>{isExporting ? '导出中...' : '导出对比图'}</span>
            </button>
          )}
          {hasBothGifs && (
            <button
              onClick={swapGifs}
              className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-slate-400 hover:text-slate-200 hover:bg-slate-700 rounded-lg transition-colors"
            >
              <ArrowLeftRight className="w-4 h-4" />
              <span>交换</span>
            </button>
          )}
          {hasGifs && (
            <button
              onClick={reset}
              className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded-lg transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              <span>重置</span>
            </button>
          )}
        </div>
      </div>

      {/* Compare View */}
      <div
        className={`${
          layout === 'side-by-side'
            ? 'flex flex-col md:flex-row gap-4'
            : layout === 'top-bottom'
            ? 'flex flex-col gap-4'
            : 'relative'
        }`}
      >
        {layout === 'overlay' ? (
          // Overlay Mode
          <div className="relative min-h-[300px] bg-slate-800/30 rounded-xl overflow-hidden">
            {!hasBothGifs ? (
              <div className="flex flex-col md:flex-row gap-4 p-4">
                <GifUploadZone
                  position="left"
                  url={leftGif.url}
                  label={leftGif.label}
                  onDrop={handleLoadGif('left')}
                  onRemove={() => removeGif('left')}
                  onLabelChange={(label) => updateLabel('left', label)}
                />
                <GifUploadZone
                  position="right"
                  url={rightGif.url}
                  label={rightGif.label}
                  onDrop={handleLoadGif('right')}
                  onRemove={() => removeGif('right')}
                  onLabelChange={(label) => updateLabel('right', label)}
                />
              </div>
            ) : (
              <div className="relative flex items-center justify-center p-4">
                {/* Bottom layer */}
                <img
                  src={leftGif.url}
                  alt={leftGif.label}
                  className="max-w-full max-h-96 rounded-lg object-contain"
                />
                {/* Top layer with opacity */}
                <img
                  src={rightGif.url}
                  alt={rightGif.label}
                  className="absolute max-w-full max-h-96 rounded-lg object-contain"
                  style={{ opacity: overlayOpacity / 100 }}
                />
                {/* Labels */}
                <div className="absolute top-4 left-4 px-2 py-1 bg-slate-900/80 rounded text-xs text-slate-300">
                  {leftGif.label} (底层)
                </div>
                <div className="absolute top-4 right-4 px-2 py-1 bg-slate-900/80 rounded text-xs text-slate-300">
                  {rightGif.label} ({overlayOpacity}%)
                </div>
              </div>
            )}
          </div>
        ) : (
          // Side-by-side or Top-bottom Mode
          <>
            <GifUploadZone
              position="left"
              url={leftGif.url}
              label={leftGif.label}
              onDrop={handleLoadGif('left')}
              onRemove={() => removeGif('left')}
              onLabelChange={(label) => updateLabel('left', label)}
            />
            <GifUploadZone
              position="right"
              url={rightGif.url}
              label={rightGif.label}
              onDrop={handleLoadGif('right')}
              onRemove={() => removeGif('right')}
              onLabelChange={(label) => updateLabel('right', label)}
            />
          </>
        )}
      </div>

      {/* Info */}
      {hasBothGifs && (
        <div className="flex flex-wrap gap-4 text-xs text-slate-500">
          {leftGif.width && leftGif.height && (
            <span>
              {leftGif.label}: {leftGif.width} × {leftGif.height}px
            </span>
          )}
          {rightGif.width && rightGif.height && (
            <span>
              {rightGif.label}: {rightGif.width} × {rightGif.height}px
            </span>
          )}
        </div>
      )}
    </div>
  );
};

export default GifCompare;
