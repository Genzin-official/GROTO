import { Point } from '../types';

export function distance(p1: { x: number; y: number }, p2: { x: number; y: number }): number {
  const dx = p1.x - p2.x;
  const dy = p1.y - p2.y;
  return Math.sqrt(dx * dx + dy * dy);
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function lerpPoint(p1: Point, p2: Point, t: number): Point {
  const result: Point = {
    id: p1.id,
    x: lerp(p1.x, p2.x, t),
    y: lerp(p1.y, p2.y, t),
    isCorner: p1.isCorner,
  };

  if (p1.handleIn && p2.handleIn) {
    result.handleIn = {
      x: lerp(p1.handleIn.x, p2.handleIn.x, t),
      y: lerp(p1.handleIn.y, p2.handleIn.y, t),
    };
  } else if (p1.handleIn) {
    result.handleIn = { ...p1.handleIn };
  } else if (p2.handleIn) {
    result.handleIn = { ...p2.handleIn };
  }

  if (p1.handleOut && p2.handleOut) {
    result.handleOut = {
      x: lerp(p1.handleOut.x, p2.handleOut.x, t),
      y: lerp(p1.handleOut.y, p2.handleOut.y, t),
    };
  } else if (p1.handleOut) {
    result.handleOut = { ...p1.handleOut };
  } else if (p2.handleOut) {
    result.handleOut = { ...p2.handleOut };
  }

  return result;
}

export function interpolatePoints(pointsA: Point[], pointsB: Point[], t: number): Point[] {
  if (!pointsA || pointsA.length === 0) return pointsB || [];
  if (!pointsB || pointsB.length === 0) return pointsA || [];

  const count = Math.max(pointsA.length, pointsB.length);
  const result: Point[] = [];

  for (let i = 0; i < count; i++) {
    const pA = pointsA[i % pointsA.length];
    const pB = pointsB[i % pointsB.length];
    result.push(lerpPoint(pA, pB, t));
  }

  return result;
}

// Convert normalized coordinates (0..1) to canvas coordinates
export function toCanvasCoords(norm: { x: number; y: number }, width: number, height: number): { x: number; y: number } {
  return {
    x: norm.x * width,
    y: norm.y * height,
  };
}

// Convert canvas coordinates to normalized (0..1)
export function toNormalizedCoords(canvas: { x: number; y: number }, width: number, height: number): { x: number; y: number } {
  return {
    x: Math.max(0, Math.min(1, canvas.x / width)),
    y: Math.max(0, Math.min(1, canvas.y / height)),
  };
}

// Draw Bezier Path on standard 2D context
export function drawBezierPath(
  ctx: CanvasRenderingContext2D,
  points: Point[],
  closed: boolean,
  width: number,
  height: number
) {
  if (points.length === 0) return;

  ctx.beginPath();
  const first = toCanvasCoords(points[0], width, height);
  ctx.moveTo(first.x, first.y);

  for (let i = 0; i < points.length - 1; i++) {
    const current = points[i];
    const next = points[i + 1];

    const cPos = toCanvasCoords(current, width, height);
    const nPos = toCanvasCoords(next, width, height);

    const cp1 = current.handleOut 
      ? toCanvasCoords(current.handleOut, width, height)
      : cPos;
    const cp2 = next.handleIn
      ? toCanvasCoords(next.handleIn, width, height)
      : nPos;

    if (current.handleOut || next.handleIn) {
      ctx.bezierCurveTo(cp1.x, cp1.y, cp2.x, cp2.y, nPos.x, nPos.y);
    } else {
      ctx.lineTo(nPos.x, nPos.y);
    }
  }

  if (closed && points.length > 2) {
    const last = points[points.length - 1];
    const first = points[0];
    const lPos = toCanvasCoords(last, width, height);
    const fPos = toCanvasCoords(first, width, height);

    const cp1 = last.handleOut ? toCanvasCoords(last.handleOut, width, height) : lPos;
    const cp2 = first.handleIn ? toCanvasCoords(first.handleIn, width, height) : fPos;

    if (last.handleOut || first.handleIn) {
      ctx.bezierCurveTo(cp1.x, cp1.y, cp2.x, cp2.y, fPos.x, fPos.y);
    } else {
      ctx.closePath();
    }
    ctx.closePath();
  }
}

// Find closest point on spline or vertex
export function findClosestVertex(
  points: Point[],
  clickPoint: { x: number; y: number },
  thresholdNorm: number = 0.02
): { index: number; point: Point; isHandle?: 'in' | 'out' } | null {
  let closestIndex = -1;
  let minDistance = Infinity;

  // First check handle points if any
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    if (p.handleIn) {
      const dIn = distance(p.handleIn, clickPoint);
      if (dIn < thresholdNorm && dIn < minDistance) {
        return { index: i, point: p, isHandle: 'in' };
      }
    }
    if (p.handleOut) {
      const dOut = distance(p.handleOut, clickPoint);
      if (dOut < thresholdNorm && dOut < minDistance) {
        return { index: i, point: p, isHandle: 'out' };
      }
    }

    const d = distance(p, clickPoint);
    if (d < minDistance && d < thresholdNorm) {
      minDistance = d;
      closestIndex = i;
    }
  }

  if (closestIndex !== -1) {
    return { index: closestIndex, point: points[closestIndex] };
  }

  return null;
}

// Test if point is inside closed polygon (normalized 0..1)
export function isPointInPolygon(point: { x: number; y: number }, polygon: Point[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x, yi = polygon[i].y;
    const xj = polygon[j].x, yj = polygon[j].y;

    const intersect = ((yi > point.y) !== (yj > point.y))
        && (point.x < (xj - xi) * (point.y - yi) / (yj - yi) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

// Convert points array to SVG Path string (0..1 normalized or scaled)
export function pointsToSVGPath(points: Point[], closed: boolean, width: number = 1, height: number = 1): string {
  if (points.length === 0) return '';

  let d = `M ${points[0].x * width} ${points[0].y * height} `;
  for (let i = 0; i < points.length - 1; i++) {
    const current = points[i];
    const next = points[i + 1];

    if (current.handleOut || next.handleIn) {
      const cp1x = (current.handleOut?.x ?? current.x) * width;
      const cp1y = (current.handleOut?.y ?? current.y) * height;
      const cp2x = (next.handleIn?.x ?? next.x) * width;
      const cp2y = (next.handleIn?.y ?? next.y) * height;
      const nx = next.x * width;
      const ny = next.y * height;
      d += `C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${nx.toFixed(2)} ${ny.toFixed(2)} `;
    } else {
      d += `L ${(next.x * width).toFixed(2)} ${(next.y * height).toFixed(2)} `;
    }
  }

  if (closed && points.length > 2) {
    const last = points[points.length - 1];
    const first = points[0];
    if (last.handleOut || first.handleIn) {
      const cp1x = (last.handleOut?.x ?? last.x) * width;
      const cp1y = (last.handleOut?.y ?? last.y) * height;
      const cp2x = (first.handleIn?.x ?? first.x) * width;
      const cp2y = (first.handleIn?.y ?? first.y) * height;
      const fx = first.x * width;
      const fy = first.y * height;
      d += `C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${fx.toFixed(2)} ${fy.toFixed(2)} Z`;
    } else {
      d += 'Z';
    }
  }

  return d.trim();
}
