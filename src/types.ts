export interface Point {
  id: string;
  x: number; // Normalized (0 to 1) or canvas pixel
  y: number;
  handleIn?: { x: number; y: number };
  handleOut?: { x: number; y: number };
  isCorner?: boolean;
  selected?: boolean;
}

export interface BrushStroke {
  id: string;
  points: { x: number; y: number }[];
  radius: number;
  hardness: number;
  isEraser: boolean;
  isPositive?: boolean;
}

export interface StrokeMarker {
  id: string;
  x: number; // 0 to 1
  y: number; // 0 to 1
  type: 'foreground' | 'background';
  frame: number;
}

export interface FrameData {
  points: Point[];
  closed: boolean;
  brushStrokes?: BrushStroke[];
  isKeyframe: boolean;
}

export interface RotoLayer {
  id: string;
  name: string;
  color: string;
  visible: boolean;
  locked: boolean;
  opacity: number; // 0 to 1
  mode: 'add' | 'subtract' | 'intersect';
  feather: number; // px blur
  choke: number; // px expand / contract (-20 to +20)
  gamma: number; // 0.1 to 3.0
  contrast: number; // 0.5 to 2.0
  invert: boolean;
  motionBlur: boolean;
  keyframes: Record<number, FrameData>; // frameIndex -> FrameData
}

export type ViewMode = 
  | 'composite'      // Transparent cutout on checkerboard
  | 'matte'          // Pure Black & White matte
  | 'ruby'           // Ruby red overlay (50% red tint over original)
  | 'split'          // Split screen wipe
  | 'greenscreen'    // Bright chroma green background
  | 'bluescreen'     // Bright chroma blue background
  | 'original';      // Raw original footage with outline only

export type ToolType = 
  | 'select'         // Select & transform vertices/paths
  | 'pen'            // Bezier spline pen tool
  | 'smartLasso'     // Edge-snapping magnetic lasso
  | 'magicMask'      // AI Stroke / Magic Mask (Foreground/Background strokes)
  | 'brush'          // Direct raster alpha brush
  | 'eraser'         // Direct raster alpha eraser
  | 'polygon'        // Quick polygonal garbage matte
  | 'hand';          // Pan / zoom stage

export interface VideoMetadata {
  name: string;
  url: string;
  width: number;
  height: number;
  duration: number; // seconds
  fps: number;
  totalFrames: number;
  aspectRatio: number;
}

export interface SampleVideo {
  id: string;
  title: string;
  category: string;
  duration: string;
  fps: number;
  url: string;
  thumbnail: string;
  description: string;
  initialPrompt?: string;
}

export interface ExportSettings {
  format: 'png-zip' | 'fusion-setting' | 'webm-alpha' | 'single-png' | 'svg';
  matteType: 'whiteOnBlack' | 'cutoutTransparent' | 'blackOnWhite';
  resolution: 'original' | '1080p' | '720p';
  range: 'all' | 'inOut' | 'current';
  fps: number;
  includeMotionBlur: boolean;
}
