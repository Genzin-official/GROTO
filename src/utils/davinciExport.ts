import JSZip from 'jszip';
import { RotoLayer, VideoMetadata, ExportSettings } from '../types';
import { interpolatePoints } from './bezier';

// Generate DaVinci Resolve Fusion Node (.setting) text format
export function generateFusionSettingCode(
  layers: RotoLayer[],
  videoMeta: VideoMetadata,
  totalFrames: number
): string {
  const layer = layers.find((l) => l.visible) || layers[0];
  if (!layer) return '';

  const keyframeEntries = Object.entries(layer.keyframes)
    .map(([f, data]) => ({ frame: parseInt(f, 10), points: data.points }))
    .sort((a, b) => a.frame - b.frame);

  // Generate Fusion Polyline points
  let polylineContent = '';
  
  if (keyframeEntries.length > 0) {
    polylineContent = keyframeEntries
      .map(({ frame, points }) => {
        const ptString = points
          .map((p) => {
            // Fusion uses -0.5 to 0.5 or 0 to 1 depending on coordinates; standard Fusion Polyline is 0 to 1
            const fx = p.x.toFixed(5);
            const fy = (1 - p.y).toFixed(5); // Invert Y for Fusion coordinate system
            const lx = p.handleIn ? (p.handleIn.x - p.x).toFixed(5) : '0';
            const ly = p.handleIn ? (p.y - p.handleIn.y).toFixed(5) : '0';
            const rx = p.handleOut ? (p.handleOut.x - p.x).toFixed(5) : '0';
            const ry = p.handleOut ? (p.y - p.handleOut.y).toFixed(5) : '0';

            return `\t\t\t\t\t\t{ ${fx}, ${fy}, ${lx}, ${ly}, ${rx}, ${ry} },`;
          })
          .join('\n');

        return `\t\t\t\t[${frame}] = {
\t\t\t\t\tPoints = {
${ptString}
\t\t\t\t\t},
\t\t\t\t},`;
      })
      .join('\n');
  }

  const fusionCode = `{
\tTools = ordered() {
\t\tResolveMask_Polygon = PolygonMask {
\t\t\tNameSet = true,
\t\t\tInputs = {
\t\t\t\tFilter = Input { Value = FuID { "Fast Gaussian" }, },
\t\t\t\tSoftEdge = Input { Value = ${(layer.feather * 0.002).toFixed(4)}, },
\t\t\t\tBorderWidth = Input { Value = ${(layer.choke * 0.001).toFixed(4)}, },
\t\t\t\tInvert = Input { Value = ${layer.invert ? 1 : 0}, },
\t\t\t\tPolyline = Input {
\t\t\t\t\tSourceOp = "ResolveMask_Path",
\t\t\t\t\tSource = "Value",
\t\t\t\t},
\t\t\t\tPolylineClosed = Input { Value = 1, },
\t\t\t\tMaskWidth = Input { Value = ${videoMeta.width || 1920}, },
\t\t\t\tMaskHeight = Input { Value = ${videoMeta.height || 1080}, },
\t\t\t\tPixelAspect = Input { Value = { 1, 1 }, },
\t\t\t\tClippingMode = Input { Value = FuID { "None" }, },
\t\t\t},
\t\t\tViewInfo = OperatorInfo { Pos = { 495, 82.5 } },
\t\t},
\t\tResolveMask_Path = BezierSpline {
\t\t\tSplineColor = { R = 0, G = 255, B = 160 },
\t\t\tNameSet = true,
\t\t\tInputs = {
\t\t\t\tKeyFrames = {
${polylineContent || '\t\t\t\t\t-- No keyframes recorded'}
\t\t\t\t},
\t\t\t},
\t\t},
\t\tResolveMask_MatteControl = MatteControl {
\t\t\tInputs = {
\t\t\t\tMatteCombine = Input { Value = FuID { "CombineCopy" }, },
\t\t\t\tFilter = Input { Value = FuID { "Fast Gaussian" }, },
\t\t\t\tMatteBlur = Input { Value = ${(layer.feather * 0.001).toFixed(4)}, },
\t\t\t\tMatteContractExpand = Input { Value = ${(layer.choke * 0.002).toFixed(4)}, },
\t\t\t\tMatteGamma = Input { Value = ${layer.gamma.toFixed(2)}, },
\t\t\t\tBackground = Input {
\t\t\t\t\tSourceOp = "MediaIn1",
\t\t\t\t\tSource = "Output",
\t\t\t\t},
\t\t\t\tForeground = Input {
\t\t\t\t\tSourceOp = "ResolveMask_Polygon",
\t\t\t\t\tSource = "Mask",
\t\t\t\t},
\t\t\t},
\t\t\tViewInfo = OperatorInfo { Pos = { 605, 82.5 } },
\t\t}
\t}
}`;

  return fusionCode;
}

// Export PNG Sequence as a ZIP file formatted for DaVinci Resolve Media Pool auto-sequence detection
export async function exportPNGSequenceZip(
  renderFrameFn: (frame: number) => Promise<Blob | null>,
  totalFrames: number,
  startFrame: number = 0,
  endFrame: number = totalFrames - 1,
  onProgress?: (current: number, total: number, status: string) => void
): Promise<Blob> {
  const zip = new JSZip();
  const folder = zip.folder('ResolveMask_Matte_Sequence');
  const count = endFrame - startFrame + 1;

  for (let f = startFrame; f <= endFrame; f++) {
    const relativeIndex = f - startFrame;
    if (onProgress) {
      onProgress(relativeIndex + 1, count, `Rendering frame ${f} of ${endFrame}...`);
    }

    const blob = await renderFrameFn(f);
    if (blob && folder) {
      // 5-digit zero padding for DaVinci Resolve image sequence naming convention
      const paddedIndex = String(f).padStart(5, '0');
      const filename = `ResolveMask_Matte_${paddedIndex}.png`;
      folder.file(filename, blob);
    }
  }

  if (onProgress) {
    onProgress(count, count, 'Compressing ZIP package for DaVinci Resolve...');
  }

  return await zip.generateAsync({ type: 'blob' }, (metadata) => {
    if (onProgress) {
      onProgress(Math.round(metadata.percent), 100, `Compressing ZIP: ${Math.round(metadata.percent)}%`);
    }
  });
}
