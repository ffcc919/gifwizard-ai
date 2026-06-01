/**
 * 测量覆盖层组件
 * 从 VideoPreview 中提取出来，用于显示测量线段、矩形、校准线等
 */
import React, { memo } from 'react';
import {
  MeasureMode,
  LineMeasurement,
  RectMeasurement,
  CalibrationLine,
  PhysicalCoordConfig
} from '../types';

interface MeasureOverlayProps {
  measureMode: MeasureMode;
  measureStart: { x: number; y: number } | null;
  tempMeasureEnd: { x: number; y: number } | null;
  lineMeasurement: LineMeasurement | null;
  rectMeasurement: RectMeasurement | null;
  calibrationLine: CalibrationLine | null;
  physicalCoord: PhysicalCoordConfig;
}

/**
 * 正在绘制的线段
 */
const DrawingLine = memo<{
  start: { x: number; y: number };
  end: { x: number; y: number };
  color: string;
  strokeWidth: number;
  dashed?: boolean;
}>(({ start, end, color, strokeWidth, dashed = true }) => (
  <svg className="absolute inset-0 w-full h-full pointer-events-none">
    <line
      x1={`${start.x * 100}%`}
      y1={`${start.y * 100}%`}
      x2={`${end.x * 100}%`}
      y2={`${end.y * 100}%`}
      stroke={color}
      strokeWidth={strokeWidth}
      strokeDasharray={dashed ? "5,5" : undefined}
    />
    <circle cx={`${start.x * 100}%`} cy={`${start.y * 100}%`} r={strokeWidth + 3} fill={color} />
    <circle cx={`${end.x * 100}%`} cy={`${end.y * 100}%`} r={strokeWidth + 3} fill={color} />
  </svg>
));

DrawingLine.displayName = 'DrawingLine';

/**
 * 已完成的校准线
 */
const CalibrationLineOverlay = memo<{ line: CalibrationLine }>(({ line }) => (
  <svg className="absolute inset-0 w-full h-full pointer-events-none">
    <line
      x1={`${line.startRel.x * 100}%`}
      y1={`${line.startRel.y * 100}%`}
      x2={`${line.endRel.x * 100}%`}
      y2={`${line.endRel.y * 100}%`}
      stroke="#f59e0b"
      strokeWidth="3"
    />
    <circle cx={`${line.startRel.x * 100}%`} cy={`${line.startRel.y * 100}%`} r="6" fill="#f59e0b" />
    <circle cx={`${line.endRel.x * 100}%`} cy={`${line.endRel.y * 100}%`} r="6" fill="#f59e0b" />
    {line.knownLength > 0 && (
      <text
        x={`${((line.startRel.x + line.endRel.x) / 2) * 100}%`}
        y={`${((line.startRel.y + line.endRel.y) / 2) * 100 - 2}%`}
        fill="#f59e0b"
        fontSize="12"
        textAnchor="middle"
        className="font-bold"
      >
        {line.knownLength} mm
      </text>
    )}
  </svg>
));

CalibrationLineOverlay.displayName = 'CalibrationLineOverlay';

/**
 * 已完成的线段测量
 */
const LineMeasurementOverlay = memo<{
  measurement: LineMeasurement;
  physicalCoord: PhysicalCoordConfig;
}>(({ measurement, physicalCoord }) => {
  if (physicalCoord.width <= 0 || physicalCoord.height <= 0) return null;

  return (
    <svg className="absolute inset-0 w-full h-full pointer-events-none">
      <line
        x1={`${(measurement.start.x / physicalCoord.width) * 100}%`}
        y1={`${(1 - measurement.start.y / physicalCoord.height) * 100}%`}
        x2={`${(measurement.end.x / physicalCoord.width) * 100}%`}
        y2={`${(1 - measurement.end.y / physicalCoord.height) * 100}%`}
        stroke="#22d3ee"
        strokeWidth="2"
      />
      <circle
        cx={`${(measurement.start.x / physicalCoord.width) * 100}%`}
        cy={`${(1 - measurement.start.y / physicalCoord.height) * 100}%`}
        r="5"
        fill="#22d3ee"
      />
      <circle
        cx={`${(measurement.end.x / physicalCoord.width) * 100}%`}
        cy={`${(1 - measurement.end.y / physicalCoord.height) * 100}%`}
        r="5"
        fill="#22d3ee"
      />
    </svg>
  );
});

