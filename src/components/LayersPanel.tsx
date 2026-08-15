import React from 'react';
import {
  Layers,
  Plus,
  Trash2,
  Copy,
  Eye,
  EyeOff,
  Lock,
  Unlock,
  Palette,
  Diamond
} from 'lucide-react';
import { RotoLayer } from '../types';

interface LayersPanelProps {
  layers: RotoLayer[];
  activeLayerId: string;
  onSelectLayer: (id: string) => void;
  onAddLayer: () => void;
  onDeleteLayer: (id: string) => void;
  onDuplicateLayer: (id: string) => void;
  onUpdateLayer: (id: string, updates: Partial<RotoLayer>) => void;
}

export const LayersPanel: React.FC<LayersPanelProps> = ({
  layers,
  activeLayerId,
  onSelectLayer,
  onAddLayer,
  onDeleteLayer,
  onDuplicateLayer,
  onUpdateLayer,
}) => {
  const layerColors = [
    '#10b981', // emerald
    '#f59e0b', // amber
    '#38bdf8', // sky
    '#f43f5e', // rose
    '#a855f7', // purple
    '#ec4899', // pink
    '#eab308', // yellow
    '#06b6d4', // cyan
  ];

  return (
    <div className="flex flex-col h-full select-none text-xs text-zinc-300">
      {/* Header Bar */}
      <div className="flex items-center justify-between p-3 border-b border-white/10">
        <span className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider flex items-center space-x-1.5">
          <Layers className="w-3.5 h-3.5 text-zinc-500" />
          <span>Roto Layers ({layers.length})</span>
        </span>
        <button
          id="btn-add-layer"
          onClick={onAddLayer}
          className="flex items-center space-x-1 px-2.5 py-1 bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 rounded-lg backdrop-blur-sm transition-colors cursor-pointer shadow-sm"
          title="Add New Roto Matte Layer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span className="text-[10px] font-semibold">New Layer</span>
        </button>
      </div>

      {/* Layer List */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
        {layers.map((layer) => {
          const isActive = layer.id === activeLayerId;
          const keyframeCount = Object.keys(layer.keyframes).length;

          return (
            <div
              key={layer.id}
              onClick={() => onSelectLayer(layer.id)}
              className={`p-2.5 rounded-xl border transition-all cursor-pointer backdrop-blur-md ${
                isActive
                  ? 'bg-white/10 border-amber-400/60 shadow-lg shadow-amber-950/20'
                  : 'bg-white/[0.03] hover:bg-white/[0.07] border-white/10 text-zinc-300'
              }`}
            >
              {/* Row 1: Color, Name, Visibility, Lock */}
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center space-x-2 flex-1 mr-2">
                  {/* Color Swatch Dot */}
                  <div
                    className="w-3 h-3 rounded-full flex-shrink-0 border border-white/20 shadow-sm"
                    style={{ backgroundColor: layer.color }}
                  />

                  {/* Layer Name Input */}
                  <input
                    type="text"
                    value={layer.name}
                    onChange={(e) => onUpdateLayer(layer.id, { name: e.target.value })}
                    onClick={(e) => e.stopPropagation()}
                    className="bg-transparent text-xs font-medium text-zinc-200 focus:bg-black/60 focus:px-1.5 focus:py-0.5 rounded-md outline-none border-b border-transparent focus:border-amber-400 w-full transition-colors"
                  />
                </div>

                {/* Layer Control Icons */}
                <div className="flex items-center space-x-1" onClick={(e) => e.stopPropagation()}>
                  {/* Visibility */}
                  <button
                    onClick={() => onUpdateLayer(layer.id, { visible: !layer.visible })}
                    className={`p-1 rounded-md hover:bg-white/10 transition-colors ${
                      layer.visible ? 'text-zinc-200' : 'text-zinc-600'
                    }`}
                    title={layer.visible ? 'Hide Layer' : 'Show Layer'}
                  >
                    {layer.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  </button>

                  {/* Lock */}
                  <button
                    onClick={() => onUpdateLayer(layer.id, { locked: !layer.locked })}
                    className={`p-1 rounded-md hover:bg-white/10 transition-colors ${
                      layer.locked ? 'text-rose-400' : 'text-zinc-600'
                    }`}
                    title={layer.locked ? 'Unlock Layer' : 'Lock Layer'}
                  >
                    {layer.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                  </button>

                  {/* Duplicate */}
                  <button
                    onClick={() => onDuplicateLayer(layer.id)}
                    className="p-1 text-zinc-400 hover:text-white hover:bg-white/10 rounded-md transition-colors"
                    title="Duplicate Layer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>

                  {/* Delete (if more than 1 layer) */}
                  {layers.length > 1 && (
                    <button
                      onClick={() => onDeleteLayer(layer.id)}
                      className="p-1 text-zinc-400 hover:text-rose-400 hover:bg-white/10 rounded-md transition-colors"
                      title="Delete Layer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Row 2: Mode, Keyframe Count & Color Palette Picker */}
              <div className="flex items-center justify-between text-[10px] text-zinc-400 pt-1 border-t border-white/10">
                {/* Matte Operation Mode (Add / Subtract / Intersect) */}
                <select
                  value={layer.mode}
                  onChange={(e) => onUpdateLayer(layer.id, { mode: e.target.value as any })}
                  onClick={(e) => e.stopPropagation()}
                  className="bg-black/60 border border-white/15 rounded-md px-1.5 py-0.5 text-zinc-200 outline-none text-[10px] backdrop-blur-md"
                >
                  <option value="add">Add (Core Matte)</option>
                  <option value="subtract">Subtract (Garbage)</option>
                  <option value="intersect">Intersect</option>
                </select>

                {/* Keyframes Count Badge */}
                <div className="flex items-center space-x-1 text-amber-400 font-mono">
                  <Diamond className="w-2.5 h-2.5 fill-amber-400" />
                  <span>{keyframeCount} {keyframeCount === 1 ? 'key' : 'keys'}</span>
                </div>

                {/* Color Swatches */}
                <div className="flex items-center space-x-1" onClick={(e) => e.stopPropagation()}>
                  {layerColors.slice(0, 4).map((c) => (
                    <button
                      key={c}
                      onClick={() => onUpdateLayer(layer.id, { color: c })}
                      className="w-2.5 h-2.5 rounded-full border border-white/20 hover:scale-125 transition-transform cursor-pointer"
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
