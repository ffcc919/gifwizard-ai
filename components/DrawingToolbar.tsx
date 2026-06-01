/**
 * 绘图工具面板组件
 * 提供工具选择、样式设置、元素管理等功能
 */
import React, { useState, useCallback, memo } from 'react';
import {
  Type,
  Square,
  Circle,
  ArrowRight,
  Minus,
  Pencil,
  Highlighter,
  Grid3X3,
  MousePointer,
  Trash2,
  Copy,
  Undo2,
  Redo2,
  ChevronUp,
  ChevronDown,
  Eye,
  EyeOff,
  Lock,
  Unlock,
  Palette,
  Settings2,
  Layers
} from 'lucide-react';
import {
  DrawingTool,
  DrawingElement,
  DrawingState,
  DrawingDefaultStyles,
  TextElement
} from '../types';
import { AVAILABLE_FONTS, PRESET_COLORS } from '../constants';

interface DrawingToolbarProps {
  state: DrawingState;
  onToolChange: (tool: DrawingTool) => void;
  onStyleChange: (styles: Partial<DrawingDefaultStyles>) => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onDeleteElement: () => void;
  onDuplicateElement: () => void;
  onBringToFront: () => void;
  onSendToBack: () => void;
  onClearAll: () => void;
  selectedElement: DrawingElement | null;
  onUpdateElement: (updates: Partial<DrawingElement>) => void;
  disabled?: boolean;
}

