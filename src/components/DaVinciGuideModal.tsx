import React, { useState } from 'react';
import {
  X,
  Layers,
  Palette,
  Film,
  Sparkles,
  CheckCircle2,
  ExternalLink,
  ChevronRight
} from 'lucide-react';

interface DaVinciGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DaVinciGuideModal: React.FC<DaVinciGuideModalProps> = ({ isOpen, onClose }) => {
  const [activeWorkflow, setActiveWorkflow] = useState<'color' | 'fusion' | 'edit'>('color');

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-black/70 backdrop-blur-2xl border border-white/15 rounded-2xl shadow-2xl max-w-2xl w-full flex flex-col overflow-hidden text-slate-100 animate-in fade-in zoom-in-95 duration-150 shadow-black/80">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 bg-white/[0.04]">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-500 to-rose-600 flex items-center justify-center text-zinc-950 font-bold shadow-md shadow-amber-500/20">
              DVR
            </div>
            <div>
              <h2 className="font-bold text-sm text-zinc-100">DaVinci Resolve Free Workflow Guide</h2>
              <p className="text-xs text-zinc-400">Unlock Studio-grade Magic Mask features in DaVinci Resolve Free version</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-zinc-400 hover:text-zinc-100 hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Workflow Switcher */}
        <div className="flex border-b border-white/10 bg-white/[0.02] px-4 pt-2">
          <button
            onClick={() => setActiveWorkflow('color')}
            className={`flex items-center space-x-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-all cursor-pointer ${
              activeWorkflow === 'color'
                ? 'border-amber-400 text-amber-300 bg-white/5 rounded-t-lg'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Palette className="w-4 h-4" />
            <span>1. Color Page (Recommended)</span>
          </button>

          <button
            onClick={() => setActiveWorkflow('fusion')}
            className={`flex items-center space-x-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-all cursor-pointer ${
              activeWorkflow === 'fusion'
                ? 'border-amber-400 text-amber-300 bg-white/5 rounded-t-lg'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>2. Fusion Page (Node Graph)</span>
          </button>

          <button
            onClick={() => setActiveWorkflow('edit')}
            className={`flex items-center space-x-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-all cursor-pointer ${
              activeWorkflow === 'edit'
                ? 'border-amber-400 text-amber-300 bg-white/5 rounded-t-lg'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Film className="w-4 h-4" />
            <span>3. Edit Page (Track Matte)</span>
          </button>
        </div>

        {/* Workflow Step Details */}
        <div className="p-5 flex-1 max-h-[60vh] overflow-y-auto space-y-4 text-xs text-zinc-300">
          {activeWorkflow === 'color' && (
            <div className="space-y-3.5">
              <div className="p-3.5 bg-white/5 border border-white/10 rounded-xl flex items-start space-x-3 backdrop-blur-md shadow-sm">
                <div className="w-6 h-6 rounded-full bg-amber-500/20 text-amber-300 flex items-center justify-center font-bold font-mono text-xs flex-shrink-0 border border-amber-500/30">
                  1
                </div>
                <div>
                  <h3 className="font-semibold text-zinc-100 text-xs">Export PNG Matte Sequence (.ZIP)</h3>
                  <p className="text-zinc-400 mt-0.5 leading-relaxed">
                    Click <strong>Export Matte</strong> in ResolveMask and choose <strong>PNG Matte Sequence</strong>. Extract the ZIP folder on your computer.
                  </p>
                </div>
              </div>

              <div className="p-3.5 bg-white/5 border border-white/10 rounded-xl flex items-start space-x-3 backdrop-blur-md shadow-sm">
                <div className="w-6 h-6 rounded-full bg-amber-500/20 text-amber-300 flex items-center justify-center font-bold font-mono text-xs flex-shrink-0 border border-amber-500/30">
                  2
                </div>
                <div>
                  <h3 className="font-semibold text-zinc-100 text-xs">Import into DaVinci Resolve Media Pool</h3>
                  <p className="text-zinc-400 mt-0.5 leading-relaxed">
                    Drag the extracted folder into DaVinci Resolve's Media Pool. Resolve will automatically recognize it as a single unified matte clip (<code className="text-amber-300 font-mono bg-black/40 px-1 py-0.5 rounded border border-white/10">ResolveMask_Matte_[00000-00120].png</code>).
                  </p>
                </div>
              </div>

              <div className="p-3.5 bg-white/5 border border-white/10 rounded-xl flex items-start space-x-3 backdrop-blur-md shadow-sm">
                <div className="w-6 h-6 rounded-full bg-amber-500/20 text-amber-300 flex items-center justify-center font-bold font-mono text-xs flex-shrink-0 border border-amber-500/30">
                  3
                </div>
                <div>
                  <h3 className="font-semibold text-zinc-100 text-xs">Connect to Alpha Output in Color Page</h3>
                  <p className="text-zinc-400 mt-0.5 leading-relaxed">
                    Open the <strong>Color Page</strong> in DaVinci Resolve. Right-click on the node graph canvas and select <strong>Add Alpha Output</strong>. Connect the blue square connector of your node/matte to the blue circular Alpha Output!
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeWorkflow === 'fusion' && (
            <div className="space-y-3.5">
              <div className="p-3.5 bg-white/5 border border-white/10 rounded-xl flex items-start space-x-3 backdrop-blur-md shadow-sm">
                <div className="w-6 h-6 rounded-full bg-amber-500/20 text-amber-300 flex items-center justify-center font-bold font-mono text-xs flex-shrink-0 border border-amber-500/30">
                  1
                </div>
                <div>
                  <h3 className="font-semibold text-zinc-100 text-xs">Copy Fusion Node Code</h3>
                  <p className="text-zinc-400 mt-0.5 leading-relaxed">
                    Click the <strong>Copy Fusion Node</strong> button in the header toolbar.
                  </p>
                </div>
              </div>

              <div className="p-3.5 bg-white/5 border border-white/10 rounded-xl flex items-start space-x-3 backdrop-blur-md shadow-sm">
                <div className="w-6 h-6 rounded-full bg-amber-500/20 text-amber-300 flex items-center justify-center font-bold font-mono text-xs flex-shrink-0 border border-amber-500/30">
                  2
                </div>
                <div>
                  <h3 className="font-semibold text-zinc-100 text-xs">Paste inside Fusion Page</h3>
                  <p className="text-zinc-400 mt-0.5 leading-relaxed">
                    Switch to the <strong>Fusion Page</strong> in DaVinci Resolve. Click on the node workspace and press <kbd className="bg-white/10 border border-white/15 px-1 py-0.5 rounded text-zinc-200 font-mono">Ctrl+V</kbd> (<kbd className="bg-white/10 border border-white/15 px-1 py-0.5 rounded text-zinc-200 font-mono">Cmd+V</kbd> on Mac).
                  </p>
                </div>
              </div>

              <div className="p-3.5 bg-white/5 border border-white/10 rounded-xl flex items-start space-x-3 backdrop-blur-md shadow-sm">
                <div className="w-6 h-6 rounded-full bg-amber-500/20 text-amber-300 flex items-center justify-center font-bold font-mono text-xs flex-shrink-0 border border-amber-500/30">
                  3
                </div>
                <div>
                  <h3 className="font-semibold text-zinc-100 text-xs">Connect to MediaIn Node</h3>
                  <p className="text-zinc-400 mt-0.5 leading-relaxed">
                    Connect your original video clip (<code className="text-amber-300 font-mono bg-black/40 px-1 py-0.5 rounded border border-white/10">MediaIn1</code>) to the MatteControl node, and the output to <code className="text-amber-300 font-mono bg-black/40 px-1 py-0.5 rounded border border-white/10">MediaOut1</code>.
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeWorkflow === 'edit' && (
            <div className="space-y-3.5">
              <div className="p-3.5 bg-white/5 border border-white/10 rounded-xl flex items-start space-x-3 backdrop-blur-md shadow-sm">
                <div className="w-6 h-6 rounded-full bg-amber-500/20 text-amber-300 flex items-center justify-center font-bold font-mono text-xs flex-shrink-0 border border-amber-500/30">
                  1
                </div>
                <div>
                  <h3 className="font-semibold text-zinc-100 text-xs">Stack Tracks in Timeline</h3>
                  <p className="text-zinc-400 mt-0.5 leading-relaxed">
                    Place your background video on <strong>Track 1</strong>, original subject on <strong>Track 2</strong>, and the exported Matte Sequence on <strong>Track 3</strong>.
                  </p>
                </div>
              </div>

              <div className="p-3.5 bg-white/5 border border-white/10 rounded-xl flex items-start space-x-3 backdrop-blur-md shadow-sm">
                <div className="w-6 h-6 rounded-full bg-amber-500/20 text-amber-300 flex items-center justify-center font-bold font-mono text-xs flex-shrink-0 border border-amber-500/30">
                  2
                </div>
                <div>
                  <h3 className="font-semibold text-zinc-100 text-xs">Set Composite Mode to Track Matte</h3>
                  <p className="text-zinc-400 mt-0.5 leading-relaxed">
                    Right-click the clip on Track 2 &rarr; <strong>Composite Mode &rarr; Alpha / Lum</strong> or use the Inspector's Track Matte setting.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex justify-end px-5 py-3.5 border-t border-white/10 bg-white/[0.04]">
          <button
            onClick={onClose}
            className="px-5 py-2 bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 text-zinc-950 rounded-xl font-semibold text-xs transition-all cursor-pointer shadow-lg shadow-amber-500/20 border border-amber-300/40"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
};
