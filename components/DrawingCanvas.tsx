/**
 * 绘图画布覆盖层组件
 * 渲染所有绘图元素，处理绘制交互
 */
import React, { useRef, useCallback, useEffect, useState, useMemo, memo } from 'react';
import {
  DrawingTool,
  DrawingElement,
  TextElement,
  RectElement,
  CircleElement,
  ArrowElement,
  LineElement,
  FreehandElement,
  HighlightElement,
  BlurElement
} from '../types';

interface DrawingCanvasProps {
  elements: DrawingElement[];
  currentTool: DrawingTool;
  selectedElementId: string | null;
  isDrawing: boolean;
  onSelectElement: (id: string | null) => void;
  onStartDrawing: () => void;
  onStopDrawing: () => void;
  // 创建元素的回调
  onCreateText: (x: number, y: number) => void;
  onCreateRect: (x: number, y: number, width: number, height: number) => void;
  onCreateCircle: (x: number, y: number, radiusX: number, radiusY: number) => void;
  onCreateArrow: (x: number, y: number, endX: number, endY: number) => void;
  onCreateLine: (x: number, y: number, endX: number, endY: number) => void;
  onCreateFreehand: (points: Array<{ x: number; y: number }>) => void;
  onCreateHighlight: (x: number, y: number, width: number, height: number) => void;
  onCreateBlur: (x: number, y: number, width: number, height: number) => void;
  // 更新元素位置
  onUpdateElement: (id: string, updates: Partial<DrawingElement>) => void;
  disabled?: boolean;
}

// 绘制单个元素
const DrawingElementRenderer = memo<{
  element: DrawingElement;
  isSelected: boolean;
  elementId: string;
  onSelect: (id: string | null) => void;
  onDoubleClick?: () => void;
}>(({ element, isSelected, elementId, onSelect, onDoubleClick }) => {
  if (!element.visible) return null;

  const opacity = element.opacity / 100;
  const commonProps = {
    onClick: (e: React.MouseEvent) => {
      e.stopPropagation();
      onSelect(elementId);
    },
    onDoubleClick: (e: React.MouseEvent) => {
      e.stopPropagation();
      onDoubleClick?.();
    },
    style: { cursor: element.locked ? 'not-allowed' : 'move' }
  };

  switch (element.type) {
    case 'text':
      return <TextRenderer element={element} isSelected={isSelected} {...commonProps} />;
    case 'rect':
      return <RectRenderer element={element} isSelected={isSelected} {...commonProps} />;
    case 'circle':
      return <CircleRenderer element={element} isSelected={isSelected} {...commonProps} />;
    case 'arrow':
      return <ArrowRenderer element={element} isSelected={isSelected} {...commonProps} />;
    case 'line':
      return <LineRenderer element={element} isSelected={isSelected} {...commonProps} />;
    case 'freehand':
      return <FreehandRenderer element={element} isSelected={isSelected} {...commonProps} />;
    case 'highlight':
      return <HighlightRenderer element={element} isSelected={isSelected} {...commonProps} />;
    case 'blur':
      return <BlurRenderer element={element} isSelected={isSelected} {...commonProps} />;
    default:
      return null;
  }
});

DrawingElementRenderer.displayName = 'DrawingElementRenderer';

