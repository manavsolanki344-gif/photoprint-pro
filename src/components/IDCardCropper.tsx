import { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { ZoomIn, ZoomOut, Check, X, Crop, RotateCcw, CreditCard, Eye, EyeOff, Lock, Loader2, Sliders } from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';

pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js`;

export interface CropperInput { type: 'single-image' | 'two-images' | 'pdf'; url?: string; frontUrl?: string; backUrl?: string; }
interface Props { input: CropperInput; onCropFront: (d: string) => void; onCropBack: (d: string) => void; onClose: () => void; }
interface Box { x: number; y: number; w: number; h: number }

function loadImg(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => { const img = new Image(); img.onload = () => res(img); img.onerror = rej; img.src = src; });
}

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const b64 = dataUrl.split(',')[1]; const bin = atob(b64); const bytes = new Uint8Array(bin.length);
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

  useEffect(() => {
    if (input.type !== 'single-image' || !input.url) return;
    setLoading(true); setErr(''); setSourceUrl(null);
    loadImg(input.url).then(img => { setSourceW(img.naturalWidth); setSourceH(img.naturalHeight); setSplitY(0); setSourceUrl(input.url!); setLoading(false); })
      .catch(() => { setErr('Failed to load image.'); setLoading(false); });
  }, [input.type, input.url]);

  useEffect(() => {
    if (input.type !== 'two-images') return;
    if (!input.frontUrl && !input.backUrl) return;
    setLoading(true); setErr(''); setSourceUrl(null);
    (async () => {
      try {
        let i1: HTMLImageElement | null = null, i2: HTMLImageElement | null = null;
        if (input.frontUrl) i1 = await loadImg(input.frontUrl);
        if (input.backUrl) i2 = await loadImg(input.backUrl);
        const w = Math.max(i1?.naturalWidth || 0, i2?.naturalWidth || 0), h1 = i1?.naturalHeight || 0, h2 = i2?.naturalHeight || 0;
        const gap = 30, totalH = h1 + (h1 > 0 && h2 > 0 ? gap : 0) + h2;
        const c = document.createElement('canvas'); c.width = w; c.height = totalH;
        const ctx = c.getContext('2d')!; ctx.fillStyle = '#111827'; ctx.fillRect(0, 0, w, totalH);
        let yOff = 0;
        if (i1) { ctx.drawImage(i1, (w - i1.naturalWidth) / 2, 0); yOff = h1 + gap; }
        if (i2) { ctx.drawImage(i2, (w - i2.naturalWidth) / 2, i1 ? yOff : 0); }
        if (i1 && i2) {
          const ly = h1 + gap / 2; ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2; ctx.setLineDash([10, 8]);
          ctx.beginPath(); ctx.moveTo(0, ly); ctx.lineTo(w, ly); ctx.stroke(); ctx.setLineDash([]);
          ctx.font = 'bold 20px system-ui'; ctx.fillStyle = '#34d399'; ctx.fillText('▲ FRONT', 14, 32);
          ctx.fillStyle = '#fb923c'; ctx.fillText('▼ BACK', 14, yOff + 32);
        }
        setSourceW(w); setSourceH(totalH); setSplitY(i1 ? h1 + gap / 2 : 0); setSourceUrl(c.toDataURL('image/png')); setLoading(false);
      } catch { setErr('Failed to load.'); setLoading(false); }
    })();
  }, [input.type, input.frontUrl, input.backUrl]);

  const loadPdf = useCallback((pwd?: string) => {
    if (input.type !== 'pdf' || !input.url) return;
    setLoading(true); setErr(''); setNeedsPassword(false); setPwdErr(''); setSourceUrl(null);
    const opts: any = { data: dataUrlToBytes(input.url) }; if (pwd) opts.password = pwd;
    pdfjsLib.getDocument(opts).promise.then(pdf => { setPdfDoc(pdf); setPages(pdf.numPages); }).catch((e: any) => {
      if (e?.name === 'PasswordException') { setNeedsPassword(true); if (pwd) setPwdErr('Wrong password.'); }
      else { setErr('Failed to load PDF.'); } setLoading(false);
    });
  }, [input.type, input.url]);

  useEffect(() => { if (input.type === 'pdf' && input.url) { setPdfDoc(null); setPdfPassword(''); setPage(1); loadPdf(); } }, [input.type, input.url, loadPdf]);

  useEffect(() => {
    if (input.type !== 'pdf' || !pdfDoc) return;
    setLoading(true); (async () => {
      try {
        const pg = await pdfDoc.getPage(page); const vp = pg.getViewport({ scale: 2 });
        const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height;
        const ctx = c.getContext('2d')!; ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, c.width, c.height);
        await pg.render({ canvasContext: ctx, viewport: vp }).promise;
        setSourceW(c.width); setSourceH(c.height); setSplitY(0); setSourceUrl(c.toDataURL('image/png')); setLoading(false);
      } catch { setErr('Failed to render PDF.'); setLoading(false); }
    })();
  }, [pdfDoc, page, input.type]);

  const measure = useCallback(() => { if (imgRef.current) { setDispW(imgRef.current.clientWidth); setDispH(imgRef.current.clientHeight); } }, []);
  useEffect(() => { if (sourceUrl) { const t = setTimeout(measure, 50); return () => clearTimeout(t); } }, [sourceUrl, zoom, measure]);

  useEffect(() => {
    if (!loading && sourceW > 0 && containerRef.current) {
      const cw = containerRef.current.clientWidth - 40, ch = containerRef.current.clientHeight - 40;
      setZoom(Math.max(0.1, Math.min(cw / sourceW, ch / sourceH, 0.9)));
    }
  }, [loading, sourceW, sourceH]);

  const beginCrop = (target: 'front' | 'back') => {
    if (dispW <= 0 || dispH <= 0) return;
    setSide(target); setCropping(true); setPanel(false);
    const s = dispH / sourceH, sy = splitY * s; let rT = 0, rH = dispH;
    if (input.type === 'two-images' && splitY > 0) { rT = target === 'front' ? 0 : sy; rH = target === 'front' ? sy : dispH - sy; }
    const bw = Math.round(dispW * 0.75), bh = Math.min(Math.round(bw * 0.63), Math.round(rH * 0.85));
    setBox({ x: Math.round((dispW - bw) / 2), y: Math.round(rT + (rH - bh) / 2), w: bw, h: bh });
  };

  const getCoords = (e: any) => {
    if (e.touches && e.touches.length) return { x: e.touches[0].clientX, y: e.touches[0].clientY };
    return { x: e.clientX, y: e.clientY };
  };

  const toLocal = useCallback((e: any) => {
    if (!imgRef.current) return { x: 0, y: 0 };
    const r = imgRef.current.getBoundingClientRect(), c = getCoords(e);
    return { x: c.x - r.left, y: c.y - r.top };
  }, []);

  const onDown = useCallback((e: any) => {
    if (!cropping || !box) return; const pt = toLocal(e), H = 22;
    const cs = [['nw', box.x, box.y], ['ne', box.x + box.w, box.y], ['sw', box.x, box.y + box.h], ['se', box.x + box.w, box.y + box.h]];
    for (const [t, cx, cy] of cs) { if (Math.abs(pt.x - (cx as number)) < H && Math.abs(pt.y - (cy as number)) < H) { e.preventDefault(); setDrag(t as string); setDragXY(getCoords(e)); return; } }
    if (pt.x >= box.x && pt.x <= box.x + box.w && pt.y >= box.y && pt.y <= box.y + box.h) { e.preventDefault(); setDrag('move'); setDragXY(getCoords(e)); }
  }, [cropping, box, toLocal]);

  const onMove = useCallback((e: any) => {
    if (!drag || !box) return; e.preventDefault(); const c = getCoords(e), dx = c.x - dragXY.x, dy = c.y - dragXY.y; setDragXY(c);
    setBox(prev => {
      if (!prev) return prev; let { x, y, w, h } = prev;
      if (drag === 'move') { x = Math.max(0, Math.min(dispW - w, x + dx)); y = Math.max(0, Math.min(dispH - h, y + dy)); }
      else if (drag === 'se') { w = Math.max(40, Math.min(dispW - x, w + dx)); h = Math.max(40, Math.min(dispH - y, h + dy)); }
      else if (drag === 'sw') { const nw = Math.max(40, w - dx), nx = x + w - nw; if (nx >= 0) { w = nw; x = nx; } h = Math.max(40, Math.min(dispH - y, h + dy)); }
      else if (drag === 'ne') { w = Math.max(40, Math.min(dispW - x, w + dx)); const nh = Math.max(40, h - dy), ny = y + h - nh; if (ny >= 0) { h = nh; y = ny; } }
      else if (drag === 'nw') { const nw = Math.max(40, w - dx), nx = x + w - nw, nh = Math.max(40, h - dy), ny = y + h - nh; if (nx >= 0 && ny >= 0) { w = nw; h = nh; x = nx; y = ny; } }
      return { x, y, w, h };
    });
  }, [drag, box, dragXY, dispW, dispH]);

  const onUp = useCallback(() => setDrag(null), []);

  const doConfirm = useCallback(() => {
    if (!box || !sourceUrl || sourceW <= 0 || dispW <= 0) return;
    const sx = sourceW / dispW, sy = sourceH / dispH;
    loadImg(sourceUrl).then(img => {
      const out = document.createElement('canvas'); out.width = Math.round(box.w * sx); out.height = Math.round(box.h * sy);
      const ctx = out.getContext('2d')!; ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, box.x * sx, box.y * sy, box.w * sx, box.h * sy, 0, 0, out.width, out.height);
      if (side === 'front') setFrontImg(out.toDataURL('image/png')); else setBackImg(out.toDataURL('image/png'));
      setCropping(false); setBox(null); setPanel(true);
    });
  }, [box, sourceUrl, sourceW, sourceH, dispW, dispH, side]);

  const imgStyle: React.CSSProperties = useMemo(() => ({ width: sourceW > 0 ? Math.max(160, Math.round(sourceW * zoom)) : 'auto', height: 'auto', maxWidth: 'none', display: 'block' }), [sourceW, zoom]);
  const ready = !!sourceUrl && !loading && !err && !needsPassword;

  return (
    <div className="cropper-shell select-none animate-[fadeIn_0.2s_ease-out]">
      <div className="cropper-header">
        <div className="sb-header__left" style={{ gap: 12 }}>
          <div className="brand-badge"><CreditCard style={{ width: 16 }} /></div>
          <div><div className="brand-title" style={{ color: '#fff' }}>ID Cropper</div>{input.type === 'pdf' && pages > 1 && <div style={{ fontSize: 10, color: '#94a3b8' }}>Page {page}/{pages}</div>}</div>
        </div>
        <div className="sb-header__actions">
          <button className="card-btn" style={{ background: 'transparent', color: '#94a3b8' }} onClick={onClose}>Cancel</button>
          <button className="card-btn card-btn--primary" disabled={!frontImg && !backImg} onClick={() => { if (frontImg) onCropFront(frontImg); if (backImg) onCropBack(backImg); onClose(); }}><Check /> Done</button>
        </div>
      </div>

      <div className="cropper-main">
        <div ref={containerRef} className="cropper-stage" onMouseMove={onMove} onMouseUp={onUp} onMouseLeave={onUp} onTouchMove={onMove} onTouchEnd={onUp}>
          {loading && <div style={{ color: '#94a3b8' }}><Loader2 className="animate-spin" /> Loading...</div>}
          {needsPassword && (
            <div className="password-box">
              <div className="brand-badge" style={{ margin: '0 auto 16px', background: '#f59e0b' }}><Lock style={{ width: 16 }} /></div>
              <h3 className="brand-title" style={{ color: '#fff', marginBottom: 8 }}>Password Required</h3>
              <p style={{ fontSize: 13, color: '#94a3b8', marginBottom: 20 }}>PDF is encrypted. Enter password.</p>
              <div style={{ position: 'relative', marginBottom: 20 }}>
                <input type={showPassword ? 'text' : 'password'} className="input" placeholder="Password" value={pdfPassword} onChange={e => { setPdfPassword(e.target.value); setPwdErr(''); }} />
                <button className="icon-btn" style={{ position: 'absolute', right: 4, top: 2 }} onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff /> : <Eye />}</button>
              </div>
              {pwdErr && <p style={{ color: '#ef4444', fontSize: 11, marginBottom: 12 }}>{pwdErr}</p>}
              <button className="card-btn card-btn--primary" style={{ width: '100%' }} onClick={() => loadPdf(pdfPassword)}>Unlock PDF</button>
            </div>
          )}
          {err && !needsPassword && <div style={{ color: '#f87171' }}>{err}</div>}
          {ready && (
            <div className="relative inline-block">
              <img ref={imgRef} src={sourceUrl!} style={imgStyle} className="pv-paper" draggable={false} onLoad={measure} />
              {cropping && box && dispW > 0 && (
                <div className="absolute top-0 left-0" style={{ width: dispW, height: dispH }} onMouseDown={onDown} onTouchStart={onDown}>
                  <svg className="absolute inset-0" width={dispW} height={dispH} style={{ pointerEvents: 'none' }}><defs><mask id="m"><rect width={dispW} height={dispH} fill="#fff" /><rect x={box.x} y={box.y} width={box.w} height={box.h} fill="#000" rx="4" /></mask></defs><rect width={dispW} height={dispH} fill="rgba(0,0,0,0.7)" mask="url(#m)" /></svg>
                  <div className="absolute rounded" style={{ left: box.x, top: box.y, width: box.w, height: box.h, border: '2px solid #3b82f6' }}>
                    <div className="absolute inset-0 opacity-30"><div className="absolute left-1/3 top-0 bottom-0 w-px bg-blue-400" /><div className="absolute left-2/3 top-0 bottom-0 w-px bg-blue-400" /><div className="absolute top-1/3 left-0 right-0 h-px bg-blue-400" /><div className="absolute top-2/3 left-0 right-0 h-px bg-blue-400" /></div>
                  </div>
                  {[{ t: 'nw', x: box.x, y: box.y }, { t: 'ne', x: box.x + box.w, y: box.y }, { t: 'sw', x: box.x, y: box.y + box.h }, { t: 'se', x: box.x + box.w, y: box.y + box.h }].map(h => (
                    <div key={h.t} className="absolute w-5 h-5 rounded-full bg-blue-500 border-2 border-white" style={{ left: h.x - 10, top: h.y - 10, cursor: h.t === 'nw' || h.t === 'se' ? 'nwse-resize' : 'nesw-resize' }} />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="cropper-panel" style={{ display: panel ? 'flex' : 'none' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
            <span className="tool-label" style={{ marginBottom: 0 }}>Tools</span>
            <button className="icon-btn lg:hidden" onClick={() => setPanel(false)}><X /></button>
          </div>
          <div className="tool-section">
            <label className="tool-label">Zoom</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <button className="icon-btn" onClick={() => setZoom(z => Math.max(0.1, z - 0.1))}><ZoomOut /></button>
              <div style={{ flex: 1, textAlign: 'center', fontSize: 13, fontFamily: 'monospace' }}>{Math.round(zoom * 100)}%</div>
              <button className="icon-btn" onClick={() => setZoom(z => Math.min(3, z + 0.1))}><ZoomIn /></button>
            </div>
          </div>
          <div className="tool-section">
            <label className="tool-label">Crop Controls</label>
            {!cropping ? (
              <div style={{ display: 'grid', gap: 8 }}>
                <button className="card-btn card-btn--primary" onClick={() => beginCrop('front')} disabled={!ready}><Crop style={{ width: 14 }} /> Crop Front</button>
                <button className="card-btn card-btn--primary" style={{ background: '#f97316', borderColor: '#f97316' }} onClick={() => beginCrop('back')} disabled={!ready}><Crop style={{ width: 14 }} /> Crop Back</button>
              </div>
            ) : (
              <div style={{ display: 'grid', gap: 8 }}>
                <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 4 }}>Now cropping {side} side</div>
                <button className="card-btn" onClick={() => { setBox(null); beginCrop(side); }}><RotateCcw style={{ width: 14 }} /> Reset Box</button>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button className="card-btn" style={{ flex: 1 }} onClick={() => { setCropping(false); setBox(null); }}><X /> Cancel</button>
                  <button className="card-btn card-btn--primary" style={{ flex: 1 }} onClick={doConfirm}><Check /> Confirm</button>
                </div>
              </div>
            )}
          </div>
          <div className="tool-section" style={{ marginTop: 'auto' }}>
            <label className="tool-label">Cropped Previews</label>
            <div className="crop-preview-card">
              <div style={{ fontSize: 11, color: '#64748b', marginBottom: 6 }}>Front Side</div>
              {frontImg ? <img src={frontImg} style={{ width: '100%', borderRadius: 8 }} /> : <div style={{ fontSize: 10, color: '#4b5563' }}>Not yet</div>}
            </div>
            <div className="crop-preview-card">
              <div style={{ fontSize: 11, color: '#64748b', marginBottom: 6 }}>Back Side</div>
              {backImg ? <img src={backImg} style={{ width: '100%', borderRadius: 8 }} /> : <div style={{ fontSize: 10, color: '#4b5563' }}>Not yet</div>}
            </div>
          </div>
        </div>

        {!panel && !cropping && <button className="card-btn card-btn--primary lg:hidden" style={{ position: 'fixed', bottom: 20, right: 20, width: 56, height: 56, borderRadius: 20 }} onClick={() => setPanel(true)}><Sliders /></button>}
        {!panel && cropping && (
          <div style={{ position: 'fixed', bottom: 20, left: 20, right: 20, display: 'flex', gap: 8 }}>
            <button className="card-btn" style={{ flex: 1, height: 48 }} onClick={() => { setCropping(false); setBox(null); setPanel(true); }}><X /> Cancel</button>
            <button className="card-btn card-btn--primary" style={{ flex: 1, height: 48 }} onClick={doConfirm}><Check /> Confirm</button>
          </div>
        )}
      </div>
    </div>
  );
}