LineMeasurementOverlay.displayName = 'LineMeasurementOverlay';

/**
 * 正在绘制的矩形
 */
const DrawingRect = memo<{
  start: { x: number; y: number };
  end: { x: number; y: number };
}>(({ start, end }) => (
  <div
    className="absolute border-2 border-dashed border-cyan-400 bg-cyan-400/20 pointer-events-none"
    style={{
      left: `${Math.min(start.x, end.x) * 100}%`,
      top: `${Math.min(start.y, end.y) * 100}%`,
      width: `${Math.abs(end.x - start.x) * 100}%`,
      height: `${Math.abs(end.y - start.y) * 100}%`,
    }}
  />
));

DrawingRect.displayName = 'DrawingRect';

/**
 * 已完成的矩形测量
 */
const RectMeasurementOverlay = memo<{
  measurement: RectMeasurement;
  physicalCoord: PhysicalCoordConfig;
}>(({ measurement, physicalCoord }) => {
  if (physicalCoord.width <= 0 || physicalCoord.height <= 0) return null;

  return (
    <div
      className="absolute border-2 border-cyan-400 bg-cyan-400/10 pointer-events-none"
      style={{
        left: `${(measurement.bottomLeft.x / physicalCoord.width) * 100}%`,
        top: `${(1 - measurement.topRight.y / physicalCoord.height) * 100}%`,
        width: `${(measurement.width / physicalCoord.width) * 100}%`,
        height: `${(measurement.height / physicalCoord.height) * 100}%`,
      }}
    >
      <span className="absolute -top-6 left-0 text-xs text-cyan-400 bg-black/50 px-1 rounded">
        {measurement.width.toFixed(1)} x {measurement.height.toFixed(1)} mm
      </span>
    </div>
  );
});

RectMeasurementOverlay.displayName = 'RectMeasurementOverlay';

/**
 * 测量覆盖层主组件
 */
const MeasureOverlay: React.FC<MeasureOverlayProps> = ({
  measureMode,
  measureStart,
  tempMeasureEnd,
  lineMeasurement,
  rectMeasurement,
  calibrationLine,
  physicalCoord
}) => {
  return (
    <>
      {/* 正在绘制的线段 */}
      {measureMode === 'line' && measureStart && tempMeasureEnd && (
        <DrawingLine
          start={measureStart}
          end={tempMeasureEnd}
          color="#22d3ee"
          strokeWidth={2}
        />
      )}

      {/* 正在绘制的校准线 */}
      {measureMode === 'calibrate' && measureStart && tempMeasureEnd && (
        <DrawingLine
          start={measureStart}
          end={tempMeasureEnd}
          color="#f59e0b"
          strokeWidth={3}
        />
      )}

      {/* 已完成的校准线 */}
      {calibrationLine && (
        <CalibrationLineOverlay line={calibrationLine} />
      )}

      {/* 已完成的线段测量 */}
      {lineMeasurement && (
        <LineMeasurementOverlay
          measurement={lineMeasurement}
          physicalCoord={physicalCoord}
        />
      )}

      {/* 正在绘制的矩形 */}
      {measureMode === 'rect' && measureStart && tempMeasureEnd && (
        <DrawingRect start={measureStart} end={tempMeasureEnd} />
      )}

      {/* 已完成的矩形测量 */}
      {rectMeasurement && (
        <RectMeasurementOverlay
          measurement={rectMeasurement}
          physicalCoord={physicalCoord}
        />
      )}
    </>
  );
};

export default memo(MeasureOverlay);