// 文字渲染器
const TextRenderer = memo<{
  element: TextElement;
  isSelected: boolean;
  onClick: (e: React.MouseEvent) => void;
  onDoubleClick: (e: React.MouseEvent) => void;
  style: React.CSSProperties;
}>(({ element, isSelected, onClick, onDoubleClick, style }) => {
  const textStyle: React.CSSProperties = {
    position: 'absolute',
    left: `${element.x * 100}%`,
    top: `${element.y * 100}%`,
    fontSize: `${element.fontSize}px`,
    fontFamily: element.fontFamily,
    fontWeight: element.fontWeight,
    fontStyle: element.fontStyle,
    color: element.fillColor,
    opacity: element.opacity / 100,
    textAlign: element.textAlign,
    lineHeight: element.lineHeight,
    whiteSpace: 'pre-wrap',
    textShadow: element.textShadow
      ? `${element.textShadowBlur}px ${element.textShadowBlur}px ${element.textShadowBlur * 2}px ${element.textShadowColor}`
      : 'none',
    WebkitTextStroke: element.textOutline
      ? `${element.textOutlineWidth}px ${element.textOutlineColor}`
      : 'none',
    backgroundColor: element.backgroundOpacity > 0 ? element.backgroundColor : 'transparent',
    padding: element.backgroundOpacity > 0 ? `${element.backgroundPadding}px` : '0',
    borderRadius: element.backgroundOpacity > 0 ? `${element.backgroundRadius}px` : '0',
    ...style
  };

  return (
    <div
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      style={textStyle}
      className={`select-none ${isSelected ? 'ring-2 ring-indigo-500 ring-offset-2 ring-offset-transparent' : ''}`}
    >
      {element.text}
    </div>
  );
});

TextRenderer.displayName = 'TextRenderer';

// 矩形渲染器
const RectRenderer = memo<{
  element: RectElement;
  isSelected: boolean;
  onClick: (e: React.MouseEvent) => void;
  style: React.CSSProperties;
}>(({ element, isSelected, onClick, style }) => {
  const rectStyle: React.CSSProperties = {
    position: 'absolute',
    left: `${element.x * 100}%`,
    top: `${element.y * 100}%`,
    width: `${element.width * 100}%`,
    height: `${element.height * 100}%`,
    border: `${element.strokeWidth}px ${element.strokeStyle} ${element.strokeColor}`,
    backgroundColor: element.fillColor === 'transparent' ? 'transparent' : element.fillColor,
    borderRadius: `${element.borderRadius}px`,
    opacity: element.opacity / 100,
    boxSizing: 'border-box',
    ...style
  };

  return (
    <div
      onClick={onClick}
      style={rectStyle}
      className={isSelected ? 'ring-2 ring-indigo-500' : ''}
    />
  );
});

RectRenderer.displayName = 'RectRenderer';

// 圆形渲染器
const CircleRenderer = memo<{
  element: CircleElement;
  isSelected: boolean;
  onClick: (e: React.MouseEvent) => void;
  style: React.CSSProperties;
}>(({ element, isSelected, onClick, style }) => {
  const circleStyle: React.CSSProperties = {
    position: 'absolute',
    left: `${(element.x - element.radiusX) * 100}%`,
    top: `${(element.y - element.radiusY) * 100}%`,
    width: `${element.radiusX * 2 * 100}%`,
    height: `${element.radiusY * 2 * 100}%`,
    border: `${element.strokeWidth}px ${element.strokeStyle} ${element.strokeColor}`,
    backgroundColor: element.fillColor === 'transparent' ? 'transparent' : element.fillColor,
    borderRadius: '50%',
    opacity: element.opacity / 100,
    boxSizing: 'border-box',
    ...style
  };

  return (
    <div
      onClick={onClick}
      style={circleStyle}
      className={isSelected ? 'ring-2 ring-indigo-500' : ''}
    />
  );
});

CircleRenderer.displayName = 'CircleRenderer';

