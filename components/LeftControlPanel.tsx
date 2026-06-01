import React from 'react';
import { Image as ImageIcon, AlertCircle } from 'lucide-react';
import { GifSettings, MediaType, ProcessingState, DrawingElement } from '../types';
import Controls from './Controls';
import TimestampSettings from './TimestampSettings';
import ColorbarSettings from './ColorbarSettings';
import ScalebarSettings from './ScalebarSettings';
import MeasurementPanel from './MeasurementPanel';
import DrawingToolbar from './DrawingToolbar';
import QuickPresets from './QuickPresets';
import SmartSuggestions from './SmartSuggestions';
import SizeEstimator from './SizeEstimator';
import ClarityEnhancementPanel from './ClarityEnhancementPanel';
import ConversionActions from './ConversionActions';
import ImageExportPanel from './ImageExportPanel';
import { UseMeasurementReturn } from '../hooks/useMeasurement';
import { UseDrawingReturn } from '../hooks/useDrawing';

interface LeftControlPanelProps {
  mediaType: MediaType;
  videoSrc: string | null;
  imageSrc: string | null;
  imageSize: { width: number; height: number } | null;
  settings: GifSettings;
  state: ProcessingState;
  statusText: string;
  duration: number;
  videoWidth: number;
  videoHeight: number;

  measurement: UseMeasurementReturn;
  drawing: UseDrawingReturn;

  updateSetting: <K extends keyof GifSettings>(key: K, value: GifSettings[K]) => void;
  resetSettings: () => void;
  onApplyPreset: (preset: Partial<GifSettings>) => void;
  onApplyCalibration: (length: number) => void;
  onCancelCrop: () => void;
  onAiMagic: () => void;
  onConvert: () => void;
  onCancel: () => void;

  drawingElements: DrawingElement[];
}

