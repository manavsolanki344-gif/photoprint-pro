import { useState, useRef, useCallback, useEffect } from 'react';
import { Download, Square, Trash2, ChevronLeft, ChevronRight, ZoomIn, ZoomOut, Loader2, Highlighter, Pen, MousePointer, Edit3, Bold, Italic, Underline, Lock, Eye, EyeOff } from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import { jsPDF } from 'jspdf';

pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js`;

type Tool = 'select' | 'whiteout' | 'highlight' | 'draw';
interface ExtractedText { id: string; origText: string; text: string; x: number; y: number; w: number; h: number; fontSize: number; fontFamily: string; bold: boolean; italic: boolean; underline: boolean; color: string; edited: boolean; }
interface AddedText { id: string; x: number; y: number; text: string; fontSize: number; fontFamily: string; color: string; }
interface WhiteoutRect { id: string; x: number; y: number; w: number; h: number }
interface HighlightRect { id: string; x: number; y: number; w: number; h: number; color: string }
interface DrawStroke { id: string; points: { x: number; y: number }[]; color: string; width: number }
interface RawTextToken { text: string; x: number; y: number; w: number; h: number; fontSize: number; fontFamily: string; bold: boolean; italic: boolean; color: string; }
interface PageData { imageUrl: string; imgW: number; imgH: number; extractedTexts: ExtractedText[]; addedTexts: AddedText[]; whiteouts: WhiteoutRect[]; highlights: HighlightRect[]; draws: DrawStroke[]; }

let _id = 0; const uid = () => `a${++_id}`;

function normalizeFontFamily(raw?: string): string {
  const f = (raw || '').toLowerCase();
  if (f.includes('gujarati') || f.includes('shruti') || f.includes('noto')) return 'Noto Sans Gujarati';
  if (f.includes('times')) return 'Times New Roman';
  if (f.includes('courier')) return 'Courier New';
  if (f.includes('arial') || f.includes('helvetica')) return 'Arial';
  if (f.includes('roboto')) return 'Roboto';
  return 'Inter';
}

function detectBold(raw?: string): boolean { const f = (raw || '').toLowerCase(); return f.includes('bold') || f.includes('black') || f.includes('semibold') || f.includes('demi'); }
function detectItalic(raw?: string): boolean { const f = (raw || '').toLowerCase(); return f.includes('italic') || f.includes('oblique'); }

function groupTokensIntoBlocks(tokens: RawTextToken[]): ExtractedText[] {
  if (tokens.length === 0) return [];
  const sorted = [...tokens].sort((a, b) => { const dy = a.y - b.y; if (Math.abs(dy) > 4) return dy; return a.x - b.x; });
  const rawLines: RawTextToken[][] = [];
  for (const t of sorted) {
    const lastLine = rawLines[rawLines.length - 1];
    if (!lastLine) { rawLines.push([t]); continue; }
    const ref = lastLine[0]; const yTol = Math.max(6, Math.min(ref.fontSize, t.fontSize) * 0.45);
    if (Math.abs(t.y - ref.y) <= yTol) lastLine.push(t); else rawLines.push([t]);
  }
  const lineBlocks: ExtractedText[] = [];
  for (const line of rawLines) {
    const row = [...line].sort((a, b) => a.x - b.x); const first = row[0], last = row[row.length - 1];
    const joined = row.reduce((acc, t, idx) => {
      if (idx === 0) return t.text; const prev = row[idx - 1]; const gap = t.x - (prev.x + prev.w);
      const needSpace = gap > Math.max(prev.fontSize * 0.18, 3) && /[\p{L}\p{N}]$/u.test(acc) && /^[\p{L}\p{N}(]/u.test(t.text);
      return acc + (needSpace ? ' ' : '') + t.text;
    }, '');
    const minY = Math.min(...row.map(t => t.y)), maxB = Math.max(...row.map(t => t.y + t.h)), avgFont = row.reduce((s, t) => s + t.fontSize, 0) / row.length;
    lineBlocks.push({ id: uid(), origText: joined, text: joined, x: first.x, y: minY, w: Math.max((last.x + last.w) - first.x + avgFont * 0.45, 30), h: Math.max(maxB - minY, avgFont + 4), fontSize: Math.max(avgFont, 8), fontFamily: first.fontFamily, bold: row.filter(t => t.bold).length >= Math.ceil(row.length / 2), italic: row.filter(t => t.italic).length >= Math.ceil(row.length / 2), underline: false, color: '#000000', edited: false });
  }
  const paragraphs: ExtractedText[] = []; let current: ExtractedText[] = [];
  const flush = () => {
    if (!current.length) return; const first = current[0]; const minX = Math.min(...current.map(l => l.x)), maxR = Math.max(...current.map(l => l.x + l.w)), minY = Math.min(...current.map(l => l.y)), maxB = Math.max(...current.map(l => l.y + l.h)), avgFont = current.reduce((s, l) => s + l.fontSize, 0) / current.length;
    paragraphs.push({ id: uid(), origText: current.map(l => l.origText).join('\n'), text: current.map(l => l.text).join('\n'), x: minX, y: minY, w: Math.max(maxR - minX + avgFont * 0.6, 40), h: Math.max(maxB - minY, avgFont + 4), fontSize: Math.max(avgFont, 8), fontFamily: first.fontFamily, bold: current.filter(l => l.bold).length >= Math.ceil(current.length / 2), italic: current.filter(l => l.italic).length >= Math.ceil(current.length / 2), underline: false, color: '#000000', edited: false });
    current = [];
  };
  for (const line of lineBlocks) {
    if (!current.length) { current.push(line); continue; }
    const prev = current[current.length - 1]; const vGap = line.y - (prev.y + prev.h), lAlign = Math.abs(line.x - prev.x) <= Math.max(prev.fontSize * 1.2, 18), sWidth = Math.abs(line.w - prev.w) <= Math.max(prev.fontSize * 3, 80), sFont = Math.abs(line.fontSize - prev.fontSize) <= Math.max(3, prev.fontSize * 0.4), sFam = line.fontFamily === prev.fontFamily, pGap = vGap <= Math.max(prev.fontSize * 0.95, 16);
    if (lAlign && sWidth && sFont && sFam && pGap) current.push(line); else { flush(); current.push(line); }
  }
  flush(); return paragraphs;
}

export default function PDFEditor() {
  const [pagesData, setPagesData] = useState<Map<number, PageData>>(new Map());
  const [totalPages, setTotalPages] = useState(0);
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [fileName, setFileName] = useState('');
  const [tool, setTool] = useState<Tool>('select');
  const [rawPdfFile, setRawPdfFile] = useState<File | null>(null);
  const [needsPassword, setNeedsPassword] = useState(false);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [pdfError, setPdfError] = useState('');
  const [editId, setEditId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selBold, setSelBold] = useState(false);
  const [selItalic, setSelItalic] = useState(false);
  const [selUnderline, setSelUnderline] = useState(false);
  const [drawColor] = useState('#ef4444');
  const [drawWidth] = useState(3);
  const [curDraw, setCurDraw] = useState<{ x: number; y: number }[]>([]);
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [dragRect, setDragRect] = useState<{ x: number; y: number; w: number; h: number } | null>(null);

  const fileRef = useRef<HTMLInputElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  const pd = pagesData.get(page);
  const hasPdf = totalPages > 0 && !loading;

  useEffect(() => {
    if (!pd || !selectedId) return;
    const t = pd.extractedTexts.find(x => x.id === selectedId);
    if (t) { setSelBold(t.bold); setSelItalic(t.italic); setSelUnderline(t.underline); }
  }, [pd, selectedId]);

  const loadPdfWithPassword = useCallback(async (file: File, pwd?: string) => {
    setLoading(true); setFileName(file.name); setPdfError(''); setNeedsPassword(false);
    try {
      const buf = await file.arrayBuffer(); const opts: any = { data: buf }; if (pwd) opts.password = pwd;
      const pdf = await pdfjsLib.getDocument(opts).promise; setTotalPages(pdf.numPages); setPage(1);
      const map = new Map<number, PageData>();
      for (let i = 1; i <= pdf.numPages; i++) {
        const pg = await pdf.getPage(i); const vp = pg.getViewport({ scale: 2 });
        const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height;
        const ctx = c.getContext('2d')!; ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
        await pg.render({ canvasContext: ctx, viewport: vp }).promise;
        const textContent = await pg.getTextContent(); const tokens: RawTextToken[] = [];
        for (const item of textContent.items) {
          if (!('str' in item) || !item.str.trim()) continue; const ti = item as any, tx = ti.transform;
          tokens.push({ text: ti.str, x: tx[4] * 2, y: (vp.height / 2 - tx[5]) * 2 - (ti.height || 12) * 2, w: (ti.width || 100) * 2, h: (ti.height || 14) * 2, fontSize: Math.abs(tx[3]) * 2, fontFamily: normalizeFontFamily(ti.fontName), bold: detectBold(ti.fontName), italic: detectItalic(ti.fontName), color: '#000000' });
        }
        map.set(i, { imageUrl: c.toDataURL('image/png'), imgW: vp.width, imgH: vp.height, extractedTexts: groupTokensIntoBlocks(tokens), addedTexts: [], whiteouts: [], highlights: [], draws: [] });
      }
      setPagesData(map); setLoading(false);
    } catch (e: any) {
      if (e?.name === 'PasswordException') { setNeedsPassword(true); if (pwd) setPdfError('Wrong password.'); }
      else { setPdfError('Failed to load PDF.'); } setLoading(false);
    }
  }, []);

  const handleFile = (f: File) => { setRawPdfFile(f); setPassword(''); loadPdfWithPassword(f); };
  const updatePd = useCallback((fn: (d: PageData) => PageData) => { setPagesData(prev => { const n = new Map(prev); const c = n.get(page); if (c) n.set(page, fn(c)); return n; }); }, [page]);

  const onDown = (e: React.MouseEvent) => {
    if (!imgRef.current || !pd) return; const r = imgRef.current.getBoundingClientRect(), pt = { x: e.clientX - r.left, y: e.clientY - r.top };
    if (tool === 'whiteout' || tool === 'highlight') { setDragStart(pt); setDragRect({ x: pt.x, y: pt.y, w: 0, h: 0 }); }
    else if (tool === 'draw') { setCurDraw([pt]); }
    else if (tool === 'select') { setSelectedId(null); setEditId(null); }
  };

  const onMove = (e: React.MouseEvent) => {
    if (!imgRef.current) return; const r = imgRef.current.getBoundingClientRect(), pt = { x: e.clientX - r.left, y: e.clientY - r.top };
    if ((tool === 'whiteout' || tool === 'highlight') && dragStart) { setDragRect({ x: Math.min(dragStart.x, pt.x), y: Math.min(dragStart.y, pt.y), w: Math.abs(pt.x - dragStart.x), h: Math.abs(pt.y - dragStart.y) }); }
    else if (tool === 'draw' && curDraw.length > 0) { setCurDraw(p => [...p, pt]); }
  };

  const onUp = () => {
    if (tool === 'whiteout' && dragRect && dragRect.w > 5) updatePd(d => ({ ...d, whiteouts: [...d.whiteouts, { id: uid(), ...dragRect }] }));
    else if (tool === 'highlight' && dragRect && dragRect.w > 5) updatePd(d => ({ ...d, highlights: [...d.highlights, { id: uid(), ...dragRect, color: '#fef08a80' }] }));
    else if (tool === 'draw' && curDraw.length > 2) updatePd(d => ({ ...d, draws: [...d.draws, { id: uid(), points: curDraw, color: drawColor, width: drawWidth }] }));
    setDragStart(null); setDragRect(null); setCurDraw([]);
  };

  const deleteSelected = () => { if (!selectedId) return; updatePd(d => ({ ...d, extractedTexts: d.extractedTexts.map(t => t.id === selectedId ? { ...t, text: '', edited: true } : t), whiteouts: d.whiteouts.filter(t => t.id !== selectedId), highlights: d.highlights.filter(t => t.id !== selectedId), draws: d.draws.filter(t => t.id !== selectedId) })); setSelectedId(null); setEditId(null); };

  const exportPdf = useCallback(async () => {
    if (!pagesData.size) return; setExporting(true);
    try {
      const first = pagesData.get(1)!; const pw = first.imgW / 2, ph = first.imgH / 2;
      const pdf = new jsPDF({ unit: 'px', format: [pw, ph], orientation: pw > ph ? 'landscape' : 'portrait' });
      for (let p = 1; p <= totalPages; p++) {
        if (p > 1) pdf.addPage([pw, ph], pw > ph ? 'landscape' : 'portrait'); const d = pagesData.get(p); if (!d) continue;
        pdf.addImage(d.imageUrl, 'PNG', 0, 0, pw, ph); pdf.setFillColor(255, 255, 255);
        for (const wo of d.whiteouts) pdf.rect(wo.x / 2, wo.y / 2, wo.w / 2, wo.h / 2, 'F');
        for (const hl of d.highlights) { pdf.setFillColor(254, 240, 138); try { pdf.setGState(new (pdf as any).GState({ opacity: 0.35 })); } catch {} pdf.rect(hl.x / 2, hl.y / 2, hl.w / 2, hl.h / 2, 'F'); try { pdf.setGState(new (pdf as any).GState({ opacity: 1 })); } catch {} }
        for (const et of d.extractedTexts) {
          if (et.edited) {
            pdf.setFillColor(255, 255, 255); pdf.rect(et.x / 2, et.y / 2, et.w / 2, et.h / 2, 'F');
            if (et.text?.trim()) { pdf.setFontSize(et.fontSize / 2); pdf.setTextColor(0, 0, 0); try { const style = et.bold && et.italic ? 'bolditalic' : et.bold ? 'bold' : et.italic ? 'italic' : 'normal'; pdf.setFont('helvetica', style as any); } catch {} pdf.text(et.text, et.x / 2, (et.y + et.fontSize * 0.9) / 2, { maxWidth: Math.max(10, et.w / 2 * 1.08) }); if (et.underline) { const y = (et.y + et.fontSize * 1.02) / 2; pdf.setLineWidth(0.6); pdf.line(et.x / 2, y, (et.x + et.w) / 2, y); } }
          }
        }
        for (const dr of d.draws) { if (dr.points.length < 2) continue; pdf.setDrawColor(dr.color); pdf.setLineWidth(dr.width / 2); for (let i = 1; i < dr.points.length; i++) pdf.line(dr.points[i - 1].x / 2, dr.points[i - 1].y / 2, dr.points[i].x / 2, dr.points[i].y / 2); }
      }
      pdf.save(fileName.replace('.pdf', '_edited.pdf'));
    } catch (e) { console.error(e); } setExporting(false);
  }, [pagesData, totalPages, fileName]);

  const dispW = pd ? pd.imgW * zoom * 0.4 : 500;
  return (
    <div className="pv-root">
      <div className="pv-toolbar">
        <div className="pv-toolbar__left">
          <TB icon={<MousePointer />} active={tool === 'select'} onClick={() => { setTool('select'); setEditId(null); }} tip="Select Text" />
          <TB icon={<Square />} active={tool === 'whiteout'} onClick={() => setTool('whiteout')} tip="White Out" />
          <TB icon={<Highlighter />} active={tool === 'highlight'} onClick={() => setTool('highlight')} tip="Highlight" />
          <TB icon={<Pen />} active={tool === 'draw'} onClick={() => setTool('draw')} tip="Draw" />
          {selectedId && (
            <div style={{ display: 'flex', gap: 2, marginLeft: 8 }}>
              <TB icon={<Bold />} active={selBold} onClick={() => updatePd(d => ({ ...d, extractedTexts: d.extractedTexts.map(t => t.id === selectedId ? { ...t, bold: !t.bold, edited: true } : t) }))} />
              <TB icon={<Italic />} active={selItalic} onClick={() => updatePd(d => ({ ...d, extractedTexts: d.extractedTexts.map(t => t.id === selectedId ? { ...t, italic: !t.italic, edited: true } : t) }))} />
              <TB icon={<Underline />} active={selUnderline} onClick={() => updatePd(d => ({ ...d, extractedTexts: d.extractedTexts.map(t => t.id === selectedId ? { ...t, underline: !t.underline, edited: true } : t) }))} />
              <TB icon={<Trash2 style={{ color: '#ef4444' }} />} onClick={deleteSelected} />
            </div>
          )}
        </div>
        <div className="pv-toolbar__right">
          <button className="icon-btn" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page <= 1}><ChevronLeft /></button>
          <span style={{ fontSize: 11, fontFamily: 'monospace' }}>{page}/{totalPages}</span>
          <button className="icon-btn" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages}><ChevronRight /></button>
          <div className="w-px h-4 bg-slate-200 dark:bg-slate-700 mx-2" />
          <button className="icon-btn" onClick={() => setZoom(z => Math.max(0.3, z - 0.1))}><ZoomOut /></button>
          <button className="icon-btn" onClick={() => setZoom(z => Math.min(3, z + 0.1))}><ZoomIn /></button>
          <button className="card-btn card-btn--primary" onClick={exportPdf} disabled={exporting}>{exporting ? <Loader2 className="animate-spin" /> : <Download />} <span>Save</span></button>
        </div>
      </div>

      <div className="sb-scroll">
        <div style={{ minHeight: '100%', display: 'grid', placeItems: 'center', padding: 16 }}>
          {!hasPdf && !loading && !needsPassword && (
            <div className="dz" onClick={() => fileRef.current?.click()} style={{ padding: 60, maxWidth: 600 }}>
              <input ref={fileRef} type="file" accept="application/pdf" className="hidden" onChange={e => e.target.files?.[0] && handleFile(e.target.files[0])} />
              <div className="dz__inner"><div className="dz__icon"><Edit3 /></div><div className="dz__title">PDF Text Editor</div><div className="dz__hint">Click text to edit original sentences or paragraphs</div></div>
            </div>
          )}
          {needsPassword && (
            <div className="password-box">
              <div className="brand-badge" style={{ margin: '0 auto 16px', background: '#f59e0b' }}><Lock style={{ width: 16 }} /></div>
              <h3 className="brand-title" style={{ color: '#fff', marginBottom: 8 }}>Password Required</h3>
              <div style={{ position: 'relative', marginBottom: 20 }}>
                <input type={showPassword ? 'text' : 'password'} className="input" placeholder="Password" value={password} onChange={e => setPassword(e.target.value)} />
                <button className="icon-btn" style={{ position: 'absolute', right: 4, top: 2 }} onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff /> : <Eye />}</button>
              </div>
              {pdfError && <p style={{ color: '#ef4444', fontSize: 11, marginBottom: 12 }}>{pdfError}</p>}
              <button className="card-btn card-btn--primary" style={{ width: '100%' }} onClick={() => loadPdfWithPassword(rawPdfFile!, password)}>Unlock PDF</button>
            </div>
          )}
          {loading && <div style={{ color: '#94a3b8' }}><Loader2 className="animate-spin" /> Processing...</div>}
          {hasPdf && pd && (
            <div className="relative inline-block" style={{ cursor: tool === 'select' ? 'text' : 'crosshair' }} onMouseDown={onDown} onMouseMove={onMove} onMouseUp={onUp}>
              <img ref={imgRef} src={pd.imageUrl} alt="" style={{ width: dispW, height: 'auto', display: 'block' }} className="pv-paper" draggable={false} />
              {(() => {
                const s = imgRef.current ? (imgRef.current.clientWidth / pd.imgW) : (dispW / pd.imgW);
                return (
                  <>
                    {pd.whiteouts.map(w => <div key={w.id} className="absolute bg-white" style={{ left: w.x * s, top: w.y * s, width: w.w * s, height: w.h * s, outline: selectedId === w.id ? '2px solid #3b82f6' : 'none' }} onClick={e => { e.stopPropagation(); if (tool === 'select') setSelectedId(w.id); }} />)}
                    {pd.highlights.map(h => <div key={h.id} className="absolute" style={{ left: h.x * s, top: h.y * s, width: h.w * s, height: h.h * s, background: h.color, outline: selectedId === h.id ? '2px solid #3b82f6' : 'none' }} onClick={e => { e.stopPropagation(); if (tool === 'select') setSelectedId(h.id); }} />)}
                    {pd.extractedTexts.map(et => {
                      const open = editId === et.id; const cover = open || et.edited;
                      return (
                        <div key={et.id} className="absolute" style={{ left: et.x * s, top: et.y * s, width: Math.max(et.w * s * 1.08, 18), minHeight: Math.max(et.h * s, et.fontSize * s * 1.05), background: cover ? '#fff' : 'transparent', outline: open ? '2px solid #3b82f6' : selectedId === et.id ? '1px dashed #3b82f6' : 'none', transition: 'background .1s' }} onClick={e => { e.stopPropagation(); if (tool === 'select') setSelectedId(et.id); }} onDoubleClick={e => { e.stopPropagation(); if (tool === 'select') { setEditId(et.id); setSelectedId(et.id); } }}>
                          {open ? <textarea autoFocus value={et.text} onFocus={e => e.currentTarget.select()} onChange={e => updatePd(d => ({ ...d, extractedTexts: d.extractedTexts.map(t => t.id === et.id ? { ...t, text: e.target.value, edited: e.target.value !== t.origText } : t) }))} onBlur={() => setEditId(null)} wrap={et.text.includes('\n') ? 'soft' : 'off'} className="w-full h-full bg-transparent border-none outline-none resize-none p-0 overflow-hidden" style={{ fontFamily: et.fontFamily, fontSize: et.fontSize * s, lineHeight: 1.15, color: '#000', whiteSpace: et.text.includes('\n') ? 'pre-wrap' : 'pre' }} />
                            : cover ? <span className="block whitespace-pre-wrap" style={{ fontFamily: et.fontFamily, fontSize: et.fontSize * s, lineHeight: 1.15, color: '#111827', fontWeight: et.bold ? '700' : '400', fontStyle: et.italic ? 'italic' : 'normal', textDecoration: et.underline ? 'underline' : 'none' }}>{et.text}</span>
                              : <span className="block whitespace-pre-wrap" style={{ fontFamily: et.fontFamily, fontSize: et.fontSize * s, lineHeight: 1.15, color: 'transparent' }}>{et.origText}</span>}
                        </div>
                      );
                    })}
                  </>
                );
              })()}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function TB({ icon, active, onClick, tip }: { icon: React.ReactNode; active?: boolean; onClick: () => void; tip?: string }) {
  return <button onClick={onClick} title={tip} className={active ? 'card-btn card-btn--primary' : 'icon-btn'} style={{ borderRadius: 8 }}>{icon}</button>;
}