// 箭头渲染器
const ArrowRenderer = memo<{
  element: ArrowElement;
  isSelected: boolean;
  onClick: (e: React.MouseEvent) => void;
  style: React.CSSProperties;
}>(({ element, isSelected, onClick }) => {
  const x1 = element.x * 100;
  const y1 = element.y * 100;
  const x2 = element.endX * 100;
  const y2 = element.endY * 100;

  // 计算箭头角度
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const arrowLength = element.arrowSize;

  // 箭头两侧的点
  const arrowAngle = Math.PI / 6; // 30度
  const ax1 = x2 - arrowLength * Math.cos(angle - arrowAngle);
  const ay1 = y2 - arrowLength * Math.sin(angle - arrowAngle);
  const ax2 = x2 - arrowLength * Math.cos(angle + arrowAngle);
  const ay2 = y2 - arrowLength * Math.sin(angle + arrowAngle);

  return (
    <svg
      className={`absolute inset-0 w-full h-full pointer-events-none ${isSelected ? 'filter drop-shadow-[0_0_3px_rgba(99,102,241,0.8)]' : ''}`}
      style={{ opacity: element.opacity / 100 }}
    >
      <line
        x1={`${x1}%`}
        y1={`${y1}%`}
        x2={`${x2}%`}
        y2={`${y2}%`}
        stroke={element.strokeColor}
        strokeWidth={element.strokeWidth}
        strokeDasharray={element.strokeStyle === 'dashed' ? '8,4' : element.strokeStyle === 'dotted' ? '2,2' : 'none'}
        onClick={onClick}
        style={{ cursor: 'move', pointerEvents: 'stroke' }}
      />
      {(element.arrowStyle === 'end' || element.arrowStyle === 'both') && (
        <polygon
          points={`${x2}%,${y2}% ${ax1}%,${ay1}% ${ax2}%,${ay2}%`}
          fill={element.strokeColor}
          onClick={onClick}
          style={{ cursor: 'move', pointerEvents: 'fill' }}
        />
      )}
    </svg>
  );
});

ArrowRenderer.displayName = 'ArrowRenderer';

// 直线渲染器
const LineRenderer = memo<{
  element: LineElement;
  isSelected: boolean;
  onClick: (e: React.MouseEvent) => void;
}>(({ element, isSelected, onClick }) => {
  return (
    <svg
      className={`absolute inset-0 w-full h-full pointer-events-none ${isSelected ? 'filter drop-shadow-[0_0_3px_rgba(99,102,241,0.8)]' : ''}`}
      style={{ opacity: element.opacity / 100 }}
    >
      <line
        x1={`${element.x * 100}%`}
        y1={`${element.y * 100}%`}
        x2={`${element.endX * 100}%`}
        y2={`${element.endY * 100}%`}
        stroke={element.strokeColor}
        strokeWidth={element.strokeWidth}
        strokeDasharray={element.strokeStyle === 'dashed' ? '8,4' : element.strokeStyle === 'dotted' ? '2,2' : 'none'}
        onClick={onClick}
        style={{ cursor: 'move', pointerEvents: 'stroke' }}
      />
    </svg>
  );
});

LineRenderer.displayName = 'LineRenderer';

// 自由画笔渲染器
const FreehandRenderer = memo<{
  element: FreehandElement;
  isSelected: boolean;
  onClick: (e: React.MouseEvent) => void;
}>(({ element, isSelected, onClick }) => {
  if (element.points.length < 2) return null;

  const pathData = element.points.reduce((acc, point, index) => {
    const x = point.x * 100;
    const y = point.y * 100;
    return index === 0 ? `M ${x}% ${y}%` : `${acc} L ${x}% ${y}%`;
  }, '');

  return (
    <svg
      className={`absolute inset-0 w-full h-full pointer-events-none ${isSelected ? 'filter drop-shadow-[0_0_3px_rgba(99,102,241,0.8)]' : ''}`}
      style={{ opacity: element.opacity / 100 }}
    >
      <path
        d={pathData}
        stroke={element.strokeColor}
        strokeWidth={element.strokeWidth}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        onClick={onClick}
        style={{ cursor: 'move', pointerEvents: 'stroke' }}
      />
    </svg>
  );
});

FreehandRenderer.displayName = 'FreehandRenderer';

