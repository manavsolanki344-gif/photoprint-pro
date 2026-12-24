import { useState, useRef, useCallback } from 'react';
import { Download, FileText, Loader2, X, FileImage, Lock, Eye, EyeOff } from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import JSZip from 'jszip';

pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js`;

type OutputFormat = 'png' | 'jpeg';
type Quality = 150 | 300 | 600 | 900;

interface ConvertedPage { pageNum: number; dataUrl: string; width: number; height: number; }

function chip(active: boolean) { return active ? 'choice-btn choice-btn--active' : 'choice-btn'; }

export default function PDFConverter() {
  const [rawFile, setRawFile] = useState<File | null>(null);
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [fileName, setFileName] = useState('');
  const [pages, setPages] = useState(0);
  const [needsPassword, setNeedsPassword] = useState(false);
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [pwdErr, setPwdErr] = useState('');
  const [loading, setLoading] = useState(false);
  const [converting, setConverting] = useState(false);
  const [zipping, setZipping] = useState(false);
  const [progress, setProgress] = useState(0);
  const [err, setErr] = useState('');
  const [format, setFormat] = useState<OutputFormat>('jpeg');
  const [quality, setQuality] = useState<Quality>(600);
  const [converted, setConverted] = useState<ConvertedPage[]>([]);
  const [previewIdx, setPreviewIdx] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);

  const loadPdf = useCallback(async (file: File, pwd?: string) => {
    setLoading(true); setErr(''); setNeedsPassword(false); setPwdErr('');
    try {
      const buf = await file.arrayBuffer();
      const opts: any = { data: buf };
      if (pwd) opts.password = pwd;
      const pdf = await pdfjsLib.getDocument(opts).promise;
      setPdfDoc(pdf); setPages(pdf.numPages); setLoading(false);
    } catch (e: any) {
      if (e?.name === 'PasswordException') { setNeedsPassword(true); if (pwd) setPwdErr('Wrong password.'); }
      else { setErr('Failed to load PDF.'); }
      setLoading(false);
    }
  }, []);

  const handleFile = (file: File) => {
    if (file.type !== 'application/pdf') { setErr('Please select a PDF file.'); return; }
    setRawFile(file); setFileName(file.name); setConverted([]); setPassword(''); setNeedsPassword(false); loadPdf(file);
  };

  const convertAll = useCallback(async () => {
    if (!pdfDoc) return;
    setConverting(true); setProgress(0); const results: ConvertedPage[] = [];
    for (let i = 1; i <= pdfDoc.numPages; i++) {
      setProgress(Math.round((i / pdfDoc.numPages) * 100));
      try {
        const pg = await pdfDoc.getPage(i);
        const vp = pg.getViewport({ scale: quality / 72 });
        const c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
        const ctx = c.getContext('2d')!; ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, c.width, c.height);
        ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
        await pg.render({ canvasContext: ctx, viewport: vp }).promise;
        results.push({ pageNum: i, dataUrl: c.toDataURL(format === 'png' ? 'image/png' : 'image/jpeg', 1.0), width: c.width, height: c.height });
      } catch (e) { console.error(e); }
    }
    setConverted(results); setConverting(false); setProgress(100);
    if (results.length === 1) {
      const a = document.createElement('a'); a.href = results[0].dataUrl; a.download = `${fileName.replace('.pdf', '')}_${quality}dpi.${format === 'png' ? 'png' : 'jpg'}`;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
    } else if (results.length > 1) {
      setZipping(true); const zip = new JSZip(); const fld = zip.folder(fileName.replace('.pdf', ''))!;
      results.forEach(p => {
        const b64 = p.dataUrl.split(',')[1]; const bin = atob(b64); const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        fld.file(`${fileName.replace('.pdf', '')}_p${p.pageNum}.${format === 'png' ? 'png' : 'jpg'}`, bytes);
      });
      const blob = await zip.generateAsync({ type: 'blob' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${fileName.replace('.pdf', '')}_${quality}dpi.zip`;
      document.body.appendChild(a); a.click(); document.body.removeChild(a); setZipping(false);
    }
  }, [pdfDoc, format, quality, fileName]);

  return (
    <div className="pv-root">
      <div className="pv-toolbar">
        <span className="brand-title" style={{ fontSize: 14 }}>📄 PDF to Image Converter</span>
        {converted.length > 0 && (
          <button className="card-btn card-btn--primary" onClick={() => convertAll()} disabled={zipping}>
            {zipping ? <Loader2 className="animate-spin" style={{ width: 14 }} /> : <Download style={{ width: 14 }} />}
            <span>{converted.length > 1 ? 'Download ZIP' : 'Download Image'}</span>
          </button>
        )}
      </div>

      <div className="sb-scroll">
        <div className="tool-container">
          {!rawFile && (
            <div className="dz" onClick={() => inputRef.current?.click()} style={{ padding: '60px 20px' }}>
              <input ref={inputRef} type="file" accept="application/pdf" className="hidden" onChange={e => e.target.files?.[0] && handleFile(e.target.files[0])} />
              <div className="dz__inner">
                <div className="dz__icon"><FileText /></div>
                <div className="dz__title" style={{ fontSize: 18 }}>Upload PDF File</div>
                <div className="dz__hint">Convert pages to 600 or 900 DPI High Definition images</div>
              </div>
            </div>
          )}

          {loading && <div className="empty-root"><Loader2 className="animate-spin" /> <span style={{ marginLeft: 10 }}>Loading PDF...</span></div>}

          {needsPassword && !loading && (
            <div style={{ display: 'flex', justifyContent: 'center' }}>
              <div className="password-box">
                <div className="brand-badge" style={{ margin: '0 auto 16px', background: '#f59e0b' }}><Lock style={{ width: 16 }} /></div>
                <h3 className="brand-title" style={{ marginBottom: 8 }}>Password Required</h3>
                <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 20 }}>This PDF is encrypted. Enter password to continue.</p>
                <div style={{ position: 'relative', marginBottom: 12 }}>
                  <input type={showPwd ? 'text' : 'password'} className="input" placeholder="PDF Password" value={password} onChange={e => setPassword(e.target.value)} />
                  <button className="icon-btn" style={{ position: 'absolute', right: 4, top: 2 }} onClick={() => setShowPwd(!showPwd)}>{showPwd ? <EyeOff style={{ width: 16 }} /> : <Eye style={{ width: 16 }} />}</button>
                </div>
                {pwdErr && <p style={{ color: '#ef4444', fontSize: 11, marginBottom: 12 }}>{pwdErr}</p>}
                <button className="card-btn card-btn--primary" style={{ width: '100%' }} onClick={() => loadPdf(rawFile!, password)}>Unlock & Open</button>
              </div>
            </div>
          )}

          {pdfDoc && !converted.length && !needsPassword && (
            <div className="tool-card animate-sidebar-expanded">
              <div className="tool-section">
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
                  <div className="brand-badge" style={{ background: '#ef4444' }}><FileText style={{ width: 16 }} /></div>
                  <div style={{ flex: 1, overflow: 'hidden' }}>
                    <div className="brand-title" style={{ fontSize: 14 }}>{fileName}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{pages} Pages Detected</div>
                  </div>
                  <button className="icon-btn" onClick={() => { setRawFile(null); setPdfDoc(null); }}><X style={{ width: 18 }} /></button>
                </div>

                <label className="tool-label">Quality (DPI)</label>
                <div className="sb-grid-4">
                  {[150, 300, 600, 900].map(d => (
                    <button key={d} className={chip(quality === d)} onClick={() => setQuality(d as Quality)}>
                      <div style={{ fontSize: 14, fontWeight: 800 }}>{d}</div>
                      <div style={{ fontSize: 9, opacity: .7 }}>DPI</div>
                    </button>
                  ))}
                </div>
                <div className="note note--blue" style={{ marginTop: 12 }}>A4 Output Size: {Math.round(8.27 * quality)} × {Math.round(11.69 * quality)} pixels</div>
              </div>

              <div className="tool-section">
                <label className="tool-label">Format</label>
                <div className="sb-grid-2">
                  <button className={chip(format === 'png')} onClick={() => setFormat('png')}>PNG (Lossless)</button>
                  <button className={chip(format === 'jpeg')} onClick={() => setFormat('jpeg')}>JPG (Small)</button>
                </div>
              </div>

              <button className="card-btn card-btn--primary" style={{ width: '100%', padding: 16 }} onClick={() => convertAll()} disabled={converting}>
                {converting ? <><Loader2 className="animate-spin" /> Converting {progress}%</> : <><FileImage /> Convert All Pages</>}
              </button>
            </div>
          )}

          {converted.length > 0 && (
            <div className="animate-sidebar-expanded">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                <div className="brand-title" style={{ fontSize: 14 }}>Converted Pages ({converted.length})</div>
                <button className="slider__reset" onClick={() => setConverted([])}>Reset</button>
              </div>
              <div className="results-grid">
                {converted.map((p, i) => (
                  <div key={i} className="page-item">
                    <div className="page-thumb" onClick={() => setPreviewIdx(i)}><img src={p.dataUrl} alt="" /></div>
                    <div className="page-info">
                      <div style={{ fontSize: 12, fontWeight: 700 }}>Page {p.pageNum}</div>
                      <a href={p.dataUrl} download={`page_${p.pageNum}.${format === 'png' ? 'png' : 'jpg'}`} className="icon-btn" style={{ color: '#3b82f6' }}><Download style={{ width: 16 }} /></a>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {previewIdx >= 0 && (
        <div className="overlay" style={{ background: 'rgba(0,0,0,.9)' }} onClick={() => setPreviewIdx(-1)}>
          <div className="cropper-header">
            <span className="brand-title" style={{ color: '#fff' }}>Page Preview {previewIdx + 1}</span>
            <button className="icon-btn" style={{ color: '#fff' }} onClick={() => setPreviewIdx(-1)}><X /></button>
          </div>
          <div className="cropper-stage"><img src={converted[previewIdx].dataUrl} style={{ maxWidth: '90%', maxHeight: '85vh', borderRadius: 8, boxShadow: '0 20px 50px rgba(0,0,0,.5)' }} onClick={e => e.stopPropagation()} alt="" /></div>
        </div>
      )}
    </div>
  );
}
