/**
 * 绘图状态管理 Hook
 * 管理绘图工具、元素、历史记录等
 */
import { useState, useCallback, useRef } from 'react';
import {
  DrawingTool,
  DrawingElement,
  DrawingState,
  DrawingDefaultStyles,
  TextElement,
  RectElement,
  CircleElement,
  ArrowElement,
  LineElement,
  FreehandElement,
  HighlightElement,
  BlurElement
} from '../types';
import { DEFAULT_DRAWING_STYLES } from '../constants';

// 对联合类型做 distributive Omit，保留每个分支独有的字段
type DrawingElementInput = DrawingElement extends infer U
  ? U extends DrawingElement
    ? Omit<U, 'id' | 'zIndex'>
    : never
  : never;

// 生成唯一ID
const generateId = () => `el_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

// 最大历史记录数
const MAX_HISTORY = 50;

interface UseDrawingOptions {
  onElementsChange?: (elements: DrawingElement[]) => void;
}

export interface UseDrawingReturn {
  // 状态
  state: DrawingState;
  // 工具操作
  setTool: (tool: DrawingTool) => void;
  // 元素操作
  addElement: (element: DrawingElementInput) => string;
  updateElement: (id: string, updates: Partial<DrawingElement>) => void;
  deleteElement: (id: string) => void;
  duplicateElement: (id: string) => string | null;
  // 选择操作
  selectElement: (id: string | null) => void;
  getSelectedElement: () => DrawingElement | null;
  // 层级操作
  bringToFront: (id: string) => void;
  sendToBack: (id: string) => void;
  bringForward: (id: string) => void;
  sendBackward: (id: string) => void;
  // 历史操作
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  // 样式操作
  setDefaultStyles: (styles: Partial<DrawingDefaultStyles>) => void;
  // 批量操作
  clearAll: () => void;
  setElements: (elements: DrawingElement[]) => void;
  // 绘制状态
  startDrawing: () => void;
  stopDrawing: () => void;
  // 创建元素的便捷方法
  createTextElement: (x: number, y: number, text?: string) => string;
  createRectElement: (x: number, y: number, width: number, height: number) => string;
  createCircleElement: (x: number, y: number, radiusX: number, radiusY: number) => string;
  createArrowElement: (x: number, y: number, endX: number, endY: number) => string;
  createLineElement: (x: number, y: number, endX: number, endY: number) => string;
  createFreehandElement: (points: Array<{ x: number; y: number }>) => string;
  createHighlightElement: (x: number, y: number, width: number, height: number) => string;
  createBlurElement: (x: number, y: number, width: number, height: number) => string;
}

export function useDrawing(options: UseDrawingOptions = {}): UseDrawingReturn {
  const { onElementsChange } = options;

  const [state, setState] = useState<DrawingState>({
    currentTool: 'select',
    elements: [],
    selectedElementId: null,
    isDrawing: false,
    history: [[]],
    historyIndex: 0,
    defaultStyles: DEFAULT_DRAWING_STYLES
  });

  // 用于跟踪是否需要保存历史
  const shouldSaveHistory = useRef(true);

  // 保存历史记录
  const saveHistory = useCallback((newElements: DrawingElement[]) => {
    if (!shouldSaveHistory.current) return;

    setState(prev => {
      // 截断当前位置之后的历史
      const newHistory = prev.history.slice(0, prev.historyIndex + 1);
      newHistory.push([...newElements]);

      // 限制历史记录数量
      if (newHistory.length > MAX_HISTORY) {
        newHistory.shift();
      }

      return {
        ...prev,
        history: newHistory,
        historyIndex: newHistory.length - 1
      };
    });
  }, []);

  // 通知元素变化
  const notifyChange = useCallback((elements: DrawingElement[]) => {
    onElementsChange?.(elements);
  }, [onElementsChange]);

  // 设置当前工具
  const setTool = useCallback((tool: DrawingTool) => {
    setState(prev => ({ ...prev, currentTool: tool }));
  }, []);

  // 获取下一个 zIndex（接受 elements 参数避免闭包过期）
  const getNextZIndex = useCallback((elements: DrawingElement[]) => {
    return elements.length > 0
      ? Math.max(...elements.map(e => e.zIndex)) + 1
      : 1;
  }, []);

  // 添加元素
  const addElement = useCallback((element: DrawingElementInput): string => {
    const id = generateId();

    setState(prev => {
      const newElement = {
        ...element,
        id,
        zIndex: getNextZIndex(prev.elements)
      } as DrawingElement;
      const newElements = [...prev.elements, newElement];
      saveHistory(newElements);
      notifyChange(newElements);
      return {
        ...prev,
        elements: newElements,
        selectedElementId: id
      };
    });

    return id;
  }, [getNextZIndex, saveHistory, notifyChange]);

  // 更新元素
  const updateElement = useCallback((id: string, updates: Partial<DrawingElement>) => {
    setState(prev => {
      const index = prev.elements.findIndex(e => e.id === id);
      if (index === -1) return prev;

      const newElements = [...prev.elements];
      newElements[index] = { ...newElements[index], ...updates } as DrawingElement;
      saveHistory(newElements);
      notifyChange(newElements);

      return { ...prev, elements: newElements };
    });
  }, [saveHistory, notifyChange]);

  // 删除元素
  const deleteElement = useCallback((id: string) => {
    setState(prev => {
      const newElements = prev.elements.filter(e => e.id !== id);
      saveHistory(newElements);
      notifyChange(newElements);

      return {
        ...prev,
        elements: newElements,
        selectedElementId: prev.selectedElementId === id ? null : prev.selectedElementId
      };
    });
  }, [saveHistory, notifyChange]);

  // 复制元素（使用 functional setState 避免闭包过期）
  const duplicateElement = useCallback((id: string): string | null => {
    const newId = generateId();
    let found = false;

    setState(prev => {
      const element = prev.elements.find(e => e.id === id);
      if (!element) return prev;

      found = true;
      const newElement = {
        ...element,
        id: newId,
        x: element.x + 0.02,
        y: element.y + 0.02,
        zIndex: getNextZIndex(prev.elements)
      };

      const newElements = [...prev.elements, newElement];
      saveHistory(newElements);
      notifyChange(newElements);

      return {
        ...prev,
        elements: newElements,
        selectedElementId: newId
      };
    });

    return found ? newId : null;
  }, [getNextZIndex, saveHistory, notifyChange]);

  // 选择元素
  const selectElement = useCallback((id: string | null) => {
    setState(prev => ({ ...prev, selectedElementId: id }));
  }, []);

  // 获取选中的元素
  const getSelectedElement = useCallback((): DrawingElement | null => {
    if (!state.selectedElementId) return null;
    return state.elements.find(e => e.id === state.selectedElementId) || null;
  }, [state.selectedElementId, state.elements]);

  // 层级操作
  const bringToFront = useCallback((id: string) => {
    setState(prev => {
      const maxZ = Math.max(...prev.elements.map(e => e.zIndex));
      const newElements = prev.elements.map(e =>
        e.id === id ? { ...e, zIndex: maxZ + 1 } : e
      );
      saveHistory(newElements);
      notifyChange(newElements);
      return { ...prev, elements: newElements };
    });
  }, [saveHistory, notifyChange]);

  const sendToBack = useCallback((id: string) => {
    setState(prev => {
      const minZ = Math.min(...prev.elements.map(e => e.zIndex));
      const newElements = prev.elements.map(e =>
        e.id === id ? { ...e, zIndex: minZ - 1 } : e
      );
      saveHistory(newElements);
      notifyChange(newElements);
      return { ...prev, elements: newElements };
    });
  }, [saveHistory, notifyChange]);

  const bringForward = useCallback((id: string) => {
    setState(prev => {
      const element = prev.elements.find(e => e.id === id);
      if (!element) return prev;

      const sortedElements = [...prev.elements].sort((a, b) => a.zIndex - b.zIndex);
      const currentIndex = sortedElements.findIndex(e => e.id === id);
      if (currentIndex === sortedElements.length - 1) return prev;

      const nextElement = sortedElements[currentIndex + 1];
      const newElements = prev.elements.map(e => {
        if (e.id === id) return { ...e, zIndex: nextElement.zIndex };
        if (e.id === nextElement.id) return { ...e, zIndex: element.zIndex };
        return e;
      });

      saveHistory(newElements);
      notifyChange(newElements);
      return { ...prev, elements: newElements };
    });
  }, [saveHistory, notifyChange]);

  const sendBackward = useCallback((id: string) => {
    setState(prev => {
      const element = prev.elements.find(e => e.id === id);
      if (!element) return prev;

      const sortedElements = [...prev.elements].sort((a, b) => a.zIndex - b.zIndex);
      const currentIndex = sortedElements.findIndex(e => e.id === id);
      if (currentIndex === 0) return prev;

      const prevElement = sortedElements[currentIndex - 1];
      const newElements = prev.elements.map(e => {
        if (e.id === id) return { ...e, zIndex: prevElement.zIndex };
        if (e.id === prevElement.id) return { ...e, zIndex: element.zIndex };
        return e;
      });

      saveHistory(newElements);
      notifyChange(newElements);
      return { ...prev, elements: newElements };
    });
  }, [saveHistory, notifyChange]);

  // 撤销
  const undo = useCallback(() => {
    setState(prev => {
      if (prev.historyIndex <= 0) return prev;

      const newIndex = prev.historyIndex - 1;
      const newElements = [...prev.history[newIndex]];

      shouldSaveHistory.current = false;
      notifyChange(newElements);
      shouldSaveHistory.current = true;

      return {
        ...prev,
        elements: newElements,
        historyIndex: newIndex,
        selectedElementId: null
      };
    });
  }, [notifyChange]);

  // 重做
  const redo = useCallback(() => {
    setState(prev => {
      if (prev.historyIndex >= prev.history.length - 1) return prev;

      const newIndex = prev.historyIndex + 1;
      const newElements = [...prev.history[newIndex]];

      shouldSaveHistory.current = false;
      notifyChange(newElements);
      shouldSaveHistory.current = true;

      return {
        ...prev,
        elements: newElements,
        historyIndex: newIndex,
        selectedElementId: null
      };
    });
  }, [notifyChange]);

  // 设置默认样式
  const setDefaultStyles = useCallback((styles: Partial<DrawingDefaultStyles>) => {
    setState(prev => ({
      ...prev,
      defaultStyles: { ...prev.defaultStyles, ...styles }
    }));
  }, []);

  // 清空所有
  const clearAll = useCallback(() => {
    setState(prev => {
      saveHistory([]);
      notifyChange([]);
      return {
        ...prev,
        elements: [],
        selectedElementId: null
      };
    });
  }, [saveHistory, notifyChange]);

  // 设置元素（用于加载）
  const setElements = useCallback((elements: DrawingElement[]) => {
    setState(prev => {
      saveHistory(elements);
      notifyChange(elements);
      return {
        ...prev,
        elements,
        selectedElementId: null
      };
    });
  }, [saveHistory, notifyChange]);

  // 绘制状态
  const startDrawing = useCallback(() => {
    setState(prev => ({ ...prev, isDrawing: true }));
  }, []);

  const stopDrawing = useCallback(() => {
    setState(prev => ({ ...prev, isDrawing: false }));
  }, []);

  // 共享基础属性构建器（避免 8 个方法重复相同字段）
  const baseProps = useCallback((styles: DrawingDefaultStyles) => ({
    strokeColor: styles.strokeColor,
    strokeWidth: styles.strokeWidth,
    fillColor: styles.fillColor,
    opacity: styles.opacity,
    locked: false as const,
    visible: true as const,
  }), []);

  // 创建文字元素
  const createTextElement = useCallback((x: number, y: number, text: string = '双击编辑文字'): string => {
    const s = state.defaultStyles;
    return addElement({
      type: 'text', x, y, text,
      fontSize: s.fontSize, fontFamily: s.fontFamily,
      fontWeight: 'normal', fontStyle: 'normal', textAlign: 'left', lineHeight: 1.2,
      strokeColor: s.textColor, strokeWidth: 0, fillColor: s.textColor, opacity: s.opacity,
      textShadow: true, textShadowColor: 'rgba(0,0,0,0.5)', textShadowBlur: 2,
      textOutline: true, textOutlineColor: '#000000', textOutlineWidth: 1,
      backgroundColor: 'transparent', backgroundOpacity: 0, backgroundPadding: 8, backgroundRadius: 4,
      locked: false, visible: true
    });
  }, [state.defaultStyles, addElement]);

  // 创建矩形元素
  const createRectElement = useCallback((x: number, y: number, width: number, height: number): string => {
    return addElement({ type: 'rect', x, y, width, height, borderRadius: 0, strokeStyle: 'solid', ...baseProps(state.defaultStyles) });
  }, [state.defaultStyles, addElement, baseProps]);

  // 创建圆形元素
  const createCircleElement = useCallback((x: number, y: number, radiusX: number, radiusY: number): string => {
    return addElement({ type: 'circle', x, y, radiusX, radiusY, strokeStyle: 'solid', ...baseProps(state.defaultStyles) });
  }, [state.defaultStyles, addElement, baseProps]);

  // 创建箭头元素
  const createArrowElement = useCallback((x: number, y: number, endX: number, endY: number): string => {
    const s = state.defaultStyles;
    return addElement({
      type: 'arrow', x, y, endX, endY,
      arrowStyle: 'end', arrowSize: s.arrowSize,
      strokeColor: s.strokeColor, strokeWidth: s.strokeWidth,
      fillColor: s.strokeColor, opacity: s.opacity,
      strokeStyle: 'solid', locked: false, visible: true
    });
  }, [state.defaultStyles, addElement]);

  // 创建直线元素
  const createLineElement = useCallback((x: number, y: number, endX: number, endY: number): string => {
    const s = state.defaultStyles;
    return addElement({
      type: 'line', x, y, endX, endY,
      strokeColor: s.strokeColor, strokeWidth: s.strokeWidth,
      fillColor: 'transparent', opacity: s.opacity,
      strokeStyle: 'solid', locked: false, visible: true
    });
  }, [state.defaultStyles, addElement]);

  // 创建自由画笔元素
  const createFreehandElement = useCallback((points: Array<{ x: number; y: number }>): string => {
    if (points.length === 0) return '';
    const s = state.defaultStyles;
    return addElement({
      type: 'freehand', x: points[0].x, y: points[0].y, points, smoothing: 0.5,
      strokeColor: s.strokeColor, strokeWidth: s.strokeWidth,
      fillColor: 'transparent', opacity: s.opacity, locked: false, visible: true
    });
  }, [state.defaultStyles, addElement]);

  // 创建高亮元素
  const createHighlightElement = useCallback((x: number, y: number, width: number, height: number): string => {
    const s = state.defaultStyles;
    return addElement({
      type: 'highlight', x, y, width, height,
      highlightColor: s.highlightColor, highlightOpacity: 40,
      strokeColor: 'transparent', strokeWidth: 0,
      fillColor: s.highlightColor, opacity: 40, locked: false, visible: true
    });
  }, [state.defaultStyles, addElement]);

  // 创建模糊元素
  const createBlurElement = useCallback((x: number, y: number, width: number, height: number): string => {
    return addElement({
      type: 'blur', x, y, width, height,
      blurAmount: 10, blurType: 'pixelate', pixelSize: 10,
      strokeColor: 'transparent', strokeWidth: 0,
      fillColor: 'transparent', opacity: 100, locked: false, visible: true
    });
  }, [addElement]);

  return {
    state,
    setTool,
    addElement,
    updateElement,
    deleteElement,
    duplicateElement,
    selectElement,
    getSelectedElement,
    bringToFront,
    sendToBack,
    bringForward,
    sendBackward,
    undo,
    redo,
    canUndo: state.historyIndex > 0,
    canRedo: state.historyIndex < state.history.length - 1,
    setDefaultStyles,
    clearAll,
    setElements,
    startDrawing,
    stopDrawing,
    createTextElement,
    createRectElement,
    createCircleElement,
    createArrowElement,
    createLineElement,
    createFreehandElement,
    createHighlightElement,
    createBlurElement
  };
}