// 高亮渲染器
const HighlightRenderer = memo<{
  element: HighlightElement;
  isSelected: boolean;
  onClick: (e: React.MouseEvent) => void;
  style: React.CSSProperties;
}>(({ element, isSelected, onClick, style }) => {
  const highlightStyle: React.CSSProperties = {
    position: 'absolute',
    left: `${element.x * 100}%`,
    top: `${element.y * 100}%`,
    width: `${element.width * 100}%`,
    height: `${element.height * 100}%`,
    backgroundColor: element.highlightColor,
    opacity: element.highlightOpacity / 100,
    mixBlendMode: 'multiply',
    ...style
  };

  return (
    <div
      onClick={onClick}
      style={highlightStyle}
      className={isSelected ? 'ring-2 ring-indigo-500' : ''}
    />
  );
});

HighlightRenderer.displayName = 'HighlightRenderer';

// 模糊渲染器
const BlurRenderer = memo<{
  element: BlurElement;
  isSelected: boolean;
  onClick: (e: React.MouseEvent) => void;
  style: React.CSSProperties;
}>(({ element, isSelected, onClick, style }) => {
  const blurStyle: React.CSSProperties = {
    position: 'absolute',
    left: `${element.x * 100}%`,
    top: `${element.y * 100}%`,
    width: `${element.width * 100}%`,
    height: `${element.height * 100}%`,
    backdropFilter: element.blurType === 'gaussian'
      ? `blur(${element.blurAmount}px)`
      : 'none',
    backgroundColor: element.blurType === 'pixelate'
      ? 'rgba(128, 128, 128, 0.3)'
      : 'transparent',
    // 像素化效果通过 CSS 实现
    imageRendering: element.blurType === 'pixelate' ? 'pixelated' : 'auto',
    ...style
  };

  return (
    <div
      onClick={onClick}
      style={blurStyle}
      className={`${isSelected ? 'ring-2 ring-indigo-500' : ''} ${element.blurType === 'pixelate' ? 'pixelate-effect' : ''}`}
    >
      {element.blurType === 'pixelate' && (
        <div
          className="w-full h-full"
          style={{
            backgroundImage: `repeating-linear-gradient(0deg, rgba(0,0,0,0.1) 0px, rgba(0,0,0,0.1) ${element.pixelSize || 10}px, transparent ${element.pixelSize || 10}px, transparent ${(element.pixelSize || 10) * 2}px), repeating-linear-gradient(90deg, rgba(0,0,0,0.1) 0px, rgba(0,0,0,0.1) ${element.pixelSize || 10}px, transparent ${element.pixelSize || 10}px, transparent ${(element.pixelSize || 10) * 2}px)`,
          }}
        />
      )}
    </div>
  );
});

BlurRenderer.displayName = 'BlurRenderer';

