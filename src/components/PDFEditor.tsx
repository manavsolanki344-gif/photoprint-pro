import { useState, useRef, useCallback, useEffect } from 'react';
import {
  Download, Square, Trash2, ChevronLeft, ChevronRight,
  ZoomIn, ZoomOut, Loader2, Highlighter, Pen, MousePointer, Edit3, Bold, Italic, Underline, Lock, Eye, EyeOff
} from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import { jsPDF } from 'jspdf';

pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js`;

// ─── Types ───

type Tool = 'select' | 'whiteout' | 'highlight' | 'draw';

interface ExtractedText {
  id: string;
  origText: string;
  text: string;
  x: number; y: number; w: number; h: number;
  fontSize: number;
  fontFamily: string;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  color: string;
  edited: boolean;
}

interface AddedText {
  id: string;
  x: number; y: number;
  text: string;
  fontSize: number;
  fontFamily: string;
  color: string;
}

interface WhiteoutRect { id: string; x: number; y: number; w: number; h: number }
interface HighlightRect { id: string; x: number; y: number; w: number; h: number; color: string }
interface DrawStroke { id: string; points: { x: number; y: number }[]; color: string; width: number }

interface PageData {
  imageUrl: string;
  imgW: number; imgH: number;
  extractedTexts: ExtractedText[];
  addedTexts: AddedText[];
  whiteouts: WhiteoutRect[];
  highlights: HighlightRect[];
  draws: DrawStroke[];
}

interface RawTextToken {
  text: string;
  x: number; y: number; w: number; h: number;
  fontSize: number;
  fontFamily: string;
  bold: boolean;
  italic: boolean;
  color: string;
}

const COLORS = ['#000000', '#ef4444', '#3b82f6', '#22c55e', '#f59e0b', '#8b5cf6'];

let _id = 0;
const uid = () => `a${++_id}`;

function normalizeFontFamily(raw?: string): string {
  const f = (raw || '').toLowerCase();
  if (f.includes('gujarati') || f.includes('shruti') || f.includes('noto')) return 'Noto Sans Gujarati';
  if (f.includes('times')) return 'Times New Roman';
  if (f.includes('courier')) return 'Courier New';
  if (f.includes('arial') || f.includes('helvetica')) return 'Arial';
  if (f.includes('roboto')) return 'Roboto';
  return 'Inter';
}

function detectBold(raw?: string): boolean {
  const f = (raw || '').toLowerCase();
  return f.includes('bold') || f.includes('black') || f.includes('semibold') || f.includes('demi');
}

function detectItalic(raw?: string): boolean {
  const f = (raw || '').toLowerCase();
  return f.includes('italic') || f.includes('oblique');
}

function groupTokensIntoBlocks(tokens: RawTextToken[]): ExtractedText[] {
  if (tokens.length === 0) return [];

  const sorted = [...tokens].sort((a, b) => {
    const dy = a.y - b.y;
    if (Math.abs(dy) > 4) return dy;
    return a.x - b.x;
  });

  // Step 1: group tokens into visual lines
  const rawLines: RawTextToken[][] = [];
  for (const token of sorted) {
    const lastLine = rawLines[rawLines.length - 1];
    if (!lastLine) {
      rawLines.push([token]);
      continue;
    }
    const ref = lastLine[0];
    const yTolerance = Math.max(6, Math.min(ref.fontSize, token.fontSize) * 0.45);
    if (Math.abs(token.y - ref.y) <= yTolerance) lastLine.push(token);
    else rawLines.push([token]);
  }

  // Step 2: convert each visual line into a line block
  const lineBlocks: ExtractedText[] = [];
  for (const line of rawLines) {
    const row = [...line].sort((a, b) => a.x - b.x);
    const first = row[0];
    const last = row[row.length - 1];
    const joined = row.reduce((acc, t, idx) => {
      if (idx === 0) return t.text;
      const prev = row[idx - 1];
      const gap = t.x - (prev.x + prev.w);
      const needSpace = gap > Math.max(prev.fontSize * 0.18, 3) && /[\p{L}\p{N}]$/u.test(acc) && /^[\p{L}\p{N}(]/u.test(t.text);
      return acc + (needSpace ? ' ' : '') + t.text;
    }, '');
    const minY = Math.min(...row.map(t => t.y));
    const maxBottom = Math.max(...row.map(t => t.y + t.h));
    const avgFont = row.reduce((s, t) => s + t.fontSize, 0) / row.length;
    const boldCount = row.filter(t => t.bold).length;
    const italicCount = row.filter(t => t.italic).length;
    lineBlocks.push({
      id: uid(),
      origText: joined,
      text: joined,
      x: first.x,
      y: minY,
      w: Math.max((last.x + last.w) - first.x + avgFont * 0.45, 30),
      h: Math.max(maxBottom - minY, avgFont + 4),
      fontSize: Math.max(avgFont, 8),
      fontFamily: first.fontFamily,
      bold: boldCount >= Math.ceil(row.length / 2),
      italic: italicCount >= Math.ceil(row.length / 2),
      underline: false,
      color: '#000000',
      edited: false,
    });
  }

  // Step 3: merge consecutive lines into paragraph blocks
  const paragraphs: ExtractedText[] = [];
  let current: ExtractedText[] = [];

  const flushParagraph = () => {
    if (current.length === 0) return;
    const first = current[0];
    const minX = Math.min(...current.map(l => l.x));
    const maxRight = Math.max(...current.map(l => l.x + l.w));
    const minY = Math.min(...current.map(l => l.y));
    const maxBottom = Math.max(...current.map(l => l.y + l.h));
    const avgFont = current.reduce((s, l) => s + l.fontSize, 0) / current.length;
    const text = current.map(l => l.text).join('\n');
    const origText = current.map(l => l.origText).join('\n');
    const boldCount = current.filter(l => l.bold).length;
    const italicCount = current.filter(l => l.italic).length;
    paragraphs.push({
      id: uid(),
      origText,
      text,
      x: minX,
      y: minY,
      w: Math.max(maxRight - minX + avgFont * 0.5, 40),
      h: Math.max(maxBottom - minY, avgFont + 4),
      fontSize: Math.max(avgFont, 8),
      fontFamily: first.fontFamily,
      bold: boldCount >= Math.ceil(current.length / 2),
      italic: italicCount >= Math.ceil(current.length / 2),
      underline: false,
      color: '#000000',
      edited: false,
    });
    current = [];
  };

  for (const line of lineBlocks) {
    if (current.length === 0) {
      current.push(line);
      continue;
    }
    const prev = current[current.length - 1];
    const verticalGap = line.y - (prev.y + prev.h);
    const indentDiff = Math.abs(line.x - prev.x);
    const rightDiff = Math.abs((line.x + line.w) - (prev.x + prev.w));
    const sameFont = line.fontFamily === prev.fontFamily;
    const similarSize = Math.abs(line.fontSize - prev.fontSize) <= Math.max(3, prev.fontSize * 0.4);

    // More tolerant paragraph detection
    const paragraphGap = verticalGap <= Math.max(prev.fontSize * 1.4, 24);
    const sameColumn = indentDiff <= Math.max(prev.fontSize * 3, 40) || rightDiff <= Math.max(prev.fontSize * 3.5, 56);
    const previousEndsLikeParagraph = /[.:;!?।]$/.test(prev.text.trim());
    const nextLooksLikeNewSection = /^[A-Z0-9•\-]/.test(line.text.trim()) && indentDiff > Math.max(prev.fontSize * 2, 28);

    // Merge more lines unless there is strong evidence of a new section/paragraph break
    if (sameFont && similarSize && paragraphGap && sameColumn && !(previousEndsLikeParagraph && nextLooksLikeNewSection)) {
      current.push(line);
    } else {
      flushParagraph();
      current.push(line);
    }
  }
  flushParagraph();

  return paragraphs;
}

// ─── Component ───

export default function PDFEditor() {
  const [pagesData, setPagesData] = useState<Map<number, PageData>>(new Map());
  const [totalPages, setTotalPages] = useState(0);
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [fileName, setFileName] = useState('');
  const [tool, setTool] = useState<Tool>('select');

  // For draw
  const [drawColor, setDrawColor] = useState('#ef4444');
  const [drawWidth, setDrawWidth] = useState(3);
  const [curDraw, setCurDraw] = useState<{ x: number; y: number }[]>([]);

  // For whiteout/highlight drag
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [dragRect, setDragRect] = useState<{ x: number; y: number; w: number; h: number } | null>(null);

  // Editing
  const [editId, setEditId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selBold, setSelBold] = useState(false);
  const [selItalic, setSelItalic] = useState(false);
  const [selUnderline, setSelUnderline] = useState(false);
  
  // Password support
  const [rawPdfFile, setRawPdfFile] = useState<File | null>(null);
  const [needsPassword, setNeedsPassword] = useState(false);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [pdfError, setPdfError] = useState('');

  const fileRef = useRef<HTMLInputElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  const pd = pagesData.get(page);
  const hasPdf = totalPages > 0 && !loading;

  useEffect(() => {
    if (!pd || !selectedId) return;
    const t = pd.extractedTexts.find(x => x.id === selectedId);
    if (t) {
      setSelBold(t.bold);
      setSelItalic(t.italic);
      setSelUnderline(t.underline);
    }
  }, [pd, selectedId]);

  // ─── Load PDF ───
  const loadPdfWithPassword = useCallback(async (file: File, pwd?: string) => {
    setLoading(true); setFileName(file.name); setPdfError(''); setNeedsPassword(false);
    try {
      const buf = await file.arrayBuffer();
      const opts: any = { data: buf };
      if (pwd) opts.password = pwd;
      
      const pdf = await pdfjsLib.getDocument(opts).promise;
      setTotalPages(pdf.numPages); setPage(1);

      const map = new Map<number, PageData>();
      const RENDER_SCALE = 2;

      for (let i = 1; i <= pdf.numPages; i++) {
        const pg = await pdf.getPage(i);
        const vp = pg.getViewport({ scale: RENDER_SCALE });

        const c = document.createElement('canvas');
        c.width = vp.width; c.height = vp.height;
        const ctx = c.getContext('2d')!;
        ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
        await pg.render({ canvasContext: ctx, viewport: vp }).promise;

        const textContent = await pg.getTextContent();
        const tokens: RawTextToken[] = [];

        for (const item of textContent.items) {
          if (!('str' in item) || !item.str.trim()) continue;
          const ti = item as any;
          const tx = ti.transform;
          const x = tx[4] * RENDER_SCALE;
          const y = (vp.height / RENDER_SCALE - tx[5]) * RENDER_SCALE - (ti.height || 12) * RENDER_SCALE;
          const w = (ti.width || 100) * RENDER_SCALE;
          const h = (ti.height || 14) * RENDER_SCALE;
          const fontSize = Math.abs(tx[3]) * RENDER_SCALE;
          tokens.push({
            text: ti.str, x, y,
            w: Math.max(w, 5),
            h: Math.max(h, fontSize + 2),
            fontSize: Math.max(fontSize, 8),
            fontFamily: normalizeFontFamily(ti.fontName),
            bold: detectBold(ti.fontName),
            italic: detectItalic(ti.fontName),
            color: '#000000',
          });
        }

        map.set(i, {
          imageUrl: c.toDataURL('image/png'),
          imgW: vp.width, imgH: vp.height,
          extractedTexts: groupTokensIntoBlocks(tokens),
          addedTexts: [], whiteouts: [], highlights: [], draws: [],
        });
      }

      setPagesData(map);
      setLoading(false);
    } catch (e: any) {
      if (e?.name === 'PasswordException') {
        setNeedsPassword(true);
        if (pwd) setPdfError('Wrong password. Please try again.');
      } else {
        setPdfError('Failed to load PDF.');
      }
      setLoading(false);
    }
  }, []);

  const handleFile = (file: File) => {
    setRawPdfFile(file);
    setPassword('');
    loadPdfWithPassword(file);
  };

  const handleUnlock = () => {
    if (rawPdfFile && password) loadPdfWithPassword(rawPdfFile, password);
  };

  // ─── Update page data helper ───
  const updatePd = useCallback((fn: (d: PageData) => PageData) => {
    setPagesData(prev => {
      const next = new Map(prev);
      const cur = next.get(page);
      if (cur) next.set(page, fn(cur));
      return next;
    });
  }, [page]);

  // ─── Mouse on canvas ───
  const getXY = (e: React.MouseEvent) => {
    if (!imgRef.current) return null;
    const r = imgRef.current.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const onDown = (e: React.MouseEvent) => {
    const pt = getXY(e);
    if (!pt || !pd) return;

    if (tool === 'whiteout' || tool === 'highlight') {
      setDragStart(pt);
      setDragRect({ x: pt.x, y: pt.y, w: 0, h: 0 });
    } else if (tool === 'draw') {
      setCurDraw([pt]);
    } else if (tool === 'select') {
      setSelectedId(null); setEditId(null);
    }
  };

  const onMove = (e: React.MouseEvent) => {
    const pt = getXY(e);
    if (!pt) return;
    if ((tool === 'whiteout' || tool === 'highlight') && dragStart) {
      setDragRect({ x: Math.min(dragStart.x, pt.x), y: Math.min(dragStart.y, pt.y), w: Math.abs(pt.x - dragStart.x), h: Math.abs(pt.y - dragStart.y) });
    } else if (tool === 'draw' && curDraw.length > 0) {
      setCurDraw(p => [...p, pt]);
    }
  };

  const onUp = () => {
    if (tool === 'whiteout' && dragRect && dragRect.w > 5 && dragRect.h > 5) {
      updatePd(d => ({ ...d, whiteouts: [...d.whiteouts, { id: uid(), ...dragRect }] }));
    } else if (tool === 'highlight' && dragRect && dragRect.w > 5 && dragRect.h > 5) {
      updatePd(d => ({ ...d, highlights: [...d.highlights, { id: uid(), ...dragRect, color: '#fef08a80' }] }));
    } else if (tool === 'draw' && curDraw.length > 2) {
      updatePd(d => ({ ...d, draws: [...d.draws, { id: uid(), points: curDraw, color: drawColor, width: drawWidth }] }));
    }
    setDragStart(null); setDragRect(null); setCurDraw([]);
  };

  const deleteSelected = () => {
    if (!selectedId) return;
    updatePd(d => ({
      ...d,
      // For extracted text: keep the block, but erase its content so original text is covered
      extractedTexts: d.extractedTexts.map(t => t.id === selectedId ? { ...t, text: '', edited: true } : t),
      // Other annotation types can be removed normally
      addedTexts: d.addedTexts.filter(t => t.id !== selectedId),
      whiteouts: d.whiteouts.filter(t => t.id !== selectedId),
      highlights: d.highlights.filter(t => t.id !== selectedId),
      draws: d.draws.filter(t => t.id !== selectedId),
    }));
    setSelectedId(null); setEditId(null);
  };

  // ─── Export ───
  const exportPdf = useCallback(async () => {
    if (pagesData.size === 0) return;
    setExporting(true);
    try {
      const first = pagesData.get(1)!;
      const pw = first.imgW / 2, ph = first.imgH / 2;
      const pdf = new jsPDF({ unit: 'px', format: [pw, ph], orientation: pw > ph ? 'landscape' : 'portrait' });

      for (let p = 1; p <= totalPages; p++) {
        if (p > 1) pdf.addPage([pw, ph], pw > ph ? 'landscape' : 'portrait');
        const d = pagesData.get(p);
        if (!d) continue;

        // Page image
        pdf.addImage(d.imageUrl, 'PNG', 0, 0, pw, ph);

        // Whiteouts
        pdf.setFillColor(255, 255, 255);
        for (const wo of d.whiteouts) pdf.rect(wo.x / 2, wo.y / 2, wo.w / 2, wo.h / 2, 'F');

        // Highlights
        for (const hl of d.highlights) {
          pdf.setFillColor(254, 240, 138);
          try { pdf.setGState(new (pdf as any).GState({ opacity: 0.35 })); } catch {}
          pdf.rect(hl.x / 2, hl.y / 2, hl.w / 2, hl.h / 2, 'F');
          try { pdf.setGState(new (pdf as any).GState({ opacity: 1 })); } catch {}
        }

        // Replace only EDITED extracted text blocks, so untouched text keeps original PDF position
        for (const et of d.extractedTexts) {
          if (!et.edited) continue;
          pdf.setFillColor(255, 255, 255);
          pdf.rect(et.x / 2, et.y / 2, et.w / 2, et.h / 2, 'F');
          if (et.text?.trim()) {
            pdf.setFontSize(et.fontSize / 2);
            pdf.setTextColor(0, 0, 0);
            try {
              const style = et.bold && et.italic ? 'bolditalic' : et.bold ? 'bold' : et.italic ? 'italic' : 'normal';
              pdf.setFont('helvetica', style as any);
            } catch {}
            const maxWidth = Math.max(10, et.w / 2 * 1.08);
            const lines = et.text.includes('\n')
              ? et.text.split('\n').flatMap((seg, idx, arr) => {
                  const wrapped = pdf.splitTextToSize(seg, maxWidth);
                  return idx < arr.length - 1 ? [...wrapped, ''] : wrapped;
                })
              : [et.text];
            pdf.text(lines, et.x / 2, (et.y + et.fontSize * 0.9) / 2, { maxWidth });
            if (et.underline) {
              const y = (et.y + et.fontSize * 1.02) / 2;
              pdf.setLineWidth(0.6);
              pdf.line(et.x / 2, y, (et.x + et.w) / 2, y);
            }
          }
        }

        // Added texts
        for (const at of d.addedTexts) {
          if (!at.text) continue;
          pdf.setFontSize(at.fontSize / 2);
          const c = at.color;
          pdf.setTextColor(parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16));
          const lines = pdf.splitTextToSize(at.text, 220);
          pdf.text(lines, at.x / 2, (at.y + at.fontSize * 0.9) / 2);
        }

        // Draws
        for (const dr of d.draws) {
          if (dr.points.length < 2) continue;
          const c = dr.color;
          pdf.setDrawColor(parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16));
          pdf.setLineWidth(dr.width / 2);
          for (let i = 1; i < dr.points.length; i++) {
            pdf.line(dr.points[i - 1].x / 2, dr.points[i - 1].y / 2, dr.points[i].x / 2, dr.points[i].y / 2);
          }
        }
      }

      pdf.save(fileName.replace('.pdf', '_edited.pdf'));
    } catch (e) { console.error(e); }
    setExporting(false);
  }, [pagesData, totalPages, fileName]);

  // Keyboard
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement) return;
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId && !editId) { e.preventDefault(); deleteSelected(); }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });

  // ─── DISPLAY SIZE ───
  const dispW = pd ? pd.imgW * zoom * 0.4 : 500;

  // ─── RENDER ───
  return (
    <div className="flex-1 flex flex-col bg-slate-100 dark:bg-[#060609] overflow-hidden">
      {/* Main Toolbar */}
      <div className="flex items-center gap-1 px-2 sm:px-3 py-1.5 bg-white dark:bg-[#0f1117] border-b border-slate-200 dark:border-slate-800 z-10 overflow-x-auto shrink-0">
        {!hasPdf ? (
          <span className="text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap">📝 PDF Text Editor</span>
        ) : (
          <>
            <TB icon={<MousePointer className="w-4 h-4" />} active={tool === 'select'} onClick={() => { setTool('select'); setEditId(null); }} tip="Select / Edit Existing Text" />
            <TB icon={<Square className="w-4 h-4" />} active={tool === 'whiteout'} onClick={() => setTool('whiteout')} tip="White Out" />
            <TB icon={<Highlighter className="w-4 h-4" />} active={tool === 'highlight'} onClick={() => setTool('highlight')} tip="Highlight" />
            <TB icon={<Pen className="w-4 h-4" />} active={tool === 'draw'} onClick={() => setTool('draw')} tip="Draw" />
            <div className="w-px h-5 bg-slate-200 dark:bg-slate-700 mx-0.5 shrink-0" />
            {selectedId && (
              <>
                <div className="hidden sm:flex items-center gap-1 px-2 py-1 rounded-lg bg-blue-50 dark:bg-blue-900/20 text-[10px] text-blue-600 dark:text-blue-300 font-semibold whitespace-nowrap">
                  Selected block
                </div>
                <TB icon={<Bold className="w-4 h-4" />} active={selBold} onClick={() => {
                  setSelBold(v => !v);
                  updatePd(d => ({ ...d, extractedTexts: d.extractedTexts.map(t => t.id === selectedId ? { ...t, bold: !t.bold, edited: true } : t) }));
                }} tip="Bold" />
                <TB icon={<Italic className="w-4 h-4" />} active={selItalic} onClick={() => {
                  setSelItalic(v => !v);
                  updatePd(d => ({ ...d, extractedTexts: d.extractedTexts.map(t => t.id === selectedId ? { ...t, italic: !t.italic, edited: true } : t) }));
                }} tip="Italic" />
                <TB icon={<Underline className="w-4 h-4" />} active={selUnderline} onClick={() => {
                  setSelUnderline(v => !v);
                  updatePd(d => ({ ...d, extractedTexts: d.extractedTexts.map(t => t.id === selectedId ? { ...t, underline: !t.underline, edited: true } : t) }));
                }} tip="Underline" />
                <TB icon={<Trash2 className="w-4 h-4 text-red-500" />} onClick={deleteSelected} tip="Delete selected text" />
              </>
            )}
            {/* Page nav */}
            <button onClick={() => { setPage(p => Math.max(1, p - 1)); setEditId(null); }} disabled={page <= 1} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 shrink-0"><ChevronLeft className="w-4 h-4 text-slate-500" /></button>
            <span className="text-[10px] sm:text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap">{page}/{totalPages}</span>
            <button onClick={() => { setPage(p => Math.min(totalPages, p + 1)); setEditId(null); }} disabled={page >= totalPages} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 shrink-0"><ChevronRight className="w-4 h-4 text-slate-500" /></button>
            <div className="w-px h-5 bg-slate-200 dark:bg-slate-700 mx-0.5 shrink-0" />
            <button onClick={() => setZoom(z => Math.max(0.3, +(z - 0.1).toFixed(1)))} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"><ZoomOut className="w-4 h-4 text-slate-500" /></button>
            <span className="text-[10px] text-slate-500 font-mono w-10 text-center tabular-nums">{Math.round(zoom * 100)}%</span>
            <button onClick={() => setZoom(z => Math.min(3, +(z + 0.1).toFixed(1)))} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"><ZoomIn className="w-4 h-4 text-slate-500" /></button>
            <div className="flex-1" />
            <button onClick={exportPdf} disabled={exporting}
              className="px-3 py-1.5 text-xs sm:text-sm bg-gradient-to-r from-blue-500 to-indigo-600 text-white rounded-xl font-semibold flex items-center gap-1.5 shadow-md shadow-blue-500/20 active:scale-[0.97] shrink-0 disabled:opacity-50 whitespace-nowrap">
              {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              <span className="hidden sm:inline">Save PDF</span>
            </button>
          </>
        )}
      </div>


      {/* Draw bar */}
      {hasPdf && tool === 'draw' && (
        <div className="flex items-center gap-2 px-2 sm:px-3 py-1.5 bg-slate-50 dark:bg-[#0d0f16] border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="flex gap-1">
            {COLORS.map(c => (
              <button key={c} onClick={() => setDrawColor(c)} className={`w-5 h-5 rounded-full border-2 ${drawColor === c ? 'border-blue-500 scale-110' : 'border-slate-300 dark:border-slate-600'}`} style={{ backgroundColor: c }} />
            ))}
          </div>
          <input type="range" min={1} max={10} value={drawWidth} onChange={e => setDrawWidth(+e.target.value)} className="w-20" />
          <span className="text-[10px] text-slate-500 font-mono">{drawWidth}px</span>
        </div>
      )}

      {/* Canvas */}
      <div className="flex-1 overflow-auto">
        <div style={{ minHeight: '100%', display: 'grid', placeItems: 'center', padding: 16 }}>
          {!hasPdf && !loading && !needsPassword && (
            <div onClick={() => fileRef.current?.click()}
              className="border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-400 rounded-2xl p-8 sm:p-12 text-center cursor-pointer transition-all hover:bg-blue-50/30 dark:hover:bg-blue-500/5 max-w-lg w-full animate-[fadeIn_0.2s_ease-out]">
              <input ref={fileRef} type="file" accept="application/pdf" onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); if (fileRef.current) fileRef.current.value = ''; }} className="hidden" />
              <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-blue-500/10 to-indigo-500/10 flex items-center justify-center">
                <Edit3 className="w-8 h-8 text-blue-500" />
              </div>
              <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-1">Open PDF to Edit Text</h3>
              <p className="text-sm text-slate-500">Click on any text to edit it directly</p>
              <p className="text-xs text-slate-400 mt-2">English + ગુજરાતી supported</p>
            </div>
          )}
          
          {needsPassword && !loading && (
            <div className="bg-white dark:bg-[#0f1117] rounded-2xl border border-amber-200 dark:border-amber-500/30 p-6 sm:p-8 space-y-5 max-w-sm w-full shadow-2xl animate-[scaleIn_0.2s_ease-out]">
              <div className="flex flex-col items-center text-center gap-3">
                <div className="w-14 h-14 rounded-2xl bg-amber-500/10 flex items-center justify-center">
                  <Lock className="w-6 h-6 text-amber-500" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-800 dark:text-white">Protected PDF</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">This document is encrypted. Enter password to open.</p>
                </div>
              </div>
              
              <div className="space-y-3">
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={e => { setPassword(e.target.value); setPdfError(''); }}
                    onKeyDown={e => { if (e.key === 'Enter' && password) handleUnlock(); }}
                    placeholder="Enter PDF password"
                    autoFocus
                    className="w-full px-4 py-3 pr-12 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(v => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-100 dark:hover:bg-slate-700"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {pdfError && <p className="text-xs text-red-500 text-center">{pdfError}</p>}
                <div className="grid grid-cols-2 gap-2">
                  <button onClick={() => { setNeedsPassword(false); setRawPdfFile(null); }} className="py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-sm font-semibold">Cancel</button>
                  <button onClick={handleUnlock} disabled={!password} className="py-2.5 rounded-xl bg-blue-600 text-white text-sm font-bold shadow-md shadow-blue-500/20 disabled:opacity-40">Unlock</button>
                </div>
              </div>
            </div>
          )}

          {loading && (
            <div className="flex flex-col items-center gap-3">
              <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
              <p className="text-sm text-slate-400">Processing PDF...</p>
            </div>
          )}

          {hasPdf && pd && (
            <div className="relative inline-block shadow-2xl shadow-black/20 rounded-sm select-none"
              style={{ cursor: tool === 'select' ? 'text' : 'crosshair' }}
              onMouseDown={onDown} onMouseMove={onMove} onMouseUp={onUp} onMouseLeave={onUp}>

              {/* Page image */}
              <img ref={imgRef} src={pd.imageUrl} alt={`Page ${page}`} className="block" style={{ width: dispW, height: 'auto' }} draggable={false} />

              {/* Scale factor for annotations */}
              {(() => {
                const scale = imgRef.current ? (imgRef.current.clientWidth / pd.imgW) : (dispW / pd.imgW);

                return (
                  <>
                    {/* Whiteouts */}
                    {pd.whiteouts.map(wo => (
                      <div key={wo.id} className={`absolute bg-white ${selectedId === wo.id ? 'ring-2 ring-blue-500' : ''}`}
                        style={{ left: wo.x * scale, top: wo.y * scale, width: wo.w * scale, height: wo.h * scale }}
                        onClick={e => { e.stopPropagation(); if (tool === 'select') setSelectedId(wo.id); }} />
                    ))}

                    {/* Highlights */}
                    {pd.highlights.map(hl => (
                      <div key={hl.id} className={`absolute ${selectedId === hl.id ? 'ring-2 ring-blue-500' : ''}`}
                        style={{ left: hl.x * scale, top: hl.y * scale, width: hl.w * scale, height: hl.h * scale, backgroundColor: hl.color }}
                        onClick={e => { e.stopPropagation(); if (tool === 'select') setSelectedId(hl.id); }} />
                    ))}

                    {/* Extracted text overlays — invisible hit areas until selected; edited text replaces only that exact block */}
                    {pd.extractedTexts.map(et => {
                      const isOpen = editId === et.id;
                      const isEdited = et.edited;
                      const isSelected = selectedId === et.id;
                      const showCover = isOpen || isEdited;
                      // Add width safety margin so last word doesn't wrap
                      const boxWidth = Math.max(et.w * scale * 1.08, 18);
                      const boxHeight = Math.max(et.h * scale, et.fontSize * scale * 1.05);
                      return (
                        <div key={et.id}
                          className={`absolute cursor-text transition-colors ${isOpen ? 'z-10' : ''}`}
                          style={{
                            left: et.x * scale,
                            top: et.y * scale,
                            width: boxWidth,
                            minHeight: boxHeight,
                            padding: showCover ? (isOpen ? '1px 2px' : '0px 1px') : '0px',
                            background: showCover ? 'rgba(255,255,255,0.99)' : 'transparent',
                            outline: isOpen ? '2px solid rgba(59,130,246,0.9)' : isSelected ? '2px solid rgba(59,130,246,0.55)' : 'none',
                            boxShadow: isOpen ? '0 6px 18px rgba(59,130,246,0.12)' : isSelected ? '0 0 0 1px rgba(59,130,246,0.18)' : 'none',
                            borderRadius: '4px'
                          }}
                          onClick={e => {
                            e.stopPropagation();
                            if (tool === 'select') { setSelectedId(et.id); setEditId(null); }
                          }}
                          onDoubleClick={e => {
                            e.stopPropagation();
                            if (tool === 'select') { setSelectedId(et.id); setEditId(et.id); }
                          }}>
                          {isOpen ? (
                            <textarea
                              autoFocus
                              value={et.text}
                              onFocus={(e) => {
                                // Select full sentence/paragraph so user can immediately type and replace
                                e.currentTarget.select();
                              }}
                              onChange={ev => {
                                const val = ev.target.value;
                                updatePd(d => ({
                                  ...d,
                                  extractedTexts: d.extractedTexts.map(t => t.id === et.id ? { ...t, text: val, edited: val !== t.origText } : t)
                                }));
                              }}
                              onBlur={() => setEditId(null)}
                              wrap={et.text.includes('\n') ? 'soft' : 'off'}
                              className="w-full h-full bg-transparent border-none outline-none resize-none p-0 m-0 overflow-hidden"
                              style={{
                                fontFamily: et.fontFamily,
                                fontSize: et.fontSize * scale,
                                lineHeight: 1.15,
                                color: '#000',
                                fontWeight: et.bold ? '700' : '400',
                                fontStyle: et.italic ? 'italic' : 'normal',
                                textDecoration: et.underline ? 'underline' : 'none',
                                minHeight: boxHeight,
                                width: boxWidth,
                                letterSpacing: 0,
                                whiteSpace: et.text.includes('\n') ? 'pre-wrap' : 'pre',
                                overflowWrap: et.text.includes('\n') ? 'break-word' : 'normal'
                              }}
                            />
                          ) : showCover ? (
                            <span className={`block ${et.text.includes('\n') ? 'whitespace-pre-wrap' : 'whitespace-nowrap'}`} style={{
                              fontFamily: et.fontFamily,
                              fontSize: et.fontSize * scale,
                              lineHeight: 1.15,
                              color: '#111827',
                              fontWeight: et.bold ? '700' : '400',
                              fontStyle: et.italic ? 'italic' : 'normal',
                              textDecoration: et.underline ? 'underline' : 'none',
                              minHeight: boxHeight,
                              width: boxWidth,
                              letterSpacing: 0
                            }}>
                              {et.text}
                            </span>
                          ) : (
                            <span className={`block ${et.origText.includes('\n') ? 'whitespace-pre-wrap' : 'whitespace-nowrap'}`} style={{
                              fontFamily: et.fontFamily,
                              fontSize: et.fontSize * scale,
                              lineHeight: 1.15,
                              color: 'transparent',
                              fontWeight: et.bold ? '700' : '400',
                              fontStyle: et.italic ? 'italic' : 'normal',
                              textDecoration: et.underline ? 'underline' : 'none',
                              minHeight: boxHeight,
                              width: boxWidth,
                              letterSpacing: 0
                            }}>
                              {et.origText}
                            </span>
                          )}
                        </div>
                      );
                    })}

                    {/* Added texts */}
                    {pd.addedTexts.map(at => (
                      <div key={at.id}
                        className={`absolute ${selectedId === at.id ? 'ring-2 ring-blue-500' : ''} cursor-text`}
                        style={{ left: at.x * scale, top: at.y * scale, minWidth: 40 }}
                        onClick={e => { e.stopPropagation(); if (tool === 'select') { setSelectedId(at.id); setEditId(null); } }}
                        onDoubleClick={e => { e.stopPropagation(); if (tool === 'select') { setSelectedId(at.id); setEditId(at.id); } }}>
                        {editId === at.id ? (
                          <textarea
                            autoFocus
                            value={at.text}
                            onFocus={(e) => {
                              e.currentTarget.select();
                            }}
                            onChange={ev => {
                              const val = ev.target.value;
                              updatePd(d => ({ ...d, addedTexts: d.addedTexts.map(t => t.id === at.id ? { ...t, text: val } : t) }));
                            }}
                            onBlur={() => setEditId(null)}
                            className="w-full bg-transparent border-none outline-none resize-both p-0 m-0"
                            style={{ fontFamily: at.fontFamily, fontSize: at.fontSize * scale, color: at.color, lineHeight: 1.3, minHeight: at.fontSize * scale + 4, minWidth: 60 }}
                            placeholder="Type here..."
                          />
                        ) : (
                          <span style={{ fontFamily: at.fontFamily, fontSize: at.fontSize * scale, color: at.color, lineHeight: 1.3 }}>
                            {at.text || <span className="text-slate-400 italic text-xs">Click to type...</span>}
                          </span>
                        )}
                      </div>
                    ))}

                    {/* Draws */}
                    <svg className="absolute inset-0 w-full h-full pointer-events-none" style={{ overflow: 'visible' }}>
                      {pd.draws.map(d => (
                        <polyline key={d.id} points={d.points.map(p => `${p.x * scale},${p.y * scale}`).join(' ')}
                          fill="none" stroke={d.color} strokeWidth={d.width * scale} strokeLinecap="round" strokeLinejoin="round"
                          style={{ pointerEvents: 'stroke', cursor: 'pointer' }}
                          onClick={e => { e.stopPropagation(); if (tool === 'select') setSelectedId(d.id); }}
                          className={selectedId === d.id ? 'opacity-100' : ''} />
                      ))}
                      {curDraw.length > 1 && (
                        <polyline points={curDraw.map(p => `${p.x * scale},${p.y * scale}`).join(' ')}
                          fill="none" stroke={drawColor} strokeWidth={drawWidth * scale} strokeLinecap="round" strokeLinejoin="round" opacity={0.7} />
                      )}
                    </svg>

                    {/* Drag rect preview */}
                    {dragRect && dragRect.w > 0 && (
                      <div className="absolute border-2 border-dashed pointer-events-none"
                        style={{ left: dragRect.x * scale, top: dragRect.y * scale, width: dragRect.w * scale, height: dragRect.h * scale,
                          borderColor: tool === 'whiteout' ? '#94a3b8' : '#fbbf24',
                          backgroundColor: tool === 'whiteout' ? 'rgba(255,255,255,0.8)' : 'rgba(254,240,138,0.3)' }} />
                    )}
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

function TB({ icon, active, onClick, tip, disabled }: { icon: React.ReactNode; active?: boolean; onClick: () => void; tip?: string; disabled?: boolean }) {
  return (
    <button onClick={onClick} disabled={disabled} title={tip}
      className={`p-1.5 sm:p-2 rounded-lg shrink-0 transition-colors ${active ? 'bg-blue-500 text-white' : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'} disabled:opacity-30`}>
      {icon}
    </button>
  );
}
