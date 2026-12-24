import { useRef, useEffect, useState, useCallback } from 'react';
import { ZoomIn, ZoomOut, Maximize } from 'lucide-react';
import EmptyState from './EmptyState';
import { ImageAdjustments, BackgroundMode, PrintSettings, CropArea } from '../types';
import { loadImage, applyAdjustments, generatePassportLayout, generateIDCardLayout } from '../utils/imageProcessing';

interface PassportPreviewProps {
  mode: 'passport';
  sourceImage: string;
  adjustments: ImageAdjustments;
  bgMode: BackgroundMode;
  cropArea: CropArea | null;
  photoWidthMM: number;
  photoHeightMM: number;
  photoCount: number;
  printSettings: PrintSettings;
  borderEnabled: boolean;
  borderThickness: number;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
}

interface IDCardPreviewProps {
  mode: 'idcard';
  frontImage: string | null;
  backImage: string | null;
  copies: number;
  printSettings: PrintSettings;
  borderEnabled: boolean;
  borderThickness: number;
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
      const { sourceImage, adjustments, bgMode, cropArea, photoWidthMM, photoHeightMM, photoCount, printSettings, borderEnabled, borderThickness, canvasRef } = props;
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
      } catch (e) {
        console.error('Render error:', e);
      } finally {
        if (currentRenderId === renderIdRef.current) setIsRendering(false);
      }
    } else {
      const { frontImage, backImage, copies, printSettings, borderEnabled, borderThickness, canvasRef } = props;
      if (!canvasRef.current || (!frontImage && !backImage)) return;
      setIsRendering(true);
      try {
        let fc: HTMLCanvasElement | null = null;
        let bc: HTMLCanvasElement | null = null;
        if (frontImage) {
          const img = await loadImage(frontImage);
          if (currentRenderId !== renderIdRef.current) return;
          fc = document.createElement('canvas'); fc.width = img.naturalWidth; fc.height = img.naturalHeight;
          fc.getContext('2d')!.drawImage(img, 0, 0);
        }
        if (backImage) {
          const img = await loadImage(backImage);
          if (currentRenderId !== renderIdRef.current) return;
          bc = document.createElement('canvas'); bc.width = img.naturalWidth; bc.height = img.naturalHeight;
          bc.getContext('2d')!.drawImage(img, 0, 0);
        }
        const layoutCanvas = generateIDCardLayout(fc, bc, printSettings.paperWidth, printSettings.paperHeight, printSettings.dpi, printSettings.marginMM, copies, borderEnabled, borderThickness);
        if (currentRenderId !== renderIdRef.current) return;
        const target = canvasRef.current;
        target.width = layoutCanvas.width;
        target.height = layoutCanvas.height;
        target.getContext('2d')!.drawImage(layoutCanvas, 0, 0);
      } catch (e) {
        console.error('Render error:', e);
      } finally {
        if (currentRenderId === renderIdRef.current) setIsRendering(false);
      }
    }
  }, [props]);

  useEffect(() => {
    const t = setTimeout(renderLayout, 300);
    return () => clearTimeout(t);
  }, [renderLayout]);

  useEffect(() => {
    if (fitMode && containerRef.current && props.canvasRef.current) {
      const cont = containerRef.current;
      const canv = props.canvasRef.current;
      if (canv.width === 0 || canv.height === 0 || cont.clientWidth === 0 || cont.clientHeight === 0) return;
      const pad = 60;
      const fitZ = Math.min((cont.clientWidth - pad) / canv.width, (cont.clientHeight - pad) / canv.height);
      setZoom(Math.max(0.02, fitZ));
    }
  }, [fitMode, isRendering, props.canvasRef]);

  useEffect(() => {
    const h = () => {
      if (fitMode) {
        setFitMode(false);
        setTimeout(() => setFitMode(true), 10);
      }
    };
    window.addEventListener('resize', h);
    return () => window.removeEventListener('resize', h);
  }, [fitMode]);

  const hasContent = props.mode === 'passport'
    ? !!(props as PassportPreviewProps).sourceImage
    : !!((props as IDCardPreviewProps).frontImage || (props as IDCardPreviewProps).backImage);

  return (
    <div className="pv-root">
      <div className="pv-toolbar">
        <div className="pv-toolbar__left">
          <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-secondary)' }}>{props.mode === 'passport' ? '📸 Passport' : '🪪 ID Card'}</span>
          {isRendering && (
            <span style={{ fontSize: 11, color: '#3b82f6', display: 'inline-flex', alignItems: 'center' }}>
              <span className="animate-spin" style={{ width: 12, height: 12, border: '2px solid #3b82f6', borderTopColor: 'transparent', borderRadius: '50%', display: 'inline-block', marginRight: 6 }} />
              Rendering...
            </span>
          )}
        </div>
        <div className="pv-toolbar__right">
          <button className="icon-btn" onClick={() => { setFitMode(false); setZoom(Math.max(0.05, +(zoom - 0.05).toFixed(2))); }} title="Zoom Out"><ZoomOut className="w-4 h-4" /></button>
          <span style={{ width: 48, textAlign: 'center', fontSize: 11, fontFamily: 'monospace', color: 'var(--text-secondary)' }}>{Math.round(zoom * 100)}%</span>
          <button className="icon-btn" onClick={() => { setFitMode(false); setZoom(Math.min(2, +(zoom + 0.05).toFixed(2))); }} title="Zoom In"><ZoomIn className="w-4 h-4" /></button>
          <button className={fitMode ? 'card-btn card-btn--primary' : 'icon-btn'} onClick={() => setFitMode(!fitMode)} title="Fit"><Maximize className="w-4 h-4" /></button>
        </div>
      </div>

      <div ref={containerRef} className="pv-stage no-x-scroll">
        {!hasContent ? (
          <EmptyState mode={props.mode} />
        ) : (
          <div className="pv-canvas-wrap" style={{ transform: 'scale(' + zoom + ')', transformOrigin: 'center center' }}>
            <canvas ref={props.canvasRef} className="pv-paper" style={{ imageRendering: zoom > 1 ? 'pixelated' : 'auto' }} />
          </div>
        )}
      </div>

      {hasContent && props.canvasRef.current && (
        <div className="pv-status">
          <span style={{ fontFamily: 'monospace', color: 'var(--text-muted)' }}>{props.canvasRef.current.width}×{props.canvasRef.current.height}</span>
          <span style={{ color: 'var(--text-muted)', marginLeft: 8, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {props.mode === 'passport'
              ? `${(props as PassportPreviewProps).photoWidthMM}×${(props as PassportPreviewProps).photoHeightMM}mm`
              : `${(props as IDCardPreviewProps).copies} copies`} • {(props.mode === 'passport' ? (props as PassportPreviewProps).printSettings : (props as IDCardPreviewProps).printSettings).dpi} DPI
          </span>
        </div>
      )}
    </div>
  );
}
