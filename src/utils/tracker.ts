import { Point } from '../types';

// Track spline points between two video frame image buffers using optical block matching
export function trackPointsBetweenFrames(
  prevImageData: ImageData,
  nextImageData: ImageData,
  points: Point[],
  searchRadius: number = 24,
  patchSize: number = 14
): Point[] {
  const { width, height, data: prevData } = prevImageData;
  const { data: nextData } = nextImageData;

  const halfPatch = Math.floor(patchSize / 2);
  const trackedPoints: Point[] = [];

  for (const pt of points) {
    const startX = Math.round(pt.x * width);
    const startY = Math.round(pt.y * height);

    // Calculate motion vector for point center
    const motion = findBestBlockMatch(
      prevData,
      nextData,
      width,
      height,
      startX,
      startY,
      searchRadius,
      halfPatch
    );

    const newX = Math.max(0, Math.min(width, startX + motion.dx)) / width;
    const newY = Math.max(0, Math.min(height, startY + motion.dy)) / height;

    const normDx = motion.dx / width;
    const normDy = motion.dy / height;

    const newPt: Point = {
      id: pt.id,
      x: newX,
      y: newY,
      isCorner: pt.isCorner,
    };

    if (pt.handleIn) {
      newPt.handleIn = {
        x: pt.handleIn.x + normDx,
        y: pt.handleIn.y + normDy,
      };
    }

    if (pt.handleOut) {
      newPt.handleOut = {
        x: pt.handleOut.x + normDx,
        y: pt.handleOut.y + normDy,
      };
    }

    trackedPoints.push(newPt);
  }

  return trackedPoints;
}

// Find local displacement with lowest Sum of Absolute Differences (SAD)
function findBestBlockMatch(
  prevData: Uint8ClampedArray,
  nextData: Uint8ClampedArray,
  width: number,
  height: number,
  cx: number,
  cy: number,
  searchRadius: number,
  halfPatch: number
): { dx: number; dy: number } {
  let minSAD = Infinity;
  let bestDx = 0;
  let bestDy = 0;

  // Boundary safety
  if (
    cx - halfPatch < 0 ||
    cx + halfPatch >= width ||
    cy - halfPatch < 0 ||
    cy + halfPatch >= height
  ) {
    return { dx: 0, dy: 0 };
  }

  // Pre-fetch template patch luminance
  const template: number[] = [];
  for (let py = -halfPatch; py <= halfPatch; py++) {
    for (let px = -halfPatch; px <= halfPatch; px++) {
      const idx = ((cy + py) * width + (cx + px)) * 4;
      template.push(0.299 * prevData[idx] + 0.587 * prevData[idx + 1] + 0.114 * prevData[idx + 2]);
    }
  }

  // Search window
  const minDx = Math.max(-searchRadius, -cx + halfPatch);
  const maxDx = Math.min(searchRadius, width - 1 - (cx + halfPatch));
  const minDy = Math.max(-searchRadius, -cy + halfPatch);
  const maxDy = Math.min(searchRadius, height - 1 - (cy + halfPatch));

  // Multi-step search for performance
  const step = 1;

  for (let dy = minDy; dy <= maxDy; dy += step) {
    for (let dx = minDx; dx <= maxDx; dx += step) {
      let sad = 0;
      let tIdx = 0;

      for (let py = -halfPatch; py <= halfPatch; py++) {
        for (let px = -halfPatch; px <= halfPatch; px++) {
          const nIdx = ((cy + dy + py) * width + (cx + dx + px)) * 4;
          const nextLum = 0.299 * nextData[nIdx] + 0.587 * nextData[nIdx + 1] + 0.114 * nextData[nIdx + 2];
          sad += Math.abs(template[tIdx++] - nextLum);

          if (sad >= minSAD) break; // Early termination
        }
        if (sad >= minSAD) break;
      }

      // Add mild center bias to prevent drift in flat areas
      const centerDist = Math.sqrt(dx * dx + dy * dy);
      const totalScore = sad + centerDist * 0.8;

      if (totalScore < minSAD) {
        minSAD = totalScore;
        bestDx = dx;
        bestDy = dy;
      }
    }
  }

  return { dx: bestDx, dy: bestDy };
}
