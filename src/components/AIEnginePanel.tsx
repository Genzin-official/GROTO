import React, { useState } from 'react';
import {
  Sparkles,
  Wand2,
  PlusCircle,
  MinusCircle,
  Play,
  RotateCcw,
  Zap,
  CheckCircle,
  AlertCircle
} from 'lucide-react';
import { StrokeMarker } from '../types';

interface AIEnginePanelProps {
  promptText: string;
  onChangePromptText: (text: string) => void;
  onTriggerAISegment: () => void;
  isAIProcessing: boolean;
  magicStrokeMode: 'foreground' | 'background';
  onChangeMagicStrokeMode: (mode: 'foreground' | 'background') => void;
  strokeMarkers: StrokeMarker[];
  onGenerateContourFromStrokes: () => void;
  onClearStrokes: () => void;
  onAutoTrackForward: () => void;
  isTracking: boolean;
  trackingProgress: number;
}

export const AIEnginePanel: React.FC<AIEnginePanelProps> = ({
  promptText,
  onChangePromptText,
  onTriggerAISegment,
  isAIProcessing,
  magicStrokeMode,
  onChangeMagicStrokeMode,
  strokeMarkers,
  onGenerateContourFromStrokes,
  onClearStrokes,
  onAutoTrackForward,
  isTracking,
  trackingProgress,
}) => {
  const fgCount = strokeMarkers.filter((m) => m.type === 'foreground').length;
  const bgCount = strokeMarkers.filter((m) => m.type === 'background').length;

  return (
    <div className="flex flex-col space-y-4 p-3 text-xs text-zinc-300">
      {/* 1. Server-Side AI Magic Mask Object Detector */}
      <div className="bg-violet-950/25 backdrop-blur-xl p-3.5 rounded-xl border border-violet-500/30 space-y-2.5 shadow-xl">
        <div className="flex items-center space-x-2">
          <div className="p-1.5 rounded-lg bg-violet-600/30 text-violet-300 border border-violet-400/20 backdrop-blur-sm">
            <Sparkles className="w-4 h-4 text-violet-300" />
          </div>
          <div>
            <div className="font-semibold text-white flex items-center space-x-1.5">
              <span>AI Magic Mask</span>
              <span className="text-[9px] bg-violet-500/20 text-violet-300 px-1.5 py-0.5 rounded-md border border-violet-500/30 backdrop-blur-sm">Gemini 3.7</span>
            </div>
            <div className="text-[10px] text-zinc-400">Automatic subject boundary extraction</div>
          </div>
        </div>

        {/* Prompt Input */}
        <div className="space-y-1">
          <label className="text-[10px] text-zinc-400 uppercase tracking-wider font-medium">Target Subject Prompt</label>
          <input
            type="text"
            value={promptText}
            onChange={(e) => onChangePromptText(e.target.value)}
            placeholder="e.g. Person, dancer, athlete, car..."
            className="w-full bg-black/40 border border-white/15 focus:border-violet-400 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none placeholder:text-zinc-500 backdrop-blur-md transition-colors"
          />
        </div>

        {/* Generate Button */}
        <button
          id="btn-trigger-ai-segment"
          onClick={onTriggerAISegment}
          disabled={isAIProcessing}
          className="w-full py-2 px-3 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 disabled:opacity-50 text-white rounded-lg font-medium shadow-lg shadow-violet-950/40 border border-violet-400/30 flex items-center justify-center space-x-2 transition-all cursor-pointer backdrop-blur-md"
        >
          <Sparkles className={`w-3.5 h-3.5 ${isAIProcessing ? 'animate-spin' : 'text-amber-300'}`} />
          <span>{isAIProcessing ? 'Analyzing Silhouette...' : 'Extract Subject Contour'}</span>
        </button>
      </div>

      {/* 2. Interactive Stroke Markers (Foreground / Background Magic Strokes) */}
      <div className="bg-white/5 backdrop-blur-xl p-3.5 rounded-xl border border-white/10 space-y-2.5 shadow-xl">
        <div className="flex items-center justify-between">
          <div className="font-semibold text-zinc-100 flex items-center space-x-1.5">
            <Wand2 className="w-3.5 h-3.5 text-amber-400" />
            <span>Interactive Magic Strokes</span>
          </div>
          <span className="text-[10px] text-zinc-400 font-mono bg-white/5 px-2 py-0.5 rounded-md border border-white/10">{fgCount + bgCount} points</span>
        </div>

        <p className="text-[11px] text-zinc-400 leading-relaxed">
          Place <strong className="text-emerald-400 font-medium">+ Foreground</strong> points inside your subject and <strong className="text-rose-400 font-medium">− Background</strong> points outside to automatically snap the boundary.
        </p>

        {/* Mode Selector Buttons */}
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => onChangeMagicStrokeMode('foreground')}
            className={`py-1.5 px-2 rounded-lg flex items-center justify-center space-x-1.5 font-medium transition-all cursor-pointer border backdrop-blur-sm ${
              magicStrokeMode === 'foreground'
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50 shadow-inner'
                : 'bg-white/5 text-zinc-400 border-white/10 hover:text-zinc-200'
            }`}
          >
            <PlusCircle className="w-3.5 h-3.5 text-emerald-400" />
            <span>+ Foreground ({fgCount})</span>
          </button>

          <button
            onClick={() => onChangeMagicStrokeMode('background')}
            className={`py-1.5 px-2 rounded-lg flex items-center justify-center space-x-1.5 font-medium transition-all cursor-pointer border backdrop-blur-sm ${
              magicStrokeMode === 'background'
                ? 'bg-rose-500/20 text-rose-300 border-rose-500/50 shadow-inner'
                : 'bg-white/5 text-zinc-400 border-white/10 hover:text-zinc-200'
            }`}
          >
            <MinusCircle className="w-3.5 h-3.5 text-rose-400" />
            <span>− Background ({bgCount})</span>
          </button>
        </div>

        {/* Generate Path from Strokes Action */}
        <div className="flex space-x-2 pt-1">
          <button
            id="btn-generate-from-strokes"
            onClick={onGenerateContourFromStrokes}
            disabled={fgCount === 0}
            className="flex-1 py-1.5 px-2.5 bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 disabled:opacity-40 text-zinc-950 rounded-lg font-semibold transition-all flex items-center justify-center space-x-1.5 cursor-pointer shadow-lg shadow-amber-500/20 border border-amber-300/40"
          >
            <Zap className="w-3.5 h-3.5 text-zinc-950 fill-zinc-950" />
            <span>Generate Mask</span>
          </button>

          <button
            onClick={onClearStrokes}
            disabled={fgCount + bgCount === 0}
            className="p-1.5 bg-white/5 hover:bg-white/10 disabled:opacity-40 text-zinc-400 hover:text-zinc-200 rounded-lg border border-white/10 transition-colors cursor-pointer"
            title="Clear stroke markers"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 3. Automatic Motion Tracker & Keyframe Propagation */}
      <div className="bg-white/5 backdrop-blur-xl p-3.5 rounded-xl border border-white/10 space-y-2 shadow-xl">
        <div className="font-semibold text-zinc-100 flex items-center space-x-1.5">
          <Play className="w-3.5 h-3.5 text-teal-400" />
          <span>Optical Motion Tracker</span>
        </div>
        <p className="text-[11px] text-zinc-400 leading-relaxed">
          Propagate your mask spline across consecutive frames using sub-pixel optical flow block matching.
        </p>

        <button
          onClick={onAutoTrackForward}
          disabled={isTracking}
          className="w-full py-2 px-3 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 disabled:opacity-50 text-white rounded-lg font-medium flex items-center justify-center space-x-2 transition-all cursor-pointer shadow-lg shadow-teal-950/40 border border-teal-400/30 backdrop-blur-md"
        >
          <Zap className="w-3.5 h-3.5 text-teal-200 fill-teal-200" />
          <span>{isTracking ? `Tracking Motion (${Math.round(isNaN(trackingProgress) ? 0 : trackingProgress)}%)...` : 'Track to End of Video'}</span>
        </button>
      </div>
    </div>
  );
};
