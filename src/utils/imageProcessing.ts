import { ImageAdjustments, BackgroundMode, CropArea } from '../types';

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

export function applyAdjustments(
  canvas: HTMLCanvasElement,
  img: HTMLImageElement,
  adjustments: ImageAdjustments,
  cropArea?: CropArea | null,
  bgMode?: BackgroundMode
): HTMLCanvasElement {
  const ctx = canvas.getContext('2d')!;

  // Determine source dimensions with safety checks
  const sx = cropArea ? Math.max(0, cropArea.x) : 0;
  const sy = cropArea ? Math.max(0, cropArea.y) : 0;
  const sw = cropArea ? Math.min(cropArea.width, img.naturalWidth - sx) : img.naturalWidth;
  const sh = cropArea ? Math.min(cropArea.height, img.naturalHeight - sy) : img.naturalHeight;

  if (sw <= 0 || sh <= 0) {
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    ctx.drawImage(img, 0, 0);
    return canvas;
  }

  const rad = (adjustments.rotation * Math.PI) / 180;
  const isRotated90 = Math.abs(adjustments.rotation) === 90 || Math.abs(adjustments.rotation) === 270;

  if (isRotated90) {
    canvas.width = sh;
    canvas.height = sw;
  } else {
    canvas.width = sw;
    canvas.height = sh;
  }

  ctx.save();

  // Background
  if (bgMode === 'white') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  } else if (bgMode === 'lightblue') {
    ctx.fillStyle = '#D6EAF8';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate(rad);

  const scaleX = adjustments.flipH ? -1 : 1;
  const scaleY = adjustments.flipV ? -1 : 1;
  ctx.scale(scaleX, scaleY);

  // CSS filters
  const filters: string[] = [];
  if (adjustments.brightness !== 100) filters.push(`brightness(${adjustments.brightness}%)`);
  if (adjustments.contrast !== 100) filters.push(`contrast(${adjustments.contrast}%)`);
  if (adjustments.saturation !== 100) filters.push(`saturate(${adjustments.saturation}%)`);
  if (filters.length > 0) ctx.filter = filters.join(' ');

  // HIGH QUALITY: disable smoothing for 1:1 pixel copy
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  ctx.drawImage(img, sx, sy, sw, sh, -sw / 2, -sh / 2, sw, sh);
  ctx.restore();

  if (adjustments.sharpness > 0) {
    applySharpen(ctx, canvas.width, canvas.height, adjustments.sharpness / 100);
  }

  return canvas;
}

function applySharpen(ctx: CanvasRenderingContext2D, w: number, h: number, amount: number) {
  if (amount <= 0) return;

  const imageData = ctx.getImageData(0, 0, w, h);
  const data = imageData.data;
  const copy = new Uint8ClampedArray(data);

  const factor = amount * 0.5;
  const kernel = [
    0, -factor, 0,
    -factor, 1 + 4 * factor, -factor,
    0, -factor, 0
  ];

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      for (let c = 0; c < 3; c++) {
        let val = 0;
        for (let ky = -1; ky <= 1; ky++) {
          for (let kx = -1; kx <= 1; kx++) {
            const idx = ((y + ky) * w + (x + kx)) * 4 + c;
            val += copy[idx] * kernel[(ky + 1) * 3 + (kx + 1)];
          }
        }
        data[(y * w + x) * 4 + c] = Math.max(0, Math.min(255, val));
      }
    }
  }

  ctx.putImageData(imageData, 0, 0);
}

export function generatePassportLayout(
  processedCanvas: HTMLCanvasElement,
  photoWidthMM: number,
  photoHeightMM: number,
  paperWidthInch: number,
  paperHeightInch: number,
  dpi: number,
  marginMM: number,
  borderEnabled: boolean,
  borderThickness: number,
  photoCount: number = 8
): HTMLCanvasElement {
  const layoutCanvas = document.createElement('canvas');
  const paperWidthPx = Math.round(paperWidthInch * dpi);
  const paperHeightPx = Math.round(paperHeightInch * dpi);

  layoutCanvas.width = paperWidthPx;
  layoutCanvas.height = paperHeightPx;

  const ctx = layoutCanvas.getContext('2d')!;
  // HIGH QUALITY rendering
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, paperWidthPx, paperHeightPx);

  const mmToPx = dpi / 25.4;
  const photoW = Math.round(photoWidthMM * mmToPx);
  const photoH = Math.round(photoHeightMM * mmToPx);
  const margin = Math.round(marginMM * mmToPx);
  const borderPx = borderEnabled ? Math.round(borderThickness * mmToPx * 0.3) : 0;

  const cellW = photoW + borderPx * 2;
  const cellH = photoH + borderPx * 2;
  const gap = Math.max(margin, Math.round(2 * mmToPx));
  
  const cols = Math.max(1, Math.floor((paperWidthPx - margin * 2 + gap) / (cellW + gap)));
  const rows = Math.max(1, Math.floor((paperHeightPx - margin * 2 + gap) / (cellH + gap)));

  const totalSlots = cols * rows;
  const count = Math.min(photoCount, totalSlots);

  const gridW = cols * cellW + (cols - 1) * gap;
  const gridH = rows * cellH + (rows - 1) * gap;
  const startX = Math.round((paperWidthPx - gridW) / 2);
  const startY = Math.round((paperHeightPx - gridH) / 2);

  let placed = 0;
  for (let r = 0; r < rows && placed < count; r++) {
    for (let c = 0; c < cols && placed < count; c++) {
      const x = startX + c * (cellW + gap);
      const y = startY + r * (cellH + gap);

      if (borderEnabled && borderPx > 0) {
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = borderPx;
        ctx.strokeRect(x + borderPx / 2, y + borderPx / 2, cellW - borderPx, cellH - borderPx);
      }

      ctx.drawImage(processedCanvas, x + borderPx, y + borderPx, photoW, photoH);
      placed++;
    }
  }

  return layoutCanvas;
}

