import { useState, useRef, useCallback } from 'react';
import {
  Download, FileText, Image, ZoomIn, Loader2, X, FileImage, Archive, Eye, EyeOff, Lock, ChevronLeft, ChevronRight
} from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import JSZip from 'jszip';

pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js`;

type OutputFormat = 'png' | 'jpeg';
type Quality = 150 | 300 | 600 | 900;

interface ConvertedPage {
  pageNum: number;
  dataUrl: string;
  width: number;
  height: number;
}

export default function PDFConverter() {
  // PDF state
  const [rawFile, setRawFile] = useState<File | null>(null);
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [fileName, setFileName] = useState('');
  const [pages, setPages] = useState(0);

  // Password state
  const [needsPassword, setNeedsPassword] = useState(false);
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [pwdErr, setPwdErr] = useState('');

  // Loading / progress
  const [loading, setLoading] = useState(false);
  const [converting, setConverting] = useState(false);
  const [zipping, setZipping] = useState(false);
  const [progress, setProgress] = useState(0);
  const [err, setErr] = useState('');

  // Settings
  const [format, setFormat] = useState<OutputFormat>('jpeg');
  const [quality, setQuality] = useState<Quality>(600);

  // Results
  const [converted, setConverted] = useState<ConvertedPage[]>([]);
  const [previewIdx, setPreviewIdx] = useState(-1);

  const inputRef = useRef<HTMLInputElement>(null);

  // ─── Load PDF (with optional password) ───
  const loadPdf = useCallback(async (file: File, pwd?: string) => {
    setLoading(true);
    setErr('');
    setNeedsPassword(false);
    setPwdErr('');
    try {
      const buf = await file.arrayBuffer();
      const opts: any = { data: buf };
      if (pwd) opts.password = pwd;
      const pdf = await pdfjsLib.getDocument(opts).promise;
      setPdfDoc(pdf);
      setPages(pdf.numPages);
      setLoading(false);
    } catch (e: any) {
      if (e?.name === 'PasswordException') {
        setNeedsPassword(true);
        setLoading(false);
        if (pwd) setPwdErr('Wrong password. Please try again.');
      } else {
        setErr('Failed to load PDF. File may be corrupted.');
        setLoading(false);
      }
    }
  }, []);

  // ─── File selection ───
  const handleFile = useCallback((file: File) => {
    if (file.type !== 'application/pdf') { setErr('Please select a PDF file.'); return; }
    setRawFile(file);
    setFileName(file.name);
    setConverted([]);
    setPassword('');
    setPwdErr('');
    setNeedsPassword(false);
    loadPdf(file);
  }, [loadPdf]);

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; if (f) handleFile(f);
    if (inputRef.current) inputRef.current.value = '';
  };
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const f = e.dataTransfer.files[0]; if (f) handleFile(f);
  };

  const handleUnlock = () => {
    if (!rawFile || !password) return;
    loadPdf(rawFile, password);
  };

  // ─── Reset ───
  const reset = () => {
    setRawFile(null); setPdfDoc(null); setPages(0); setFileName('');
    setConverted([]); setErr(''); setProgress(0); setPreviewIdx(-1);
    setNeedsPassword(false); setPassword(''); setPwdErr('');
  };

  // ─── Helpers ───
  const getA4Pixels = (dpi: number) => ({ w: Math.round(8.27 * dpi), h: Math.round(11.69 * dpi) });
  const ext = format === 'png' ? 'png' : 'jpg';
  const getPageName = (pg: ConvertedPage) => `${fileName.replace('.pdf', '')}_page${pg.pageNum}_${quality}dpi.${ext}`;
  const dataUrlToBytes = (dataUrl: string): Uint8Array => {
    const b64 = dataUrl.split(',')[1];
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  };

  // ─── Convert pages ───
  const convertAll = useCallback(async () => {
    if (!pdfDoc) return;
    setConverting(true); setProgress(0); setConverted([]);
    const results: ConvertedPage[] = [];

    for (let i = 1; i <= pdfDoc.numPages; i++) {
      setProgress(Math.round((i / pdfDoc.numPages) * 100));
      try {
        const page = await pdfDoc.getPage(i);
        // scale = targetDPI / 72 (pdf.js native DPI is 72)
        const scale = quality / 72;
        const vp = page.getViewport({ scale });
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(vp.width);
        canvas.height = Math.round(vp.height);
        const ctx = canvas.getContext('2d')!;
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        await page.render({ canvasContext: ctx, viewport: vp }).promise;
        const mimeType = format === 'png' ? 'image/png' : 'image/jpeg';
        const dataUrl = canvas.toDataURL(mimeType, 1.0); // 100% quality always
        results.push({ pageNum: i, dataUrl, width: canvas.width, height: canvas.height });
      } catch (e) { console.error(`Page ${i} error`, e); }
    }

    setConverted(results);
    setConverting(false);
    setProgress(100);

    // Auto-download
    if (results.length === 1) {
      // Single page → download image directly
      const pg = results[0];
      const a = document.createElement('a');
      a.href = pg.dataUrl;
      a.download = getPageName(pg);
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
    } else if (results.length > 1) {
      // Multiple pages → download ZIP
      setZipping(true);
      try {
        const zip = new JSZip();
        const folder = zip.folder(fileName.replace('.pdf', ''))!;
        for (const pg of results) folder.file(getPageName(pg), dataUrlToBytes(pg.dataUrl));
        const blob = await zip.generateAsync({ type: 'blob' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${fileName.replace('.pdf', '')}_${quality}dpi.zip`;
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        URL.revokeObjectURL(url);
      } catch (e) { console.error('ZIP error', e); }
      setZipping(false);
    }
  }, [pdfDoc, format, quality, fileName]);

  const downloadPage = (pg: ConvertedPage) => {
    const a = document.createElement('a'); a.href = pg.dataUrl; a.download = getPageName(pg);
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
  };
  const downloadAllAsZip = useCallback(async () => {
    if (!converted.length) return;
    setZipping(true);
    try {
      const zip = new JSZip();
      const folder = zip.folder(fileName.replace('.pdf', ''))!;
      for (const pg of converted) folder.file(getPageName(pg), dataUrlToBytes(pg.dataUrl));
      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${fileName.replace('.pdf', '')}_${quality}dpi.zip`;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (e) { console.error('ZIP error', e); }
    setZipping(false);
  }, [converted, fileName, quality, format]);

  const hasPdf = !!pdfDoc && pages > 0;
  const hasResults = converted.length > 0;

  // ─── RENDER ───
  return (
    <div className="flex-1 flex flex-col bg-slate-100 dark:bg-[#060609] overflow-hidden">
      {/* Toolbar */}
      <div className="flex items-center justify-between px-3 sm:px-5 py-2 bg-white dark:bg-[#0f1117] border-b border-slate-200 dark:border-slate-800 z-10 flex-shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap">📄 PDF → Image</span>
          {hasPdf && (
            <span className="hidden sm:inline text-[10px] text-slate-400 dark:text-slate-500">
              {pages} page{pages > 1 ? 's' : ''} • {quality} DPI • {format.toUpperCase()}
            </span>
          )}
        </div>
        {hasResults && (
          <div className="flex items-center gap-1.5 sm:gap-2">
            {converted.length === 1 && (
              <button onClick={() => downloadPage(converted[0])}
                className="px-3 py-1.5 text-xs sm:text-sm bg-blue-500 text-white rounded-xl font-semibold flex items-center gap-1.5 shadow-md shadow-blue-500/20 active:scale-[0.97] whitespace-nowrap">
                <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span className="hidden sm:inline">Download {format.toUpperCase()}</span>
                <span className="sm:hidden">Save</span>
              </button>
            )}
            {converted.length > 1 && (
              <button onClick={downloadAllAsZip} disabled={zipping}
                className="px-3 py-1.5 text-xs sm:text-sm bg-gradient-to-r from-violet-500 to-purple-600 text-white rounded-xl font-semibold flex items-center gap-1.5 shadow-md shadow-violet-500/20 active:scale-[0.97] disabled:opacity-50 whitespace-nowrap">
                {zipping
                  ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Zipping...</>
                  : <><Archive className="w-3.5 h-3.5 sm:w-4 sm:h-4" /><span className="hidden sm:inline">Download ZIP</span><span className="sm:hidden">ZIP</span></>}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-2xl mx-auto p-3 sm:p-6 space-y-4">

          {/* ─── Upload ─── */}
          {!rawFile && (
            <div
              onDrop={handleDrop} onDragOver={e => e.preventDefault()}
              onClick={() => inputRef.current?.click()}
              className="border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-400 dark:hover:border-blue-500 rounded-2xl p-8 sm:p-12 text-center cursor-pointer transition-all hover:bg-blue-50/30 dark:hover:bg-blue-500/5 active:scale-[0.99]">
              <input ref={inputRef} type="file" accept="application/pdf" onChange={handleUpload} className="hidden" />
              <div className="w-14 h-14 sm:w-16 sm:h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-red-500/10 to-orange-500/10 dark:from-red-500/20 dark:to-orange-500/20 flex items-center justify-center">
                <FileText className="w-7 h-7 sm:w-8 sm:h-8 text-red-500 dark:text-red-400" />
              </div>
              <h3 className="text-base sm:text-lg font-bold text-slate-800 dark:text-white mb-1">Upload PDF</h3>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">Drag & drop or tap to browse</p>
              <p className="text-[10px] sm:text-xs text-slate-400 dark:text-slate-600 mt-1.5">Supports normal & password-protected PDFs</p>
            </div>
          )}

          {loading && (
            <div className="flex items-center justify-center py-10 gap-3 text-slate-400 dark:text-slate-500">
              <Loader2 className="w-5 h-5 animate-spin" /> <span className="text-sm">Loading PDF...</span>
            </div>
          )}

          {err && !loading && (
            <div className="flex items-center gap-3 p-4 bg-red-50 dark:bg-red-500/10 rounded-2xl text-red-600 dark:text-red-400">
              <X className="w-5 h-5 shrink-0" />
              <span className="text-sm font-medium">{err}</span>
            </div>
          )}

          {/* ─── Password Prompt ─── */}
          {needsPassword && !loading && (
            <div className="bg-white dark:bg-[#0f1117] rounded-2xl border border-amber-200 dark:border-amber-500/30 p-5 sm:p-6 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-amber-500/10 flex items-center justify-center shrink-0">
                  <Lock className="w-5 h-5 text-amber-500" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-800 dark:text-white">Password Protected PDF</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Enter the PDF password to unlock it</p>
                </div>
              </div>

              {/* File info */}
              <div className="flex items-center gap-2 px-3 py-2 bg-slate-50 dark:bg-slate-800 rounded-xl">
                <FileText className="w-4 h-4 text-red-500 shrink-0" />
                <span className="text-xs text-slate-600 dark:text-slate-400 truncate">{fileName}</span>
              </div>

              {/* Password input with show/hide */}
              <div className="relative">
                <input
                  type={showPwd ? 'text' : 'password'}
                  value={password}
                  onChange={e => { setPassword(e.target.value); setPwdErr(''); }}
                  onKeyDown={e => { if (e.key === 'Enter' && password) handleUnlock(); }}
                  placeholder="Enter PDF password"
                  autoFocus
                  className="w-full px-4 py-3 pr-12 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd(v => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                  title={showPwd ? 'Hide password' : 'Show password'}
                >
                  {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              {pwdErr && (
                <p className="text-xs text-red-500 dark:text-red-400 flex items-center gap-1.5">
                  <X className="w-3.5 h-3.5" /> {pwdErr}
                </p>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button onClick={reset}
                  className="py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 text-sm font-semibold transition-colors">
                  Cancel
                </button>
                <button onClick={handleUnlock} disabled={!password || loading}
                  className="py-2.5 rounded-xl bg-blue-600 text-white hover:bg-blue-700 text-sm font-bold transition-all shadow-md shadow-blue-500/20 disabled:opacity-40 flex items-center justify-center gap-2">
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
                  Unlock PDF
                </button>
              </div>
            </div>
          )}

          {/* ─── Settings ─── */}
          {hasPdf && !hasResults && (
            <div className="bg-white dark:bg-[#0f1117] rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-6 space-y-5">
              {/* File info row */}
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-red-500/10 flex items-center justify-center shrink-0">
                  <FileText className="w-5 h-5 text-red-500" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-800 dark:text-white truncate">{fileName}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{pages} page{pages > 1 ? 's' : ''}</p>
                </div>
                <button onClick={reset} className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Format */}
              <div className="space-y-2">
                <label className="text-[10px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-500 block">Output Format</label>
                <div className="grid grid-cols-2 gap-2">
                  {(['jpeg', 'png'] as OutputFormat[]).map(f => (
                    <button key={f} onClick={() => setFormat(f)}
                      className={`py-3 rounded-xl text-sm font-bold flex flex-col items-center gap-1 transition-all
                        ${format === f ? 'bg-blue-500 text-white shadow-md shadow-blue-500/20' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'}`}>
                      <Image className="w-4 h-4" />
                      <span className="uppercase">{f === 'jpeg' ? 'JPG' : 'PNG'}</span>
                      <span className="text-[9px] font-normal opacity-70">{f === 'jpeg' ? 'Smaller size' : 'Lossless'}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* DPI Quality */}
              <div className="space-y-2">
                <label className="text-[10px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-500 block">Quality (DPI)</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {([
                    { dpi: 150 as Quality, sub: 'Draft' },
                    { dpi: 300 as Quality, sub: 'Standard' },
                    { dpi: 600 as Quality, sub: 'Full HD' },
                    { dpi: 900 as Quality, sub: 'Ultra HD' },
                  ]).map(({ dpi, sub }) => (
                    <button key={dpi} onClick={() => setQuality(dpi)}
                      className={`py-3 rounded-xl text-xs font-bold flex flex-col items-center gap-1 transition-all
                        ${quality === dpi ? 'bg-blue-500 text-white shadow-md shadow-blue-500/20' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'}`}>
                      <span className="text-sm font-extrabold">{dpi}</span>
                      <span className="font-normal uppercase text-[9px] opacity-70">DPI</span>
                      <span className={`text-[9px] font-semibold px-1.5 py-0.5 rounded-full ${
                        quality === dpi ? 'bg-white/20' : 'bg-slate-200 dark:bg-slate-700'
                      }`}>{sub}</span>
                    </button>
                  ))}
                </div>

                {/* Output size info */}
                <div className="flex items-center justify-between p-2.5 bg-slate-50 dark:bg-slate-800 rounded-xl text-[10px] sm:text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                  <span>Output size:</span>
                  <span className="font-bold text-slate-700 dark:text-slate-200">
                    {getA4Pixels(quality).w.toLocaleString()} × {getA4Pixels(quality).h.toLocaleString()} px
                  </span>
                </div>

                {quality === 900 && (
                  <div className="flex items-start gap-2 p-2.5 bg-amber-50 dark:bg-amber-500/10 rounded-xl text-[10px] sm:text-xs text-amber-700 dark:text-amber-400">
                    <span className="shrink-0 mt-0.5">⚠️</span>
                    <span>900 DPI creates very large files and may be slow on old PCs. Use 600 DPI if it freezes.</span>
                  </div>
                )}
              </div>

              {/* Convert button */}
              <button onClick={convertAll} disabled={converting}
                className="w-full py-3.5 bg-gradient-to-r from-blue-500 to-indigo-600 text-white text-sm font-bold rounded-xl hover:from-blue-600 hover:to-indigo-700 disabled:opacity-50 shadow-lg shadow-blue-500/25 flex items-center justify-center gap-2 active:scale-[0.97] transition-all">
                {converting
                  ? <><Loader2 className="w-4 h-4 animate-spin" /> Converting {progress}%...</>
                  : <><FileImage className="w-4 h-4" /> Convert {pages > 1 ? `All ${pages} Pages` : 'Page'}</>}
              </button>

              {converting && (
                <div className="w-full bg-slate-200 dark:bg-slate-800 rounded-full h-2 overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 rounded-full transition-all duration-300" style={{ width: `${progress}%` }} />
                </div>
              )}
            </div>
          )}

          {/* ─── Results ─── */}
          {hasResults && (
            <div className="space-y-3 sm:space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-800 dark:text-white">
                    ✅ {converted.length} page{converted.length > 1 ? 's' : ''} converted
                  </h3>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {quality} DPI • {format.toUpperCase()} • {converted.length === 1 ? 'Image downloaded' : 'ZIP downloaded'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {converted.length === 1 ? (
                    <button onClick={() => downloadPage(converted[0])}
                      className="px-3 py-2 bg-blue-500 text-white text-xs font-bold rounded-xl hover:bg-blue-600 flex items-center gap-1.5 active:scale-[0.95]">
                      <Download className="w-3.5 h-3.5" /> Download Again
                    </button>
                  ) : (
                    <button onClick={downloadAllAsZip} disabled={zipping}
                      className="px-3 py-2 bg-gradient-to-r from-violet-500 to-purple-600 text-white text-xs font-bold rounded-xl hover:from-violet-600 hover:to-purple-700 flex items-center gap-1.5 shadow-sm active:scale-[0.95] disabled:opacity-50">
                      {zipping ? <><Loader2 className="w-3.5 h-3.5 animate-spin" />Zipping...</> : <><Archive className="w-3.5 h-3.5" />ZIP Again</>}
                    </button>
                  )}
                  <button onClick={reset}
                    className="px-3 py-2 text-xs font-semibold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors">
                    New PDF
                  </button>
                </div>
              </div>

              {/* Page grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {converted.map((pg, idx) => (
                  <div key={pg.pageNum}
                    className="bg-white dark:bg-[#0f1117] rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden group hover:border-blue-400 dark:hover:border-blue-500/50 transition-colors">
                    <div className="relative cursor-pointer" onClick={() => setPreviewIdx(idx)}>
                      <img src={pg.dataUrl} alt={`Page ${pg.pageNum}`}
                        className="w-full h-36 sm:h-48 object-contain bg-slate-50 dark:bg-slate-900 p-2" />
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center">
                        <ZoomIn className="w-6 h-6 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                      </div>
                    </div>
                    <div className="flex items-center justify-between px-3 py-2.5">
                      <div>
                        <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">Page {pg.pageNum}</p>
                        <p className="text-[9px] sm:text-[10px] text-slate-400 font-mono tabular-nums">{pg.width.toLocaleString()}×{pg.height.toLocaleString()} px</p>
                      </div>
                      <button onClick={() => downloadPage(pg)}
                        className="px-2.5 sm:px-3 py-1.5 bg-blue-500 text-white text-[10px] sm:text-xs font-bold rounded-lg hover:bg-blue-600 flex items-center gap-1 active:scale-[0.95]">
                        <Download className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                        <span className="hidden sm:inline">{format === 'jpeg' ? 'JPG' : 'PNG'}</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ─── Full-screen preview ─── */}
      {hasResults && previewIdx >= 0 && previewIdx < converted.length && (
        <div className="fixed inset-0 z-50 bg-black flex flex-col animate-[fadeIn_0.2s_ease-out]"
          onClick={() => setPreviewIdx(-1)}>
          <div className="flex items-center justify-between px-3 sm:px-5 py-3 bg-black/50">
            <span className="text-white text-sm font-semibold">
              Page {converted[previewIdx].pageNum} — {converted[previewIdx].width.toLocaleString()}×{converted[previewIdx].height.toLocaleString()} px — {quality} DPI
            </span>
            <div className="flex items-center gap-2">
              <button onClick={e => { e.stopPropagation(); setPreviewIdx(Math.max(0, previewIdx - 1)); }}
                disabled={previewIdx <= 0}
                className="p-2 text-white/70 hover:text-white disabled:opacity-30 rounded-lg hover:bg-white/10">
                <ChevronLeft className="w-5 h-5" />
              </button>
              <span className="text-white/60 text-xs tabular-nums">{previewIdx + 1}/{converted.length}</span>
              <button onClick={e => { e.stopPropagation(); setPreviewIdx(Math.min(converted.length - 1, previewIdx + 1)); }}
                disabled={previewIdx >= converted.length - 1}
                className="p-2 text-white/70 hover:text-white disabled:opacity-30 rounded-lg hover:bg-white/10">
                <ChevronRight className="w-5 h-5" />
              </button>
              <button onClick={e => { e.stopPropagation(); downloadPage(converted[previewIdx]); }}
                className="px-3 py-1.5 bg-blue-500 text-white text-xs font-bold rounded-lg hover:bg-blue-600 flex items-center gap-1">
                <Download className="w-3.5 h-3.5" /> Save
              </button>
              <button onClick={() => setPreviewIdx(-1)}
                className="p-2 text-white/70 hover:text-white rounded-lg hover:bg-white/10">
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
          <div className="flex-1 overflow-auto flex items-start justify-center p-4" onClick={e => e.stopPropagation()}>
            <img src={converted[previewIdx].dataUrl} alt="" className="max-w-full shadow-2xl rounded-lg" style={{ maxHeight: '85vh' }} />
          </div>
        </div>
      )}
    </div>
  );
}
