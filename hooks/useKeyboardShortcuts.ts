import { useEffect, useCallback } from 'react';

interface KeyboardShortcuts {
  onTogglePlay?: () => void;
  onConvert?: () => void;
  onCancel?: () => void;
  onReset?: () => void;
  onSelectVideo?: () => void;
  isProcessing?: boolean;
  hasVideo?: boolean;
}

/**
 * 快捷键 Hook
 *
 * 快捷键列表：
 * - 空格: 播放/暂停视频
 * - Ctrl/Cmd + Enter: 开始转换
 * - Escape: 取消转换
 * - Ctrl/Cmd + R: 重置设置
 * - Ctrl/Cmd + O: 选择文件
 */
export const useKeyboardShortcuts = ({
  onTogglePlay,
  onConvert,
  onCancel,
  onReset,
  onSelectVideo,
  isProcessing = false,
  hasVideo = false
}: KeyboardShortcuts) => {
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    // 如果正在输入框中，忽略快捷键
    const target = e.target as HTMLElement;
    if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) {
      return;
    }

    const isCtrlOrCmd = e.ctrlKey || e.metaKey;

    // 空格 - 播放/暂停
    if (e.code === 'Space' && !isCtrlOrCmd && hasVideo && !isProcessing) {
      e.preventDefault();
      onTogglePlay?.();
      return;
    }

    // Ctrl/Cmd + Enter - 开始转换
    if (e.code === 'Enter' && isCtrlOrCmd && hasVideo && !isProcessing) {
      e.preventDefault();
      onConvert?.();
      return;
    }

    // Escape - 取消转换
    if (e.code === 'Escape' && isProcessing) {
      e.preventDefault();
      onCancel?.();
      return;
    }

    // Ctrl/Cmd + R - 重置设置 (阻止浏览器刷新)
    if (e.code === 'KeyR' && isCtrlOrCmd && hasVideo) {
      e.preventDefault();
      onReset?.();
      return;
    }

    // Ctrl/Cmd + O - 选择视频
    if (e.code === 'KeyO' && isCtrlOrCmd && !isProcessing) {
      e.preventDefault();
      onSelectVideo?.();
      return;
    }
  }, [onTogglePlay, onConvert, onCancel, onReset, onSelectVideo, isProcessing, hasVideo]);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);
};

// 快捷键帮助信息
export const SHORTCUT_HELP = [
  { key: '空格', action: '播放/暂停' },
  { key: 'Ctrl+Enter', action: '开始转换' },
  { key: 'Esc', action: '取消转换' },
  { key: 'Ctrl+R', action: '重置设置' },
  { key: 'Ctrl+O', action: '选择文件' },
];

export default useKeyboardShortcuts;
