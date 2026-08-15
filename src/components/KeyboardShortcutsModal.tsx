import React from 'react';
import { X, Keyboard } from 'lucide-react';

interface KeyboardShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const KeyboardShortcutsModal: React.FC<KeyboardShortcutsModalProps> = ({
  isOpen,
  onClose,
}) => {
  if (!isOpen) return null;

  const shortcutGroups = [
    {
      title: 'Drawing & Roto Tools',
      shortcuts: [
        { key: 'V', desc: 'Select & Transform Tool' },
        { key: 'P', desc: 'Bezier Spline Pen Tool' },
        { key: 'S', desc: 'Magnetic Smart Lasso' },
        { key: 'M', desc: 'Magic Mask / AI Strokes' },
        { key: 'B', desc: 'Pixel Alpha Brush' },
        { key: 'E', desc: 'Alpha Eraser' },
        { key: 'G', desc: 'Polygon Lasso' },
        { key: 'H', desc: 'Hand / Pan Tool' },
        { key: 'Enter', desc: 'Close Spline Loop' },
        { key: 'Delete / Backspace', desc: 'Delete Selected Vertex' },
      ],
    },
    {
      title: 'Playback & Navigation',
      shortcuts: [
        { key: 'Space', desc: 'Play / Pause Video' },
        { key: 'J / K / L', desc: 'Shuttle Reverse / Pause / Forward' },
        { key: 'Left / Right Arrow', desc: 'Step 1 Frame' },
        { key: 'Shift + Left / Right', desc: 'Step 10 Frames' },
        { key: '[ / ]', desc: 'Jump Prev / Next Keyframe' },
        { key: 'Home / End', desc: 'Jump First / Last Frame' },
        { key: 'Space + Drag', desc: 'Pan Viewport' },
        { key: 'Mouse Wheel', desc: 'Zoom Canvas' },
        { key: 'Shift + F', desc: 'Fit Canvas to Viewport' },
      ],
    },
    {
      title: 'History & Actions',
      shortcuts: [
        { key: 'Ctrl + Z / Cmd + Z', desc: 'Undo' },
        { key: 'Ctrl + Y / Cmd + Shift + Z', desc: 'Redo' },
        { key: 'Ctrl + C', desc: 'Copy Fusion Node Code' },
      ],
    },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-black/70 backdrop-blur-2xl border border-white/15 rounded-2xl shadow-2xl max-w-xl w-full flex flex-col overflow-hidden text-slate-100 animate-in fade-in zoom-in-95 duration-150 shadow-black/80">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 bg-white/[0.04]">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center backdrop-blur-sm shadow-inner">
              <Keyboard className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-bold text-sm text-zinc-100">Keyboard Shortcuts</h2>
              <p className="text-xs text-zinc-400">Industry standard VFX and NLE editing hotkeys</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-zinc-400 hover:text-zinc-100 hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 flex-1 max-h-[60vh] overflow-y-auto space-y-4 text-xs">
          {shortcutGroups.map((group, idx) => (
            <div key={idx} className="space-y-2">
              <h3 className="font-semibold text-zinc-400 text-[11px] uppercase tracking-wider">
                {group.title}
              </h3>
              <div className="grid grid-cols-1 gap-1 bg-white/5 p-2.5 rounded-xl border border-white/10 backdrop-blur-md shadow-inner">
                {group.shortcuts.map((s, sIdx) => (
                  <div key={sIdx} className="flex items-center justify-between py-1.5 px-2 rounded-lg hover:bg-white/5 transition-colors">
                    <span className="text-zinc-300">{s.desc}</span>
                    <kbd className="bg-black/50 border border-white/15 px-2 py-0.5 rounded-md font-mono text-[11px] text-amber-300 shadow-sm backdrop-blur-sm">
                      {s.key}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="flex justify-end px-5 py-3.5 border-t border-white/10 bg-white/[0.04]">
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-white/5 hover:bg-white/10 text-zinc-200 rounded-lg font-medium text-xs transition-colors cursor-pointer border border-white/10"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
