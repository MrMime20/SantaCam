import type { MotionZone } from '../types';

export interface FrameAnalysis {
  /** Percentage of pixels that changed vs previous frame (0..100) */
  changedPct: number;
  /** Percentage of changed pixels strictly inside watchZone, or null if no zone */
  zoneChangedPct: number | null;
  /** Percentage of pixels with strong red-channel dominance (0..100) */
  redPct: number;
  /** Average brightness delta (signed) vs previous frame */
  brightnessDelta: number;
  /** True if a previous frame was compared */
  hasDiff: boolean;
  /** PNG data URL of the pixel-difference heatmap */
  diffMapUrl: string | null;
  /** PNG data URL highlighting red-channel dominant pixels */
  redMaskUrl: string;
  /** 16x9 boolean matrix showing which grid cells detected motion */
  gridCells: boolean[];
  /** Number of active cells out of 144 */
  activeCellCount: number;
}

const ANALYSIS_W = 160;
const ANALYSIS_H = 90;
const GRID_COLS = 16;
const GRID_ROWS = 9;

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (!src.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  targetW: number,
  targetH: number
) {
  const iw = img.naturalWidth || img.width || targetW;
  const ih = img.naturalHeight || img.height || targetH;
  const imgAspect = iw / ih;
  const targetAspect = targetW / targetH;

  let sx = 0;
  let sy = 0;
  let sw = iw;
  let sh = ih;

  if (imgAspect > targetAspect) {
    sw = ih * targetAspect;
    sx = (iw - sw) / 2;
  } else if (imgAspect < targetAspect) {
    sh = iw / targetAspect;
    sy = (ih - sh) / 2;
  }

  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
}

/**
 * Downscales an uploaded photo so several multi-frame burst shots fit cleanly in localStorage.
 */
export async function compressUploadedImage(file: File, maxWidth = 1080, quality = 0.8): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Could not read file'));
    };
    reader.onerror = () => reject(new Error('File read error'));
    reader.readAsDataURL(file);
  });

  // Keep SVG uploads as-is
  if (file.type === 'image/svg+xml') {
    return dataUrl;
  }

  const img = await loadImageElement(dataUrl);
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const scale = w > maxWidth ? maxWidth / w : 1;

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return dataUrl;

  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', quality);
}

/**
 * Runs genuine pixel-level analysis on a frame (and optional previous frame):
 * - Frame-to-frame luminance diff heatmap
 * - Red-suit RGB channel mask
 * - 16x9 motion grid cells
 * - Brightness shift & watch-zone change %
 */
