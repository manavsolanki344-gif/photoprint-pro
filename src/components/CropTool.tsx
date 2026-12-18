import { useRef, useState, useCallback, useEffect } from 'react';
import { Check, X, RotateCcw } from 'lucide-react';
import { CropArea } from '../types';

interface CropToolProps {
  imageUrl: string;
  aspectRatio?: number;
  onCropComplete: (crop: CropArea) => void;
  onCancel: () => void;
}

export default function CropTool({ imageUrl, aspectRatio, onCropComplete, onCancel }: CropToolProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [crop, setCrop] = useState({ x: 0, y: 0, width: 0, height: 0 });
  const [dragging, setDragging] = useState<string | null>(null);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [imgRect, setImgRect] = useState({ x: 0, y: 0, width: 0, height: 0 });

  useEffect(() => {
    if (imgLoaded && imgRef.current && containerRef.current) {
      const img = imgRef.current;
      const container = containerRef.current;
      const scale = Math.min(
        (container.clientWidth - 20) / img.naturalWidth,
        (container.clientHeight - 20) / img.naturalHeight
      );
      const displayW = img.naturalWidth * scale;
      const displayH = img.naturalHeight * scale;
      const x = (container.clientWidth - displayW) / 2;
      const y = (container.clientHeight - displayH) / 2;
      setImgRect({ x, y, width: displayW, height: displayH });

      // Initial crop: centered, 60% of image
      const cropW = displayW * 0.6;
      const cropH = aspectRatio ? cropW / aspectRatio : displayH * 0.6;
      const cropX = x + (displayW - cropW) / 2;
      const cropY = y + (displayH - Math.min(cropH, displayH * 0.8)) / 2;
      setCrop({ x: cropX, y: cropY, width: cropW, height: Math.min(cropH, displayH * 0.8) });
    }
  }, [imgLoaded, aspectRatio]);

  const getEventCoords = (e: React.MouseEvent | React.TouchEvent) => {
    if ('touches' in e) {
      return { x: e.touches[0].clientX, y: e.touches[0].clientY };
    }
    return { x: e.clientX, y: e.clientY };
  };

  const handleStart = useCallback((e: React.MouseEvent | React.TouchEvent, type: string) => {
    e.preventDefault();
    e.stopPropagation();
    setDragging(type);
    setDragStart(getEventCoords(e));
  }, []);

  const handleMove = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    if (!dragging) return;

    const coords = getEventCoords(e);
    const dx = coords.x - dragStart.x;
    const dy = coords.y - dragStart.y;
    setDragStart(coords);

    setCrop(prev => {
      let { x, y, width, height } = prev;

      if (dragging === 'move') {
        x = Math.max(imgRect.x, Math.min(imgRect.x + imgRect.width - width, x + dx));
        y = Math.max(imgRect.y, Math.min(imgRect.y + imgRect.height - height, y + dy));
      } else if (dragging === 'se') {
        width = Math.max(30, Math.min(imgRect.x + imgRect.width - x, width + dx));
        if (aspectRatio) {
          height = width / aspectRatio;
        } else {
          height = Math.max(30, Math.min(imgRect.y + imgRect.height - y, height + dy));
        }
      } else if (dragging === 'sw') {
        const newW = Math.max(30, width - dx);
        const newX = x + (width - newW);
        if (newX >= imgRect.x) {
          width = newW;
          x = newX;
          if (aspectRatio) height = width / aspectRatio;
        }
      } else if (dragging === 'ne') {
        width = Math.max(30, Math.min(imgRect.x + imgRect.width - x, width + dx));
        if (aspectRatio) {
          const newH = width / aspectRatio;
          const newY = y + (height - newH);
          if (newY >= imgRect.y) {
            height = newH;
            y = newY;
          }
        } else {
          const newH = Math.max(30, height - dy);
          const newY = y + (height - newH);
          if (newY >= imgRect.y) {
            height = newH;
            y = newY;
          }
        }
      } else if (dragging === 'nw') {
        const newW = Math.max(30, width - dx);
        const newX = x + (width - newW);
        if (aspectRatio) {
          const newH = newW / aspectRatio;
          const newY = y + (height - newH);
          if (newX >= imgRect.x && newY >= imgRect.y) {
            width = newW;
            height = newH;
            x = newX;
            y = newY;
          }
        } else {
          const newH = Math.max(30, height - dy);
          const newY = y + (height - newH);
          if (newX >= imgRect.x && newY >= imgRect.y) {
            width = newW;
            height = newH;
            x = newX;
            y = newY;
          }
        }
      }

      return { x, y, width, height };
    });
  }, [dragging, dragStart, imgRect, aspectRatio]);

  const handleEnd = useCallback(() => {
    setDragging(null);
  }, []);

  const handleConfirm = () => {
    if (!imgRef.current) return;
    const img = imgRef.current;
    
    // Prevent division by zero
    if (imgRect.width <= 0 || imgRect.height <= 0) return;
    
    const scaleX = img.naturalWidth / imgRect.width;
    const scaleY = img.naturalHeight / imgRect.height;

    const realCrop: CropArea = {
      x: Math.max(0, Math.round((crop.x - imgRect.x) * scaleX)),
      y: Math.max(0, Math.round((crop.y - imgRect.y) * scaleY)),
      width: Math.max(1, Math.round(crop.width * scaleX)),
      height: Math.max(1, Math.round(crop.height * scaleY)),
    };

    onCropComplete(realCrop);
  };

  const handleReset = () => {
    if (imgRef.current && containerRef.current) {
      setCrop({
        x: imgRect.x,
        y: imgRect.y,
        width: imgRect.width,
        height: imgRect.height,
      });
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0a0a0f] flex flex-col animate-[fadeIn_0.2s_ease-out]">
      {/* Toolbar */}
      <div className="flex items-center justify-between px-3 sm:px-5 h-12 sm:h-14 bg-[#0f1117] border-b border-white/10">
        <h3 className="text-white font-bold text-sm sm:text-base tracking-tight">✂️ Crop Photo</h3>
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button onClick={handleReset} className="p-2 sm:px-3 sm:py-1.5 text-sm text-slate-400 hover:text-white rounded-xl flex items-center gap-1.5 transition-colors" style={{ backgroundColor: 'rgba(255,255,255,0.08)' }}>
            <RotateCcw className="w-4 h-4" /><span className="hidden sm:inline">Reset</span>
          </button>
          <button onClick={onCancel} className="p-2 sm:px-3 sm:py-1.5 text-sm text-slate-300 rounded-xl flex items-center gap-1.5 transition-colors" style={{ backgroundColor: 'rgba(255,255,255,0.1)' }}>
            <X className="w-4 h-4" /><span className="hidden sm:inline">Cancel</span>
          </button>
          <button onClick={handleConfirm} className="p-2 sm:px-4 sm:py-1.5 text-sm bg-blue-500 text-white hover:bg-blue-600 rounded-xl flex items-center gap-1.5 font-semibold shadow-md shadow-blue-500/20 transition-all active:scale-[0.97]">
            <Check className="w-4 h-4" /><span className="hidden sm:inline">Apply Crop</span>
          </button>
        </div>
      </div>

      {/* Crop Area */}
      <div ref={containerRef} className="flex-1 relative overflow-hidden select-none touch-none"
        onMouseMove={handleMove} onMouseUp={handleEnd} onMouseLeave={handleEnd} onTouchMove={handleMove} onTouchEnd={handleEnd}>
        <img ref={imgRef} src={imageUrl} onLoad={() => setImgLoaded(true)} className="absolute" draggable={false}
          style={{ left: imgRect.x, top: imgRect.y, width: imgRect.width, height: imgRect.height, opacity: 0.35 }} alt="" />

        {imgLoaded && (
          <>
            {/* Bright crop area */}
            <div className="absolute overflow-hidden pointer-events-none" style={{ left: crop.x, top: crop.y, width: crop.width, height: crop.height }}>
              <img src={imageUrl} className="absolute" draggable={false}
                style={{ left: imgRect.x - crop.x, top: imgRect.y - crop.y, width: imgRect.width, height: imgRect.height }} alt="" />
            </div>

            {/* Crop border */}
            <div className="absolute cursor-move touch-none"
              style={{ left: crop.x, top: crop.y, width: crop.width, height: crop.height, border: '2px solid rgba(255,255,255,0.75)', boxShadow: '0 0 0 1px rgba(59,130,246,0.3)' }}
              onMouseDown={(e) => handleStart(e, 'move')} onTouchStart={(e) => handleStart(e, 'move')}>
              {/* Grid */}
              <div className="absolute inset-0 pointer-events-none opacity-40">
                <div className="absolute left-1/3 top-0 bottom-0 w-px bg-white" />
                <div className="absolute left-2/3 top-0 bottom-0 w-px bg-white" />
                <div className="absolute top-1/3 left-0 right-0 h-px bg-white" />
                <div className="absolute top-2/3 left-0 right-0 h-px bg-white" />
              </div>

              {/* Corner handles */}
              {['nw', 'ne', 'sw', 'se'].map(corner => (
                <div key={corner}
                  className="absolute w-6 h-6 sm:w-5 sm:h-5 rounded-full bg-blue-500 border-2 border-white shadow-lg shadow-blue-500/30 touch-none"
                  style={{ left: corner.includes('w') ? -12 : undefined, right: corner.includes('e') ? -12 : undefined,
                    top: corner.includes('n') ? -12 : undefined, bottom: corner.includes('s') ? -12 : undefined,
                    cursor: corner === 'nw' || corner === 'se' ? 'nwse-resize' : 'nesw-resize' }}
                  onMouseDown={(e) => handleStart(e, corner)} onTouchStart={(e) => handleStart(e, corner)} />
              ))}
            </div>

            {/* Crop dimensions badge */}
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 text-white text-[11px] px-4 py-2 rounded-full font-mono tabular-nums" style={{ backgroundColor: 'rgba(15,17,23,0.92)', transform: 'translateX(-50%)', border: '1px solid rgba(255,255,255,0.1)' }}>
              {imgRef.current && imgRect.width > 0 && imgRect.height > 0 && (
                <>{Math.round((crop.width / imgRect.width) * imgRef.current.naturalWidth)} × {Math.round((crop.height / imgRect.height) * imgRef.current.naturalHeight)} px</>
              )}
            </div>

            {/* Mobile bottom actions */}
            <div className="sm:hidden fixed bottom-0 left-0 right-0 p-3 flex gap-2" style={{ background: 'linear-gradient(to top, rgba(0,0,0,0.85), transparent)' }}>
              <button onClick={onCancel} className="flex-1 py-3.5 text-white rounded-2xl flex items-center justify-center gap-1.5 text-sm font-semibold" style={{ backgroundColor: 'rgba(255,255,255,0.12)' }}><X className="w-4 h-4" /> Cancel</button>
              <button onClick={handleConfirm} className="flex-1 py-3.5 bg-blue-500 text-white rounded-2xl flex items-center justify-center gap-1.5 text-sm font-bold shadow-lg shadow-blue-500/30"><Check className="w-4 h-4" /> Apply</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
