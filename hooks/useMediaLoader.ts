import { useState, useCallback, useRef } from 'react';
import { VALID_IMAGE_EXTENSIONS, VALID_IMAGE_TYPES, VALID_VIDEO_EXTENSIONS, VALID_VIDEO_TYPES } from '../constants';
import { MediaType } from '../types';
import * as UTIF from 'utif2';

interface MediaState {
  mediaType: MediaType;
  videoSrc: string | null;
  imageSrc: string | null;
  imageSize: { width: number; height: number } | null;
}

interface UseMediaLoaderReturn extends MediaState {
  loadMediaFile: (file: File) => Promise<void>;
  clearMedia: () => void;
  error: string | null;
  setError: (error: string | null) => void;
}

/**
 * 媒体加载 Hook
 * 负责处理视频、图片和 TIF 文件的加载
 */
export function useMediaLoader(
  onLoadSuccess?: () => void
): UseMediaLoaderReturn {
  const [mediaType, setMediaType] = useState<MediaType>(null);
  const [videoSrc, setVideoSrc] = useState<string | null>(null);
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [imageSize, setImageSize] = useState<{ width: number; height: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  // 清理媒体资源
  const clearMedia = useCallback(() => {
    if (videoSrc) {
      URL.revokeObjectURL(videoSrc);
    }
    if (imageSrc && imageSrc.startsWith('blob:')) {
      URL.revokeObjectURL(imageSrc);
    }
    setMediaType(null);
    setVideoSrc(null);
    setImageSrc(null);
    setImageSize(null);
  }, [videoSrc, imageSrc]);

  // 加载 TIF 文件
  const loadTifFile = useCallback(async (file: File): Promise<void> => {
    try {
      const arrayBuffer = await file.arrayBuffer();
      const ifds = UTIF.decode(arrayBuffer);
      if (ifds.length === 0) {
        setError('无法解析 TIF 文件');
        return;
      }

      const ifd = ifds[0];
      UTIF.decodeImage(arrayBuffer, ifd);

      const width = ifd.width;
      const height = ifd.height;
      const bitsPerSample = ifd.t258 ? ifd.t258[0] : 8;
      const samplesPerPixel = ifd.t277 ? ifd.t277[0] : 1;

      if (!width || !height || !ifd.data) {
        setError('TIF 文件解码失败：无效的图像数据');
        return;
      }

      // 创建 Canvas
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        setError('无法创建画布');
        return;
      }

      const imageData = ctx.createImageData(width, height);
      const pixels = imageData.data;
      const rawData = ifd.data;
      const totalPixels = width * height;

      // 检查是否是高位深度灰度图
      if (samplesPerPixel === 1 && bitsPerSample > 8) {
        const bytesPerPixel = rawData.length / totalPixels;

        if (bitsPerSample === 12 && bytesPerPixel === 1.5) {
          // 12 位打包格式
          for (let i = 0; i < totalPixels; i += 2) {
            const byteIndex = (i / 2) * 3;
            const b0 = rawData[byteIndex] || 0;
            const b1 = rawData[byteIndex + 1] || 0;
            const b2 = rawData[byteIndex + 2] || 0;

            const val0 = (b0 << 4) | (b1 >> 4);
            const norm0 = Math.round((val0 / 4095) * 255);
            pixels[i * 4] = norm0;
            pixels[i * 4 + 1] = norm0;
            pixels[i * 4 + 2] = norm0;
            pixels[i * 4 + 3] = 255;

            if (i + 1 < totalPixels) {
              const val1 = ((b1 & 0x0F) << 8) | b2;
              const norm1 = Math.round((val1 / 4095) * 255);
              pixels[(i + 1) * 4] = norm1;
              pixels[(i + 1) * 4 + 1] = norm1;
              pixels[(i + 1) * 4 + 2] = norm1;
              pixels[(i + 1) * 4 + 3] = 255;
            }
          }
        } else if (bytesPerPixel === 2) {
          // 16 位或 12 位存储在 16 位中
          const view = new DataView(rawData.buffer, rawData.byteOffset, rawData.byteLength);
          const maxVal = bitsPerSample === 12 ? 4095 : 65535;
          const shift = bitsPerSample === 12 ? 4 : 0;

          for (let i = 0; i < totalPixels; i++) {
            const val16 = view.getUint16(i * 2, true);
            const val = shift > 0 ? (val16 >> shift) : val16;
            const normalized = Math.round((val / maxVal) * 255);
            const pixelIndex = i * 4;
            pixels[pixelIndex] = normalized;
            pixels[pixelIndex + 1] = normalized;
            pixels[pixelIndex + 2] = normalized;
            pixels[pixelIndex + 3] = 255;
          }
        } else {
          setError(`不支持的 TIF 格式：${bitsPerSample} 位，${bytesPerPixel} 字节/像素`);
          return;
        }
      } else {
        // 使用 UTIF 的标准转换
        const rgba = UTIF.toRGBA8(ifd);
        if (rgba && rgba.length > 0) {
          for (let i = 0; i < rgba.length && i < pixels.length; i++) {
            pixels[i] = rgba[i];
          }
        } else {
          setError('TIF 文件解码失败：无法转换像素数据');
          return;
        }
      }

      ctx.putImageData(imageData, 0, 0);
      const dataUrl = canvas.toDataURL('image/png');

      setMediaType('image');
      setImageSrc(dataUrl);
      setVideoSrc(null);
      setImageSize({ width, height });
      onLoadSuccess?.();
    } catch (e) {
      console.error('TIF decode error:', e);
      setError('TIF 文件解码失败：' + (e instanceof Error ? e.message : '未知错误'));
    }
  }, [onLoadSuccess]);

  // 加载普通图片
  const loadImageFile = useCallback((file: File): Promise<void> => {
    return new Promise((resolve) => {
      const url = URL.createObjectURL(file);
      const img = new Image();

      img.onload = () => {
        setMediaType('image');
        setImageSrc(url);
        setVideoSrc(null);
        setImageSize({ width: img.naturalWidth, height: img.naturalHeight });
        onLoadSuccess?.();
        resolve();
      };

      img.onerror = () => {
        setError('图片加载失败，请检查文件格式是否正确');
        URL.revokeObjectURL(url);
        resolve();
      };

      img.src = url;
    });
  }, [onLoadSuccess]);

  // 加载媒体文件（主入口）
  const loadMediaFile = useCallback(async (file: File) => {
    // 检查文件扩展名
    const fileName = file.name.toLowerCase();
    const isVideoByExt = VALID_VIDEO_EXTENSIONS.test(fileName);
    const isImageByExt = VALID_IMAGE_EXTENSIONS.test(fileName);
    const isTifByExt = /\.(tif|tiff)$/i.test(fileName);

    // 检查 MIME 类型
    const isVideoByType = VALID_VIDEO_TYPES.some((type) => type === file.type);
    const isImageByType = VALID_IMAGE_TYPES.some((type) => type === file.type);

    const isVideo = isVideoByExt || isVideoByType;
    const isImage = isImageByExt || isImageByType;
    const isTif = isTifByExt || file.type === 'image/tiff';

    if (!isVideo && !isImage && !isTif) {
      setError('不支持的文件格式，请上传视频（MP4、WebM、MOV、AVI、MKV）或图片（JPG、PNG、GIF、WebP、BMP、TIF）');
      return;
    }

    // 清理之前的资源
    clearMedia();
    setError(null);

    if (isVideo) {
      const url = URL.createObjectURL(file);
      setMediaType('video');
      setVideoSrc(url);
      setImageSrc(null);
      setImageSize(null);
      onLoadSuccess?.();
    } else if (isTif) {
      await loadTifFile(file);
    } else {
      await loadImageFile(file);
    }
  }, [clearMedia, loadTifFile, loadImageFile, onLoadSuccess]);

  return {
    mediaType,
    videoSrc,
    imageSrc,
    imageSize,
    loadMediaFile,
    clearMedia,
    error,
    setError
  };
}
