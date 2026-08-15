import React, { useRef } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  ChevronLeft,
  ChevronRight,
  Repeat,
  Diamond,
  FastForward,
  Rewind,
  Eye,
  Sliders,
  Sparkles
} from 'lucide-react';
import { RotoLayer } from '../types';

interface TimelineProps {
  currentFrame: number;
  totalFrames: number;
  fps: number;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onSeekFrame: (frame: number) => void;
  onStepFrame: (delta: number) => void;
  onAddKeyframe: () => void;
  onDeleteKeyframe: () => void;
  onJumpKeyframe: (direction: 'prev' | 'next') => void;
  isCurrentFrameKeyframe: boolean;
  layers: RotoLayer[];
  activeLayerId: string;
  isTracking: boolean;
  trackingProgress: number; // 0 to 100
  onAutoTrack: (direction: 'forward' | 'backward') => void;
  loop: boolean;
  onToggleLoop: () => void;
}

export const Timeline: React.FC<TimelineProps> = ({
  currentFrame,
  totalFrames,
  fps,
  isPlaying,
  onTogglePlay,
  onSeekFrame,
  onStepFrame,
  onAddKeyframe,
  onDeleteKeyframe,
  onJumpKeyframe,
  isCurrentFrameKeyframe,
  layers,
  activeLayerId,
  isTracking,
  trackingProgress,
  onAutoTrack,
  loop,
  onToggleLoop,
}) => {
  const rulerRef = useRef<HTMLDivElement>(null);
  const activeLayer = layers.find((l) => l.id === activeLayerId) || layers[0];

  const safeTotalFrames = Math.max(1, isNaN(totalFrames) ? 1 : totalFrames);
  const maxFrameIndex = Math.max(0, safeTotalFrames - 1);
  const safeCurrentFrame = Math.max(0, Math.min(maxFrameIndex, isNaN(currentFrame) ? 0 : currentFrame));
  const safeFps = Math.max(1, isNaN(fps) ? 30 : fps);
  const safeProgress = Math.max(0, Math.min(100, isNaN(trackingProgress) ? 0 : trackingProgress));

  // Convert frame number to timecode string (HH:MM:SS:FF)
  const formatTimecode = (frame: number, frameRate: number) => {
    const validFrame = Math.max(0, isNaN(frame) ? 0 : Math.floor(frame));
    const validFps = Math.max(1, isNaN(frameRate) ? 30 : Math.round(frameRate));
    const totalSeconds = Math.floor(validFrame / validFps);
    const ff = String(validFrame % validFps).padStart(2, '0');
    const ss = String(totalSeconds % 60).padStart(2, '0');
    const mm = String(Math.floor((totalSeconds / 60) % 60)).padStart(2, '0');
    const hh = String(Math.floor(totalSeconds / 3600)).padStart(2, '0');
    return `${hh}:${mm}:${ss}:${ff}`;
  };

  const handleRulerClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!rulerRef.current || maxFrameIndex <= 0) return;
    const rect = rulerRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const ratio = Math.max(0, Math.min(1, clickX / rect.width));
    const targetFrame = Math.round(ratio * maxFrameIndex);
    onSeekFrame(targetFrame);
  };

  const keyframeList = activeLayer 
    ? Object.keys(activeLayer.keyframes).map(Number).sort((a, b) => a - b)
    : [];

  return (
    <div className="h-28 bg-black/40 backdrop-blur-xl border-t border-white/10 flex flex-col justify-between px-3 py-1.5 select-none z-20 shadow-2xl">
      {/* Top Playback Transport & Tracking Control Bar */}
      <div className="flex items-center justify-between pb-1.5 border-b border-white/10">
        {/* Left: Timecode & Frame Indicator */}
        <div className="flex items-center space-x-3">
          <div className="bg-white/5 backdrop-blur-md border border-white/10 px-2.5 py-1 rounded-lg font-mono text-xs text-amber-400 font-bold tracking-wider shadow-inner">
            {formatTimecode(safeCurrentFrame, safeFps)}
          </div>
          <div className="text-xs text-zinc-400 font-mono">
            Frame: <span className="text-white font-semibold">{safeCurrentFrame}</span> / {maxFrameIndex}
          </div>
        </div>

        {/* Center: Playback Transport Buttons */}
        <div className="flex items-center space-x-1.5">
          {/* Jump to Start */}
          <button
            id="btn-timeline-first-frame"
            onClick={() => onSeekFrame(0)}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            title="First Frame (Home)"
          >
            <SkipBack className="w-3.5 h-3.5" />
          </button>

          {/* Jump Prev Keyframe */}
          <button
            id="btn-timeline-prev-keyframe"
            onClick={() => onJumpKeyframe('prev')}
            className="p-1.5 rounded-lg text-amber-400 hover:text-amber-300 hover:bg-white/10 transition-colors cursor-pointer"
            title="Jump to Previous Keyframe ([)"
          >
            <Rewind className="w-3.5 h-3.5" />
          </button>

          {/* Step 1 Frame Back */}
          <button
            id="btn-timeline-step-back"
            onClick={() => onStepFrame(-1)}
            className="p-1.5 rounded-lg text-zinc-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            title="Step 1 Frame Backward (Left Arrow / J)"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          {/* Play / Pause Primary Button */}
          <button
            id="btn-timeline-play-pause"
            onClick={onTogglePlay}
            className="w-8 h-8 rounded-full bg-gradient-to-tr from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 text-zinc-950 flex items-center justify-center shadow-lg shadow-amber-500/30 border border-amber-300/50 transition-all cursor-pointer scale-105"
            title="Play / Pause (Space / K)"
          >
            {isPlaying ? (
              <Pause className="w-4 h-4 fill-zinc-950" />
            ) : (
              <Play className="w-4 h-4 fill-zinc-950 ml-0.5" />
            )}
          </button>

          {/* Step 1 Frame Forward */}
          <button
            id="btn-timeline-step-forward"
            onClick={() => onStepFrame(1)}
            className="p-1.5 rounded-lg text-zinc-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            title="Step 1 Frame Forward (Right Arrow / L)"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          {/* Jump Next Keyframe */}
          <button
            id="btn-timeline-next-keyframe"
            onClick={() => onJumpKeyframe('next')}
            className="p-1.5 rounded-lg text-amber-400 hover:text-amber-300 hover:bg-white/10 transition-colors cursor-pointer"
            title="Jump to Next Keyframe (])"
          >
            <FastForward className="w-3.5 h-3.5" />
          </button>

          {/* Jump to End */}
          <button
            id="btn-timeline-last-frame"
            onClick={() => onSeekFrame(maxFrameIndex)}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            title="Last Frame (End)"
          >
            <SkipForward className="w-3.5 h-3.5" />
          </button>

          {/* Loop Toggle */}
          <button
            id="btn-timeline-loop"
            onClick={onToggleLoop}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ml-1 ${
              loop ? 'text-amber-400 bg-amber-500/15 border border-amber-500/30' : 'text-zinc-500 hover:text-zinc-300 hover:bg-white/5'
            }`}
            title="Loop Playback"
          >
            <Repeat className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Right: Keyframe Tools & Optical Auto-Track Controls */}
        <div className="flex items-center space-x-2">
          {/* Keyframe Add / Remove Button */}
          <button
            id="btn-toggle-keyframe"
            onClick={isCurrentFrameKeyframe ? onDeleteKeyframe : onAddKeyframe}
            className={`flex items-center space-x-1.5 px-2.5 py-1 text-xs rounded-lg border transition-colors cursor-pointer backdrop-blur-sm ${
              isCurrentFrameKeyframe
                ? 'bg-amber-500/20 text-amber-300 border-amber-500/40 hover:bg-amber-500/30'
                : 'bg-white/5 text-zinc-300 border-white/10 hover:bg-white/10'
            }`}
            title={isCurrentFrameKeyframe ? 'Delete Keyframe at Current Frame' : 'Set Keyframe at Current Frame'}
          >
            <Diamond className={`w-3.5 h-3.5 ${isCurrentFrameKeyframe ? 'fill-amber-400 text-amber-400' : 'text-zinc-400'}`} />
            <span>{isCurrentFrameKeyframe ? 'Keyed' : '+ Keyframe'}</span>
          </button>

          {/* Optical Flow Auto-Track Backward */}
          <button
            id="btn-auto-track-backward"
            onClick={() => onAutoTrack('backward')}
            disabled={isTracking || safeCurrentFrame === 0}
            className="flex items-center space-x-1 px-2.5 py-1 text-xs bg-white/5 hover:bg-white/10 text-zinc-300 disabled:opacity-40 rounded-lg border border-white/10 backdrop-blur-md transition-colors cursor-pointer"
            title="Auto-Track Spline Motion Backward"
          >
            <span>◀◀ Track Back</span>
          </button>

          {/* Optical Flow Auto-Track Forward (DaVinci Magic Mask style) */}
          <button
            id="btn-auto-track-forward"
            onClick={() => onAutoTrack('forward')}
            disabled={isTracking || safeCurrentFrame >= maxFrameIndex}
            className="flex items-center space-x-1 px-3 py-1 text-xs font-medium bg-gradient-to-r from-emerald-600/90 to-teal-600/90 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-40 text-white rounded-lg border border-emerald-400/30 backdrop-blur-md shadow-lg shadow-emerald-950/40 transition-all cursor-pointer"
            title="Auto-Track Spline Motion Forward to End of Clip"
          >
            <Sparkles className="w-3.5 h-3.5 text-emerald-200" />
            <span>{isTracking ? `Tracking (${Math.round(safeProgress)}%)...` : 'Track Forward ▶▶'}</span>
          </button>
        </div>
      </div>

      {/* Bottom Timeline Ruler & Keyframe Track */}
      <div 
        ref={rulerRef}
        onClick={handleRulerClick}
        className="h-14 bg-black/50 backdrop-blur-xl rounded-xl border border-white/10 relative cursor-pointer overflow-hidden my-1 flex flex-col justify-between shadow-inner"
      >
        {/* Frame Tick Marks */}
        <div className="h-5 bg-white/[0.03] border-b border-white/10 flex items-center px-1">
          {safeTotalFrames > 1 ? (
            Array.from({ length: Math.min(25, safeTotalFrames) }).map((_, i) => {
              const divisor = Math.min(24, maxFrameIndex);
              const frameNum = divisor > 0 ? Math.round((i / divisor) * maxFrameIndex) : 0;
              const leftPercent = maxFrameIndex > 0 ? (frameNum / maxFrameIndex) * 100 : 0;
              return (
                <div
                  key={i}
                  className="absolute text-[9px] text-zinc-400 font-mono -translate-x-1/2 select-none"
                  style={{ left: `${leftPercent}%` }}
                >
                  {frameNum}
                </div>
              );
            })
          ) : (
            <div
              className="absolute text-[9px] text-zinc-400 font-mono select-none"
              style={{ left: '0%' }}
            >
              0
            </div>
          )}
        </div>

        {/* Keyframe Markers Strip */}
        <div className="h-8 relative flex items-center px-1">
          {/* Render diamonds for all keyframes in active layer */}
          {keyframeList.map((f) => {
            const leftPercent = maxFrameIndex > 0 ? (f / maxFrameIndex) * 100 : 0;
            const isCurrent = f === safeCurrentFrame;
            return (
              <div
                key={f}
                onClick={(e) => {
                  e.stopPropagation();
                  onSeekFrame(f);
                }}
                className={`absolute -translate-x-1/2 w-3.5 h-3.5 transform rotate-45 transition-transform hover:scale-125 z-10 ${
                  isCurrent 
                    ? 'bg-amber-400 border border-zinc-950 shadow-lg shadow-amber-500/60 scale-110' 
                    : 'bg-emerald-400/80 border border-zinc-900 shadow-sm'
                }`}
                style={{ left: `${leftPercent}%` }}
                title={`Keyframe at frame ${f}`}
              />
            );
          })}

          {/* Active Playhead Needle */}
          <div
            className="absolute top-0 bottom-0 w-[2px] bg-rose-500 pointer-events-none z-20 shadow-[0_0_8px_rgba(244,63,94,0.8)]"
            style={{
              left: `${maxFrameIndex > 0 ? (safeCurrentFrame / maxFrameIndex) * 100 : 0}%`,
            }}
          >
            {/* Playhead Top Cap */}
            <div className="w-3.5 h-3.5 bg-rose-500 rounded-b -translate-x-[6px] -translate-y-1 shadow-lg" />
          </div>
        </div>
      </div>
    </div>
  );
};
