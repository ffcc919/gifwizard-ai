import React, { useState, useCallback, useEffect, useRef } from 'react';
import { GifItem, CompareLayout, GifCompareState } from '../types';

interface UseGifCompareReturn {
  // 状态
  state: GifCompareState;

  // 方法
  loadGif: (position: 'left' | 'right', file: File) => { success: boolean; error?: string };
  removeGif: (position: 'left' | 'right') => void;
  updateLabel: (position: 'left' | 'right', label: string) => void;
  setLayout: (layout: CompareLayout) => void;
  toggleSyncPlayback: () => void;
  setOverlayOpacity: (opacity: number) => void;
  swapGifs: () => void;
  reset: () => void;

  // Refs for synchronized playback
  leftImgRef: React.RefObject<HTMLImageElement>;
  rightImgRef: React.RefObject<HTMLImageElement>;
}

const VALID_GIF_TYPES = ['image/gif'];
const VALID_GIF_EXTENSIONS = /\.gif$/i;

const createEmptyGifItem = (id: string, label: string): GifItem => ({
  id,
  file: null,
  url: null,
  label,
});

const initialState: GifCompareState = {
  leftGif: createEmptyGifItem('left', 'Before'),
  rightGif: createEmptyGifItem('right', 'After'),
  layout: 'side-by-side',
  syncPlayback: true,
  isPlaying: true,
  overlayOpacity: 50,
};

export function useGifCompare(): UseGifCompareReturn {
  const [state, setState] = useState<GifCompareState>(initialState);

  const leftImgRef = useRef<HTMLImageElement>(null);
  const rightImgRef = useRef<HTMLImageElement>(null);

  // 清理 URL
  useEffect(() => {
    return () => {
      if (state.leftGif.url) {
        URL.revokeObjectURL(state.leftGif.url);
      }
      if (state.rightGif.url) {
        URL.revokeObjectURL(state.rightGif.url);
      }
    };
  }, []);

  // 加载 GIF 文件
  const loadGif = useCallback((
    position: 'left' | 'right',
    file: File
  ): { success: boolean; error?: string } => {
    if (!VALID_GIF_TYPES.includes(file.type) && !file.name.match(VALID_GIF_EXTENSIONS)) {
      return {
        success: false,
        error: '请上传 GIF 格式的图片',
      };
    }

    // 获取图片尺寸
    const url = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      setState(prev => {
        // 清理旧的 URL
        const key = position === 'left' ? 'leftGif' : 'rightGif';
        const oldUrl = prev[key].url;
        if (oldUrl) {
          URL.revokeObjectURL(oldUrl);
        }

        return {
          ...prev,
          [key]: {
            ...prev[key],
            file,
            url,
            width: img.naturalWidth,
            height: img.naturalHeight,
          },
        };
      });
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
    };

    img.src = url;

    return { success: true };
  }, []);

  // 移除 GIF
  const removeGif = useCallback((position: 'left' | 'right') => {
    setState(prev => {
      const key = position === 'left' ? 'leftGif' : 'rightGif';
      const oldUrl = prev[key].url;
      if (oldUrl) {
        URL.revokeObjectURL(oldUrl);
      }

      return {
        ...prev,
        [key]: createEmptyGifItem(position, prev[key].label),
      };
    });
  }, []);

  // 更新标签
  const updateLabel = useCallback((position: 'left' | 'right', label: string) => {
    setState(prev => {
      const key = position === 'left' ? 'leftGif' : 'rightGif';
      return {
        ...prev,
        [key]: {
          ...prev[key],
          label,
        },
      };
    });
  }, []);

  // 设置布局
  const setLayout = useCallback((layout: CompareLayout) => {
    setState(prev => ({ ...prev, layout }));
  }, []);

  // 切换同步播放
  const toggleSyncPlayback = useCallback(() => {
    setState(prev => ({ ...prev, syncPlayback: !prev.syncPlayback }));
  }, []);

  // 设置叠加透明度
  const setOverlayOpacity = useCallback((opacity: number) => {
    setState(prev => ({ ...prev, overlayOpacity: Math.max(0, Math.min(100, opacity)) }));
  }, []);

  // 交换两个 GIF
  const swapGifs = useCallback(() => {
    setState(prev => ({
      ...prev,
      leftGif: { ...prev.rightGif, id: 'left' },
      rightGif: { ...prev.leftGif, id: 'right' },
    }));
  }, []);

  // 重置
  const reset = useCallback(() => {
    setState(prev => {
      // 清理 URLs
      if (prev.leftGif.url) URL.revokeObjectURL(prev.leftGif.url);
      if (prev.rightGif.url) URL.revokeObjectURL(prev.rightGif.url);
      return initialState;
    });
  }, []);

  return {
    state,
    loadGif,
    removeGif,
    updateLabel,
    setLayout,
    toggleSyncPlayback,
    setOverlayOpacity,
    swapGifs,
    reset,
    leftImgRef,
    rightImgRef,
  };
}