const LeftControlPanel: React.FC<LeftControlPanelProps> = ({
  mediaType,
  videoSrc,
  imageSrc,
  imageSize,
  settings,
  state,
  statusText,
  duration,
  videoWidth,
  videoHeight,
  measurement,
  drawing,
  updateSetting,
  resetSettings,
  onApplyPreset,
  onApplyCalibration,
  onCancelCrop,
  onAiMagic,
  onConvert,
  onCancel,
  drawingElements,
}) => {
  return (
    <div className="lg:col-span-1 space-y-6">
      {/* 视频模式 - 参数控制 */}
      {mediaType === 'video' && (
        <Controls
          settings={settings}
          updateSetting={updateSetting}
          onReset={resetSettings}
          disabled={!videoSrc || state.isProcessing}
        />
      )}

      {/* 图片模式 - 简化参数控制 */}
      {mediaType === 'image' && imageSrc && (
        <Controls
          settings={settings}
          updateSetting={updateSetting}
          onReset={resetSettings}
          disabled={false}
          imageMode={true}
        />
      )}

      {/* 时间戳设置 - 仅视频模式 */}
      {mediaType === 'video' && videoSrc && (
        <TimestampSettings
          timestamp={settings.timestamp}
          onChange={(ts) => updateSetting('timestamp', ts)}
          disabled={state.isProcessing}
        />
      )}

      {/* 色标条设置 - 仅视频模式 */}
      {mediaType === 'video' && videoSrc && (
        <ColorbarSettings
          colorbar={settings.colorbar}
          onChange={(cb) => updateSetting('colorbar', cb)}
          disabled={state.isProcessing}
        />
      )}

      {/* 比例尺设置 - 仅视频模式 */}
      {mediaType === 'video' && videoSrc && (
        <ScalebarSettings
          scalebar={settings.scalebar}
          onChange={(sb) => {
            const physicalWidth = measurement.physicalCoord.enabled
              ? measurement.physicalCoord.width
              : undefined;
            updateSetting('scalebar', { ...sb, physicalWidth });
          }}
          physicalWidth={
            measurement.physicalCoord.enabled
              ? measurement.physicalCoord.width
              : undefined
          }
          disabled={state.isProcessing}
        />
      )}

      {/* 坐标测量控制面板 - 视频和图片都支持 */}
      {(videoSrc || imageSrc) && (
        <MeasurementPanel
          physicalCoord={measurement.physicalCoord}
          measureMode={measurement.measureMode}
          lineMeasurement={measurement.lineMeasurement}
          rectMeasurement={measurement.rectMeasurement}
          cursorPhysicalPos={measurement.cursorPhysicalPos}
          calibrationLine={measurement.calibrationLine}
          calibrationInputLength={measurement.calibrationInputLength}
          disabled={state.isProcessing}
          onPhysicalCoordChange={measurement.setPhysicalCoord}
          onMeasureModeChange={measurement.setMeasureMode}
          onCalibrationInputChange={measurement.setCalibrationInputLength}
          onApplyCalibration={onApplyCalibration}
          onClearCalibration={measurement.clearCalibration}
          onClearLineMeasurement={() => measurement.setLineMeasurement(null)}
          onClearRectMeasurement={() => measurement.setRectMeasurement(null)}
          onDisableCropping={onCancelCrop}
        />
      )}

      {/* 绘图标注工具栏 - 仅视频模式 */}
      {mediaType === 'video' && videoSrc && (
        <DrawingToolbar
          state={drawing.state}
          onToolChange={drawing.setTool}
          onStyleChange={drawing.setDefaultStyles}
          onUndo={drawing.undo}
          onRedo={drawing.redo}
          canUndo={drawing.canUndo}
          canRedo={drawing.canRedo}
          onDeleteElement={() => {
            const selected = drawing.getSelectedElement();
            if (selected) drawing.deleteElement(selected.id);
          }}
          onDuplicateElement={() => {
            const selected = drawing.getSelectedElement();
            if (selected) drawing.duplicateElement(selected.id);
          }}
          onBringToFront={() => {
            const selected = drawing.getSelectedElement();
            if (selected) drawing.bringToFront(selected.id);
          }}
          onSendToBack={() => {
            const selected = drawing.getSelectedElement();
            if (selected) drawing.sendToBack(selected.id);
          }}
          onClearAll={drawing.clearAll}
          selectedElement={drawing.getSelectedElement()}
          onUpdateElement={(updates) => {
            const selected = drawing.getSelectedElement();
            if (selected) drawing.updateElement(selected.id, updates);
          }}
          disabled={state.isProcessing}
        />
      )}

      {/* 智能建议 - 仅视频模式 */}
      {mediaType === 'video' && videoSrc && videoWidth > 0 && (
        <SmartSuggestions
          videoWidth={videoWidth}
          videoHeight={videoHeight}
          videoDuration={duration}
          currentSettings={settings}
          onApplySuggestion={onApplyPreset}
          disabled={state.isProcessing}
        />
      )}

      {/* 快速预设 - 仅视频模式 */}
      {mediaType === 'video' && videoSrc && (
        <QuickPresets
          settings={settings}
          onApplyPreset={onApplyPreset}
          disabled={state.isProcessing}
          duration={duration}
        />
      )}

      {/* 清晰度增强设置 - 仅视频模式 */}
      {mediaType === 'video' && videoSrc && (
        <ClarityEnhancementPanel
          settings={settings}
          updateSetting={updateSetting}
          disabled={state.isProcessing}
        />
      )}

      {/* 输出预估 - 仅视频模式 */}
      {mediaType === 'video' && videoSrc && videoWidth > 0 && (
        <SizeEstimator
          settings={settings}
          duration={duration}
          videoWidth={videoWidth}
          videoHeight={videoHeight}
          disabled={state.isProcessing}
        />
      )}

      {/* 转换操作按钮 - 仅视频模式 */}
      {mediaType === 'video' && (
        <ConversionActions
          videoSrc={videoSrc}
          state={state}
          statusText={statusText}
          onAiMagic={onAiMagic}
          onConvert={onConvert}
          onCancel={onCancel}
        />
      )}

      {/* 图片模式 - 导出面板 */}
      {mediaType === 'image' && (
        <ImageExportPanel
          imageSrc={imageSrc}
          imageSize={imageSize}
          drawingElements={drawingElements}
        />
      )}

      {/* 图片模式提示（无标注时） */}
      {mediaType === 'image' && drawingElements.length === 0 && (
        <div className="p-4 bg-blue-900/10 border border-blue-500/20 rounded-lg">
          <p className="text-sm text-blue-300">
            <ImageIcon className="w-4 h-4 inline mr-2" />
            图片模式：使用左侧测量工具进行校准和测量，完成后可导出带标注的图片
          </p>
        </div>
      )}

      {/* AI 建议 */}
      {state.aiCaption && (
        <div className="p-4 bg-purple-900/20 border border-purple-500/30 rounded-lg animate-fade-in">
          <p className="text-xs text-purple-300 uppercase font-bold mb-1">AI 建议</p>
          <p className="text-white font-medium">{state.aiCaption}.gif</p>
        </div>
      )}

      {/* 错误提示 */}
      {state.error && (
        <div className="p-4 bg-red-900/20 border border-red-500/30 rounded-lg flex items-center gap-3 text-red-200">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <p className="text-sm">{state.error}</p>
        </div>
      )}
    </div>
  );
};

export default React.memo(LeftControlPanel);