// 工具按钮组件
const ToolButton = memo<{
  tool: DrawingTool;
  currentTool: DrawingTool;
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  disabled?: boolean;
}>(({ tool, currentTool, icon, label, onClick, disabled }) => (
  <button
    onClick={onClick}
    disabled={disabled}
    title={label}
    className={`p-2 rounded-lg transition-all ${
      currentTool === tool
        ? 'bg-indigo-600 text-white shadow-lg'
        : 'bg-slate-700/50 text-slate-300 hover:bg-slate-600/50 hover:text-white'
    } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
  >
    {icon}
  </button>
));

ToolButton.displayName = 'ToolButton';

// 颜色选择器组件
const ColorPicker = memo<{
  label: string;
  value: string;
  onChange: (color: string) => void;
  showTransparent?: boolean;
}>(({ label, value, onChange, showTransparent = false }) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="relative">
      <label className="text-xs text-slate-400 block mb-1">{label}</label>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full h-8 rounded border border-slate-600 flex items-center gap-2 px-2 hover:border-slate-500"
      >
        <div
          className="w-5 h-5 rounded border border-slate-500"
          style={{
            backgroundColor: value === 'transparent' ? 'transparent' : value,
            backgroundImage: value === 'transparent'
              ? 'linear-gradient(45deg, #ccc 25%, transparent 25%), linear-gradient(-45deg, #ccc 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #ccc 75%), linear-gradient(-45deg, transparent 75%, #ccc 75%)'
              : 'none',
            backgroundSize: '8px 8px',
            backgroundPosition: '0 0, 0 4px, 4px -4px, -4px 0px'
          }}
        />
        <span className="text-xs text-slate-300 truncate flex-1">{value}</span>
      </button>

      {isOpen && (
        <div className="absolute z-50 top-full left-0 mt-1 p-2 bg-slate-800 rounded-lg border border-slate-600 shadow-xl">
          <div className="grid grid-cols-5 gap-1 mb-2">
            {showTransparent && (
              <button
                onClick={() => { onChange('transparent'); setIsOpen(false); }}
                className="w-6 h-6 rounded border border-slate-500"
                style={{
                  backgroundImage: 'linear-gradient(45deg, #ccc 25%, transparent 25%), linear-gradient(-45deg, #ccc 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #ccc 75%), linear-gradient(-45deg, transparent 75%, #ccc 75%)',
                  backgroundSize: '6px 6px',
                  backgroundPosition: '0 0, 0 3px, 3px -3px, -3px 0px'
                }}
                title="透明"
              />
            )}
            {PRESET_COLORS.map(color => (
              <button
                key={color}
                onClick={() => { onChange(color); setIsOpen(false); }}
                className={`w-6 h-6 rounded border ${value === color ? 'border-white ring-2 ring-indigo-500' : 'border-slate-500'}`}
                style={{ backgroundColor: color }}
              />
            ))}
          </div>
          <input
            type="color"
            value={value === 'transparent' ? '#ffffff' : value}
            onChange={(e) => { onChange(e.target.value); setIsOpen(false); }}
            className="w-full h-8 cursor-pointer"
          />
        </div>
      )}
    </div>
  );
});

ColorPicker.displayName = 'ColorPicker';

// 静态工具列表（避免每次渲染重建）
const DRAWING_TOOLS: Array<{ tool: DrawingTool; icon: React.ReactNode; label: string }> = [
  { tool: 'select', icon: <MousePointer className="w-4 h-4" />, label: '选择' },
  { tool: 'text', icon: <Type className="w-4 h-4" />, label: '文字' },
  { tool: 'rect', icon: <Square className="w-4 h-4" />, label: '矩形' },
  { tool: 'circle', icon: <Circle className="w-4 h-4" />, label: '圆形' },
  { tool: 'arrow', icon: <ArrowRight className="w-4 h-4" />, label: '箭头' },
  { tool: 'line', icon: <Minus className="w-4 h-4" />, label: '直线' },
  { tool: 'freehand', icon: <Pencil className="w-4 h-4" />, label: '画笔' },
  { tool: 'highlight', icon: <Highlighter className="w-4 h-4" />, label: '高亮' },
  { tool: 'blur', icon: <Grid3X3 className="w-4 h-4" />, label: '模糊' },
];

// 主组件
const DrawingToolbar: React.FC<DrawingToolbarProps> = ({
  state,
  onToolChange,
  onStyleChange,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  onDeleteElement,
  onDuplicateElement,
  onBringToFront,
  onSendToBack,
  onClearAll,
  selectedElement,
  onUpdateElement,
  disabled = false
}) => {
  const [activeTab, setActiveTab] = useState<'tools' | 'style' | 'element'>('tools');
  const { currentTool, defaultStyles } = state;

  return (
    <div className={`space-y-4 p-4 glass-effect rounded-xl border border-slate-700/50 ${disabled ? 'opacity-50 pointer-events-none' : ''}`}>
      {/* 标题 */}
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-transparent bg-clip-text bg-gradient-to-r from-pink-400 to-purple-400 flex items-center gap-2">
          <Pencil className="w-4 h-4 text-pink-400" /> 绘图标注
        </h3>
        <div className="flex gap-1">
          <button
            onClick={onUndo}
            disabled={!canUndo}
            className="p-1.5 rounded hover:bg-slate-700/50 text-slate-400 hover:text-white disabled:opacity-30"
            title="撤销 (Ctrl+Z)"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            onClick={onRedo}
            disabled={!canRedo}
            className="p-1.5 rounded hover:bg-slate-700/50 text-slate-400 hover:text-white disabled:opacity-30"
            title="重做 (Ctrl+Y)"
          >
            <Redo2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 标签页切换 */}
      <div className="flex gap-1 bg-slate-800/50 rounded-lg p-1">
        <button
          onClick={() => setActiveTab('tools')}
          className={`flex-1 py-1.5 px-2 text-xs rounded-md transition-colors ${
            activeTab === 'tools' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
          }`}
        >
          工具
        </button>
        <button
          onClick={() => setActiveTab('style')}
          className={`flex-1 py-1.5 px-2 text-xs rounded-md transition-colors ${
            activeTab === 'style' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
          }`}
        >
          样式
        </button>
        {selectedElement && (
          <button
            onClick={() => setActiveTab('element')}
            className={`flex-1 py-1.5 px-2 text-xs rounded-md transition-colors ${
              activeTab === 'element' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            属性
          </button>
        )}
      </div>

      {/* 工具选择 */}
      {activeTab === 'tools' && (
        <div className="space-y-3">
          <div className="grid grid-cols-5 gap-1.5">
            {DRAWING_TOOLS.map(({ tool, icon, label }) => (
              <ToolButton
                key={tool}
                tool={tool}
                currentTool={currentTool}
                icon={icon}
                label={label}
                onClick={() => onToolChange(tool)}
                disabled={disabled}
              />
            ))}
          </div>

          {/* 快捷操作 */}
          {selectedElement && (
            <div className="pt-3 border-t border-slate-700/50 space-y-2">
              <p className="text-xs text-slate-500">选中元素操作</p>
              <div className="flex flex-wrap gap-1">
                <button
                  onClick={onDuplicateElement}
                  className="flex items-center gap-1 px-2 py-1 text-xs bg-slate-700/50 hover:bg-slate-600/50 rounded text-slate-300"
                  title="复制"
                >
                  <Copy className="w-3 h-3" /> 复制
                </button>
                <button
                  onClick={onDeleteElement}
                  className="flex items-center gap-1 px-2 py-1 text-xs bg-red-900/30 hover:bg-red-800/50 rounded text-red-400"
                  title="删除"
                >
                  <Trash2 className="w-3 h-3" /> 删除
                </button>
                <button
                  onClick={onBringToFront}
                  className="flex items-center gap-1 px-2 py-1 text-xs bg-slate-700/50 hover:bg-slate-600/50 rounded text-slate-300"
                  title="置顶"
                >
                  <ChevronUp className="w-3 h-3" /> 置顶
                </button>
                <button
                  onClick={onSendToBack}
                  className="flex items-center gap-1 px-2 py-1 text-xs bg-slate-700/50 hover:bg-slate-600/50 rounded text-slate-300"
                  title="置底"
                >
                  <ChevronDown className="w-3 h-3" /> 置底
                </button>
              </div>
            </div>
          )}

          {/* 清空按钮 */}
          {state.elements.length > 0 && (
            <button
              onClick={onClearAll}
              className="w-full py-2 text-xs text-red-400 hover:text-red-300 border border-red-900/50 hover:border-red-700/50 rounded-lg transition-colors"
            >
              清空所有标注
            </button>
          )}
        </div>
      )}

      {/* 默认样式设置 */}
      {activeTab === 'style' && (
        <div className="space-y-3">
          {/* 描边颜色 */}
          <ColorPicker
            label="描边颜色"
            value={defaultStyles.strokeColor}
            onChange={(color) => onStyleChange({ strokeColor: color })}
          />

          {/* 填充颜色 */}
          <ColorPicker
            label="填充颜色"
            value={defaultStyles.fillColor}
            onChange={(color) => onStyleChange({ fillColor: color })}
            showTransparent
          />

          {/* 描边宽度 */}
          <div>
            <label className="text-xs text-slate-400 block mb-1">
              描边宽度: {defaultStyles.strokeWidth}px
            </label>
            <input
              type="range"
              min="1"
              max="20"
              value={defaultStyles.strokeWidth}
              onChange={(e) => onStyleChange({ strokeWidth: Number(e.target.value) })}
              className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-500"
            />
          </div>

          {/* 透明度 */}
          <div>
            <label className="text-xs text-slate-400 block mb-1">
              透明度: {defaultStyles.opacity}%
            </label>
            <input
              type="range"
              min="10"
              max="100"
              value={defaultStyles.opacity}
              onChange={(e) => onStyleChange({ opacity: Number(e.target.value) })}
              className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-500"
            />
          </div>

          {/* 文字设置 */}
          <div className="pt-3 border-t border-slate-700/50">
            <p className="text-xs text-slate-500 mb-2">文字设置</p>

            {/* 字体 */}
            <div className="mb-2">
              <label className="text-xs text-slate-400 block mb-1">字体</label>
              <select
                value={defaultStyles.fontFamily}
                onChange={(e) => onStyleChange({ fontFamily: e.target.value })}
                className="w-full bg-slate-800 border border-slate-600 text-slate-200 text-xs rounded-lg p-2"
              >
                {AVAILABLE_FONTS.map(font => (
                  <option key={font.value} value={font.value}>{font.label}</option>
                ))}
              </select>
            </div>

            {/* 字号 */}
            <div className="mb-2">
              <label className="text-xs text-slate-400 block mb-1">
                字号: {defaultStyles.fontSize}px
              </label>
              <input
                type="range"
                min="12"
                max="72"
                value={defaultStyles.fontSize}
                onChange={(e) => onStyleChange({ fontSize: Number(e.target.value) })}
                className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-500"
              />
            </div>

            {/* 文字颜色 */}
            <ColorPicker
              label="文字颜色"
              value={defaultStyles.textColor}
              onChange={(color) => onStyleChange({ textColor: color })}
            />
          </div>
        </div>
      )}

      {/* 选中元素属性 */}
      {activeTab === 'element' && selectedElement && (
        <ElementProperties
          element={selectedElement}
          onUpdate={onUpdateElement}
        />
      )}
    </div>
  );
};

