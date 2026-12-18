import { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import {
  ChevronLeft, ChevronRight, ZoomIn, ZoomOut, Check, X,
  Crop, RotateCcw, CreditCard, Eye, EyeOff
} from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';

pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js`;

export interface CropperInput {
  type: 'single-image' | 'two-images' | 'pdf';
  url?: string;
  frontUrl?: string;
  backUrl?: string;
}

interface Props {
  input: CropperInput;
  onCropFront: (d: string) => void;
  onCropBack: (d: string) => void;
  onClose: () => void;
}

interface Box { x: number; y: number; w: number; h: number }

// Keep these outside the component so they never recreate
function loadImg(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = src;
  });
}

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const b64 = dataUrl.split(',')[1];
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

export default function IDCardCropper({ input, onCropFront, onCropBack, onClose }: Props) {
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [sourceW, setSourceW] = useState(0);
  const [sourceH, setSourceH] = useState(0);
  const [splitY, setSplitY] = useState(0);

  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(0);
  const [zoom, setZoom] = useState(0.5);

  // loading starts false — we set it true when we actually begin loading
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');

  const [needsPassword, setNeedsPassword] = useState(false);
  const [pdfPassword, setPdfPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [pwdErr, setPwdErr] = useState('');

  const [cropping, setCropping] = useState(false);
  const [box, setBox] = useState<Box | null>(null);
  const [side, setSide] = useState<'front' | 'back'>('front');
  const [drag, setDrag] = useState<string | null>(null);
  const [dragXY, setDragXY] = useState({ x: 0, y: 0 });

  const [frontImg, setFrontImg] = useState<string | null>(null);
  const [backImg, setBackImg] = useState<string | null>(null);
  const [panel, setPanel] = useState(true);

  const imgRef = useRef<HTMLImageElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [dispW, setDispW] = useState(0);
  const [dispH, setDispH] = useState(0);

  // ─── Load single image ───
  useEffect(() => {
    if (input.type !== 'single-image' || !input.url) return;
    setLoading(true); setErr(''); setSourceUrl(null);
    loadImg(input.url)
      .then(img => {
        setSourceW(img.naturalWidth);
        setSourceH(img.naturalHeight);
        setSplitY(0);
        setSourceUrl(input.url!);
        setLoading(false);
      })
      .catch(() => { setErr('Failed to load image.'); setLoading(false); });
  }, [input.type, input.url]);

  // ─── Load two images stacked ───
  useEffect(() => {
    if (input.type !== 'two-images') return;
    if (!input.frontUrl && !input.backUrl) return;
    setLoading(true); setErr(''); setSourceUrl(null);

    (async () => {
      try {
        let img1: HTMLImageElement | null = null, img2: HTMLImageElement | null = null;
        if (input.frontUrl) img1 = await loadImg(input.frontUrl);
        if (input.backUrl) img2 = await loadImg(input.backUrl);

        const w = Math.max(img1?.naturalWidth || 0, img2?.naturalWidth || 0);
        const h1 = img1?.naturalHeight || 0, h2 = img2?.naturalHeight || 0;
        const gap = 30;
        const totalH = h1 + (h1 > 0 && h2 > 0 ? gap : 0) + h2;

        const c = document.createElement('canvas');
        c.width = w; c.height = totalH;
        const ctx = c.getContext('2d')!;
        ctx.fillStyle = '#111827';
        ctx.fillRect(0, 0, w, totalH);

        let yOff = 0;
        if (img1) { ctx.drawImage(img1, (w - img1.naturalWidth) / 2, 0); yOff = h1 + gap; }
        if (img2) { ctx.drawImage(img2, (w - img2.naturalWidth) / 2, img1 ? yOff : 0); }

        if (img1 && img2) {
          const ly = h1 + gap / 2;
          ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2; ctx.setLineDash([10, 8]);
          ctx.beginPath(); ctx.moveTo(0, ly); ctx.lineTo(w, ly); ctx.stroke(); ctx.setLineDash([]);
          ctx.font = 'bold 20px system-ui'; ctx.fillStyle = '#34d399'; ctx.fillText('▲ FRONT', 14, 32);
          ctx.fillStyle = '#fb923c'; ctx.fillText('▼ BACK', 14, yOff + 32);
        }

        setSourceW(w); setSourceH(totalH); setSplitY(img1 ? h1 + gap / 2 : 0);
        setSourceUrl(c.toDataURL('image/png'));
        setLoading(false);
      } catch {
        setErr('Failed to load images.');
        setLoading(false);
      }
    })();
  }, [input.type, input.frontUrl, input.backUrl]);

  // ─── Load PDF (with optional password) ───
  const loadPdf = useCallback((pwd?: string) => {
    if (input.type !== 'pdf' || !input.url) return;
    setLoading(true); setErr(''); setNeedsPassword(false); setPwdErr('');
    setSourceUrl(null);

    const opts: any = { data: dataUrlToBytes(input.url) };
    if (pwd) opts.password = pwd;

    pdfjsLib.getDocument(opts).promise
      .then(pdf => {
        setPdfDoc(pdf);
        setPages(pdf.numPages);
        // loading will be set to false after page renders
      })
      .catch((e: any) => {
        if (e?.name === 'PasswordException') {
          setNeedsPassword(true);
          if (pwd) setPwdErr('Wrong password. Please try again.');
        } else {
          setErr('Failed to load PDF. File may be damaged.');
        }
        setLoading(false);
      });
  }, [input.type, input.url]);

  // Start PDF load when input changes
  useEffect(() => {
    if (input.type !== 'pdf' || !input.url) return;
    setPdfDoc(null); setPdfPassword(''); setPage(1);
    loadPdf();
  }, [input.type, input.url]); // intentionally NOT including loadPdf

  // Render PDF page when pdfDoc or page changes
  useEffect(() => {
    if (input.type !== 'pdf' || !pdfDoc) return;
    setLoading(true); setSourceUrl(null);

    (async () => {
      try {
        const pg = await pdfDoc.getPage(page);
        const vp = pg.getViewport({ scale: 2 });
        const c = document.createElement('canvas');
        c.width = vp.width; c.height = vp.height;
        const ctx = c.getContext('2d')!;
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, c.width, c.height);
        await pg.render({ canvasContext: ctx, viewport: vp }).promise;
        setSourceW(c.width); setSourceH(c.height); setSplitY(0);
        setSourceUrl(c.toDataURL('image/png'));
        setLoading(false);
      } catch {
        setErr('Failed to render PDF page.');
        setLoading(false);
      }
    })();
  }, [pdfDoc, page, input.type]);

  // ─── Measure image display size ───
  const measure = useCallback(() => {
    if (imgRef.current) {
      setDispW(imgRef.current.clientWidth);
      setDispH(imgRef.current.clientHeight);
    }
  }, []);

  useEffect(() => {
    if (!sourceUrl) return;
    const t = setTimeout(measure, 50);
    return () => clearTimeout(t);
  }, [sourceUrl, zoom, measure]);

  useEffect(() => {
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [measure]);

  // Auto-fit zoom when image first loads
  useEffect(() => {
    if (!loading && sourceW > 0 && containerRef.current) {
      const cw = containerRef.current.clientWidth - 32;
      const ch = containerRef.current.clientHeight - 32;
      const fitW = cw / sourceW;
      const fitH = ch / sourceH;
      setZoom(Math.max(0.1, Math.min(fitW, fitH, 0.9)));
    }
  }, [loading, sourceW, sourceH]);

  // ─── Crop box ───
  const beginCrop = (target: 'front' | 'back') => {
    if (dispW <= 0 || dispH <= 0) return;
    setSide(target); setCropping(true); setPanel(false);
    const scale = dispH / sourceH;
    const splitDispY = splitY * scale;
    let rTop = 0, rH = dispH;
    if (input.type === 'two-images' && splitY > 0) {
      rTop = target === 'front' ? 0 : splitDispY;
      rH = target === 'front' ? splitDispY : dispH - splitDispY;
    }
    const bw = Math.round(dispW * 0.75);
    const bh = Math.min(Math.round(bw * 0.63), Math.round(rH * 0.85));
    setBox({ x: Math.round((dispW - bw) / 2), y: Math.round(rTop + (rH - bh) / 2), w: bw, h: bh });
  };

  const resetBox = () => { if (dispW > 0) beginCrop(side); };

  // ─── Pointer events ───
  const coords = (e: React.MouseEvent | React.TouchEvent) => {
    if ('touches' in e && e.touches.length) return { x: e.touches[0].clientX, y: e.touches[0].clientY };
    if ('clientX' in e) return { x: e.clientX, y: e.clientY };
    return { x: 0, y: 0 };
  };

  const toLocal = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    if (!imgRef.current) return { x: 0, y: 0 };
    const r = imgRef.current.getBoundingClientRect(), c = coords(e);
    return { x: c.x - r.left, y: c.y - r.top };
  }, []);

  const onDown = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    if (!cropping || !box) return;
    const pt = toLocal(e); const H = 22;
    const corners: [string, number, number][] = [
      ['nw', box.x, box.y], ['ne', box.x + box.w, box.y],
      ['sw', box.x, box.y + box.h], ['se', box.x + box.w, box.y + box.h]
    ];
    for (const [t, cx, cy] of corners) {
      if (Math.abs(pt.x - cx) < H && Math.abs(pt.y - cy) < H) {
        e.preventDefault(); setDrag(t); setDragXY(coords(e)); return;
      }
    }
    if (pt.x >= box.x && pt.x <= box.x + box.w && pt.y >= box.y && pt.y <= box.y + box.h) {
      e.preventDefault(); setDrag('move'); setDragXY(coords(e));
    }
  }, [cropping, box, toLocal]);

  const onMove = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    if (!drag || !box) return;
    e.preventDefault();
    const c = coords(e), dx = c.x - dragXY.x, dy = c.y - dragXY.y;
    setDragXY(c);
    setBox(prev => {
      if (!prev) return prev;
      let { x, y, w, h } = prev;
      if (drag === 'move') { x = Math.max(0, Math.min(dispW - w, x + dx)); y = Math.max(0, Math.min(dispH - h, y + dy)); }
      else if (drag === 'se') { w = Math.max(40, Math.min(dispW - x, w + dx)); h = Math.max(40, Math.min(dispH - y, h + dy)); }
      else if (drag === 'sw') { const nw = Math.max(40, w - dx), nx = x + w - nw; if (nx >= 0) { w = nw; x = nx; } h = Math.max(40, Math.min(dispH - y, h + dy)); }
      else if (drag === 'ne') { w = Math.max(40, Math.min(dispW - x, w + dx)); const nh = Math.max(40, h - dy), ny = y + h - nh; if (ny >= 0) { h = nh; y = ny; } }
      else if (drag === 'nw') { const nw = Math.max(40, w - dx), nx = x + w - nw, nh = Math.max(40, h - dy), ny = y + h - nh; if (nx >= 0 && ny >= 0) { w = nw; h = nh; x = nx; y = ny; } }
      return { x, y, w, h };
    });
  }, [drag, box, dragXY, dispW, dispH]);

  const onUp = useCallback(() => setDrag(null), []);

  // ─── Confirm crop ───
  const doConfirm = useCallback(() => {
    if (!box || !sourceUrl || sourceW <= 0 || dispW <= 0) return;
    const sx = sourceW / dispW, sy = sourceH / dispH;
    loadImg(sourceUrl).then(img => {
      const out = document.createElement('canvas');
      out.width = Math.round(box.w * sx); out.height = Math.round(box.h * sy);
      const ctx = out.getContext('2d')!;
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, box.x * sx, box.y * sy, box.w * sx, box.h * sy, 0, 0, out.width, out.height);
      if (side === 'front') setFrontImg(out.toDataURL('image/png'));
      else setBackImg(out.toDataURL('image/png'));
      setCropping(false); setBox(null); setPanel(true);
    });
  }, [box, sourceUrl, sourceW, sourceH, dispW, dispH, side]);

  const doCancel = () => { setCropping(false); setBox(null); setPanel(true); };
  const doDone = () => { if (frontImg) onCropFront(frontImg); if (backImg) onCropBack(backImg); onClose(); };

  const imgStyle: React.CSSProperties = useMemo(() => ({
    width: sourceW > 0 ? Math.max(160, Math.round(sourceW * zoom)) : 'auto',
    height: 'auto',
    maxWidth: 'none',
    display: 'block',
  }), [sourceW, zoom]);

  const ready = !!sourceUrl && !loading && !err && !needsPassword;
  const hasCrops = !!frontImg || !!backImg;

  return (
    <div className="fixed inset-0 z-50 bg-[#0a0a0f] flex flex-col select-none">

      {/* ─── HEADER ─── */}
      <header className="flex-shrink-0 bg-[#0f1117] border-b border-white/10">
        <div className="flex items-center justify-between px-2 sm:px-5 py-2 min-h-[52px]">
          <div className="flex items-center gap-2 sm:gap-3 overflow-hidden">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shrink-0">
              <CreditCard className="w-4 h-4 text-white" />
            </div>
            <div className="min-w-0">
              <h1 className="text-xs sm:text-sm font-bold text-white truncate">ID Card Cropper</h1>
              {input.type === 'pdf' && pages > 1 && (
                <div className="flex items-center gap-1 text-[10px] text-slate-400">
                  <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page <= 1} className="hover:text-white disabled:opacity-30 p-0.5"><ChevronLeft className="w-3 h-3" /></button>
                  <span className="tabular-nums">{page}/{pages}</span>
                  <button onClick={() => setPage(p => Math.min(pages, p + 1))} disabled={page >= pages} className="hover:text-white disabled:opacity-30 p-0.5"><ChevronRight className="w-3 h-3" /></button>
                </div>
              )}
            </div>
          </div>
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <button onClick={() => setPanel(!panel)} className="lg:hidden p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10">
              <Crop className="w-4 h-4" />
            </button>
            <button onClick={onClose} className="px-2 sm:px-3 py-1.5 text-xs sm:text-sm text-slate-400 hover:text-white rounded-lg transition-colors">
              Cancel
            </button>
            <button onClick={doDone} disabled={!hasCrops}
              className="px-2.5 sm:px-4 py-1.5 text-xs sm:text-sm bg-blue-600 text-white rounded-xl hover:bg-blue-500 disabled:opacity-30 font-bold flex items-center gap-1 shadow-lg shadow-blue-600/20 transition-all">
              <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span>Done</span>
            </button>
          </div>
        </div>
      </header>

      {/* ─── BODY ─── */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">

        {/* ─── CANVAS AREA ─── */}
        <div ref={containerRef} className="flex-1 overflow-auto bg-[#0a0a0f]"
          onMouseMove={onMove} onMouseUp={onUp} onMouseLeave={onUp}
          onTouchMove={onMove} onTouchEnd={onUp}>

          <div style={{ minHeight: '100%', display: 'grid', placeItems: 'center', padding: 16 }}>

            {/* Loading */}
            {loading && (
              <div className="flex flex-col items-center gap-3">
                <div className="w-10 h-10 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
                <p className="text-sm text-slate-400">Loading...</p>
              </div>
            )}

            {/* Password prompt */}
            {needsPassword && !loading && (
              <div className="flex flex-col items-center gap-4 text-center p-6 max-w-sm w-full bg-[#0f1117] rounded-2xl border border-amber-500/30">
                <div className="w-14 h-14 rounded-2xl bg-amber-500/10 flex items-center justify-center">
                  <span className="text-3xl">🔒</span>
                </div>
                <div>
                  <h3 className="text-white font-bold text-base">Password Protected PDF</h3>
                  <p className="text-slate-400 text-sm mt-1">Enter the password to open this PDF</p>
                </div>
                {pwdErr && <p className="text-red-400 text-xs">{pwdErr}</p>}
                <div className="w-full relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={pdfPassword}
                    onChange={e => { setPdfPassword(e.target.value); setPwdErr(''); }}
                    onKeyDown={e => { if (e.key === 'Enter' && pdfPassword) loadPdf(pdfPassword); }}
                    placeholder="Enter PDF password"
                    autoFocus
                    className="w-full px-4 py-3 pr-12 bg-white/10 text-white rounded-xl border border-white/20 placeholder-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <button type="button" onClick={() => setShowPassword(v => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-white">
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <div className="flex gap-2 w-full">
                  <button onClick={onClose} className="flex-1 py-2.5 bg-white/10 text-white rounded-xl hover:bg-white/20 text-sm font-medium">Cancel</button>
                  <button onClick={() => { if (pdfPassword) loadPdf(pdfPassword); }} disabled={!pdfPassword}
                    className="flex-1 py-2.5 bg-blue-500 text-white rounded-xl hover:bg-blue-600 text-sm font-semibold disabled:opacity-40">
                    Unlock
                  </button>
                </div>
              </div>
            )}

            {/* Error */}
            {err && !loading && !needsPassword && (
              <div className="flex flex-col items-center gap-4 text-center p-6 max-w-sm w-full">
                <div className="w-14 h-14 rounded-2xl bg-red-500/10 flex items-center justify-center">
                  <X className="w-7 h-7 text-red-400" />
                </div>
                <p className="text-red-400 font-medium">{err}</p>
                <button onClick={onClose} className="px-5 py-2.5 bg-white/10 text-white rounded-xl hover:bg-white/20 text-sm">Go Back</button>
              </div>
            )}

            {/* Image + Crop Overlay */}
            {ready && (
              <div className="relative inline-block">
                <img
                  ref={imgRef}
                  src={sourceUrl}
                  alt="ID Card"
                  style={imgStyle}
                  className="rounded-lg shadow-2xl shadow-black/50"
                  draggable={false}
                  onLoad={measure}
                />

                {cropping && box && dispW > 0 && (
                  <div className="absolute top-0 left-0" style={{ width: dispW, height: dispH }}
                    onMouseDown={onDown} onTouchStart={onDown}>

                    {/* Dark overlay with cutout */}
                    <svg className="absolute inset-0" width={dispW} height={dispH} style={{ pointerEvents: 'none' }}>
                      <defs>
                        <mask id="cmask">
                          <rect width={dispW} height={dispH} fill="white" />
                          <rect x={box.x} y={box.y} width={box.w} height={box.h} fill="black" rx="4" />
                        </mask>
                      </defs>
                      <rect width={dispW} height={dispH} fill="rgba(0,0,0,0.65)" mask="url(#cmask)" />
                    </svg>

                    {/* Crop border */}
                    <div className="absolute rounded pointer-events-none"
                      style={{ left: box.x, top: box.y, width: box.w, height: box.h, border: '2px solid rgba(96,165,250,0.9)', boxShadow: '0 0 0 1px rgba(59,130,246,0.2)' }}>
                      <div className="absolute inset-0 pointer-events-none opacity-40">
                        <div className="absolute left-1/3 top-0 bottom-0 w-px bg-blue-400" />
                        <div className="absolute left-2/3 top-0 bottom-0 w-px bg-blue-400" />
                        <div className="absolute top-1/3 left-0 right-0 h-px bg-blue-400" />
                        <div className="absolute top-2/3 left-0 right-0 h-px bg-blue-400" />
                      </div>
                    </div>

                    {/* Corner handles */}
                    {([
                      { t: 'nw', x: box.x, y: box.y },
                      { t: 'ne', x: box.x + box.w, y: box.y },
                      { t: 'sw', x: box.x, y: box.y + box.h },
                      { t: 'se', x: box.x + box.w, y: box.y + box.h },
                    ]).map(h => (
                      <div key={h.t} className="absolute w-5 h-5 rounded-full bg-blue-500 border-2 border-white shadow-lg pointer-events-none"
                        style={{ left: h.x - 10, top: h.y - 10, cursor: (h.t === 'nw' || h.t === 'se') ? 'nwse-resize' : 'nesw-resize' }} />
                    ))}

                    {/* Label */}
                    <div className="absolute left-1/2 -translate-x-1/2 bg-blue-500 text-white text-[10px] sm:text-xs px-3 py-1 rounded-full font-bold pointer-events-none whitespace-nowrap shadow-lg"
                      style={{ top: Math.max(0, box.y - 30) }}>
                      {side === 'front' ? '📋 FRONT SIDE' : '📋 BACK SIDE'}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* ─── SIDE PANEL ─── */}
        <div className={`
          fixed lg:relative right-0 top-0 bottom-0 w-72 sm:w-80 lg:w-64 xl:w-72
          bg-[#0f1117] border-l border-white/10
          transition-transform duration-300 ease-out
          ${panel ? 'translate-x-0' : 'translate-x-full lg:translate-x-0'}
          z-20 lg:z-0 flex flex-col shadow-2xl lg:shadow-none
        `}>

          {/* Mobile close panel */}
          <div className="lg:hidden flex items-center justify-between px-4 py-3 border-b border-white/10">
            <span className="text-sm font-bold text-white">Tools</span>
            <button onClick={() => setPanel(false)} className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400"><X className="w-4 h-4" /></button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">

            {/* Zoom */}
            <div>
              <label className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2 block">Zoom</label>
              <div className="flex items-center gap-2 bg-white/5 rounded-xl p-1">
                <button onClick={() => setZoom(z => Math.max(0.1, +(z - 0.1).toFixed(2)))} className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"><ZoomOut className="w-4 h-4" /></button>
                <span className="flex-1 text-center text-white text-xs font-mono tabular-nums">{Math.round(zoom * 100)}%</span>
                <button onClick={() => setZoom(z => Math.min(3, +(z + 0.1).toFixed(2)))} className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"><ZoomIn className="w-4 h-4" /></button>
              </div>
            </div>

            {/* Crop actions */}
            {!cropping ? (
              <div className="space-y-2">
                <label className="text-[10px] font-bold uppercase tracking-widest text-slate-500 block">Crop Sides</label>
                <button onClick={() => beginCrop('front')} disabled={!ready || dispW <= 0}
                  className="w-full py-3 bg-gradient-to-r from-emerald-500 to-green-600 text-white rounded-xl hover:from-emerald-600 hover:to-green-700 disabled:opacity-30 flex items-center justify-center gap-2 text-sm font-bold shadow-lg shadow-emerald-500/20 active:scale-[0.97] transition-all">
                  <Crop className="w-4 h-4" /> Crop Front Side
                </button>
                <button onClick={() => beginCrop('back')} disabled={!ready || dispW <= 0}
                  className="w-full py-3 bg-gradient-to-r from-orange-500 to-amber-600 text-white rounded-xl hover:from-orange-600 hover:to-amber-700 disabled:opacity-30 flex items-center justify-center gap-2 text-sm font-bold shadow-lg shadow-orange-500/20 active:scale-[0.97] transition-all">
                  <Crop className="w-4 h-4" /> Crop Back Side
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center gap-2 mb-1">
                  <div className={`w-2 h-2 rounded-full animate-pulse ${side === 'front' ? 'bg-emerald-400' : 'bg-orange-400'}`} />
                  <label className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Cropping {side}</label>
                </div>
                <p className="text-[11px] text-slate-500 leading-relaxed">Drag inside to move. Corners to resize.</p>
                <button onClick={resetBox} className="w-full py-2 bg-white/5 text-slate-300 rounded-xl hover:bg-white/10 flex items-center justify-center gap-2 text-sm font-medium">
                  <RotateCcw className="w-3.5 h-3.5" /> Reset
                </button>
                <div className="flex gap-2">
                  <button onClick={doCancel} className="flex-1 py-3 bg-white/5 text-white rounded-xl hover:bg-white/10 font-semibold text-sm"><X className="w-4 h-4 inline mr-1" />Cancel</button>
                  <button onClick={doConfirm} className="flex-1 py-3 bg-blue-500 text-white rounded-xl hover:bg-blue-600 font-bold text-sm shadow-lg shadow-blue-500/20 active:scale-[0.97]"><Check className="w-4 h-4 inline mr-1" />Confirm</button>
                </div>
              </div>
            )}

            {/* Previews */}
            <div className="space-y-3">
              <label className="text-[10px] font-bold uppercase tracking-widest text-slate-500 block">Cropped Images</label>
              {(['front', 'back'] as const).map(s => {
                const img = s === 'front' ? frontImg : backImg;
                const setImg = s === 'front' ? setFrontImg : setBackImg;
                return (
                  <div key={s}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs text-slate-400 capitalize">{s} Side</span>
                      {img && <button onClick={() => setImg(null)} className="text-[10px] text-red-400 hover:text-red-300 font-semibold">Remove</button>}
                    </div>
                    {img ? (
                      <img src={img} alt={s} className="w-full rounded-lg border border-white/10" />
                    ) : (
                      <div className="h-14 bg-white/[0.03] rounded-lg border border-dashed border-white/10 flex items-center justify-center text-xs text-slate-600">
                        Not cropped yet
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Footer */}
          <div className="p-4 border-t border-white/5">
            <button onClick={doDone} disabled={!hasCrops}
              className="w-full py-3 bg-gradient-to-r from-blue-500 to-indigo-600 text-white rounded-xl hover:from-blue-600 hover:to-indigo-700 disabled:opacity-30 font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-blue-500/20 active:scale-[0.97] transition-all">
              <Check className="w-4 h-4" /> Apply & Close
            </button>
            <p className="text-[10px] text-slate-600 text-center mt-2">Crop front, then back. Click Apply.</p>
          </div>
        </div>

        {/* Mobile floating tools button */}
        {!panel && !cropping && (
          <button onClick={() => setPanel(true)}
            className="lg:hidden fixed bottom-5 right-5 w-14 h-14 bg-blue-500 text-white rounded-2xl shadow-xl shadow-blue-500/30 flex items-center justify-center z-30">
            <Crop className="w-6 h-6" />
          </button>
        )}

        {/* Mobile floating crop confirm */}
        {!panel && cropping && (
          <div className="lg:hidden fixed bottom-4 left-4 right-4 flex gap-2 z-30">
            <button onClick={doCancel} className="flex-1 py-3.5 bg-[#0f1117] text-white rounded-2xl border border-white/10 font-semibold text-sm"><X className="w-4 h-4 inline mr-1" />Cancel</button>
            <button onClick={doConfirm} className="flex-1 py-3.5 bg-blue-500 text-white rounded-2xl font-bold text-sm shadow-lg shadow-blue-500/30"><Check className="w-4 h-4 inline mr-1" />Confirm</button>
          </div>
        )}
      </div>
    </div>
  );
}
