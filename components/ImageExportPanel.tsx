import React, { useState, useCallback, useRef } from 'react';
import { Download, Copy, Check, Loader2, Image as ImageIcon } from 'lucide-react';
import { DrawingElement } from '../types';
import { applyDrawingElements } from '../utils/videoUtils';

interface ImageExportPanelProps {
  imageSrc: string | null;
  imageSize: { width: number; height: number } | null;
  drawingElements?: DrawingElement[];
}

/**
 * 将图片与覆盖层（测量/标注）合并到一个 Canvas 上，返回 Blob
 */
async function compositeImageToBlob(
  imageSrc: string,
  imageWidth: number,
  imageHeight: number,
  drawingElements: DrawingElement[]
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = imageWidth;
      canvas.height = imageHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) { reject(new Error('Canvas error')); return; }

      // 绘制原图
      ctx.drawImage(img, 0, 0, imageWidth, imageHeight);

      // 烘焙绘图标注
      if (drawingElements.length > 0) {
        applyDrawingElements(ctx, imageWidth, imageHeight, drawingElements, 0);
      }

      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('toBlob failed'));
      }, 'image/png');
    };
    img.onerror = () => reject(new Error('Image load failed'));
    img.src = imageSrc;
  });
}

const ImageExportPanel: React.FC<ImageExportPanelProps> = ({
  imageSrc,
  imageSize,
  drawingElements = [],
}) => {
  const [isExporting, setIsExporting] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const lastBlobRef = useRef<Blob | null>(null);

  const hasAnnotations = drawingElements.length > 0;
  const disabled = !imageSrc || !imageSize;

  /** 生成合并后的 Blob（带缓存） */
  const getCompositeBlob = useCallback(async (): Promise<Blob> => {
    if (!imageSrc || !imageSize) throw new Error('No image loaded');
    const blob = await compositeImageToBlob(
      imageSrc,
      imageSize.width,
      imageSize.height,
      drawingElements
    );
    lastBlobRef.current = blob;
    return blob;
  }, [imageSrc, imageSize, drawingElements]);

  /** 下载为 PNG */
  const handleDownload = useCallback(async () => {
    if (disabled) return;
    setIsExporting(true);
    setExportError(null);
    try {
      const blob = await getCompositeBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `annotated_image_${Date.now()}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (e: any) {
      setExportError('导出失败: ' + (e?.message || '未知错误'));
    } finally {
      setIsExporting(false);
    }
  }, [disabled, getCompositeBlob]);

  /** 复制到剪贴板 */
  const handleCopy = useCallback(async () => {
    if (disabled) return;
    setExportError(null);
    try {
      const blob = await getCompositeBlob();
      await navigator.clipboard.write([
        new ClipboardItem({ 'image/png': blob })
      ]);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    } catch (e: any) {
      setExportError('复制失败，当前浏览器可能不支持: ' + (e?.message || ''));
    }
  }, [disabled, getCompositeBlob]);

  if (!imageSrc) return null;

  return (
    <div className="p-4 bg-blue-900/20 border border-blue-500/30 rounded-xl space-y-3 animate-fade-in">
      {/* Header */}
      <div className="flex items-center gap-2">
        <ImageIcon className="w-4 h-4 text-blue-400" />
        <span className="text-sm font-medium text-blue-300">图片导出</span>
        {hasAnnotations && (
          <span className="text-xs bg-indigo-600/40 text-indigo-300 px-2 py-0.5 rounded-full">
            含 {drawingElements.length} 个标注
          </span>
        )}
      </div>

      {/* 尺寸信息 */}
      {imageSize && (
        <p className="text-xs text-slate-500">
          {imageSize.width} × {imageSize.height} px · PNG 格式
        </p>
      )}

      {/* 按钮组 */}
      <div className="flex gap-2 flex-wrap">
        <button
          onClick={handleDownload}
          disabled={disabled || isExporting}
          className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm rounded-lg font-medium hover:bg-blue-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed active:scale-95"
          title={hasAnnotations ? '下载图片（含标注）' : '下载图片'}
        >
          {isExporting ? (
            <><Loader2 className="w-4 h-4 animate-spin" /> 导出中...</>
          ) : (
            <><Download className="w-4 h-4" /> 下载 PNG</>
          )}
        </button>

        <button
          onClick={handleCopy}
          disabled={disabled || isExporting}
          className={`inline-flex items-center gap-2 px-4 py-2 text-sm rounded-lg font-medium transition-all border disabled:opacity-50 disabled:cursor-not-allowed active:scale-95 ${
            isCopied
              ? 'bg-emerald-600/20 border-emerald-500 text-emerald-300'
              : 'bg-slate-800/50 border-slate-700 text-slate-300 hover:bg-slate-700/50 hover:text-white'
          }`}
          title="复制到剪贴板"
        >
          {isCopied ? (
            <><Check className="w-4 h-4" /> 已复制</>
          ) : (
            <><Copy className="w-4 h-4" /> 复制</>
          )}
        </button>
      </div>

      {/* 错误提示 */}
      {exportError && (
        <p className="text-xs text-red-400 bg-red-900/20 px-3 py-2 rounded-lg">{exportError}</p>
      )}

      {/* 提示 */}
      {hasAnnotations && (
        <p className="text-xs text-slate-500">
          ✓ 导出将包含所有绘图标注
        </p>
      )}
    </div>
  );
};

export default React.memo(ImageExportPanel);
