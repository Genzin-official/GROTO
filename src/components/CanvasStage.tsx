import React, { useRef, useEffect, useState, useCallback } from 'react';
import { 
  Point, 
  RotoLayer, 
  ToolType, 
  ViewMode, 
  VideoMetadata, 
  StrokeMarker,
  BrushStroke 
} from '../types';
import { 
  toCanvasCoords, 
  toNormalizedCoords, 
  drawBezierPath, 
  findClosestVertex, 
  distance,
  interpolatePoints 
} from '../utils/bezier';
import { snapToStrongestEdge, processAlphaMatte } from '../utils/smartSegmentation';

interface CanvasStageProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  videoMeta: VideoMetadata | null;
  currentFrame: number;
  layers: RotoLayer[];
  activeLayerId: string;
  currentTool: ToolType;
  viewMode: ViewMode;
  brushSize: number;
  magicStrokeMode: 'foreground' | 'background';
  isPathClosed: boolean;
  onUpdateCurrentPoints: (points: Point[], closed: boolean) => void;
  onAddStrokeMarker: (marker: StrokeMarker) => void;
  strokeMarkers: StrokeMarker[];
  showOnionSkin: boolean;
  onionSkinFrames: number;
  onionSkinOpacity: number;
  splitPosition: number; // 0 to 1
  onChangeSplitPosition: (pos: number) => void;
  zoom: number;
  panOffset: { x: number; y: number };
  onUpdateZoomPan: (zoom: number, pan: { x: number; y: number }) => void;
}

