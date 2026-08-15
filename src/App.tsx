import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Header } from './components/Header';
import { Toolbar } from './components/Toolbar';
import { CanvasStage } from './components/CanvasStage';
import { Timeline } from './components/Timeline';
import { MatteRefinementPanel } from './components/MatteRefinementPanel';
import { AIEnginePanel } from './components/AIEnginePanel';
import { LayersPanel } from './components/LayersPanel';
import { ExportModal } from './components/ExportModal';
import { DaVinciGuideModal } from './components/DaVinciGuideModal';
import { KeyboardShortcutsModal } from './components/KeyboardShortcutsModal';

import { 
  Point, 
  RotoLayer, 
  ToolType, 
  ViewMode, 
  VideoMetadata, 
  SampleVideo, 
  StrokeMarker 
} from './types';
import { SAMPLE_VIDEOS } from './data/sampleVideos';
import { drawBezierPath } from './utils/bezier';
import { generateSmartContourFromMarkers, processAlphaMatte } from './utils/smartSegmentation';
import { trackPointsBetweenFrames } from './utils/tracker';
import { generateFusionSettingCode } from './utils/davinciExport';
import { Sliders, Sparkles, Layers as LayersIcon } from 'lucide-react';

export default function App() {
  // Video element & metadata state
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [videoMeta, setVideoMeta] = useState<VideoMetadata | null>(null);
  const [currentFrame, setCurrentFrame] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [loop, setLoop] = useState(true);

  // Active Tool & View Modes
  const [currentTool, setCurrentTool] = useState<ToolType>('pen');
  const [viewMode, setViewMode] = useState<ViewMode>('composite');
  const [brushSize, setBrushSize] = useState(24);
  const [isCornerMode, setIsCornerMode] = useState(false);
  const [magicStrokeMode, setMagicStrokeMode] = useState<'foreground' | 'background'>('foreground');
  const [strokeMarkers, setStrokeMarkers] = useState<StrokeMarker[]>([]);
  const [promptText, setPromptText] = useState('Main foreground subject or person');
  const [isAIProcessing, setIsAIProcessing] = useState(false);

  // Split view & Onion skinning
  const [splitPosition, setSplitPosition] = useState(0.5);
  const [showOnionSkin, setShowOnionSkin] = useState(false);
  const [onionSkinFrames, setOnionSkinFrames] = useState(2);
  const [onionSkinOpacity, setOnionSkinOpacity] = useState(0.35);

  // Zoom & Pan
  const [zoom, setZoom] = useState(1.0);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });

  // Roto Layers State
  const [layers, setLayers] = useState<RotoLayer[]>([
    {
      id: 'layer-core-1',
      name: 'Subject Core Matte',
      color: '#10b981',
      visible: true,
      locked: false,
      opacity: 1.0,
      mode: 'add',
      feather: 2,
      choke: 0,
      gamma: 1.0,
      contrast: 1.0,
      invert: false,
      motionBlur: false,
      keyframes: {},
    },
  ]);
  const [activeLayerId, setActiveLayerId] = useState<string>('layer-core-1');

  // Tracking Progress State
  const [isTracking, setIsTracking] = useState(false);
  const [trackingProgress, setTrackingProgress] = useState(0);

  // Modals & UI Navigation
  const [activeRightTab, setActiveRightTab] = useState<'matte' | 'ai' | 'layers'>('matte');
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isGuideModalOpen, setIsGuideModalOpen] = useState(false);
  const [isShortcutsModalOpen, setIsShortcutsModalOpen] = useState(false);
  const [copiedFusion, setCopiedFusion] = useState(false);

  // Undo / Redo History Stacks
  const [history, setHistory] = useState<RotoLayer[][]>([]);
  const [redoStack, setRedoStack] = useState<RotoLayer[][]>([]);

  // Push history snapshot
  const pushHistory = useCallback((newLayers: RotoLayer[]) => {
    setHistory((prev) => [...prev.slice(-30), layers]);
    setRedoStack([]);
  }, [layers]);

  const handleUndo = useCallback(() => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setRedoStack((r) => [...r, layers]);
    setLayers(prev);
    setHistory((h) => h.slice(0, h.length - 1));
  }, [history, layers]);

  const handleRedo = useCallback(() => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setHistory((h) => [...h, layers]);
    setLayers(next);
    setRedoStack((r) => r.slice(0, r.length - 1));
  }, [redoStack, layers]);

  // Load Initial Default Sample Video
  useEffect(() => {
    loadSampleVideo(SAMPLE_VIDEOS[0]);
  }, []);

  const loadSampleVideo = (sample: SampleVideo) => {
    const video = document.createElement('video');
    video.crossOrigin = 'anonymous';
    video.src = sample.url;
    video.preload = 'auto';

    video.onloadedmetadata = () => {
      const fps = sample.fps || 30;
      const totalFrames = Math.max(1, Math.round(video.duration * fps));
      const meta: VideoMetadata = {
        name: sample.title,
        url: sample.url,
        width: video.videoWidth || 1280,
        height: video.videoHeight || 720,
        duration: video.duration,
        fps,
        totalFrames,
        aspectRatio: video.videoWidth / (video.videoHeight || 1),
      };

      setVideoMeta(meta);
      setCurrentFrame(0);
      setIsPlaying(false);
      setPromptText(sample.initialPrompt || 'Subject in foreground');

      // Initialize default oval starting spline at frame 0
      const defaultPoints: Point[] = [];
      const numPts = 12;
      const cx = 0.5;
      const cy = 0.5;
      const rx = 0.16;
      const ry = 0.32;

      for (let i = 0; i < numPts; i++) {
        const angle = (i / numPts) * Math.PI * 2;
        const px = cx + Math.cos(angle) * rx;
        const py = cy + Math.sin(angle) * ry;
        const handleLen = 0.05;
        const hIn = {
          x: px + Math.sin(angle) * handleLen,
          y: py - Math.cos(angle) * handleLen,
        };
        const hOut = {
          x: px - Math.sin(angle) * handleLen,
          y: py + Math.cos(angle) * handleLen,
        };
        defaultPoints.push({
          id: `pt_init_${i}`,
          x: px,
          y: py,
          handleIn: hIn,
          handleOut: hOut,
          isCorner: false,
        });
      }

      setLayers([
        {
          id: 'layer-core-1',
          name: 'Subject Core Matte',
          color: '#10b981',
          visible: true,
          locked: false,
          opacity: 1.0,
          mode: 'add',
          feather: 3,
          choke: 0,
          gamma: 1.0,
          contrast: 1.0,
          invert: false,
          motionBlur: false,
          keyframes: {
            0: {
              points: defaultPoints,
              closed: true,
              isKeyframe: true,
            },
          },
        },
      ]);
    };

    videoRef.current = video;
  };

  // Custom User Video File Upload Handler
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.crossOrigin = 'anonymous';
    video.src = url;
    video.preload = 'auto';

    video.onloadedmetadata = () => {
      const fps = 30; // standard default
      const totalFrames = Math.max(1, Math.round(video.duration * fps));
      const meta: VideoMetadata = {
        name: file.name.replace(/\.[^/.]+$/, ''),
        url,
        width: video.videoWidth || 1920,
        height: video.videoHeight || 1080,
        duration: video.duration,
        fps,
        totalFrames,
        aspectRatio: video.videoWidth / (video.videoHeight || 1),
      };

      setVideoMeta(meta);
      setCurrentFrame(0);
      setIsPlaying(false);
      setLayers([
        {
          id: 'layer-core-1',
          name: 'Subject Core Matte',
          color: '#10b981',
          visible: true,
          locked: false,
          opacity: 1.0,
          mode: 'add',
          feather: 2,
          choke: 0,
          gamma: 1.0,
          contrast: 1.0,
          invert: false,
          motionBlur: false,
          keyframes: {},
        },
      ]);
    };

    videoRef.current = video;
  };

  // Video Playback Synchronizer Loop
  useEffect(() => {
    let animationFrameId: number;

    const updatePlayhead = () => {
      const video = videoRef.current;
      if (video && !video.paused && videoMeta) {
        const frame = Math.floor(video.currentTime * videoMeta.fps);
        if (frame >= videoMeta.totalFrames - 1) {
          if (loop) {
            video.currentTime = 0;
            setCurrentFrame(0);
          } else {
            video.pause();
            setIsPlaying(false);
          }
        } else {
          setCurrentFrame(frame);
        }
      }
      if (isPlaying) {
        animationFrameId = requestAnimationFrame(updatePlayhead);
      }
    };

    if (isPlaying) {
      animationFrameId = requestAnimationFrame(updatePlayhead);
    }

    return () => cancelAnimationFrame(animationFrameId);
  }, [isPlaying, videoMeta, loop]);

  // Toggle Play / Pause
  const handleTogglePlay = () => {
    const video = videoRef.current;
    if (!video) return;

    if (isPlaying) {
      video.pause();
      setIsPlaying(false);
    } else {
      video.play().then(() => {
        setIsPlaying(true);
      }).catch((e) => {
        console.warn("Video playback error:", e);
      });
    }
  };

  // Seek Video to specific frame
  const handleSeekFrame = (targetFrame: number) => {
    if (!videoMeta) return;
    const clamped = Math.max(0, Math.min(videoMeta.totalFrames - 1, targetFrame));
    setCurrentFrame(clamped);

    const video = videoRef.current;
    if (video) {
      video.currentTime = clamped / videoMeta.fps;
    }
  };

  // Step 1 or N frames
  const handleStepFrame = (delta: number) => {
    handleSeekFrame(currentFrame + delta);
  };

  // Active Layer getter
  const activeLayer = layers.find((l) => l.id === activeLayerId) || layers[0];
  const isCurrentFrameKeyframe = !!activeLayer?.keyframes[currentFrame];
  const currentFramePoints = activeLayer?.keyframes[currentFrame]?.points || [];
  const isPathClosed = activeLayer?.keyframes[currentFrame]?.closed ?? true;

  // Keyframe Actions
  const handleAddKeyframe = () => {
    if (!activeLayer) return;
    pushHistory(layers);

    const currentPoints = activeLayer.keyframes[currentFrame]?.points || [];
    const newLayers = layers.map((l) => {
      if (l.id === activeLayerId) {
        return {
          ...l,
          keyframes: {
            ...l.keyframes,
            [currentFrame]: {
              points: currentPoints.length > 0 ? currentPoints : [],
              closed: true,
              isKeyframe: true,
            },
          },
        };
      }
      return l;
    });

    setLayers(newLayers);
  };

  const handleDeleteKeyframe = () => {
    if (!activeLayer) return;
    pushHistory(layers);

    const newKeyframes = { ...activeLayer.keyframes };
    delete newKeyframes[currentFrame];

    const newLayers = layers.map((l) => (l.id === activeLayerId ? { ...l, keyframes: newKeyframes } : l));
    setLayers(newLayers);
  };

  const handleJumpKeyframe = (direction: 'prev' | 'next') => {
    if (!activeLayer) return;
    const keys = Object.keys(activeLayer.keyframes).map(Number).sort((a, b) => a - b);
    if (keys.length === 0) return;

    if (direction === 'prev') {
      const prev = keys.filter((k) => k < currentFrame).pop();
      if (prev !== undefined) handleSeekFrame(prev);
    } else {
      const next = keys.filter((k) => k > currentFrame).shift();
      if (next !== undefined) handleSeekFrame(next);
    }
  };

  // Update points for active layer and current frame
  const handleUpdateCurrentPoints = (points: Point[], closed: boolean) => {
    if (!activeLayer) return;
    pushHistory(layers);

    const newLayers = layers.map((l) => {
      if (l.id === activeLayerId) {
        return {
          ...l,
          keyframes: {
            ...l.keyframes,
            [currentFrame]: {
              points,
              closed,
              isKeyframe: true,
            },
          },
        };
      }
      return l;
    });

    setLayers(newLayers);
  };

  // Close Spline Loop
  const handleClosePath = () => {
    if (!activeLayer) return;
    handleUpdateCurrentPoints(currentFramePoints, true);
  };

  // Clear Spline on Frame
  const handleClearFrame = () => {
    handleDeleteKeyframe();
  };

  // Add Magic Stroke Marker
  const handleAddStrokeMarker = (marker: StrokeMarker) => {
    setStrokeMarkers((prev) => [...prev, marker]);
  };

  // Generate Spline from Magic Strokes
  const handleGenerateContourFromStrokes = () => {
    const video = videoRef.current;
    if (!video || !videoMeta) return;

    const canvas = document.createElement('canvas');
    canvas.width = videoMeta.width;
    canvas.height = videoMeta.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);

    const frameMarkers = strokeMarkers.filter((m) => m.frame === currentFrame);
    const points = generateSmartContourFromMarkers(imgData, frameMarkers);

    if (points.length > 0) {
      handleUpdateCurrentPoints(points, true);
    }
  };

  // Trigger Gemini AI Object Silhouette Extraction
  const handleTriggerAISegment = async () => {
    const video = videoRef.current;
    if (!video || !videoMeta) return;

    try {
      setIsAIProcessing(true);
      const canvas = document.createElement('canvas');
      canvas.width = 640; // Optimize resolution for AI vision inference
      canvas.height = Math.round(640 / videoMeta.aspectRatio);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const base64 = canvas.toDataURL('image/jpeg', 0.85);

      const frameMarkers = strokeMarkers.filter((m) => m.frame === currentFrame);

      const res = await fetch('/api/ai-segment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: base64,
          prompt: promptText,
          points: frameMarkers.map((m) => ({ x: m.x, y: m.y })),
        }),
      });

      const json = await res.json();

      if (json.success && json.data?.points?.length >= 4) {
        const rawPoints: { x: number; y: number }[] = json.data.points;
        // Convert into Bezier points with smooth tangent handles
        const bezierPoints: Point[] = rawPoints.map((pt, i) => {
          const next = rawPoints[(i + 1) % rawPoints.length];
          const prev = rawPoints[(i - 1 + rawPoints.length) % rawPoints.length];
          const tanX = (next.x - prev.x) * 0.25;
          const tanY = (next.y - prev.y) * 0.25;

          return {
            id: `pt_ai_${i}_${Date.now()}`,
            x: pt.x,
            y: pt.y,
            handleIn: { x: pt.x - tanX, y: pt.y - tanY },
            handleOut: { x: pt.x + tanX, y: pt.y + tanY },
            isCorner: false,
          };
        });

        handleUpdateCurrentPoints(bezierPoints, true);
      } else {
        // Fallback to client-side smart edge contour
        handleGenerateContourFromStrokes();
      }
    } catch (err) {
      console.error('AI segmentation error:', err);
      handleGenerateContourFromStrokes();
    } finally {
      setIsAIProcessing(false);
    }
  };

  // Optical Flow Forward / Backward Auto-Tracking Pipeline
  const handleAutoTrack = async (direction: 'forward' | 'backward') => {
    const video = videoRef.current;
    if (!video || !videoMeta || !activeLayer) return;

    let pts = activeLayer.keyframes[currentFrame]?.points;
    if (!pts || pts.length === 0) return;

    setIsTracking(true);
    setTrackingProgress(0);

    const canvasA = document.createElement('canvas');
    const canvasB = document.createElement('canvas');
    canvasA.width = 640;
    canvasA.height = Math.round(640 / videoMeta.aspectRatio);
    canvasB.width = canvasA.width;
    canvasB.height = canvasA.height;

    const ctxA = canvasA.getContext('2d')!;
    const ctxB = canvasB.getContext('2d')!;

    const step = direction === 'forward' ? 1 : -1;
    const endFrame = direction === 'forward' ? videoMeta.totalFrames - 1 : 0;
    const totalSteps = Math.abs(endFrame - currentFrame);

    let curF = currentFrame;
    let stepCount = 0;

    const updatedKeyframes = { ...activeLayer.keyframes };

    const seekAndWait = (targetTime: number) => {
      return new Promise<void>((resolve) => {
        const onSeeked = () => {
          video.removeEventListener('seeked', onSeeked);
          resolve();
        };
        video.addEventListener('seeked', onSeeked);
        video.currentTime = targetTime;
      });
    };

    while ((direction === 'forward' ? curF < endFrame : curF > endFrame)) {
      // Capture frame A
      ctxA.drawImage(video, 0, 0, canvasA.width, canvasA.height);
      const imgA = ctxA.getImageData(0, 0, canvasA.width, canvasA.height);

      // Seek to next frame
      curF += step;
      await seekAndWait(curF / videoMeta.fps);

      // Capture frame B
      ctxB.drawImage(video, 0, 0, canvasB.width, canvasB.height);
      const imgB = ctxB.getImageData(0, 0, canvasB.width, canvasB.height);

      // Track points
      pts = trackPointsBetweenFrames(imgA, imgB, pts, 20, 12);

      updatedKeyframes[curF] = {
        points: pts,
        closed: true,
        isKeyframe: true,
      };

      stepCount++;
      setTrackingProgress((stepCount / Math.max(1, totalSteps)) * 100);
      setCurrentFrame(curF);
    }

    const newLayers = layers.map((l) => (l.id === activeLayerId ? { ...l, keyframes: updatedKeyframes } : l));
    setLayers(newLayers);
    setIsTracking(false);
  };

  // Quick Copy Fusion Code
  const handleQuickCopyFusion = () => {
    if (!videoMeta) return;
    const code = generateFusionSettingCode(layers, videoMeta, videoMeta.totalFrames);
    navigator.clipboard.writeText(code);
    setCopiedFusion(true);
    setTimeout(() => setCopiedFusion(false), 2500);
  };

  // Render Single Frame for Export
  const renderFrameForExport = async (
    frameIndex: number,
    matteType: 'whiteOnBlack' | 'cutoutTransparent' | 'blackOnWhite'
  ): Promise<Blob | null> => {
    const video = videoRef.current;
    if (!video || !videoMeta || !activeLayer) return null;

    return new Promise<Blob | null>((resolve) => {
      const onSeeked = () => {
        video.removeEventListener('seeked', onSeeked);

        const canvas = document.createElement('canvas');
        canvas.width = videoMeta.width;
        canvas.height = videoMeta.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(null);

        // Get keyframe points for this frame (or interpolated)
        let framePts = activeLayer.keyframes[frameIndex]?.points || [];
        if (framePts.length === 0) {
          const keys = Object.keys(activeLayer.keyframes).map(Number).sort((a, b) => a - b);
          if (keys.length > 0) {
            framePts = activeLayer.keyframes[keys[0]].points;
          }
        }

        // Draw shape into offscreen matte canvas
        const matteCanvas = document.createElement('canvas');
        matteCanvas.width = canvas.width;
        matteCanvas.height = canvas.height;
        const mCtx = matteCanvas.getContext('2d')!;

        mCtx.fillStyle = '#ffffff';
        if (framePts.length > 2) {
          drawBezierPath(mCtx, framePts, true, canvas.width, canvas.height);
          mCtx.fill();
        }

        const processedMatte = document.createElement('canvas');
        processAlphaMatte(matteCanvas, processedMatte, {
          feather: activeLayer.feather,
          choke: activeLayer.choke,
          gamma: activeLayer.gamma,
          contrast: activeLayer.contrast,
          invert: matteType === 'blackOnWhite' ? !activeLayer.invert : activeLayer.invert,
        });

        if (matteType === 'whiteOnBlack' || matteType === 'blackOnWhite') {
          ctx.fillStyle = matteType === 'blackOnWhite' ? '#ffffff' : '#000000';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(processedMatte, 0, 0);
        } else {
          // Transparent Cutout RGBA
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          ctx.globalCompositeOperation = 'destination-in';
          ctx.drawImage(processedMatte, 0, 0);
        }

        canvas.toBlob((blob) => resolve(blob), 'image/png');
      };

      video.addEventListener('seeked', onSeeked);
      video.currentTime = frameIndex / videoMeta.fps;
    });
  };

  // Keyboard Shortcuts Listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === 'INPUT' || (e.target as HTMLElement).tagName === 'TEXTAREA') {
        return;
      }

      // Play / Pause (Space / K)
      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.key === 'k' || e.key === 'K') {
        handleTogglePlay();
      } else if (e.key === 'j' || e.key === 'J') {
        handleStepFrame(-1);
      } else if (e.key === 'l' || e.key === 'L') {
        handleStepFrame(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleStepFrame(e.shiftKey ? -10 : -1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleStepFrame(e.shiftKey ? 10 : 1);
      } else if (e.key === '[') {
        handleJumpKeyframe('prev');
      } else if (e.key === ']') {
        handleJumpKeyframe('next');
      } else if (e.key === 'v' || e.key === 'V') {
        setCurrentTool('select');
      } else if (e.key === 'p' || e.key === 'P') {
        setCurrentTool('pen');
      } else if (e.key === 's' || e.key === 'S') {
        setCurrentTool('smartLasso');
      } else if (e.key === 'm' || e.key === 'M') {
        setCurrentTool('magicMask');
      } else if (e.key === 'b' || e.key === 'B') {
        setCurrentTool('brush');
      } else if (e.key === 'e' || e.key === 'E') {
        setCurrentTool('eraser');
      } else if (e.key === 'g' || e.key === 'G') {
        setCurrentTool('polygon');
      } else if (e.key === 'h' || e.key === 'H') {
        setCurrentTool('hand');
      } else if (e.key === 'Enter') {
        handleClosePath();
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'y') {
        handleRedo();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentFrame, videoMeta, isPlaying, handleTogglePlay, handleStepFrame, handleUndo, handleRedo]);

  // Fit Canvas Viewport
  const handleFitCanvas = () => {
    setZoom(1.0);
    setPanOffset({ x: 0, y: 0 });
  };

  return (
    <div className="flex flex-col h-screen w-screen bg-transparent text-slate-100 overflow-hidden font-sans select-none">
      {/* Top Header */}
      <Header
        videoMeta={videoMeta}
        onSelectSampleVideo={loadSampleVideo}
        onFileUpload={handleFileUpload}
        onOpenExport={() => setIsExportModalOpen(true)}
        onOpenGuide={() => setIsGuideModalOpen(true)}
        onOpenShortcuts={() => setIsShortcutsModalOpen(true)}
        onQuickCopyFusion={handleQuickCopyFusion}
        copiedFusion={copiedFusion}
        onTriggerAISegment={handleTriggerAISegment}
        isAIProcessing={isAIProcessing}
      />

      {/* Main Workspace (Toolbar + Canvas Stage + Right Inspector) */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Vertical Toolbar */}
        <Toolbar
          currentTool={currentTool}
          onSelectTool={setCurrentTool}
          brushSize={brushSize}
          onChangeBrushSize={setBrushSize}
          magicStrokeMode={magicStrokeMode}
          onChangeMagicStrokeMode={setMagicStrokeMode}
          onClosePath={handleClosePath}
          onClearFrame={handleClearFrame}
          onUndo={handleUndo}
          onRedo={handleRedo}
          canUndo={history.length > 0}
          canRedo={redoStack.length > 0}
          onFitCanvas={handleFitCanvas}
          isPathClosed={isPathClosed}
          pointCount={currentFramePoints.length}
          isCornerMode={isCornerMode}
          onToggleCornerMode={() => setIsCornerMode(!isCornerMode)}
        />

        {/* Central Interactive Rotoscope Canvas Stage */}
        <CanvasStage
          videoRef={videoRef}
          videoMeta={videoMeta}
          currentFrame={currentFrame}
          layers={layers}
          activeLayerId={activeLayerId}
          currentTool={currentTool}
          viewMode={viewMode}
          brushSize={brushSize}
          magicStrokeMode={magicStrokeMode}
          isPathClosed={isPathClosed}
          onUpdateCurrentPoints={handleUpdateCurrentPoints}
          onAddStrokeMarker={handleAddStrokeMarker}
          strokeMarkers={strokeMarkers}
          showOnionSkin={showOnionSkin}
          onionSkinFrames={onionSkinFrames}
          onionSkinOpacity={onionSkinOpacity}
          splitPosition={splitPosition}
          onChangeSplitPosition={setSplitPosition}
          zoom={zoom}
          panOffset={panOffset}
          onUpdateZoomPan={(z, p) => {
            setZoom(z);
            setPanOffset(p);
          }}
        />

        {/* Right Inspector & Tool Panel */}
        <aside className="w-72 bg-black/40 backdrop-blur-xl border-l border-white/10 flex flex-col z-20 shadow-2xl">
          {/* Tab Switcher */}
          <div className="flex border-b border-white/10 bg-white/[0.03] backdrop-blur-md">
            <button
              id="tab-matte"
              onClick={() => setActiveRightTab('matte')}
              className={`flex-1 py-2.5 text-xs font-semibold flex items-center justify-center space-x-1.5 border-b-2 transition-all cursor-pointer ${
                activeRightTab === 'matte'
                  ? 'border-amber-400 text-amber-300 bg-white/5 shadow-inner'
                  : 'border-transparent text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.02]'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Matte</span>
            </button>

            <button
              id="tab-ai"
              onClick={() => setActiveRightTab('ai')}
              className={`flex-1 py-2.5 text-xs font-semibold flex items-center justify-center space-x-1.5 border-b-2 transition-all cursor-pointer ${
                activeRightTab === 'ai'
                  ? 'border-violet-400 text-violet-300 bg-white/5 shadow-inner'
                  : 'border-transparent text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.02]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI Mask</span>
            </button>

            <button
              id="tab-layers"
              onClick={() => setActiveRightTab('layers')}
              className={`flex-1 py-2.5 text-xs font-semibold flex items-center justify-center space-x-1.5 border-b-2 transition-all cursor-pointer ${
                activeRightTab === 'layers'
                  ? 'border-emerald-400 text-emerald-300 bg-white/5 shadow-inner'
                  : 'border-transparent text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.02]'
              }`}
            >
              <LayersIcon className="w-3.5 h-3.5" />
              <span>Layers</span>
            </button>
          </div>

          {/* Panel Content Body */}
          <div className="flex-1 overflow-y-auto">
            {activeRightTab === 'matte' && (
              <MatteRefinementPanel
                activeLayer={activeLayer}
                onUpdateLayerSettings={(settings) => {
                  pushHistory(layers);
                  setLayers(layers.map((l) => (l.id === activeLayerId ? { ...l, ...settings } : l)));
                }}
                viewMode={viewMode}
                onSelectViewMode={setViewMode}
                showOnionSkin={showOnionSkin}
                onToggleOnionSkin={() => setShowOnionSkin(!showOnionSkin)}
                onionSkinFrames={onionSkinFrames}
                onChangeOnionSkinFrames={setOnionSkinFrames}
                onionSkinOpacity={onionSkinOpacity}
                onChangeOnionSkinOpacity={setOnionSkinOpacity}
                splitPosition={splitPosition}
                onChangeSplitPosition={setSplitPosition}
              />
            )}

            {activeRightTab === 'ai' && (
              <AIEnginePanel
                promptText={promptText}
                onChangePromptText={setPromptText}
                onTriggerAISegment={handleTriggerAISegment}
                isAIProcessing={isAIProcessing}
                magicStrokeMode={magicStrokeMode}
                onChangeMagicStrokeMode={setMagicStrokeMode}
                strokeMarkers={strokeMarkers}
                onGenerateContourFromStrokes={handleGenerateContourFromStrokes}
                onClearStrokes={() => setStrokeMarkers([])}
                onAutoTrackForward={() => handleAutoTrack('forward')}
                isTracking={isTracking}
                trackingProgress={trackingProgress}
              />
            )}

            {activeRightTab === 'layers' && (
              <LayersPanel
                layers={layers}
                activeLayerId={activeLayerId}
                onSelectLayer={setActiveLayerId}
                onAddLayer={() => {
                  pushHistory(layers);
                  const newLayer: RotoLayer = {
                    id: `layer-${Date.now()}`,
                    name: `Matte Layer ${layers.length + 1}`,
                    color: ['#f59e0b', '#38bdf8', '#f43f5e', '#a855f7'][layers.length % 4],
                    visible: true,
                    locked: false,
                    opacity: 1.0,
                    mode: 'add',
                    feather: 2,
                    choke: 0,
                    gamma: 1.0,
                    contrast: 1.0,
                    invert: false,
                    motionBlur: false,
                    keyframes: {},
                  };
                  setLayers([...layers, newLayer]);
                  setActiveLayerId(newLayer.id);
                }}
                onDeleteLayer={(id) => {
                  if (layers.length <= 1) return;
                  pushHistory(layers);
                  const updated = layers.filter((l) => l.id !== id);
                  setLayers(updated);
                  if (activeLayerId === id) {
                    setActiveLayerId(updated[0].id);
                  }
                }}
                onDuplicateLayer={(id) => {
                  const target = layers.find((l) => l.id === id);
                  if (!target) return;
                  pushHistory(layers);
                  const clone: RotoLayer = {
                    ...target,
                    id: `layer-${Date.now()}`,
                    name: `${target.name} Copy`,
                    keyframes: JSON.parse(JSON.stringify(target.keyframes)),
                  };
                  setLayers([...layers, clone]);
                  setActiveLayerId(clone.id);
                }}
                onUpdateLayer={(id, updates) => {
                  pushHistory(layers);
                  setLayers(layers.map((l) => (l.id === id ? { ...l, ...updates } : l)));
                }}
              />
            )}
          </div>
        </aside>
      </div>

      {/* Bottom Timeline */}
      <Timeline
        currentFrame={currentFrame}
        totalFrames={videoMeta?.totalFrames || 1}
        fps={videoMeta?.fps || 30}
        isPlaying={isPlaying}
        onTogglePlay={handleTogglePlay}
        onSeekFrame={handleSeekFrame}
        onStepFrame={handleStepFrame}
        onAddKeyframe={handleAddKeyframe}
        onDeleteKeyframe={handleDeleteKeyframe}
        onJumpKeyframe={handleJumpKeyframe}
        isCurrentFrameKeyframe={isCurrentFrameKeyframe}
        layers={layers}
        activeLayerId={activeLayerId}
        isTracking={isTracking}
        trackingProgress={trackingProgress}
        onAutoTrack={handleAutoTrack}
        loop={loop}
        onToggleLoop={() => setLoop(!loop)}
      />

      {/* Modals */}
      <ExportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        videoMeta={videoMeta}
        layers={layers}
        totalFrames={videoMeta?.totalFrames || 1}
        currentFrame={currentFrame}
        renderFrameForExport={renderFrameForExport}
        onOpenGuide={() => {
          setIsExportModalOpen(false);
          setIsGuideModalOpen(true);
        }}
      />

      <DaVinciGuideModal
        isOpen={isGuideModalOpen}
        onClose={() => setIsGuideModalOpen(false)}
      />

      <KeyboardShortcutsModal
        isOpen={isShortcutsModalOpen}
        onClose={() => setIsShortcutsModalOpen(false)}
      />
    </div>
  );
}
