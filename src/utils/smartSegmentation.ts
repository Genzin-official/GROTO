import { Point, StrokeMarker } from '../types';

// Compute edge gradient map around a specific coordinate for Magnetic Lasso snapping
export function snapToStrongestEdge(
  imageData: ImageData,
  centerX: number,
  centerY: number,
  searchRadius: number = 18
): { x: number; y: number } {
  const { width, height, data } = imageData;
  let maxGrad = -1;
  let bestX = centerX;
  let bestY = centerY;

  const minX = Math.max(1, Math.floor(centerX - searchRadius));
  const maxX = Math.min(width - 2, Math.ceil(centerX + searchRadius));
  const minY = Math.max(1, Math.floor(centerY - searchRadius));
  const maxY = Math.min(height - 2, Math.ceil(centerY + searchRadius));

  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      // Sobel 3x3 approximate luminance gradient
      const getLum = (px: number, py: number) => {
        const idx = (py * width + px) * 4;
        return 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
      };

      const gx =
        -1 * getLum(x - 1, y - 1) + 1 * getLum(x + 1, y - 1) +
        -2 * getLum(x - 1, y)     + 2 * getLum(x + 1, y) +
        -1 * getLum(x - 1, y + 1) + 1 * getLum(x + 1, y + 1);

      const gy =
        -1 * getLum(x - 1, y - 1) - 2 * getLum(x, y - 1) - 1 * getLum(x + 1, y - 1) +
         1 * getLum(x - 1, y + 1) + 2 * getLum(x, y + 1) + 1 * getLum(x + 1, y + 1);

      const grad = Math.sqrt(gx * gx + gy * gy);

      // Add distance penalty to favor points closer to cursor
      const dist = Math.sqrt((x - centerX) ** 2 + (y - centerY) ** 2);
      const score = grad / (1 + dist * 0.15);

      if (score > maxGrad) {
        maxGrad = score;
        bestX = x;
        bestY = y;
      }
    }
  }

  return { x: bestX, y: bestY };
}

// Generate contour path around sample foreground & background markers (Magic Mask simulation)
export function generateSmartContourFromMarkers(
  imageData: ImageData,
  markers: StrokeMarker[]
): Point[] {
  const { width, height, data } = imageData;
  if (markers.length === 0) return [];

  const fgMarkers = markers.filter((m) => m.type === 'foreground');
  if (fgMarkers.length === 0) return [];

  // Find center of mass and bounding seed of foreground markers
  let avgX = 0;
  let avgY = 0;
  fgMarkers.forEach((m) => {
    avgX += m.x * width;
    avgY += m.y * height;
  });
  avgX /= fgMarkers.length;
  avgY /= fgMarkers.length;

  // Sample target color
  const sampleIdx = (Math.floor(avgY) * width + Math.floor(avgX)) * 4;
  const targetR = data[sampleIdx] || 128;
  const targetG = data[sampleIdx + 1] || 128;
  const targetB = data[sampleIdx + 2] || 128;

  // Generate an ellipse of sample points and raycast outward to edge gradients
  const numRays = 24;
  const points: Point[] = [];
  const maxRadius = Math.min(width, height) * 0.38;

  for (let i = 0; i < numRays; i++) {
    const angle = (i / numRays) * Math.PI * 2;
    const dirX = Math.cos(angle);
    const dirY = Math.sin(angle);

    let stopDist = maxRadius * 0.45; // Default fallback
    let lastColorDist = 0;

    for (let r = 8; r < maxRadius; r += 3) {
      const curX = Math.round(avgX + dirX * r);
      const curY = Math.round(avgY + dirY * r);

      if (curX < 2 || curX >= width - 2 || curY < 2 || curY >= height - 2) {
        stopDist = r;
        break;
      }

      const idx = (curY * width + curX) * 4;
      const rVal = data[idx];
      const gVal = data[idx + 1];
      const bVal = data[idx + 2];

      const cDist = Math.sqrt((rVal - targetR) ** 2 + (gVal - targetG) ** 2 + (bVal - targetB) ** 2);

      // Check for strong color change or background marker proximity
      const hitEdge = cDist > 65 && Math.abs(cDist - lastColorDist) > 12;
      lastColorDist = cDist;

      if (hitEdge) {
        stopDist = r;
        break;
      }
    }

    const finalX = Math.max(0, Math.min(width, avgX + dirX * stopDist));
    const finalY = Math.max(0, Math.min(height, avgY + dirY * stopDist));

    const normX = finalX / width;
    const normY = finalY / height;

    // Add smooth tangent handle
    const handleLen = (Math.PI * 2 * stopDist) / (numRays * 3 * width);
    const tanX = -Math.sin(angle) * handleLen;
    const tanY = Math.cos(angle) * (handleLen * (width / height));

    points.push({
      id: `pt_${i}_${Date.now()}`,
      x: normX,
      y: normY,
      handleIn: { x: normX - tanX, y: normY - tanY },
      handleOut: { x: normX + tanX, y: normY + tanY },
      isCorner: false,
    });
  }

  return points;
}

// Process alpha matte with feather, choke (erode/dilate), gamma, contrast, and invert
export function processAlphaMatte(
  sourceCanvas: HTMLCanvasElement,
  targetCanvas: HTMLCanvasElement,
  options: {
    feather: number;
    choke: number;
    gamma: number;
    contrast: number;
    invert: boolean;
  }
) {
  const { width, height } = sourceCanvas;
  targetCanvas.width = width;
  targetCanvas.height = height;

  const tCtx = targetCanvas.getContext('2d');
  if (!tCtx) return;

  // Apply feather via canvas filter blur
  tCtx.clearRect(0, 0, width, height);
  if (options.feather > 0) {
    tCtx.filter = `blur(${options.feather}px)`;
  } else {
    tCtx.filter = 'none';
  }
  tCtx.drawImage(sourceCanvas, 0, 0);
  tCtx.filter = 'none';

  // Pixel manipulation for Choke, Gamma, Contrast, Invert
  const imgData = tCtx.getImageData(0, 0, width, height);
  const data = imgData.data;
  const len = data.length;

  const chokeVal = options.choke; // -20 to +20
  const gamma = Math.max(0.1, options.gamma || 1.0);
  const contrast = options.contrast || 1.0;
  const invert = options.invert;

  // Lookup table for gamma & contrast to keep per-frame performance smooth at 60fps
  const lut = new Uint8Array(256);
  for (let i = 0; i < 256; i++) {
    let val = i / 255;
    // Choke threshold shift
    if (chokeVal !== 0) {
      val = Math.max(0, Math.min(1, val + (chokeVal / 100)));
    }
    // Contrast
    val = (val - 0.5) * contrast + 0.5;
    // Gamma
    val = Math.pow(Math.max(0, Math.min(1, val)), 1 / gamma);
    // Invert
    if (invert) {
      val = 1 - val;
    }
    lut[i] = Math.round(Math.max(0, Math.min(1, val)) * 255);
  }

  for (let i = 0; i < len; i += 4) {
    const a = data[i + 3];
    const newA = lut[a];
    data[i] = 255;     // White matte
    data[i + 1] = 255;
    data[i + 2] = 255;
    data[i + 3] = newA;
  }

  tCtx.putImageData(imgData, 0, 0);
}
