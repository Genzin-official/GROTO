import React from 'react';
import { 
  Film, 
  Download, 
  Sparkles, 
  HelpCircle, 
  Keyboard, 
  Copy, 
  FolderOpen, 
  Layers, 
  Sliders, 
  Play, 
  SquareAsterisk,
  CheckCircle2
} from 'lucide-react';
import { VideoMetadata, SampleVideo } from '../types';
import { SAMPLE_VIDEOS } from '../data/sampleVideos';

interface HeaderProps {
  videoMeta: VideoMetadata | null;
  onSelectSampleVideo: (sample: SampleVideo) => void;
  onFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onOpenExport: () => void;
  onOpenGuide: () => void;
  onOpenShortcuts: () => void;
  onQuickCopyFusion: () => void;
  copiedFusion: boolean;
  onTriggerAISegment: () => void;
  isAIProcessing: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  videoMeta,
  onSelectSampleVideo,
  onFileUpload,
  onOpenExport,
  onOpenGuide,
  onOpenShortcuts,
  onQuickCopyFusion,
  copiedFusion,
  onTriggerAISegment,
  isAIProcessing,
}) => {
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  return (
    <header className="h-14 bg-black/40 backdrop-blur-xl border-b border-white/10 px-4 flex items-center justify-between select-none z-30 shadow-lg">
      {/* Brand Logo & Name */}
      <div className="flex items-center space-x-3">
        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-500 via-rose-600 to-violet-600 flex items-center justify-center shadow-lg shadow-rose-950/40 border border-white/20">
          <Layers className="w-4 h-4 text-white" />
        </div>
        <div>
          <div className="flex items-center space-x-2">
            <span className="font-bold text-sm tracking-tight text-white flex items-center">
              ResolveMask <span className="ml-1.5 px-1.5 py-0.5 text-[10px] font-semibold uppercase bg-amber-500/15 text-amber-300 border border-amber-500/30 rounded backdrop-blur-sm">Studio</span>
            </span>
            <span className="text-[11px] text-zinc-400 hidden sm:inline">
              Magic Mask & Rotoscope for DaVinci Resolve Free
            </span>
          </div>
        </div>
      </div>

      {/* Video Source Controls & Clip Info */}
      <div className="flex items-center space-x-2">
        {/* Sample Video Selector */}
        <div className="relative group">
          <button 
            id="btn-sample-videos"
            className="flex items-center space-x-1.5 px-2.5 py-1.5 text-xs font-medium bg-white/5 hover:bg-white/10 text-zinc-200 rounded-lg border border-white/10 backdrop-blur-md transition-colors"
          >
            <Film className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden md:inline">Sample Clips</span>
            <span className="text-[10px] text-zinc-400">▼</span>
          </button>

          <div className="absolute left-0 mt-1.5 w-64 bg-black/85 backdrop-blur-2xl border border-white/15 rounded-xl shadow-2xl py-1.5 hidden group-hover:block group-focus-within:block z-50">
            <div className="px-3 py-1 text-[11px] font-semibold text-zinc-400 uppercase tracking-wider">
              Quick Test Footage
            </div>
            {SAMPLE_VIDEOS.map((sample) => (
              <button
                key={sample.id}
                onClick={() => onSelectSampleVideo(sample)}
                className="w-full text-left px-3 py-2 hover:bg-white/10 flex items-center space-x-2.5 text-xs text-zinc-200 transition-colors"
              >
                <img 
                  src={sample.thumbnail} 
                  alt={sample.title} 
                  className="w-10 h-6 object-cover rounded-md bg-black/60 border border-white/10"
                  referrerPolicy="no-referrer"
                />
                <div className="overflow-hidden">
                  <div className="font-medium truncate">{sample.title}</div>
                  <div className="text-[10px] text-zinc-400">{sample.category} • {sample.duration}</div>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Upload Custom Video */}
        <input 
          type="file" 
          ref={fileInputRef} 
          onChange={onFileUpload} 
          accept="video/mp4,video/webm,video/quicktime,video/x-matroska" 
          className="hidden" 
        />
        <button
          id="btn-upload-video"
          onClick={() => fileInputRef.current?.click()}
          className="flex items-center space-x-1.5 px-2.5 py-1.5 text-xs font-medium bg-white/5 hover:bg-white/10 text-zinc-200 rounded-lg border border-white/10 backdrop-blur-md transition-colors"
          title="Upload MP4, MOV, or WebM video from your computer"
        >
          <FolderOpen className="w-3.5 h-3.5 text-sky-400" />
          <span className="hidden sm:inline">Open Video</span>
        </button>

        {/* Video Metadata Badges */}
        {videoMeta && (
          <div className="hidden lg:flex items-center space-x-2 px-2.5 py-1 bg-white/5 backdrop-blur-md rounded-lg border border-white/10 text-[11px] text-zinc-400">
            <span className="text-zinc-200 font-mono">{videoMeta.width}×{videoMeta.height}</span>
            <span className="text-zinc-600">|</span>
            <span className="text-amber-400 font-mono">{videoMeta.fps} FPS</span>
            <span className="text-zinc-600">|</span>
            <span className="text-zinc-300 font-mono">{videoMeta.totalFrames} frames</span>
          </div>
        )}
      </div>

      {/* Action Buttons: AI Magic, DaVinci Copy, Export, Help */}
      <div className="flex items-center space-x-2">
        {/* AI Magic Contour Assistant */}
        <button
          id="btn-ai-magic-contour"
          onClick={onTriggerAISegment}
          disabled={isAIProcessing}
          className="flex items-center space-x-1.5 px-3 py-1.5 text-xs font-medium bg-gradient-to-r from-violet-600/90 to-indigo-600/90 hover:from-violet-500 hover:to-indigo-500 disabled:opacity-50 text-white rounded-lg border border-violet-400/30 backdrop-blur-md shadow-lg shadow-violet-950/40 transition-all cursor-pointer"
          title="AI Magic Mask - Automatically extract object boundary polygon"
        >
          <Sparkles className={`w-3.5 h-3.5 ${isAIProcessing ? 'animate-spin' : 'text-amber-300'}`} />
          <span className="hidden md:inline">{isAIProcessing ? 'Analyzing Frame...' : 'AI Magic Mask'}</span>
        </button>

        {/* Quick Copy Fusion Node */}
        <button
          id="btn-copy-fusion-code"
          onClick={onQuickCopyFusion}
          className="flex items-center space-x-1.5 px-2.5 py-1.5 text-xs font-medium bg-white/5 hover:bg-white/10 text-zinc-200 rounded-lg border border-white/10 backdrop-blur-md transition-colors"
          title="Copy DaVinci Resolve Fusion Polygon Node code (Paste directly into Fusion Node Graph)"
        >
          {copiedFusion ? (
            <>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-emerald-300 text-xs">Copied Fusion!</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5 text-zinc-400" />
              <span className="hidden md:inline">Copy Fusion Node</span>
            </>
          )}
        </button>

        {/* DaVinci Resolve Export Hub Modal Button */}
        <button
          id="btn-open-export"
          onClick={onOpenExport}
          className="flex items-center space-x-1.5 px-3.5 py-1.5 text-xs font-semibold bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 text-zinc-950 rounded-lg border border-amber-300/40 shadow-lg shadow-amber-950/30 transition-all cursor-pointer"
          title="Export PNG Alpha Matte Sequence or Video for DaVinci Resolve"
        >
          <Download className="w-3.5 h-3.5 text-zinc-950 stroke-[2.5]" />
          <span>Export Matte</span>
        </button>

        {/* Shortcuts & DaVinci Guide */}
        <button
          id="btn-open-shortcuts"
          onClick={onOpenShortcuts}
          className="p-1.5 text-zinc-400 hover:text-zinc-200 hover:bg-white/10 rounded-lg transition-colors"
          title="Keyboard Shortcuts"
        >
          <Keyboard className="w-4 h-4" />
        </button>

        <button
          id="btn-open-davinci-guide"
          onClick={onOpenGuide}
          className="p-1.5 text-zinc-400 hover:text-amber-400 hover:bg-white/10 rounded-lg transition-colors"
          title="DaVinci Resolve Free Tutorial & Workflow Guide"
        >
          <HelpCircle className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};
