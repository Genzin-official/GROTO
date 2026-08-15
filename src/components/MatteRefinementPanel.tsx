import React from 'react';
import {
  Sliders,
  Eye,
  Feather,
  Shrink,
  SunMedium,
  Layers,
  SplitSquareVertical,
  Palette,
  Ghost,
  FlipHorizontal
} from 'lucide-react';
import { ViewMode, RotoLayer } from '../types';

interface MatteRefinementPanelProps {
  activeLayer: RotoLayer | undefined;
  onUpdateLayerSettings: (settings: Partial<RotoLayer>) => void;
  viewMode: ViewMode;
  onSelectViewMode: (mode: ViewMode) => void;
  showOnionSkin: boolean;
  onToggleOnionSkin: () => void;
  onionSkinFrames: number;
  onChangeOnionSkinFrames: (frames: number) => void;
  onionSkinOpacity: number;
  onChangeOnionSkinOpacity: (opacity: number) => void;
  splitPosition: number;
  onChangeSplitPosition: (pos: number) => void;
}

export const MatteRefinementPanel: React.FC<MatteRefinementPanelProps> = ({
  activeLayer,
  onUpdateLayerSettings,
  viewMode,
  onSelectViewMode,
  showOnionSkin,
  onToggleOnionSkin,
  onionSkinFrames,
  onChangeOnionSkinFrames,
  onionSkinOpacity,
  onChangeOnionSkinOpacity,
  splitPosition,
  onChangeSplitPosition,
}) => {
  const viewModes: { id: ViewMode; label: string; icon: string }[] = [
    { id: 'composite', label: 'Cutout', icon: '🏁' },
    { id: 'matte', label: 'B&W Matte', icon: '⚪' },
    { id: 'ruby', label: 'Ruby Overlay', icon: '🔴' },
    { id: 'split', label: 'Split Wipe', icon: '↔️' },
    { id: 'greenscreen', label: 'Green Screen', icon: '🟩' },
    { id: 'original', label: 'Raw Video', icon: '🎬' },
  ];

  return (
    <div className="flex flex-col space-y-4 p-3 text-xs text-zinc-300">
      {/* 1. View Mode Buttons */}
      <div>
        <label className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider block mb-2">
          Matte Display Mode
        </label>
        <div className="grid grid-cols-3 gap-1.5">
          {viewModes.map((vm) => {
            const isActive = viewMode === vm.id;
            return (
              <button
                key={vm.id}
                id={`viewmode-${vm.id}`}
                onClick={() => onSelectViewMode(vm.id)}
                className={`px-2 py-1.5 rounded-lg flex items-center justify-center space-x-1.5 transition-all text-xs font-medium cursor-pointer border ${
                  isActive
                    ? 'bg-gradient-to-r from-amber-500 to-amber-400 text-zinc-950 font-semibold shadow-lg shadow-amber-500/25 border-amber-300/50'
                    : 'bg-white/5 hover:bg-white/10 text-zinc-300 border-white/10 backdrop-blur-sm'
                }`}
              >
                <span>{vm.icon}</span>
                <span className="truncate">{vm.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Split screen wipe control (if split mode selected) */}
      {viewMode === 'split' && (
        <div className="bg-white/5 backdrop-blur-md p-2.5 rounded-xl border border-white/10 space-y-2 shadow-inner">
          <div className="flex justify-between items-center text-xs">
            <span className="text-zinc-400">Wipe Position</span>
            <span className="font-mono text-amber-400 font-medium">{Math.round((isNaN(splitPosition) ? 0.5 : splitPosition) * 100)}%</span>
          </div>
          <input
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={isNaN(splitPosition) ? 0.5 : splitPosition}
            onChange={(e) => onChangeSplitPosition(parseFloat(e.target.value) || 0.5)}
            className="w-full accent-amber-500 cursor-pointer"
          />
        </div>
      )}

      {/* 2. DaVinci Resolve Style Matte Controls */}
      {activeLayer && (
        <div className="space-y-3 pt-2 border-t border-white/10">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider">
              Matte Edge Refinement
            </span>
            <button
              onClick={() => onUpdateLayerSettings({ invert: !activeLayer.invert })}
              className={`px-2 py-0.5 rounded-lg text-[10px] font-semibold transition-colors cursor-pointer border backdrop-blur-sm ${
                activeLayer.invert
                  ? 'bg-rose-500/20 text-rose-300 border-rose-500/40 shadow-inner'
                  : 'bg-white/5 text-zinc-400 border-white/10 hover:text-zinc-200'
              }`}
            >
              Invert: {activeLayer.invert ? 'ON' : 'OFF'}
            </button>
          </div>

          {/* Feather / Soft Edge */}
          <div className="space-y-1">
            <div className="flex justify-between items-center text-xs">
              <span className="text-zinc-400 flex items-center space-x-1.5">
                <Feather className="w-3.5 h-3.5 text-zinc-500" />
                <span>Feather (Soft Edge)</span>
              </span>
              <span className="font-mono text-zinc-200">{activeLayer.feather} px</span>
            </div>
            <input
              type="range"
              min="0"
              max="30"
              step="1"
              value={activeLayer.feather}
              onChange={(e) => onUpdateLayerSettings({ feather: parseInt(e.target.value, 10) })}
              className="w-full accent-amber-500 cursor-pointer"
            />
          </div>

          {/* Choke / Expand (Erode/Dilate) */}
          <div className="space-y-1">
            <div className="flex justify-between items-center text-xs">
              <span className="text-zinc-400 flex items-center space-x-1.5">
                <Shrink className="w-3.5 h-3.5 text-zinc-500" />
                <span>Choke / Expand</span>
              </span>
              <span className="font-mono text-zinc-200">{activeLayer.choke > 0 ? `+${activeLayer.choke}` : activeLayer.choke} px</span>
            </div>
            <input
              type="range"
              min="-20"
              max="20"
              step="1"
              value={activeLayer.choke}
              onChange={(e) => onUpdateLayerSettings({ choke: parseInt(e.target.value, 10) })}
              className="w-full accent-amber-500 cursor-pointer"
            />
          </div>

          {/* Gamma / Density */}
          <div className="space-y-1">
            <div className="flex justify-between items-center text-xs">
              <span className="text-zinc-400 flex items-center space-x-1.5">
                <SunMedium className="w-3.5 h-3.5 text-zinc-500" />
                <span>Matte Gamma</span>
              </span>
              <span className="font-mono text-zinc-200">{activeLayer.gamma.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0.2"
              max="2.5"
              step="0.05"
              value={activeLayer.gamma}
              onChange={(e) => onUpdateLayerSettings({ gamma: parseFloat(e.target.value) })}
              className="w-full accent-amber-500 cursor-pointer"
            />
          </div>

          {/* Contrast / Edge Sharpness */}
          <div className="space-y-1">
            <div className="flex justify-between items-center text-xs">
              <span className="text-zinc-400">Matte Contrast</span>
              <span className="font-mono text-zinc-200">{activeLayer.contrast.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0.5"
              max="2.0"
              step="0.05"
              value={activeLayer.contrast}
              onChange={(e) => onUpdateLayerSettings({ contrast: parseFloat(e.target.value) })}
              className="w-full accent-amber-500 cursor-pointer"
            />
          </div>
        </div>
      )}

      {/* 3. Traditional Onion Skinning */}
      <div className="pt-3 border-t border-white/10 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider flex items-center space-x-1.5">
            <Ghost className="w-3.5 h-3.5 text-zinc-500" />
            <span>Onion Skinning</span>
          </span>
          <button
            id="btn-toggle-onion-skin"
            onClick={onToggleOnionSkin}
            className={`px-2 py-0.5 rounded-lg text-[10px] font-semibold transition-colors cursor-pointer border backdrop-blur-sm ${
              showOnionSkin
                ? 'bg-sky-500/20 text-sky-300 border-sky-500/40 shadow-inner'
                : 'bg-white/5 text-zinc-500 border-white/10 hover:text-zinc-300'
            }`}
          >
            {showOnionSkin ? 'ACTIVE' : 'OFF'}
          </button>
        </div>

        {showOnionSkin && (
          <div className="bg-white/5 backdrop-blur-md p-2.5 rounded-xl border border-white/10 space-y-2 shadow-inner">
            <div className="flex justify-between items-center text-xs">
              <span className="text-zinc-400">Frame Range</span>
              <span className="font-mono text-sky-300">± {onionSkinFrames} frames</span>
            </div>
            <input
              type="range"
              min="1"
              max="5"
              step="1"
              value={onionSkinFrames}
              onChange={(e) => onChangeOnionSkinFrames(parseInt(e.target.value, 10))}
              className="w-full accent-sky-400 cursor-pointer"
            />

            <div className="flex justify-between items-center text-xs">
              <span className="text-zinc-400">Ghost Opacity</span>
              <span className="font-mono text-sky-300">{Math.round(onionSkinOpacity * 100)}%</span>
            </div>
            <input
              type="range"
              min="0.1"
              max="0.8"
              step="0.05"
              value={onionSkinOpacity}
              onChange={(e) => onChangeOnionSkinOpacity(parseFloat(e.target.value))}
              className="w-full accent-sky-400 cursor-pointer"
            />
          </div>
        )}
      </div>
    </div>
  );
};