export const CanvasStage: React.FC<CanvasStageProps> = ({
  videoRef,
  videoMeta,
  currentFrame,
  layers,
  activeLayerId,
  currentTool,
  viewMode,
  brushSize,
  magicStrokeMode,
  isPathClosed,
  onUpdateCurrentPoints,
  onAddStrokeMarker,
  strokeMarkers,
  showOnionSkin,
  onionSkinFrames,
  onionSkinOpacity,
  splitPosition,
  onChangeSplitPosition,
  zoom,
  panOffset,
  onUpdateZoomPan,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mainCanvasRef = useRef<HTMLCanvasElement>(null);
  const offscreenCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const matteCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [dragTarget, setDragTarget] = useState<{
    type: 'point' | 'handleIn' | 'handleOut' | 'pan' | 'split';
    index: number;
    startPoint?: { x: number; y: number };
  } | null>(null);

  const [activePoints, setActivePoints] = useState<Point[]>([]);
  const [selectedPointIndex, setSelectedPointIndex] = useState<number | null>(null);
  const [hoverSegmentIndex, setHoverSegmentIndex] = useState<number | null>(null);
  const [lassoPoints, setLassoPoints] = useState<{ x: number; y: number }[]>([]);
  const [isSpacePressed, setIsSpacePressed] = useState(false);

  const activeLayer = layers.find((l) => l.id === activeLayerId) || layers[0];

  // Sync points from current active layer and frame
  useEffect(() => {
    if (!activeLayer) return;
    const currentFrameData = activeLayer.keyframes[currentFrame];
    if (currentFrameData) {
      setActivePoints(currentFrameData.points || []);
    } else {
      // Interpolate between nearest keyframes
      const frames = Object.keys(activeLayer.keyframes)
        .map(Number)
        .sort((a, b) => a - b);

      if (frames.length === 0) {
        setActivePoints([]);
      } else {
        const prevFrame = frames.filter((f) => f <= currentFrame).pop();
        const nextFrame = frames.filter((f) => f > currentFrame).shift();

        if (prevFrame !== undefined && nextFrame !== undefined) {
          const t = (currentFrame - prevFrame) / (nextFrame - prevFrame);
          const pA = activeLayer.keyframes[prevFrame]?.points || [];
          const pB = activeLayer.keyframes[nextFrame]?.points || [];
          setActivePoints(interpolatePoints(pA, pB, t));
        } else if (prevFrame !== undefined) {
          setActivePoints(activeLayer.keyframes[prevFrame]?.points || []);
        } else if (nextFrame !== undefined) {
          setActivePoints(activeLayer.keyframes[nextFrame]?.points || []);
        }
      }
    }
  }, [currentFrame, activeLayerId, layers]);

  // Spacebar pan listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat && (e.target as HTMLElement).tagName !== 'INPUT') {
        setIsSpacePressed(true);
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setIsSpacePressed(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  // Main Render Loop
  const renderCanvas = useCallback(() => {
    const canvas = mainCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    if (width === 0 || height === 0) return;

    // Create offscreen buffers if needed
    if (!offscreenCanvasRef.current) {
      offscreenCanvasRef.current = document.createElement('canvas');
    }
    if (!matteCanvasRef.current) {
      matteCanvasRef.current = document.createElement('canvas');
    }

    const offCanvas = offscreenCanvasRef.current;
    const matteCanvas = matteCanvasRef.current;
    offCanvas.width = width;
    offCanvas.height = height;
    matteCanvas.width = width;
    matteCanvas.height = height;

    const offCtx = offCanvas.getContext('2d');
    const mCtx = matteCanvas.getContext('2d');
    if (!offCtx || !mCtx) return;

    ctx.clearRect(0, 0, width, height);

    // 1. Draw Video Frame into offscreen canvas
    const video = videoRef.current;
    if (video && video.readyState >= 2) {
      offCtx.drawImage(video, 0, 0, width, height);
    } else {
      // Fallback dark gradient backdrop if video is buffering
      const grad = offCtx.createLinearGradient(0, 0, width, height);
      grad.addColorStop(0, '#18181b');
      grad.addColorStop(1, '#09090b');
      offCtx.fillStyle = grad;
      offCtx.fillRect(0, 0, width, height);
    }

    // 2. Render Matte shape onto matteCanvas
    mCtx.clearRect(0, 0, width, height);
    mCtx.fillStyle = '#ffffff';

    if (activePoints.length > 2) {
      drawBezierPath(mCtx, activePoints, isPathClosed, width, height);
      if (isPathClosed) {
        mCtx.fill();
      }
    }

    // 3. Process Matte with active layer filters (Feather, Choke, Gamma, Invert)
    const feather = activeLayer?.feather ?? 0;
    const choke = activeLayer?.choke ?? 0;
    const gamma = activeLayer?.gamma ?? 1.0;
    const contrast = activeLayer?.contrast ?? 1.0;
    const invert = activeLayer?.invert ?? false;

    processAlphaMatte(matteCanvas, offCanvas, {
      feather,
      choke,
      gamma,
      contrast,
      invert,
    });

    // 4. Render to Canvas according to ViewMode
    switch (viewMode) {
      case 'matte': {
        // Pure White-on-Black Alpha Matte
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(offCanvas, 0, 0); // offCanvas contains processed white-alpha matte
        break;
      }

      case 'composite': {
        // Checkerboard transparency pattern
        drawCheckerboard(ctx, width, height);

        // Clip video to matte
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = width;
        tempCanvas.height = height;
        const tCtx = tempCanvas.getContext('2d')!;

        if (video && video.readyState >= 2) {
          tCtx.drawImage(video, 0, 0, width, height);
        }
        tCtx.globalCompositeOperation = 'destination-in';
        tCtx.drawImage(offCanvas, 0, 0);

        ctx.drawImage(tempCanvas, 0, 0);
        break;
      }

      case 'ruby': {
        // Raw video + 50% ruby red matte overlay
        if (video && video.readyState >= 2) {
          ctx.drawImage(video, 0, 0, width, height);
        }
        ctx.fillStyle = 'rgba(239, 68, 68, 0.45)';
        if (activePoints.length > 2 && isPathClosed) {
          drawBezierPath(ctx, activePoints, true, width, height);
          ctx.fill();
        }
        break;
      }

      case 'greenscreen': {
        ctx.fillStyle = '#00ff00';
        ctx.fillRect(0, 0, width, height);

        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = width;
        tempCanvas.height = height;
        const tCtx = tempCanvas.getContext('2d')!;
        if (video && video.readyState >= 2) {
          tCtx.drawImage(video, 0, 0, width, height);
        }
        tCtx.globalCompositeOperation = 'destination-in';
        tCtx.drawImage(offCanvas, 0, 0);

        ctx.drawImage(tempCanvas, 0, 0);
        break;
      }

      case 'bluescreen': {
        ctx.fillStyle = '#0044ff';
        ctx.fillRect(0, 0, width, height);

        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = width;
        tempCanvas.height = height;
        const tCtx = tempCanvas.getContext('2d')!;
        if (video && video.readyState >= 2) {
          tCtx.drawImage(video, 0, 0, width, height);
        }
        tCtx.globalCompositeOperation = 'destination-in';
        tCtx.drawImage(offCanvas, 0, 0);

        ctx.drawImage(tempCanvas, 0, 0);
        break;
      }

      case 'split': {
        // Split screen: Left = Original, Right = Cutout Composite
        const splitX = width * splitPosition;

        // Draw original on left
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, splitX, height);
        ctx.clip();
        if (video && video.readyState >= 2) {
          ctx.drawImage(video, 0, 0, width, height);
        }
        ctx.restore();

        // Draw composite on right
        ctx.save();
        ctx.beginPath();
        ctx.rect(splitX, 0, width - splitX, height);
        ctx.clip();
        drawCheckerboard(ctx, width, height);

        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = width;
        tempCanvas.height = height;
        const tCtx = tempCanvas.getContext('2d')!;
        if (video && video.readyState >= 2) {
          tCtx.drawImage(video, 0, 0, width, height);
        }
        tCtx.globalCompositeOperation = 'destination-in';
        tCtx.drawImage(offCanvas, 0, 0);
        ctx.drawImage(tempCanvas, 0, 0);
        ctx.restore();

        // Divider Line
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(splitX, 0);
        ctx.lineTo(splitX, height);
        ctx.stroke();

        // Divider Handle
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(splitX, height / 2, 7, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      default: {
        // Original video with overlays
        if (video && video.readyState >= 2) {
          ctx.drawImage(video, 0, 0, width, height);
        }
        break;
      }
    }

    // 5. Onion Skinning Rendering (Ghost outlines of nearby keyframes)
    if (showOnionSkin && activeLayer) {
      const keys = Object.keys(activeLayer.keyframes).map(Number);
      keys.forEach((f) => {
        const diff = f - currentFrame;
        if (Math.abs(diff) > 0 && Math.abs(diff) <= onionSkinFrames) {
          const kData = activeLayer.keyframes[f];
          if (kData?.points && kData.points.length > 2) {
            ctx.strokeStyle = diff < 0 ? `rgba(244, 63, 94, ${onionSkinOpacity})` : `rgba(59, 130, 246, ${onionSkinOpacity})`;
            ctx.lineWidth = 1.5;
            ctx.setLineDash([4, 4]);
            drawBezierPath(ctx, kData.points, kData.closed, width, height);
            ctx.stroke();
            ctx.setLineDash([]);
          }
        }
      });
    }

    // 6. Draw Interactive Spline & Vertices (if not in pure matte view)
    if (activePoints.length > 0) {
      // Path outline
      ctx.strokeStyle = activeLayer?.color || '#10b981';
      ctx.lineWidth = 2;
      drawBezierPath(ctx, activePoints, isPathClosed, width, height);
      ctx.stroke();

      // If Pen or Select tool is active, draw vertex controls & handles
      if (currentTool === 'pen' || currentTool === 'select' || currentTool === 'polygon') {
        activePoints.forEach((p, idx) => {
          const cPos = toCanvasCoords(p, width, height);
          const isSelected = idx === selectedPointIndex;

          // Draw Bezier Handles for selected or hovering point
          if (isSelected) {
            ctx.strokeStyle = 'rgba(245, 158, 11, 0.7)';
            ctx.lineWidth = 1.2;

            if (p.handleIn) {
              const hIn = toCanvasCoords(p.handleIn, width, height);
              ctx.beginPath();
              ctx.moveTo(cPos.x, cPos.y);
              ctx.lineTo(hIn.x, hIn.y);
              ctx.stroke();

              ctx.fillStyle = '#f59e0b';
              ctx.beginPath();
              ctx.arc(hIn.x, hIn.y, 4, 0, Math.PI * 2);
              ctx.fill();
            }

            if (p.handleOut) {
              const hOut = toCanvasCoords(p.handleOut, width, height);
              ctx.beginPath();
              ctx.moveTo(cPos.x, cPos.y);
              ctx.lineTo(hOut.x, hOut.y);
              ctx.stroke();

              ctx.fillStyle = '#f59e0b';
              ctx.beginPath();
              ctx.arc(hOut.x, hOut.y, 4, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // Draw Anchor Point Vertex
          ctx.fillStyle = isSelected ? '#f59e0b' : '#ffffff';
          ctx.strokeStyle = activeLayer?.color || '#10b981';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(cPos.x, cPos.y, isSelected ? 5.5 : 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });
      }
    }

    // 7. Draw Magnetic Lasso Live Preview Path
    if (currentTool === 'smartLasso' && lassoPoints.length > 1) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(lassoPoints[0].x * width, lassoPoints[0].y * height);
      for (let i = 1; i < lassoPoints.length; i++) {
        ctx.lineTo(lassoPoints[i].x * width, lassoPoints[i].y * height);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 8. Draw Magic Mask Stroke Markers
    const currentFrameMarkers = strokeMarkers.filter((m) => m.frame === currentFrame);
    currentFrameMarkers.forEach((m) => {
      const mx = m.x * width;
      const my = m.y * height;

      ctx.fillStyle = m.type === 'foreground' ? '#10b981' : '#f43f5e';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(mx, my, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Inner plus or minus symbol
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(m.type === 'foreground' ? '+' : '−', mx, my);
    });

  }, [
    activePoints,
    isPathClosed,
    activeLayer,
    viewMode,
    currentTool,
    selectedPointIndex,
    lassoPoints,
    strokeMarkers,
    currentFrame,
    showOnionSkin,
    onionSkinFrames,
    onionSkinOpacity,
    splitPosition,
    videoRef
  ]);

  // Checkerboard pattern generator
  const drawCheckerboard = (ctx: CanvasRenderingContext2D, width: number, height: number) => {
    const size = 16;
    for (let y = 0; y < height; y += size) {
      for (let x = 0; x < width; x += size) {
        const isEven = (Math.floor(x / size) + Math.floor(y / size)) % 2 === 0;
        ctx.fillStyle = isEven ? '#27272a' : '#18181b';
        ctx.fillRect(x, y, size, size);
      }
    }
  };

  // Re-render whenever dependencies change or video plays
  useEffect(() => {
    renderCanvas();
  }, [renderCanvas, currentFrame, zoom, panOffset]);

  // Adjust canvas pixel resolution to match video aspect ratio
  useEffect(() => {
    const canvas = mainCanvasRef.current;
    if (!canvas) return;

    const w = videoMeta?.width || 1280;
    const h = videoMeta?.height || 720;
    canvas.width = w;
    canvas.height = h;

    renderCanvas();
  }, [videoMeta, renderCanvas]);

  // Mouse Coordinate Helper relative to normalized video space (0..1)
  const getCanvasNormalizedPos = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = mainCanvasRef.current;
    if (!canvas) return { x: 0, y: 0 };

    const rect = canvas.getBoundingClientRect();
    const clientX = e.clientX - rect.left;
    const clientY = e.clientY - rect.top;

    return {
      x: Math.max(0, Math.min(1, clientX / rect.width)),
      y: Math.max(0, Math.min(1, clientY / rect.height)),
    };
  };

  // Canvas Mouse Down Handler
  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = mainCanvasRef.current;
    if (!canvas) return;

    // Pan with spacebar or middle click or hand tool
    if (isSpacePressed || e.button === 1 || currentTool === 'hand') {
      setIsDragging(true);
      setDragTarget({
        type: 'pan',
        index: -1,
        startPoint: { x: e.clientX - panOffset.x, y: e.clientY - panOffset.y },
      });
      return;
    }

    const normPos = getCanvasNormalizedPos(e);

    // Split Screen wipe drag
    if (viewMode === 'split') {
      const splitThreshold = 0.03;
      if (Math.abs(normPos.x - splitPosition) < splitThreshold) {
        setIsDragging(true);
        setDragTarget({ type: 'split', index: -1 });
        return;
      }
    }

    // Pen Tool Drawing
    if (currentTool === 'pen') {
      // Check if clicked an existing point or handle
      const hit = findClosestVertex(activePoints, normPos, 0.025);
      if (hit) {
        setSelectedPointIndex(hit.index);
        setIsDragging(true);
        setDragTarget({
          type: hit.isHandle === 'in' ? 'handleIn' : hit.isHandle === 'out' ? 'handleOut' : 'point',
          index: hit.index,
          startPoint: { x: normPos.x, y: normPos.y },
        });
        return;
      }

      // Check if clicking near first point to close loop
      if (activePoints.length >= 3 && !isPathClosed) {
        const dFirst = distance(activePoints[0], normPos);
        if (dFirst < 0.03) {
          onUpdateCurrentPoints(activePoints, true);
          return;
        }
      }

      // Add new anchor point
      const newPt: Point = {
        id: `pt_${Date.now()}_${activePoints.length}`,
        x: normPos.x,
        y: normPos.y,
        isCorner: false,
      };

      const updated = [...activePoints, newPt];
      setActivePoints(updated);
      setSelectedPointIndex(updated.length - 1);
      onUpdateCurrentPoints(updated, isPathClosed);

      setIsDragging(true);
      setDragTarget({
        type: 'handleOut',
        index: updated.length - 1,
        startPoint: { x: normPos.x, y: normPos.y },
      });
      return;
    }

    // Select Tool
    if (currentTool === 'select') {
      const hit = findClosestVertex(activePoints, normPos, 0.025);
      if (hit) {
        setSelectedPointIndex(hit.index);
        setIsDragging(true);
        setDragTarget({
          type: hit.isHandle === 'in' ? 'handleIn' : hit.isHandle === 'out' ? 'handleOut' : 'point',
          index: hit.index,
          startPoint: { x: normPos.x, y: normPos.y },
        });
      } else {
        setSelectedPointIndex(null);
      }
      return;
    }

    // Magnetic Smart Lasso
    if (currentTool === 'smartLasso') {
      const offCtx = offscreenCanvasRef.current?.getContext('2d');
      if (offCtx && canvas) {
        const imgData = offCtx.getImageData(0, 0, canvas.width, canvas.height);
        const snapped = snapToStrongestEdge(imgData, normPos.x * canvas.width, normPos.y * canvas.height);
        const snappedNorm = { x: snapped.x / canvas.width, y: snapped.y / canvas.height };

        setLassoPoints((prev) => [...prev, snappedNorm]);
      }
      return;
    }

    // Magic Mask / AI Stroke
    if (currentTool === 'magicMask') {
      const marker: StrokeMarker = {
        id: `marker_${Date.now()}`,
        x: normPos.x,
        y: normPos.y,
        type: magicStrokeMode,
        frame: currentFrame,
      };
      onAddStrokeMarker(marker);
      return;
    }

    // Polygon Lasso Tool
    if (currentTool === 'polygon') {
      const newPt: Point = {
        id: `pt_poly_${Date.now()}_${activePoints.length}`,
        x: normPos.x,
        y: normPos.y,
        isCorner: true,
      };
      const updated = [...activePoints, newPt];
      setActivePoints(updated);
      onUpdateCurrentPoints(updated, isPathClosed);
    }
  };

  // Canvas Mouse Move Handler
  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = mainCanvasRef.current;
    if (!canvas) return;

    const normPos = getCanvasNormalizedPos(e);

    // Dragging Active Target
    if (isDragging && dragTarget) {
      if (dragTarget.type === 'pan' && dragTarget.startPoint) {
        onUpdateZoomPan(zoom, {
          x: e.clientX - dragTarget.startPoint.x,
          y: e.clientY - dragTarget.startPoint.y,
        });
        return;
      }

      if (dragTarget.type === 'split') {
        onChangeSplitPosition(Math.max(0.05, Math.min(0.95, normPos.x)));
        return;
      }

      if (dragTarget.type === 'point' && dragTarget.index >= 0) {
        const updated = [...activePoints];
        const pt = updated[dragTarget.index];
        const dx = normPos.x - pt.x;
        const dy = normPos.y - pt.y;

        pt.x = normPos.x;
        pt.y = normPos.y;

        // Shift handles along with point
        if (pt.handleIn) {
          pt.handleIn.x += dx;
          pt.handleIn.y += dy;
        }
        if (pt.handleOut) {
          pt.handleOut.x += dx;
          pt.handleOut.y += dy;
        }

        setActivePoints(updated);
        onUpdateCurrentPoints(updated, isPathClosed);
        return;
      }

      if (dragTarget.type === 'handleOut' && dragTarget.index >= 0) {
        const updated = [...activePoints];
        const pt = updated[dragTarget.index];
        const dx = normPos.x - pt.x;
        const dy = normPos.y - pt.y;

        pt.handleOut = { x: normPos.x, y: normPos.y };
        // Symmetrical smooth tangent handleIn
        if (!pt.isCorner) {
          pt.handleIn = { x: pt.x - dx, y: pt.y - dy };
        }

        setActivePoints(updated);
        onUpdateCurrentPoints(updated, isPathClosed);
        return;
      }

      if (dragTarget.type === 'handleIn' && dragTarget.index >= 0) {
        const updated = [...activePoints];
        const pt = updated[dragTarget.index];
        const dx = normPos.x - pt.x;
        const dy = normPos.y - pt.y;

        pt.handleIn = { x: normPos.x, y: normPos.y };
        if (!pt.isCorner) {
          pt.handleOut = { x: pt.x - dx, y: pt.y - dy };
        }

        setActivePoints(updated);
        onUpdateCurrentPoints(updated, isPathClosed);
        return;
      }
    }

    // Magnetic Smart Lasso live snapping hover
    if (currentTool === 'smartLasso' && lassoPoints.length > 0) {
      const offCtx = offscreenCanvasRef.current?.getContext('2d');
      if (offCtx) {
        const imgData = offCtx.getImageData(0, 0, canvas.width, canvas.height);
        const snapped = snapToStrongestEdge(imgData, normPos.x * canvas.width, normPos.y * canvas.height);
        const snappedNorm = { x: snapped.x / canvas.width, y: snapped.y / canvas.height };

        setLassoPoints((prev) => {
          const last = prev[prev.length - 1];
          if (distance(last, snappedNorm) > 0.02) {
            return [...prev, snappedNorm];
          }
          return prev;
        });
      }
    }
  };

  // Mouse Up Handler
  const handleMouseUp = () => {
    if (isDragging) {
      setIsDragging(false);
      setDragTarget(null);
    }
  };

  // Mouse Wheel Zoom
  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? 0.9 : 1.1;
    const newZoom = Math.max(0.2, Math.min(5.0, zoom * delta));
    onUpdateZoomPan(newZoom, panOffset);
  };

  // Convert magnetic lasso points into bezier spline on double click or enter
  const handleDoubleClick = () => {
    if (currentTool === 'smartLasso' && lassoPoints.length > 4) {
      const step = Math.max(1, Math.floor(lassoPoints.length / 20));
      const sampled: Point[] = [];
      for (let i = 0; i < lassoPoints.length; i += step) {
        const p = lassoPoints[i];
        sampled.push({
          id: `pt_lasso_${Date.now()}_${i}`,
          x: p.x,
          y: p.y,
          isCorner: false,
        });
      }
      setActivePoints(sampled);
      setLassoPoints([]);
      onUpdateCurrentPoints(sampled, true);
    }
  };

  return (
    <div
      ref={containerRef}
      onWheel={handleWheel}
      className="flex-1 bg-black/20 relative overflow-hidden flex items-center justify-center select-none"
      style={{
        cursor: isSpacePressed || currentTool === 'hand' 
          ? isDragging ? 'grabbing' : 'grab' 
          : currentTool === 'pen' 
          ? 'crosshair' 
          : currentTool === 'smartLasso'
          ? 'crosshair'
          : 'default',
      }}
    >
      {/* Zoom / Pan Matrix Wrapper */}
      <div
        className="transition-transform duration-75 origin-center relative shadow-2xl rounded-xl"
        style={{
          transform: `translate(${panOffset.x}px, ${panOffset.y}px) scale(${zoom})`,
        }}
      >
        <canvas
          ref={mainCanvasRef}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onDoubleClick={handleDoubleClick}
          className="border border-white/15 rounded-xl bg-black/60 block max-h-[75vh] max-w-[80vw] object-contain shadow-2xl backdrop-blur-sm"
        />
      </div>

      {/* Floating Canvas HUD Overlay */}
      <div className="absolute top-3 left-3 bg-black/60 backdrop-blur-xl border border-white/10 px-3 py-1.5 rounded-xl flex items-center space-x-3 text-xs text-zinc-200 pointer-events-none shadow-2xl">
        <span className="font-mono text-amber-400 font-semibold">{Math.round((isNaN(zoom) ? 1 : zoom) * 100)}%</span>
        <span className="text-white/20">|</span>
        <span className="capitalize text-zinc-200 font-medium">Mode: {viewMode}</span>
        <span className="text-white/20">|</span>
        <span className="text-zinc-400">{activePoints.length} Spline Vertices</span>
      </div>

      {/* Hint HUD */}
      {currentTool === 'pen' && activePoints.length === 0 && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-black/75 backdrop-blur-xl border border-amber-500/40 text-amber-200 px-4 py-2 rounded-full text-xs shadow-2xl pointer-events-none flex items-center space-x-2">
          <span>Click to add Bezier Anchor points • Drag while clicking for smooth curves • Click first point or hit Enter to close</span>
        </div>
      )}

      {currentTool === 'smartLasso' && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-black/75 backdrop-blur-xl border border-sky-500/40 text-sky-200 px-4 py-2 rounded-full text-xs shadow-2xl pointer-events-none flex items-center space-x-2">
          <span>Move mouse along subject boundary • Edge snaps automatically • Double-click to finish</span>
        </div>
      )}

      {currentTool === 'magicMask' && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-black/75 backdrop-blur-xl border border-emerald-500/40 text-emerald-200 px-4 py-2 rounded-full text-xs shadow-2xl pointer-events-none flex items-center space-x-2">
          <span>Click on subject to add <strong className="text-emerald-400 font-semibold">+ Foreground</strong> points, or switch to <strong className="text-rose-400 font-semibold">− Background</strong> points</span>
        </div>
      )}
    </div>
  );
};
