import React, { useState } from 'react';
import {
  X,
  Download,
  Copy,
  CheckCircle2,
  FileArchive,
  Film,
  FileCode,
  Image,
  Layers,
  Sparkles,
  HelpCircle
} from 'lucide-react';
import { VideoMetadata, RotoLayer, ExportSettings } from '../types';
import { generateFusionSettingCode, exportPNGSequenceZip } from '../utils/davinciExport';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  videoMeta: VideoMetadata | null;
  layers: RotoLayer[];
  totalFrames: number;
  currentFrame: number;
  renderFrameForExport: (frame: number, matteType: 'whiteOnBlack' | 'cutoutTransparent' | 'blackOnWhite') => Promise<Blob | null>;
  onOpenGuide: () => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  onClose,
  videoMeta,
  layers,
  totalFrames,
  currentFrame,
  renderFrameForExport,
  onOpenGuide,
}) => {
  const [activeTab, setActiveTab] = useState<'png-zip' | 'fusion' | 'video' | 'single'>('png-zip');
  const [matteType, setMatteType] = useState<'whiteOnBlack' | 'cutoutTransparent' | 'blackOnWhite'>('whiteOnBlack');
  const [exportRange, setExportRange] = useState<'all' | 'current'>('all');
  const [isExporting, setIsExporting] = useState(false);
  const [progressStatus, setProgressStatus] = useState('');
  const [progressPercent, setProgressPercent] = useState(0);
  const [copiedFusion, setCopiedFusion] = useState(false);

  if (!isOpen) return null;

  const fusionCode = videoMeta 
    ? generateFusionSettingCode(layers, videoMeta, totalFrames)
    : '';

  const handleCopyFusion = () => {
    navigator.clipboard.writeText(fusionCode);
    setCopiedFusion(true);
    setTimeout(() => setCopiedFusion(false), 2500);
  };

  const handleExportZip = async () => {
    try {
      setIsExporting(true);
      setProgressPercent(0);
      setProgressStatus('Initializing DaVinci Resolve Matte Sequence...');

      const start = exportRange === 'current' ? currentFrame : 0;
      const end = exportRange === 'current' ? currentFrame : totalFrames - 1;

      const zipBlob = await exportPNGSequenceZip(
        (f) => renderFrameForExport(f, matteType),
        totalFrames,
        start,
        end,
        (current, total, status) => {
          setProgressStatus(status);
          setProgressPercent(Math.round((current / total) * 100));
        }
      );

      // Trigger automatic browser download
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ResolveMask_MatteSequence_${Date.now()}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      setProgressStatus('Download Complete!');
    } catch (err: any) {
      console.error('Export error:', err);
      setProgressStatus('Export failed: ' + err.message);
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportSinglePNG = async () => {
    const blob = await renderFrameForExport(currentFrame, matteType);
    if (!blob) return;

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ResolveMask_Frame_${String(currentFrame).padStart(5, '0')}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-black/70 backdrop-blur-2xl border border-white/15 rounded-2xl shadow-2xl max-w-2xl w-full flex flex-col overflow-hidden text-slate-100 animate-in fade-in zoom-in-95 duration-150 shadow-black/80">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 bg-white/[0.04]">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400 backdrop-blur-sm shadow-inner">
              <Download className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-bold text-sm text-zinc-100">Export for DaVinci Resolve</h2>
              <p className="text-xs text-zinc-400">Production-ready matte assets compatible with DaVinci Resolve Free & Studio</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-zinc-400 hover:text-zinc-100 hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-white/10 bg-white/[0.02] px-4 pt-2">
          <button
            onClick={() => setActiveTab('png-zip')}
            className={`flex items-center space-x-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-all cursor-pointer ${
              activeTab === 'png-zip'
                ? 'border-amber-400 text-amber-300 bg-white/5 rounded-t-lg'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <FileArchive className="w-4 h-4" />
            <span>PNG Matte Sequence (.ZIP)</span>
          </button>

          <button
            onClick={() => setActiveTab('fusion')}
            className={`flex items-center space-x-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-all cursor-pointer ${
              activeTab === 'fusion'
                ? 'border-amber-400 text-amber-300 bg-white/5 rounded-t-lg'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <FileCode className="w-4 h-4" />
            <span>Fusion Node (.setting)</span>
          </button>

          <button
            onClick={() => setActiveTab('single')}
            className={`flex items-center space-x-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-all cursor-pointer ${
              activeTab === 'single'
                ? 'border-amber-400 text-amber-300 bg-white/5 rounded-t-lg'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Image className="w-4 h-4" />
            <span>Single Frame PNG</span>
          </button>
        </div>

        {/* Tab Contents */}
        <div className="p-5 flex-1 max-h-[65vh] overflow-y-auto space-y-4">
          {/* Tab 1: PNG Sequence ZIP */}
          {activeTab === 'png-zip' && (
            <div className="space-y-4">
              <div className="bg-amber-500/10 border border-amber-500/30 p-3.5 rounded-xl flex items-start space-x-2.5 text-xs text-amber-200 backdrop-blur-md shadow-inner">
                <Sparkles className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  <strong>Recommended for DaVinci Resolve:</strong> This generates a zero-padded image sequence (e.g. <code className="font-mono bg-black/60 border border-amber-400/30 px-1 py-0.5 rounded text-amber-300">ResolveMask_Matte_00000.png</code>). DaVinci Resolve's Media Pool reads this automatically as a single unified matte video clip!
                </p>
              </div>

              {/* Matte Type Selector */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">Matte Color Type</label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    onClick={() => setMatteType('whiteOnBlack')}
                    className={`p-2.5 rounded-xl border text-left text-xs transition-all cursor-pointer backdrop-blur-md ${
                      matteType === 'whiteOnBlack'
                        ? 'bg-white/15 border-amber-400 text-amber-300 font-semibold shadow-lg shadow-amber-950/30'
                        : 'bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10'
                    }`}
                  >
                    <div className="font-medium text-zinc-100 mb-0.5">White on Black</div>
                    <div className="text-[10px] text-zinc-400">Standard Alpha Channel Matte</div>
                  </button>

                  <button
                    onClick={() => setMatteType('cutoutTransparent')}
                    className={`p-2.5 rounded-xl border text-left text-xs transition-all cursor-pointer backdrop-blur-md ${
                      matteType === 'cutoutTransparent'
                        ? 'bg-white/15 border-amber-400 text-amber-300 font-semibold shadow-lg shadow-amber-950/30'
                        : 'bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10'
                    }`}
                  >
                    <div className="font-medium text-zinc-100 mb-0.5">Transparent Cutout</div>
                    <div className="text-[10px] text-zinc-400">RGBA isolated subject</div>
                  </button>

                  <button
                    onClick={() => setMatteType('blackOnWhite')}
                    className={`p-2.5 rounded-xl border text-left text-xs transition-all cursor-pointer backdrop-blur-md ${
                      matteType === 'blackOnWhite'
                        ? 'bg-white/15 border-amber-400 text-amber-300 font-semibold shadow-lg shadow-amber-950/30'
                        : 'bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10'
                    }`}
                  >
                    <div className="font-medium text-zinc-100 mb-0.5">Inverted Matte</div>
                    <div className="text-[10px] text-zinc-400">Black on white hole</div>
                  </button>
                </div>
              </div>

              {/* Frame Range Selector */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">Export Range</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => setExportRange('all')}
                    className={`p-2.5 rounded-xl border text-xs font-medium transition-all cursor-pointer backdrop-blur-md ${
                      exportRange === 'all'
                        ? 'bg-white/15 border-amber-400 text-amber-300 font-semibold shadow-lg'
                        : 'bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10'
                    }`}
                  >
                    All Frames (0 to {Math.max(0, (totalFrames || 1) - 1)} • {totalFrames || 1} frames)
                  </button>
                  <button
                    onClick={() => setExportRange('current')}
                    className={`p-2.5 rounded-xl border text-xs font-medium transition-all cursor-pointer backdrop-blur-md ${
                      exportRange === 'current'
                        ? 'bg-white/15 border-amber-400 text-amber-300 font-semibold shadow-lg'
                        : 'bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10'
                    }`}
                  >
                    Current Frame Only (Frame {currentFrame || 0})
                  </button>
                </div>
              </div>

              {/* Progress Bar if Exporting */}
              {isExporting && (
                <div className="space-y-2 bg-white/5 p-3.5 rounded-xl border border-white/10 backdrop-blur-md">
                  <div className="flex justify-between text-xs font-mono">
                    <span className="text-zinc-200">{progressStatus}</span>
                    <span className="text-amber-400 font-bold">{Math.round(isNaN(progressPercent) ? 0 : progressPercent)}%</span>
                  </div>
                  <div className="w-full h-2 bg-black/60 rounded-full overflow-hidden border border-white/10">
                    <div
                      className="h-full bg-gradient-to-r from-amber-500 to-rose-500 transition-all duration-150"
                      style={{ width: `${Math.max(0, Math.min(100, isNaN(progressPercent) ? 0 : progressPercent))}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Tab 2: DaVinci Resolve Fusion Node */}
          {activeTab === 'fusion' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs text-zinc-400">
                  Copy this node snippet and press <kbd className="font-mono bg-white/10 px-1 py-0.5 rounded text-zinc-200 border border-white/15">Ctrl+V</kbd> inside the DaVinci Resolve Fusion page to paste the animated spline mask!
                </p>
                <button
                  onClick={handleCopyFusion}
                  className="flex items-center space-x-1.5 px-3 py-1.5 bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 text-zinc-950 rounded-lg font-semibold text-xs transition-all cursor-pointer shadow-lg shadow-amber-500/20 border border-amber-300/40"
                >
                  {copiedFusion ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-zinc-950" />
                      <span>Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 text-zinc-950" />
                      <span>Copy Node Code</span>
                    </>
                  )}
                </button>
              </div>

              <textarea
                readOnly
                value={fusionCode}
                rows={10}
                className="w-full bg-black/60 border border-white/15 rounded-xl p-3 font-mono text-[11px] text-emerald-400 outline-none select-all backdrop-blur-md"
              />
            </div>
          )}

          {/* Tab 3: Single Frame PNG */}
          {activeTab === 'single' && (
            <div className="space-y-3 text-center py-4">
              <Image className="w-12 h-12 text-amber-400 mx-auto opacity-80" />
              <div className="font-medium text-sm text-zinc-200">Download High-Res Single Frame (Frame {currentFrame})</div>
              <p className="text-xs text-zinc-400 max-w-sm mx-auto">
                Exports the current frame's isolated mask at full video resolution ({videoMeta?.width || 1920}×{videoMeta?.height || 1080}).
              </p>
              <button
                onClick={handleExportSinglePNG}
                className="px-5 py-2.5 bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 text-zinc-950 rounded-xl font-semibold text-xs transition-all cursor-pointer shadow-lg shadow-amber-500/20 inline-flex items-center space-x-2 border border-amber-300/40"
              >
                <Download className="w-4 h-4" />
                <span>Download Frame {currentFrame} PNG</span>
              </button>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between px-5 py-3.5 border-t border-white/10 bg-white/[0.04]">
          <button
            onClick={onOpenGuide}
            className="text-xs text-zinc-400 hover:text-amber-300 flex items-center space-x-1.5 transition-colors cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>How to use in DaVinci Resolve Free</span>
          </button>

          <div className="flex items-center space-x-2">
            <button
              onClick={onClose}
              className="px-3.5 py-1.5 bg-white/5 hover:bg-white/10 text-zinc-300 rounded-lg text-xs transition-colors cursor-pointer border border-white/10"
            >
              Close
            </button>
            {activeTab === 'png-zip' && (
              <button
                onClick={handleExportZip}
                disabled={isExporting}
                className="px-4 py-1.5 bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 disabled:opacity-50 text-zinc-950 rounded-lg font-semibold text-xs transition-all cursor-pointer flex items-center space-x-1.5 shadow-lg shadow-amber-500/20 border border-amber-300/40"
              >
                <Download className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>{isExporting ? 'Packaging ZIP...' : 'Download ZIP Sequence'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