// 主画布组件
const DrawingCanvas: React.FC<DrawingCanvasProps> = ({
  elements,
  currentTool,
  selectedElementId,
  isDrawing,
  onSelectElement,
  onStartDrawing,
  onStopDrawing,
  onCreateText,
  onCreateRect,
  onCreateCircle,
  onCreateArrow,
  onCreateLine,
  onCreateFreehand,
  onCreateHighlight,
  onCreateBlur,
  onUpdateElement,
  disabled = false
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [drawStart, setDrawStart] = useState<{ x: number; y: number } | null>(null);
  const [drawEnd, setDrawEnd] = useState<{ x: number; y: number } | null>(null);
  const [freehandPoints, setFreehandPoints] = useState<Array<{ x: number; y: number }>>([]);
  const freehandRef = useRef<Array<{ x: number; y: number }>>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState<{ x: number; y: number; elementX: number; elementY: number } | null>(null);

  // 获取相对坐标
  const getRelativeCoords = useCallback((e: React.MouseEvent | MouseEvent): { x: number; y: number } | null => {
    if (!containerRef.current) return null;
    const rect = containerRef.current.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) / rect.width,
      y: (e.clientY - rect.top) / rect.height
    };
  }, []);

  // 鼠标按下
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (disabled || currentTool === 'select') return;

    const coords = getRelativeCoords(e);
    if (!coords) return;

    e.preventDefault();
    onStartDrawing();
    setDrawStart(coords);
    setDrawEnd(coords);

    if (currentTool === 'freehand') {
      freehandRef.current = [coords];
      setFreehandPoints([coords]);
    }
  }, [disabled, currentTool, getRelativeCoords, onStartDrawing]);

  // 鼠标移动
  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!isDrawing || !drawStart) return;

    const coords = getRelativeCoords(e);
    if (!coords) return;

    setDrawEnd(coords);

    if (currentTool === 'freehand') {
      // 用 ref 累积避免 O(n^2) 数组展开，每 5 个点同步一次到 state 用于预览
      freehandRef.current.push(coords);
      if (freehandRef.current.length % 5 === 0) {
        setFreehandPoints([...freehandRef.current]);
      }
    }
  }, [isDrawing, drawStart, currentTool, getRelativeCoords]);

  // 鼠标释放
  const handleMouseUp = useCallback(() => {
    if (!isDrawing || !drawStart || !drawEnd) {
      onStopDrawing();
      return;
    }

    const minSize = 0.01; // 最小尺寸

    switch (currentTool) {
      case 'text':
        onCreateText(drawStart.x, drawStart.y);
        break;
      case 'rect': {
        const width = Math.abs(drawEnd.x - drawStart.x);
        const height = Math.abs(drawEnd.y - drawStart.y);
        if (width > minSize && height > minSize) {
          onCreateRect(
            Math.min(drawStart.x, drawEnd.x),
            Math.min(drawStart.y, drawEnd.y),
            width,
            height
          );
        }
        break;
      }
      case 'circle': {
        const radiusX = Math.abs(drawEnd.x - drawStart.x) / 2;
        const radiusY = Math.abs(drawEnd.y - drawStart.y) / 2;
        if (radiusX > minSize / 2 && radiusY > minSize / 2) {
          onCreateCircle(
            (drawStart.x + drawEnd.x) / 2,
            (drawStart.y + drawEnd.y) / 2,
            radiusX,
            radiusY
          );
        }
        break;
      }
      case 'arrow': {
        const dist = Math.sqrt(Math.pow(drawEnd.x - drawStart.x, 2) + Math.pow(drawEnd.y - drawStart.y, 2));
        if (dist > minSize) {
          onCreateArrow(drawStart.x, drawStart.y, drawEnd.x, drawEnd.y);
        }
        break;
      }
      case 'line': {
        const lineDist = Math.sqrt(Math.pow(drawEnd.x - drawStart.x, 2) + Math.pow(drawEnd.y - drawStart.y, 2));
        if (lineDist > minSize) {
          onCreateLine(drawStart.x, drawStart.y, drawEnd.x, drawEnd.y);
        }
        break;
      }
      case 'freehand':
        if (freehandRef.current.length > 2) {
          onCreateFreehand(freehandRef.current);
        }
        freehandRef.current = [];
        setFreehandPoints([]);
        break;
      case 'highlight': {
        const hWidth = Math.abs(drawEnd.x - drawStart.x);
        const hHeight = Math.abs(drawEnd.y - drawStart.y);
        if (hWidth > minSize && hHeight > minSize) {
          onCreateHighlight(
            Math.min(drawStart.x, drawEnd.x),
            Math.min(drawStart.y, drawEnd.y),
            hWidth,
            hHeight
          );
        }
        break;
      }
      case 'blur': {
        const bWidth = Math.abs(drawEnd.x - drawStart.x);
        const bHeight = Math.abs(drawEnd.y - drawStart.y);
        if (bWidth > minSize && bHeight > minSize) {
          onCreateBlur(
            Math.min(drawStart.x, drawEnd.x),
            Math.min(drawStart.y, drawEnd.y),
            bWidth,
            bHeight
          );
        }
        break;
      }
    }

    setDrawStart(null);
    setDrawEnd(null);
    onStopDrawing();
  }, [
    isDrawing, drawStart, drawEnd, currentTool, freehandPoints,
    onCreateText, onCreateRect, onCreateCircle, onCreateArrow,
    onCreateLine, onCreateFreehand, onCreateHighlight, onCreateBlur,
    onStopDrawing
  ]);

  // 点击空白处取消选择
  const handleCanvasClick = useCallback((e: React.MouseEvent) => {
    if (e.target === containerRef.current) {
      onSelectElement(null);
    }
  }, [onSelectElement]);

  // 获取光标样式
  const getCursorStyle = () => {
    if (disabled) return 'default';
    switch (currentTool) {
      case 'select': return 'default';
      case 'text': return 'text';
      case 'freehand': return 'crosshair';
      default: return 'crosshair';
    }
  };

  // 排序元素（按 zIndex），memoize 避免每次渲染都排序
  const sortedElements = useMemo(
    () => [...elements].sort((a, b) => a.zIndex - b.zIndex),
    [elements]
  );

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 z-20"
      style={{ cursor: getCursorStyle() }}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      onClick={handleCanvasClick}
    >
      {/* 渲染所有元素 */}
      {sortedElements.map(element => (
        <DrawingElementRenderer
          key={element.id}
          element={element}
          isSelected={element.id === selectedElementId}
          elementId={element.id}
          onSelect={onSelectElement}
        />
      ))}

      {/* 绘制预览 */}
      {isDrawing && drawStart && drawEnd && currentTool !== 'freehand' && (
        <DrawingPreview
          tool={currentTool}
          start={drawStart}
          end={drawEnd}
        />
      )}

      {/* 自由画笔预览 */}
      {isDrawing && currentTool === 'freehand' && freehandPoints.length > 1 && (
        <svg className="absolute inset-0 w-full h-full pointer-events-none">
          <path
            d={freehandPoints.reduce((acc, point, index) => {
              const x = point.x * 100;
              const y = point.y * 100;
              return index === 0 ? `M ${x}% ${y}%` : `${acc} L ${x}% ${y}%`;
            }, '')}
            stroke="#ff0000"
            strokeWidth="3"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.7"
          />
        </svg>
      )}
    </div>
  );
};