// 元素属性编辑组件
const ElementProperties = memo<{
  element: DrawingElement;
  onUpdate: (updates: Partial<DrawingElement>) => void;
}>(({ element, onUpdate }) => {
  return (
    <div className="space-y-3">
      <p className="text-xs text-slate-500">
        类型: {getElementTypeName(element.type)}
      </p>

      {/* 通用属性 */}
      <ColorPicker
        label="描边颜色"
        value={element.strokeColor}
        onChange={(color) => onUpdate({ strokeColor: color })}
      />

      {element.type !== 'text' && (
        <ColorPicker
          label="填充颜色"
          value={element.fillColor}
          onChange={(color) => onUpdate({ fillColor: color })}
          showTransparent
        />
      )}

      <div>
        <label className="text-xs text-slate-400 block mb-1">
          描边宽度: {element.strokeWidth}px
        </label>
        <input
          type="range"
          min="0"
          max="20"
          value={element.strokeWidth}
          onChange={(e) => onUpdate({ strokeWidth: Number(e.target.value) })}
          className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-500"
        />
      </div>

      <div>
        <label className="text-xs text-slate-400 block mb-1">
          透明度: {element.opacity}%
        </label>
        <input
          type="range"
          min="10"
          max="100"
          value={element.opacity}
          onChange={(e) => onUpdate({ opacity: Number(e.target.value) })}
          className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-500"
        />
      </div>

      {/* 文字特有属性 */}
      {element.type === 'text' && (
        <TextElementProperties
          element={element as TextElement}
          onUpdate={onUpdate}
        />
      )}

      {/* 模糊特有属性 */}
      {element.type === 'blur' && (
        <div>
          <label className="text-xs text-slate-400 block mb-1">
            模糊程度: {(element as any).blurAmount}
          </label>
          <input
            type="range"
            min="1"
            max="30"
            value={(element as any).blurAmount}
            onChange={(e) => onUpdate({ blurAmount: Number(e.target.value) } as any)}
            className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-500"
          />
        </div>
      )}

      {/* 可见性和锁定 */}
      <div className="flex gap-2 pt-2 border-t border-slate-700/50">
        <button
          onClick={() => onUpdate({ visible: !element.visible })}
          className={`flex-1 flex items-center justify-center gap-1 py-1.5 text-xs rounded ${
            element.visible ? 'bg-slate-700/50 text-slate-300' : 'bg-amber-900/30 text-amber-400'
          }`}
        >
          {element.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
          {element.visible ? '可见' : '隐藏'}
        </button>
        <button
          onClick={() => onUpdate({ locked: !element.locked })}
          className={`flex-1 flex items-center justify-center gap-1 py-1.5 text-xs rounded ${
            element.locked ? 'bg-amber-900/30 text-amber-400' : 'bg-slate-700/50 text-slate-300'
          }`}
        >
          {element.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
          {element.locked ? '已锁定' : '未锁定'}
        </button>
      </div>
    </div>
  );
});

ElementProperties.displayName = 'ElementProperties';

// 文字元素属性
const TextElementProperties = memo<{
  element: TextElement;
  onUpdate: (updates: Partial<TextElement>) => void;
}>(({ element, onUpdate }) => {
  return (
    <div className="space-y-3 pt-3 border-t border-slate-700/50">
      <p className="text-xs text-slate-500">文字属性</p>

      {/* 文字内容 */}
      <div>
        <label className="text-xs text-slate-400 block mb-1">文字内容</label>
        <textarea
          value={element.text}
          onChange={(e) => onUpdate({ text: e.target.value })}
          className="w-full bg-slate-800 border border-slate-600 text-slate-200 text-sm rounded-lg p-2 resize-none"
          rows={3}
        />
      </div>

      {/* 字体 */}
      <div>
        <label className="text-xs text-slate-400 block mb-1">字体</label>
        <select
          value={element.fontFamily}
          onChange={(e) => onUpdate({ fontFamily: e.target.value })}
          className="w-full bg-slate-800 border border-slate-600 text-slate-200 text-xs rounded-lg p-2"
        >
          {AVAILABLE_FONTS.map(font => (
            <option key={font.value} value={font.value}>{font.label}</option>
          ))}
        </select>
      </div>

      {/* 字号 */}
      <div>
        <label className="text-xs text-slate-400 block mb-1">
          字号: {element.fontSize}px
        </label>
        <input
          type="range"
          min="12"
          max="120"
          value={element.fontSize}
          onChange={(e) => onUpdate({ fontSize: Number(e.target.value) })}
          className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-500"
        />
      </div>

      {/* 字体样式 */}
      <div className="flex gap-2">
        <button
          onClick={() => onUpdate({ fontWeight: element.fontWeight === 'bold' ? 'normal' : 'bold' })}
          className={`flex-1 py-1.5 text-xs rounded font-bold ${
            element.fontWeight === 'bold' ? 'bg-indigo-600 text-white' : 'bg-slate-700/50 text-slate-300'
          }`}
        >
          B
        </button>
        <button
          onClick={() => onUpdate({ fontStyle: element.fontStyle === 'italic' ? 'normal' : 'italic' })}
          className={`flex-1 py-1.5 text-xs rounded italic ${
            element.fontStyle === 'italic' ? 'bg-indigo-600 text-white' : 'bg-slate-700/50 text-slate-300'
          }`}
        >
          I
        </button>
        <button
          onClick={() => onUpdate({ textOutline: !element.textOutline })}
          className={`flex-1 py-1.5 text-xs rounded ${
            element.textOutline ? 'bg-indigo-600 text-white' : 'bg-slate-700/50 text-slate-300'
          }`}
        >
          描边
        </button>
        <button
          onClick={() => onUpdate({ textShadow: !element.textShadow })}
          className={`flex-1 py-1.5 text-xs rounded ${
            element.textShadow ? 'bg-indigo-600 text-white' : 'bg-slate-700/50 text-slate-300'
          }`}
        >
          阴影
        </button>
      </div>

      {/* 文字对齐 */}
      <div>
        <label className="text-xs text-slate-400 block mb-1">对齐</label>
        <div className="flex gap-1">
          {(['left', 'center', 'right'] as const).map(align => (
            <button
              key={align}
              onClick={() => onUpdate({ textAlign: align })}
              className={`flex-1 py-1.5 text-xs rounded ${
                element.textAlign === align ? 'bg-indigo-600 text-white' : 'bg-slate-700/50 text-slate-300'
              }`}
            >
              {align === 'left' ? '左' : align === 'center' ? '中' : '右'}
            </button>
          ))}
        </div>
      </div>

      {/* 背景 */}
      <div className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={element.backgroundOpacity > 0}
          onChange={(e) => onUpdate({ backgroundOpacity: e.target.checked ? 60 : 0 })}
          className="rounded"
        />
        <span className="text-xs text-slate-400">显示背景</span>
      </div>

      {element.backgroundOpacity > 0 && (
        <ColorPicker
          label="背景颜色"
          value={element.backgroundColor}
          onChange={(color) => onUpdate({ backgroundColor: color })}
        />
      )}
    </div>
  );
});

TextElementProperties.displayName = 'TextElementProperties';

// 获取元素类型名称
function getElementTypeName(type: DrawingTool): string {
  const names: Record<DrawingTool, string> = {
    select: '选择',
    text: '文字',
    rect: '矩形',
    circle: '圆形',
    arrow: '箭头',
    line: '直线',
    freehand: '画笔',
    highlight: '高亮',
    blur: '模糊'
  };
  return names[type] || type;
}

export default memo(DrawingToolbar);
