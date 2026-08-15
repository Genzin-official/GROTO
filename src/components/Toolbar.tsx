import React from 'react';
import {
  MousePointer,
  PenTool,
  Magnet,
  Wand2,
  Paintbrush,
  Eraser,
  Hexagon,
  Hand,
  RotateCcw,
  RotateCw,
  Maximize2,
  Trash2,
  Check,
  PlusCircle,
  MinusCircle,
  Scissors
} from 'lucide-react';
import { ToolType } from '../types';

interface ToolbarProps {
  currentTool: ToolType;
  onSelectTool: (tool: ToolType) => void;
  brushSize: number;
  onChangeBrushSize: (size: number) => void;
  magicStrokeMode: 'foreground' | 'background';
  onChangeMagicStrokeMode: (mode: 'foreground' | 'background') => void;
  onClosePath: () => void;
  onClearFrame: () => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onFitCanvas: () => void;
  isPathClosed: boolean;
  pointCount: number;
  isCornerMode: boolean;
  onToggleCornerMode: () => void;
}

export const Toolbar: React.FC<ToolbarProps> = ({
  currentTool,
  onSelectTool,
  brushSize,
  onChangeBrushSize,
  magicStrokeMode,
  onChangeMagicStrokeMode,
  onClosePath,
  onClearFrame,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  onFitCanvas,
  isPathClosed,
  pointCount,
  isCornerMode,
  onToggleCornerMode,
}) => {
  const tools = [
    { id: 'select' as ToolType, label: 'Select / Move (V)', icon: MousePointer, key: 'V' },
    { id: 'pen' as ToolType, label: 'Bezier Spline Pen (P)', icon: PenTool, key: 'P' },
    { id: 'smartLasso' as ToolType, label: 'Magnetic Smart Lasso (S)', icon: Magnet, key: 'S' },
    { id: 'magicMask' as ToolType, label: 'Magic Mask / AI Strokes (M)', icon: Wand2, key: 'M' },
    { id: 'brush' as ToolType, label: 'Pixel Alpha Brush (B)', icon: Paintbrush, key: 'B' },
    { id: 'eraser' as ToolType, label: 'Alpha Eraser (E)', icon: Eraser, key: 'E' },
    { id: 'polygon' as ToolType, label: 'Polygon Lasso (G)', icon: Hexagon, key: 'G' },
    { id: 'hand' as ToolType, label: 'Pan / Hand Tool (H)', icon: Hand, key: 'H' },
  ];

  return (
    <aside className="w-14 bg-black/40 backdrop-blur-xl border-r border-white/10 flex flex-col items-center py-2.5 justify-between select-none z-20 shadow-lg">
      {/* Primary Drawing Tools */}
      <div className="flex flex-col items-center space-y-1.5 w-full px-1.5">
        {tools.map((t) => {
          const Icon = t.icon;
          const isActive = currentTool === t.id;
          return (
            <button
              key={t.id}
              id={`tool-btn-${t.id}`}
              onClick={() => onSelectTool(t.id)}
              className={`w-10 h-10 rounded-xl flex flex-col items-center justify-center transition-all relative group cursor-pointer border ${
                isActive
                  ? 'bg-gradient-to-br from-amber-400 to-amber-500 text-zinc-950 shadow-lg shadow-amber-500/30 border-amber-300/50 font-semibold scale-105'
                  : 'text-zinc-400 hover:text-white hover:bg-white/10 border-transparent hover:border-white/10'
              }`}
              title={`${t.label}`}
            >
              <Icon className="w-4 h-4" />
              <span className={`text-[9px] ${isActive ? 'text-zinc-950 font-bold' : 'text-zinc-500'}`}>
                {t.key}
              </span>

              {/* Tooltip */}
              <div className="absolute left-12 ml-1 px-2.5 py-1 bg-black/85 backdrop-blur-xl border border-white/15 text-zinc-200 text-[11px] rounded-lg shadow-2xl whitespace-nowrap hidden group-hover:block z-50 pointer-events-none">
                {t.label}
              </div>
            </button>
          );
        })}

        <div className="w-8 h-[1px] bg-white/10 my-1" />

        {/* Close Path Action for Pen / Polygon */}
        {!isPathClosed && pointCount >= 3 && (
          <button
            id="btn-close-path"
            onClick={onClosePath}
            className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 hover:bg-emerald-500 hover:text-zinc-950 backdrop-blur-sm flex flex-col items-center justify-center transition-all cursor-pointer group relative shadow-md"
            title="Close Spline Loop (Enter)"
          >
            <Check className="w-4 h-4" />
            <span className="text-[8px] font-medium">Close</span>
            <div className="absolute left-12 ml-1 px-2.5 py-1 bg-black/85 backdrop-blur-xl border border-white/15 text-zinc-200 text-[11px] rounded-lg shadow-2xl whitespace-nowrap hidden group-hover:block z-50 pointer-events-none">
              Close Spline Loop (Enter)
            </div>
          </button>
        )}

        {/* Clear Frame Spline */}
        <button
          id="btn-clear-frame"
          onClick={onClearFrame}
          disabled={pointCount === 0}
          className="w-10 h-9 rounded-xl text-zinc-500 hover:text-rose-400 hover:bg-rose-500/15 hover:border hover:border-rose-500/30 disabled:opacity-30 flex flex-col items-center justify-center transition-colors cursor-pointer group relative"
          title="Clear Spline in this Frame"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span className="text-[8px]">Clear</span>
          <div className="absolute left-12 ml-1 px-2.5 py-1 bg-black/85 backdrop-blur-xl border border-white/15 text-zinc-200 text-[11px] rounded-lg shadow-2xl whitespace-nowrap hidden group-hover:block z-50 pointer-events-none">
            Clear Path in Frame
          </div>
        </button>
      </div>

      {/* Undo / Redo & Viewport Reset */}
      <div className="flex flex-col items-center space-y-1.5 w-full px-1.5 pt-2 border-t border-white/10">
        <button
          id="btn-undo"
          onClick={onUndo}
          disabled={!canUndo}
          className="w-10 h-8 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-white/10 disabled:opacity-25 flex items-center justify-center transition-colors cursor-pointer"
          title="Undo (Ctrl+Z)"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
        <button
          id="btn-redo"
          onClick={onRedo}
          disabled={!canRedo}
          className="w-10 h-8 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-white/10 disabled:opacity-25 flex items-center justify-center transition-colors cursor-pointer"
          title="Redo (Ctrl+Y / Shift+Ctrl+Z)"
        >
          <RotateCw className="w-3.5 h-3.5" />
        </button>
        <button
          id="btn-fit-canvas"
          onClick={onFitCanvas}
          className="w-10 h-8 rounded-lg text-zinc-400 hover:text-amber-400 hover:bg-white/10 flex items-center justify-center transition-colors cursor-pointer"
          title="Fit Canvas to Viewport (Shift+F)"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </aside>
  );
};
