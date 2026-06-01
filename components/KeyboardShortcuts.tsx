import React, { memo, useState, useEffect } from 'react';
import { Keyboard, X } from 'lucide-react';

interface KeyboardShortcutsProps {
  onClose?: () => void;
}

const shortcuts = [
  { key: '空格', description: '播放/暂停视频' },
  { key: 'Ctrl + Enter', description: '开始转换 GIF' },
  { key: 'Esc', description: '取消转换' },
  { key: 'Ctrl + R', description: '重置所有设置' },
  { key: 'Ctrl + O', description: '选择文件' },
  { key: '?', description: '显示快捷键帮助' },
];

const KeyboardShortcuts: React.FC<KeyboardShortcutsProps> = ({ onClose }) => {
  return (
    <div className="glass-effect rounded-xl border border-slate-700/50 p-4">
      <div className="flex items-center justify-between mb-4">
        <h4 className="text-sm font-medium text-slate-200 flex items-center gap-2">
          <Keyboard className="w-4 h-4 text-indigo-400" />
          键盘快捷键
        </h4>
        {onClose && (
          <button
            onClick={onClose}
            className="p-1 hover:bg-slate-700/50 rounded transition-colors"
          >
            <X className="w-4 h-4 text-slate-400" />
          </button>
        )}
      </div>

      <div className="space-y-2">
        {shortcuts.map((shortcut, index) => (
          <div
            key={index}
            className="flex items-center justify-between text-sm"
          >
            <span className="text-slate-400">{shortcut.description}</span>
            <kbd className="px-2 py-1 bg-slate-800 border border-slate-600 rounded text-xs text-slate-300 font-mono">
              {shortcut.key}
            </kbd>
          </div>
        ))}
      </div>
    </div>
  );
};

// 快捷键提示按钮（悬浮）
export const KeyboardShortcutsButton: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === '?' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        setIsOpen(prev => !prev);
      }
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  return (
    <>
      {/* 悬浮按钮 */}
      <button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-6 right-6 p-3 bg-slate-800/90 hover:bg-slate-700 border border-slate-600 rounded-full shadow-lg transition-all hover:scale-110 z-40"
        title="键盘快捷键 (?)"
      >
        <Keyboard className="w-5 h-5 text-slate-300" />
      </button>

      {/* 弹出面板 */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* 背景遮罩 */}
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setIsOpen(false)}
          />

          {/* 内容 */}
          <div className="relative z-10 w-full max-w-md animate-fade-in">
            <KeyboardShortcuts onClose={() => setIsOpen(false)} />
          </div>
        </div>
      )}
    </>
  );
};

export default memo(KeyboardShortcuts);
