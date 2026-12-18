import { useRef, useEffect, useState, useCallback } from 'react';
import { ZoomIn, ZoomOut, Maximize } from 'lucide-react';
import EmptyState from './EmptyState';
import { ImageAdjustments, BackgroundMode, PrintSettings, CropArea } from '../types';
import { loadImage, applyAdjustments, generatePassportLayout, generateIDCardLayout } from '../utils/imageProcessing';

interface PassportPreviewProps {
  mode: 'passport'; sourceImage: string; adjustments: ImageAdjustments; bgMode: BackgroundMode;
  cropArea: CropArea | null; photoWidthMM: number; photoHeightMM: number; photoCount: number;
  printSettings: PrintSettings; borderEnabled: boolean; borderThickness: number;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
}

interface IDCardPreviewProps {
  mode: 'idcard'; frontImage: string | null; backImage: string | null; copies: number;
  printSettings: PrintSettings; borderEnabled: boolean; borderThickness: number;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
}

type PreviewProps = PassportPreviewProps | IDCardPreviewProps;

export default function PreviewCanvas(props: PreviewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(0.2);
  const [fitMode, setFitMode] = useState(false);
  const [isRendering, setIsRendering] = useState(false);
  const renderIdRef = useRef(0);

  const renderLayout = useCallback(async () => {
    const currentRenderId = ++renderIdRef.current;

    if (props.mode === 'passport') {
      const { sourceImage, adjustments, bgMode, cropArea, photoWidthMM, photoHeightMM,
        photoCount, printSettings, borderEnabled, borderThickness, canvasRef } = props;
      if (!sourceImage || !canvasRef.current) return;
      setIsRendering(true);
      try {
        const img = await loadImage(sourceImage);
        if (currentRenderId !== renderIdRef.current) return;
        const processCanvas = document.createElement('canvas');
        applyAdjustments(processCanvas, img, adjustments, cropArea, bgMode);
        const pw = printSettings.orientation === 'landscape' ? printSettings.paperHeight : printSettings.paperWidth;
        const ph = printSettings.orientation === 'landscape' ? printSettings.paperWidth : printSettings.paperHeight;
        const layoutCanvas = generatePassportLayout(processCanvas, photoWidthMM, photoHeightMM, pw, ph, printSettings.dpi, printSettings.marginMM, borderEnabled, borderThickness, photoCount);
        if (currentRenderId !== renderIdRef.current) return;
        const target = canvasRef.current;
        target.width = layoutCanvas.width;
        target.height = layoutCanvas.height;
        target.getContext('2d')!.drawImage(layoutCanvas, 0, 0);
      } catch (e) { console.error('Render error:', e); }
      finally { if (currentRenderId === renderIdRef.current) setIsRendering(false); }
    } else {
      const { frontImage, backImage, copies, printSettings, borderEnabled, borderThickness, canvasRef } = props;
      if (!canvasRef.current || (!frontImage && !backImage)) return;
      setIsRendering(true);
      try {
        let fc: HTMLCanvasElement | null = null, bc: HTMLCanvasElement | null = null;
        if (frontImage) { const img = await loadImage(frontImage); if (currentRenderId !== renderIdRef.current) return; fc = document.createElement('canvas'); fc.width = img.naturalWidth; fc.height = img.naturalHeight; fc.getContext('2d')!.drawImage(img, 0, 0); }
        if (backImage) { const img = await loadImage(backImage); if (currentRenderId !== renderIdRef.current) return; bc = document.createElement('canvas'); bc.width = img.naturalWidth; bc.height = img.naturalHeight; bc.getContext('2d')!.drawImage(img, 0, 0); }
        const pw = printSettings.paperWidth;
        const ph = printSettings.paperHeight;
        const layoutCanvas = generateIDCardLayout(fc, bc, pw, ph, printSettings.dpi, printSettings.marginMM, copies, borderEnabled, borderThickness);
        if (currentRenderId !== renderIdRef.current) return;
        const target = canvasRef.current;
        target.width = layoutCanvas.width;
        target.height = layoutCanvas.height;
        target.getContext('2d')!.drawImage(layoutCanvas, 0, 0);
      } catch (e) { console.error('Render error:', e); }
      finally { if (currentRenderId === renderIdRef.current) setIsRendering(false); }
    }
  }, [props]);

  // 300ms debounce — prevents freezing on slow PCs when settings change rapidly
  useEffect(() => { const t = setTimeout(renderLayout, 300); return () => clearTimeout(t); }, [renderLayout]);

  // Auto-fit zoom
  useEffect(() => {
    if (fitMode && containerRef.current && props.canvasRef.current) {
      const cont = containerRef.current, canv = props.canvasRef.current;
      if (canv.width === 0 || canv.height === 0 || cont.clientWidth === 0 || cont.clientHeight === 0) return;
      const pad = 60;
      const fitZ = Math.min((cont.clientWidth - pad) / canv.width, (cont.clientHeight - pad) / canv.height);
      setZoom(Math.max(0.02, fitZ));
    }
  }, [fitMode, isRendering, props.canvasRef]);

  useEffect(() => {
    const h = () => { if (fitMode) { setFitMode(false); setTimeout(() => setFitMode(true), 10); } };
    window.addEventListener('resize', h);
    return () => window.removeEventListener('resize', h);
  }, [fitMode]);

  const hasContent = props.mode === 'passport' ? !!(props as PassportPreviewProps).sourceImage : !!((props as IDCardPreviewProps).frontImage || (props as IDCardPreviewProps).backImage);
  const zoomStep = 0.05;

  return (
    <div className="flex-1 flex flex-col bg-slate-100 dark:bg-[#060609] relative overflow-hidden">
      {/* Toolbar */}
      <div className="flex items-center justify-between px-3 py-2 bg-white dark:bg-[#0f1117] border-b border-slate-200 dark:border-slate-800 z-10">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 truncate">
            {props.mode === 'passport' ? '📸 Passport' : '🪪 ID Card'}
          </span>
          {isRendering && (
            <div className="flex items-center gap-1.5 flex-shrink-0">
              <div className="w-3 h-3 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
              <span className="text-[10px] text-blue-500 hidden sm:inline">Rendering...</span>
            </div>
          )}
        </div>
        <div className="flex items-center gap-0.5">
          <button onClick={() => { setFitMode(false); setZoom(Math.max(0.05, +(zoom - zoomStep).toFixed(2))); }} className="p-1.5 sm:p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800" title="Zoom Out"><ZoomOut className="w-4 h-4 text-slate-500" /></button>
          <span className="text-[10px] sm:text-xs font-mono text-slate-500 w-10 sm:w-12 text-center tabular-nums">{Math.round(zoom * 100)}%</span>
          <button onClick={() => { setFitMode(false); setZoom(Math.min(2, +(zoom + zoomStep).toFixed(2))); }} className="p-1.5 sm:p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800" title="Zoom In"><ZoomIn className="w-4 h-4 text-slate-500" /></button>
          <div className="w-px h-4 bg-slate-200 dark:bg-slate-700 mx-0.5 hidden sm:block" />
          <button onClick={() => setFitMode(!fitMode)} className={`p-1.5 sm:p-2 rounded-lg ${fitMode ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400' : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500'}`} title="Fit"><Maximize className="w-4 h-4" /></button>
        </div>
      </div>

      {/* Canvas */}
      <div ref={containerRef} className="flex-1 overflow-hidden flex items-center justify-center p-2 sm:p-4">
        {!hasContent ? (
          <EmptyState mode={props.mode} />
        ) : (
          <div style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }} className="transition-transform duration-150">
            <canvas ref={props.canvasRef} className="bg-white max-w-none"
              style={{ imageRendering: zoom > 1 ? 'pixelated' : 'auto', boxShadow: '0 4px 24px rgba(0,0,0,0.12), 0 1px 4px rgba(0,0,0,0.08)', borderRadius: '2px' }} />
          </div>
        )}
      </div>

      {/* Status Bar */}
      {hasContent && props.canvasRef.current && (
        <div className="flex items-center justify-between px-3 py-1.5 bg-white dark:bg-[#0f1117] border-t border-slate-200 dark:border-slate-800 text-[10px] sm:text-xs font-medium">
          <span className="text-slate-500 font-mono tabular-nums">{props.canvasRef.current.width}×{props.canvasRef.current.height}</span>
          <span className="text-slate-400 dark:text-slate-600 truncate ml-2">
            {props.mode === 'passport' ? `${(props as PassportPreviewProps).photoWidthMM}×${(props as PassportPreviewProps).photoHeightMM}mm` : `${(props as IDCardPreviewProps).copies} copies`}
            {' • '}{(props.mode === 'passport' ? (props as PassportPreviewProps).printSettings : (props as IDCardPreviewProps).printSettings).dpi} DPI
          </span>
        </div>
      )}
    </div>
  );
}