export function generateIDCardLayout(
  frontCanvas: HTMLCanvasElement | null,
  backCanvas: HTMLCanvasElement | null,
  paperWidthInch: number,
  paperHeightInch: number,
  dpi: number,
  marginMM: number,
  copies: number,
  borderEnabled: boolean,
  borderThickness: number
): HTMLCanvasElement {
  const layoutCanvas = document.createElement('canvas');
  const paperWidthPx = Math.round(paperWidthInch * dpi);
  const paperHeightPx = Math.round(paperHeightInch * dpi);

  layoutCanvas.width = paperWidthPx;
  layoutCanvas.height = paperHeightPx;

  const ctx = layoutCanvas.getContext('2d')!;
  // HIGH QUALITY rendering
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, paperWidthPx, paperHeightPx);

  if (!frontCanvas && !backCanvas) return layoutCanvas;

  const mmToPx = dpi / 25.4;
  const margin = Math.round(Math.max(marginMM, 3) * mmToPx);
  const borderPx = borderEnabled ? Math.round(borderThickness * mmToPx * 0.3) : 0;

  const hasFront = !!frontCanvas;
  const hasBack = !!backCanvas;
  const hasBoth = hasFront && hasBack;

  // For "best fit" like Aadhaar card: use image aspect ratio to fill paper width
  const refCanvas = hasFront ? frontCanvas! : backCanvas!;
  const imgAspect = refCanvas.width / refCanvas.height; // e.g. ~1.585 for standard ID

  // Card fills paper width with small margin on each side
  const availableW = paperWidthPx - margin * 2;
  const cardW = availableW - borderPx * 2;
  const cardH = Math.round(cardW / imgAspect);

  const cellW = cardW + borderPx * 2;
  const cellH = cardH + borderPx * 2;
  // Gap between front and back for the cut line
  const cutGap = Math.round(6 * mmToPx);

  if (hasBoth) {
    const pairH = cellH * 2 + cutGap;
    
    // How many pairs fit vertically
    const rowsOfPairs = Math.max(1, Math.floor((paperHeightPx - margin * 2 + cutGap) / (pairH + cutGap)));
    const pairCount = Math.min(copies, rowsOfPairs);

    const gridH = pairCount * pairH + (pairCount - 1) * cutGap;
    const startX = margin;
    const startY = Math.round((paperHeightPx - gridH) / 2);

    for (let pr = 0; pr < pairCount; pr++) {
      const yFront = startY + pr * (pairH + cutGap);
      const yBack = yFront + cellH + cutGap;

      // Draw Front
      if (borderEnabled && borderPx > 0) {
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = borderPx;
        ctx.strokeRect(startX + borderPx/2, yFront + borderPx/2, cellW - borderPx, cellH - borderPx);
      }
      ctx.drawImage(frontCanvas!, startX + borderPx, yFront + borderPx, cardW, cardH);

      // Draw Back
      if (borderEnabled && borderPx > 0) {
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = borderPx;
        ctx.strokeRect(startX + borderPx/2, yBack + borderPx/2, cellW - borderPx, cellH - borderPx);
      }
      ctx.drawImage(backCanvas!, startX + borderPx, yBack + borderPx, cardW, cardH);

      // Draw "✂ cut line" dashed line between front and back
      const lineY = yFront + cellH + cutGap / 2;
      ctx.setLineDash([Math.round(2*mmToPx), Math.round(2*mmToPx)]);
      ctx.strokeStyle = '#bbbbbb';
      ctx.lineWidth = Math.round(0.4 * mmToPx);
      ctx.beginPath();
      ctx.moveTo(margin - Math.round(1*mmToPx), lineY);
      ctx.lineTo(paperWidthPx - margin + Math.round(1*mmToPx), lineY);
      ctx.stroke();
      ctx.setLineDash([]);

      // "✂ cut line" text label
      ctx.font = `${Math.round(1.8 * mmToPx)}px Arial, sans-serif`;
      ctx.fillStyle = '#cccccc';
      ctx.textAlign = 'center';
      ctx.fillText('✂ cut line ✂', paperWidthPx / 2, lineY - Math.round(1.2 * mmToPx));
      ctx.textAlign = 'start';
    }
  } else {
    const singleCanvas = hasFront ? frontCanvas! : backCanvas!;
    // For single side: stack vertically
    const maxRows = Math.max(1, Math.floor((paperHeightPx - margin * 2 + cutGap) / (cellH + cutGap)));
    const count = Math.min(copies, maxRows);

    const gridH = count * cellH + (count - 1) * cutGap;
    const startX = margin;
    const startY = Math.round((paperHeightPx - gridH) / 2);

    for (let r = 0; r < count; r++) {
      const y = startY + r * (cellH + cutGap);
      if (borderEnabled && borderPx > 0) {
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = borderPx;
        ctx.strokeRect(startX + borderPx/2, y + borderPx/2, cellW - borderPx, cellH - borderPx);
      }
      ctx.drawImage(singleCanvas, startX + borderPx, y + borderPx, cardW, cardH);
    }
  }

  return layoutCanvas;
}

export function canvasToBlob(canvas: HTMLCanvasElement, type: string = 'image/png', quality: number = 1): Promise<Blob> {
  return new Promise((resolve, reject) => {
    try {
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error('Canvas to blob failed'));
        },
        type,
        quality
      );
    } catch (err) {
      reject(new Error(`Canvas to blob failed: ${err}`));
    }
  });
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