// 绘制预览组件
const DrawingPreview = memo<{
  tool: DrawingTool;
  start: { x: number; y: number };
  end: { x: number; y: number };
}>(({ tool, start, end }) => {
  const previewStyle: React.CSSProperties = {
    position: 'absolute',
    border: '2px dashed #6366f1',
    backgroundColor: 'rgba(99, 102, 241, 0.1)',
    pointerEvents: 'none'
  };

  switch (tool) {
    case 'rect':
    case 'highlight':
    case 'blur':
      return (
        <div
          style={{
            ...previewStyle,
            left: `${Math.min(start.x, end.x) * 100}%`,
            top: `${Math.min(start.y, end.y) * 100}%`,
            width: `${Math.abs(end.x - start.x) * 100}%`,
            height: `${Math.abs(end.y - start.y) * 100}%`
          }}
        />
      );
    case 'circle':
      return (
        <div
          style={{
            ...previewStyle,
            left: `${Math.min(start.x, end.x) * 100}%`,
            top: `${Math.min(start.y, end.y) * 100}%`,
            width: `${Math.abs(end.x - start.x) * 100}%`,
            height: `${Math.abs(end.y - start.y) * 100}%`,
            borderRadius: '50%'
          }}
        />
      );
    case 'arrow':
    case 'line':
      return (
        <svg className="absolute inset-0 w-full h-full pointer-events-none">
          <line
            x1={`${start.x * 100}%`}
            y1={`${start.y * 100}%`}
            x2={`${end.x * 100}%`}
            y2={`${end.y * 100}%`}
            stroke="#6366f1"
            strokeWidth="2"
            strokeDasharray="5,5"
          />
          {tool === 'arrow' && (
            <circle
              cx={`${end.x * 100}%`}
              cy={`${end.y * 100}%`}
              r="4"
              fill="#6366f1"
            />
          )}
        </svg>
      );
    default:
      return null;
  }
});

DrawingPreview.displayName = 'DrawingPreview';

export default memo(DrawingCanvas);
