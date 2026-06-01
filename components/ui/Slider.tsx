/**
 * 通用滑块组件
 * 从 Controls.tsx 中提取，支持防抖和节流优化
 */
import React, { useState, useCallback, useRef, useEffect, memo } from 'react';

// ============ 防抖 Hook ============

export function useDebouncedCallback<T extends (...args: any[]) => void>(
  callback: T,
  delay: number
): T {
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const callbackRef = useRef(callback);

  useEffect(() => {
    callbackRef.current = callback;
  }, [callback]);

  const debouncedCallback = useCallback((...args: Parameters<T>) => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    timeoutRef.current = setTimeout(() => {
      callbackRef.current(...args);
    }, delay);
  }, [delay]) as T;

  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  return debouncedCallback;
}

// ============ 滑块组件 Props ============

export interface SliderProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  debounceMs?: number;
  disabled?: boolean;
  className?: string;
}

// ============ 防抖滑块组件 ============

export const DebouncedSlider = memo<SliderProps>(({
  value,
  min,
  max,
  step = 1,
  onChange,
  debounceMs = 50,
  disabled = false,
  className = ''
}) => {
  // 本地状态用于即时 UI 反馈
  const [localValue, setLocalValue] = useState(value);
  const rafRef = useRef<number | null>(null);
  const pendingValueRef = useRef<number | null>(null);
  const lastUpdateRef = useRef<number>(0);
  const isDraggingRef = useRef(false);

  // 同步外部值变化（仅在非拖动时）
  useEffect(() => {
    if (!isDraggingRef.current) {
      setLocalValue(value);
    }
  }, [value]);

  // 使用节流 + 防抖混合策略
  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = Number(e.target.value);
    setLocalValue(newValue);
    pendingValueRef.current = newValue;
    isDraggingRef.current = true;

    const now = performance.now();
    const timeSinceLastUpdate = now - lastUpdateRef.current;

    // 节流：至少间隔 debounceMs 才更新
    if (timeSinceLastUpdate >= debounceMs) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
      rafRef.current = requestAnimationFrame(() => {
        if (pendingValueRef.current !== null) {
          onChange(pendingValueRef.current);
          lastUpdateRef.current = performance.now();
        }
        rafRef.current = null;
      });
    }
  }, [onChange, debounceMs]);

  // 拖动结束时确保最终值被应用
  const handleMouseUp = useCallback(() => {
    isDraggingRef.current = false;
    if (pendingValueRef.current !== null && pendingValueRef.current !== value) {
      onChange(pendingValueRef.current);
      pendingValueRef.current = null;
    }
  }, [onChange, value]);

  // 清理
  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const baseClassName = 'w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-500';
  const disabledClassName = disabled ? 'opacity-50 cursor-not-allowed' : '';

  return (
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={localValue}
      onChange={handleChange}
      onMouseUp={handleMouseUp}
      onTouchEnd={handleMouseUp}
      disabled={disabled}
      className={`${baseClassName} ${disabledClassName} ${className}`}
    />
  );
});

DebouncedSlider.displayName = 'DebouncedSlider';

// ============ 数值输入组件 ============

export interface NumberInputProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
}

export const NumberInput = memo<NumberInputProps>(({
  value,
  min,
  max,
  step = 1,
  onChange,
  disabled = false,
  placeholder,
  className = ''
}) => {
  const [localValue, setLocalValue] = useState(String(value));

  useEffect(() => {
    setLocalValue(String(value));
  }, [value]);

  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const strValue = e.target.value;
    setLocalValue(strValue);

    const numValue = parseFloat(strValue);
    if (!isNaN(numValue) && numValue >= min && numValue <= max) {
      onChange(numValue);
    }
  }, [min, max, onChange]);

  const handleBlur = useCallback(() => {
    const numValue = parseFloat(localValue);
    if (isNaN(numValue) || numValue < min) {
      setLocalValue(String(min));
      onChange(min);
    } else if (numValue > max) {
      setLocalValue(String(max));
      onChange(max);
    }
  }, [localValue, min, max, onChange]);

  const baseClassName = 'w-full bg-slate-800 border border-slate-700 text-slate-200 text-sm rounded-lg focus:ring-indigo-500 focus:border-indigo-500 block p-2';

  return (
    <input
      type="number"
      min={min}
      max={max}
      step={step}
      value={localValue}
      onChange={handleChange}
      onBlur={handleBlur}
      disabled={disabled}
      placeholder={placeholder}
      className={`${baseClassName} ${className}`}
    />
  );
});

NumberInput.displayName = 'NumberInput';

// ============ 切换按钮组件 ============

export interface ToggleButtonProps {
  value: boolean;
  onChange: (value: boolean) => void;
  labelOn?: string;
  labelOff?: string;
  disabled?: boolean;
  className?: string;
}

export const ToggleButton = memo<ToggleButtonProps>(({
  value,
  onChange,
  labelOn = '已开启',
  labelOff = '关闭',
  disabled = false,
  className = ''
}) => {
  const handleClick = useCallback(() => {
    if (!disabled) {
      onChange(!value);
    }
  }, [value, onChange, disabled]);

  const baseClassName = 'w-full p-2.5 rounded-lg text-sm font-medium transition-colors border';
  const activeClassName = value
    ? 'bg-indigo-600 border-indigo-500 text-white'
    : 'bg-slate-800 border-slate-700 text-slate-400 hover:bg-slate-700';
  const disabledClassName = disabled ? 'opacity-50 cursor-not-allowed' : '';

  return (
    <button
      onClick={handleClick}
      disabled={disabled}
      className={`${baseClassName} ${activeClassName} ${disabledClassName} ${className}`}
    >
      {value ? labelOn : labelOff}
    </button>
  );
});

ToggleButton.displayName = 'ToggleButton';

// ============ 选择框组件 ============

export interface SelectOption {
  value: string | number;
  label: string;
}

export interface SelectProps {
  value: string | number;
  options: SelectOption[];
  onChange: (value: string | number) => void;
  disabled?: boolean;
  className?: string;
}

export const Select = memo<SelectProps>(({
  value,
  options,
  onChange,
  disabled = false,
  className = ''
}) => {
  const handleChange = useCallback((e: React.ChangeEvent<HTMLSelectElement>) => {
    const newValue = e.target.value;
    // 尝试转换为数字
    const numValue = Number(newValue);
    onChange(isNaN(numValue) ? newValue : numValue);
  }, [onChange]);

  const baseClassName = 'w-full bg-slate-800 border border-slate-700 text-slate-200 text-sm rounded-lg focus:ring-indigo-500 focus:border-indigo-500 block p-2.5';

  return (
    <select
      value={value}
      onChange={handleChange}
      disabled={disabled}
      className={`${baseClassName} ${className}`}
    >
      {options.map(option => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
});

Select.displayName = 'Select';