export async function analyzeFrameSequence(
  currentSrc: string,
  prevSrc: string | null,
  watchZone: MotionZone | null
): Promise<FrameAnalysis> {
  const currentImg = await loadImageElement(currentSrc);
  const curCanvas = document.createElement('canvas');
  curCanvas.width = ANALYSIS_W;
  curCanvas.height = ANALYSIS_H;
  const curCtx = curCanvas.getContext('2d', { willReadFrequently: true });
  if (!curCtx) {
    throw new Error('Canvas unavailable');
  }

  drawCover(curCtx, currentImg, ANALYSIS_W, ANALYSIS_H);
  const curData = curCtx.getImageData(0, 0, ANALYSIS_W, ANALYSIS_H).data;

  // Build real red-channel dominance mask
  const redCanvas = document.createElement('canvas');
  redCanvas.width = ANALYSIS_W;
  redCanvas.height = ANALYSIS_H;
  const redCtx = redCanvas.getContext('2d');
  const redImgData = redCtx ? redCtx.createImageData(ANALYSIS_W, ANALYSIS_H) : null;

  let redPixels = 0;
  let totalLum = 0;
  const totalPixels = ANALYSIS_W * ANALYSIS_H;

  for (let i = 0; i < curData.length; i += 4) {
    const r = curData[i];
    const g = curData[i + 1];
    const b = curData[i + 2];
    totalLum += r * 0.299 + g * 0.587 + b * 0.114;

    // Detect saturated reds (tuned for warm/dim indoor photos of a red coat or hat)
    const isRed = r > 78 && r > g * 1.38 && r > b * 1.42 && r - Math.max(g, b) > 28;
    if (isRed) redPixels++;

    if (redImgData) {
      if (isRed) {
        redImgData.data[i] = 235;
        redImgData.data[i + 1] = 74;
        redImgData.data[i + 2] = 56;
        redImgData.data[i + 3] = 215;
      } else {
        redImgData.data[i] = 0;
        redImgData.data[i + 1] = 0;
        redImgData.data[i + 2] = 0;
        redImgData.data[i + 3] = 105;
      }
    }
  }

  let redMaskUrl = '';
  if (redCtx && redImgData) {
    redCtx.putImageData(redImgData, 0, 0);
    redMaskUrl = redCanvas.toDataURL('image/png');
  }

  const avgLum = totalLum / totalPixels;
  const redPct = Number(((redPixels / totalPixels) * 100).toFixed(1));

  // If no previous frame, skip diff heatmap
  if (!prevSrc) {
    return {
      changedPct: 0,
      zoneChangedPct: watchZone ? 0 : null,
      redPct,
      brightnessDelta: 0,
      hasDiff: false,
      diffMapUrl: null,
      redMaskUrl,
      gridCells: new Array<boolean>(GRID_COLS * GRID_ROWS).fill(false),
      activeCellCount: 0,
    };
  }

  const prevImg = await loadImageElement(prevSrc);
  const prevCanvas = document.createElement('canvas');
  prevCanvas.width = ANALYSIS_W;
  prevCanvas.height = ANALYSIS_H;
  const prevCtx = prevCanvas.getContext('2d', { willReadFrequently: true });
  if (!prevCtx) {
    return {
      changedPct: 0,
      zoneChangedPct: watchZone ? 0 : null,
      redPct,
      brightnessDelta: 0,
      hasDiff: false,
      diffMapUrl: null,
      redMaskUrl,
      gridCells: new Array<boolean>(GRID_COLS * GRID_ROWS).fill(false),
      activeCellCount: 0,
    };
  }

  drawCover(prevCtx, prevImg, ANALYSIS_W, ANALYSIS_H);
  const prevData = prevCtx.getImageData(0, 0, ANALYSIS_W, ANALYSIS_H).data;

  const diffCanvas = document.createElement('canvas');
  diffCanvas.width = ANALYSIS_W;
  diffCanvas.height = ANALYSIS_H;
  const diffCtx = diffCanvas.getContext('2d');
  const diffImgData = diffCtx ? diffCtx.createImageData(ANALYSIS_W, ANALYSIS_H) : null;

  const x0 = watchZone ? Math.max(0, Math.floor(watchZone.x * ANALYSIS_W)) : 0;
  const y0 = watchZone ? Math.max(0, Math.floor(watchZone.y * ANALYSIS_H)) : 0;
  const x1 = watchZone ? Math.min(ANALYSIS_W, Math.ceil((watchZone.x + watchZone.w) * ANALYSIS_W)) : ANALYSIS_W;
  const y1 = watchZone ? Math.min(ANALYSIS_H, Math.ceil((watchZone.y + watchZone.h) * ANALYSIS_H)) : ANALYSIS_H;

  const cellDiffs = new Array<number>(GRID_COLS * GRID_ROWS).fill(0);
  const cellCounts = new Array<number>(GRID_COLS * GRID_ROWS).fill(0);

  let diffPixels = 0;
  let zoneDiffPixels = 0;
  let zoneTotalPixels = 0;
  let prevTotalLum = 0;

  for (let y = 0; y < ANALYSIS_H; y++) {
    const row = Math.floor((y / ANALYSIS_H) * GRID_ROWS);
    for (let x = 0; x < ANALYSIS_W; x++) {
      const col = Math.floor((x / ANALYSIS_W) * GRID_COLS);
      const cellIdx = row * GRID_COLS + col;
      const i = (y * ANALYSIS_W + x) * 4;

      const lumCur = curData[i] * 0.299 + curData[i + 1] * 0.587 + curData[i + 2] * 0.114;
      const lumPrev = prevData[i] * 0.299 + prevData[i + 1] * 0.587 + prevData[i + 2] * 0.114;
      prevTotalLum += lumPrev;

      const delta = Math.abs(lumCur - lumPrev);
      const colorDelta =
        Math.abs(curData[i] - prevData[i]) +
        Math.abs(curData[i + 1] - prevData[i + 1]) +
        Math.abs(curData[i + 2] - prevData[i + 2]);
      const combined = Math.max(delta, colorDelta / 2.2);

      const changed = combined > 24;
      if (changed) {
        diffPixels++;
        cellDiffs[cellIdx]++;
      }
      cellCounts[cellIdx]++;

      if (watchZone && x >= x0 && x < x1 && y >= y0 && y < y1) {
        zoneTotalPixels++;
        if (changed) zoneDiffPixels++;
      }

      if (diffImgData) {
        if (combined > 56) {
          // Strong change: bright amber-white
          diffImgData.data[i] = 248;
          diffImgData.data[i + 1] = 201;
          diffImgData.data[i + 2] = 98;
          diffImgData.data[i + 3] = 225;
        } else if (combined > 24) {
          // Moderate change: ember orange/red
          diffImgData.data[i] = 216;
          diffImgData.data[i + 1] = 96;
          diffImgData.data[i + 2] = 48;
          diffImgData.data[i + 3] = 175;
        } else {
          // Unchanged background dimmed
          diffImgData.data[i] = 8;
          diffImgData.data[i + 1] = 14;
          diffImgData.data[i + 2] = 12;
          diffImgData.data[i + 3] = 155;
        }
      }
    }
  }

  let diffMapUrl: string | null = null;
  if (diffCtx && diffImgData) {
    diffCtx.putImageData(diffImgData, 0, 0);
    diffMapUrl = diffCanvas.toDataURL('image/png');
  }

  const gridCells = cellDiffs.map((count, idx) =>
    cellCounts[idx] > 0 ? count / cellCounts[idx] > 0.14 : false
  );
  const activeCellCount = gridCells.filter(Boolean).length;

  const avgPrevLum = prevTotalLum / totalPixels;
  const brightnessDelta = Math.round(avgLum - avgPrevLum);
  const changedPct = Number(((diffPixels / totalPixels) * 100).toFixed(1));
  const zoneChangedPct =
    watchZone && zoneTotalPixels > 0
      ? Number(((zoneDiffPixels / zoneTotalPixels) * 100).toFixed(1))
      : null;

  return {
    changedPct,
    zoneChangedPct,
    redPct,
    brightnessDelta,
    hasDiff: true,
    diffMapUrl,
    redMaskUrl,
    gridCells,
    activeCellCount,
  };
}
