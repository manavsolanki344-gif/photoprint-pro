import { useRef, useCallback, useEffect, useState } from 'react';
import { jsPDF } from 'jspdf';
import { useAppState } from './hooks/useAppState';
import Sidebar from './components/Sidebar';
import PreviewCanvas from './components/PreviewCanvas';
import CropTool from './components/CropTool';
import IDCardCropper, { CropperInput } from './components/IDCardCropper';
import PDFConverter from './components/PDFConverter';
import PDFEditor from './components/PDFEditor';
import { canvasToBlob, downloadBlob } from './utils/imageProcessing';
import { Crop, Scissors, Keyboard, X, Menu, Download } from 'lucide-react';

function App() {
  const state = useAppState();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [cropperInput, setCropperInput] = useState<CropperInput | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  }, []);

  const handleUploadImage = useCallback((dataUrl: string, fileName: string) => {
    state.setSourceImage(dataUrl);
    state.setSourceFileName(fileName);
    state.setCropArea(null);
    showToast('Photo uploaded!');
    setMobileMenuOpen(false);
  }, [state, showToast]);

  const handleUploadFront = useCallback((dataUrl: string) => {
    state.setFrontImage(dataUrl);
    showToast('Front uploaded!');
  }, [state, showToast]);

  const handleUploadBack = useCallback((dataUrl: string) => {
    state.setBackImage(dataUrl);
    showToast('Back uploaded!');
  }, [state, showToast]);

  const handleUploadFileForCrop = useCallback((dataUrl: string, fileType: 'pdf' | 'image') => {
    setCropperInput(fileType === 'pdf' ? { type: 'pdf', url: dataUrl } : { type: 'single-image', url: dataUrl });
    setMobileMenuOpen(false);
  }, []);

  const handleOpenCropEditor = useCallback((f: string | null, b: string | null) => {
    if (!f && !b) { showToast('Upload at least one image first.'); return; }
    setCropperInput({ type: 'two-images', frontUrl: f || undefined, backUrl: b || undefined });
    setMobileMenuOpen(false);
  }, [showToast]);

  const handleCropFront = useCallback((d: string) => { state.setFrontImage(d); showToast('Front cropped!'); }, [state, showToast]);
  const handleCropBack = useCallback((d: string) => { state.setBackImage(d); showToast('Back cropped!'); }, [state, showToast]);
  const handleCropperClose = useCallback(() => setCropperInput(null), []);

  const handleExport = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas || canvas.width === 0) { showToast('Upload an image first.'); return; }
    try {
      if (state.exportFormat === 'pdf') {
        const cw = canvas.width, ch = canvas.height, dpi = state.printSettings.dpi;
        const pageW = cw / dpi, pageH = ch / dpi;
        const isL = pageW > pageH;
        const pdf = new jsPDF({ orientation: isL ? 'landscape' : 'portrait', unit: 'in', format: isL ? [pageH, pageW] : [pageW, pageH], compress: false });
        pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, pageW, pageH, undefined, 'NONE');
        pdf.save(`${state.mode}-${dpi}dpi.pdf`);
        showToast(`PDF exported — lossless at ${dpi} DPI!`);
      } else if (state.exportFormat === 'png') {
        const blob = await canvasToBlob(canvas, 'image/png', 1.0);
        downloadBlob(blob, `${state.mode}-${state.printSettings.dpi}dpi.png`);
        showToast(`PNG exported — lossless!`);
      } else {
        const blob = await canvasToBlob(canvas, 'image/jpeg', 1.0);
        downloadBlob(blob, `${state.mode}-${state.printSettings.dpi}dpi.jpg`);
        showToast(`JPEG exported — max quality!`);
      }
    } catch (e) {
      console.error(e);
      showToast('Export failed.');
    }
  }, [state.exportFormat, state.printSettings, state.mode, showToast]);

  const handleCropComplete = useCallback((c: { x: number; y: number; width: number; height: number }) => {
    state.setCropArea(c);
    state.setIsCropping(false);
    showToast('Crop applied!');
  }, [state, showToast]);

  const handleCancelCrop = useCallback(() => state.setIsCropping(false), [state]);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return;
      if (e.ctrlKey || e.metaKey) {
        if (e.key === 'e' || e.key === 'E') { e.preventDefault(); handleExport(); }
        if (e.key === 'b' || e.key === 'B') { e.preventDefault(); state.setBorderEnabled(!state.borderEnabled); showToast(state.borderEnabled ? 'Border OFF' : 'Border ON'); }
      } else {
        if (e.key === '?') setShowShortcuts(p => !p);
        if (e.key === 'Escape') { setShowShortcuts(false); setMobileMenuOpen(false); }
        if (e.key === '1') state.setMode('passport');
        if (e.key === '2') state.setMode('idcard');
        if (e.key === '3') state.setMode('pdfconvert');
        if (e.key === '4') state.setMode('pdfedit');
        if (e.key === 'd' || e.key === 'D') state.setDarkMode(!state.darkMode);
        if (e.key === 'r' || e.key === 'R') { state.resetAdjustments(); showToast('Reset!'); }
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [handleExport, state, showToast]);

  const hasContent = state.mode === 'passport' ? !!state.sourceImage : !!(state.frontImage || state.backImage);

  const sidebarProps = {
    mode: state.mode, setMode: state.setMode,
    darkMode: state.darkMode, setDarkMode: state.setDarkMode,
    sidebarOpen: state.sidebarOpen, setSidebarOpen: state.setSidebarOpen,
    sourceImage: state.sourceImage, onUploadImage: handleUploadImage,
    selectedSizeIndex: state.selectedSizeIndex, setSelectedSizeIndex: state.setSelectedSizeIndex,
    useCustomSize: state.useCustomSize, setUseCustomSize: state.setUseCustomSize,
    customWidth: state.customWidth, setCustomWidth: state.setCustomWidth,
    customHeight: state.customHeight, setCustomHeight: state.setCustomHeight,
    photoCount: state.photoCount, setPhotoCount: state.setPhotoCount,
    bgMode: state.bgMode, setBgMode: state.setBgMode,
    adjustments: state.adjustments, updateAdjustment: state.updateAdjustment, resetAdjustments: state.resetAdjustments,
    borderEnabled: state.borderEnabled, setBorderEnabled: state.setBorderEnabled,
    borderThickness: state.borderThickness, setBorderThickness: state.setBorderThickness,
    printSettings: state.printSettings, setPrintSettings: state.setPrintSettings,
    exportFormat: state.exportFormat, setExportFormat: state.setExportFormat, onExport: handleExport,
    frontImage: state.frontImage, backImage: state.backImage,
    onUploadFront: handleUploadFront, onUploadBack: handleUploadBack,
    idCopies: state.idCopies, setIdCopies: state.setIdCopies,
    onUploadFileForCrop: handleUploadFileForCrop, onOpenCropEditor: handleOpenCropEditor,
  };

  return (
    <div className={state.darkMode ? 'dark' : ''}>
      <div className="mobile-header mobile-only">
        <div className="mobile-header__inner">
          <button className="icon-btn" onClick={(e) => { e.stopPropagation(); setMobileMenuOpen(!mobileMenuOpen); }}><Menu className="w-5 h-5" /></button>
          <div className="brand">
            <div className="brand-badge">P</div>
            <div className="brand-title">PhotoPrint Pro</div>
          </div>
          <button className="card-btn card-btn--primary" onClick={handleExport} disabled={!hasContent}><Download className="w-5 h-5" /></button>
        </div>
      </div>

      <div className="overlay mobile-only" style={{ visibility: mobileMenuOpen ? 'visible' : 'hidden' }} onClick={() => setMobileMenuOpen(false)}>
        <div className="overlay__backdrop" style={{ opacity: mobileMenuOpen ? 1 : 0 }} />
        <div className="overlay__panel" style={{ transform: mobileMenuOpen ? 'translateX(0)' : 'translateX(-100%)', transition: 'transform .3s ease-out' }} onClick={(e) => e.stopPropagation()}>
          <Sidebar {...sidebarProps} isMobile={true} onCloseMobile={() => setMobileMenuOpen(false)} />
        </div>
      </div>

      <div className="app-shell main-layout">
        <div className="desktop-sidebar-wrap" style={{ width: state.sidebarOpen ? 320 : 72 }}>
          <Sidebar {...sidebarProps} isMobile={false} />
        </div>

        <div className="main-content">
          {state.mode === 'passport' && state.sourceImage && (
            <div className="floating-actions floating-actions--top mobile-only" style={{ display: 'none' }} />
          )}

          {state.mode === 'passport' && state.sourceImage && (
            <div className="floating-actions floating-actions--top" style={{ display: window.innerWidth >= 640 ? 'flex' : 'none' }}>
              <button className="card-btn" onClick={() => state.setIsCropping(true)}><Crop className="w-4 h-4" /> Crop</button>
              {state.cropArea && <button className="card-btn card-btn--danger" onClick={() => { state.setCropArea(null); showToast('Cleared'); }}><Scissors className="w-4 h-4" /> Clear</button>}
            </div>
          )}

          <button className="card-btn floating-actions floating-actions--bottom" style={{ display: window.innerWidth >= 1024 ? 'inline-flex' : 'none', right: 16 }} onClick={() => setShowShortcuts(true)} title="Shortcuts (?)"><Keyboard className="w-4 h-4" /></button>

          {state.mode === 'passport' && (
            <PreviewCanvas mode="passport" sourceImage={state.sourceImage!} adjustments={state.adjustments} bgMode={state.bgMode} cropArea={state.cropArea} photoWidthMM={state.photoWidth} photoHeightMM={state.photoHeight} photoCount={state.photoCount} printSettings={state.printSettings} borderEnabled={state.borderEnabled} borderThickness={state.borderThickness} canvasRef={canvasRef} />
          )}
          {state.mode === 'idcard' && (
            <PreviewCanvas mode="idcard" frontImage={state.frontImage} backImage={state.backImage} copies={state.idCopies} printSettings={state.printSettings} borderEnabled={state.borderEnabled} borderThickness={state.borderThickness} canvasRef={canvasRef} />
          )}
          {state.mode === 'pdfconvert' && <PDFConverter />}
          {state.mode === 'pdfedit' && <PDFEditor />}

          {state.mode === 'passport' && state.sourceImage && (
            <div className="fab-row">
              <button className="card-btn" style={{ flex: 1 }} onClick={() => state.setIsCropping(true)}><Crop className="w-4 h-4" /> Crop</button>
              {state.cropArea && <button className="card-btn card-btn--danger" onClick={() => { state.setCropArea(null); showToast('Cleared'); }}><X className="w-4 h-4" /></button>}
            </div>
          )}
        </div>
      </div>

      {state.isCropping && state.sourceImage && (
        <CropTool imageUrl={state.sourceImage} aspectRatio={state.photoWidth / state.photoHeight} onCropComplete={handleCropComplete} onCancel={handleCancelCrop} />
      )}

      {cropperInput && (
        <IDCardCropper input={cropperInput} onCropFront={handleCropFront} onCropBack={handleCropBack} onClose={handleCropperClose} />
      )}

      {toastMessage && (
        <div className="toast">
          <div className="toast__dot" />
          <span>{toastMessage}</span>
        </div>
      )}

      {showShortcuts && (
        <div className="shortcuts-backdrop" onClick={() => setShowShortcuts(false)}>
          <div className="shortcuts-card" onClick={(e) => e.stopPropagation()}>
            <div className="sb-header" style={{ padding: 0, border: 'none', marginBottom: 16 }}>
              <div className="sb-header__left"><h3 className="brand-title">⌨️ Shortcuts</h3></div>
              <button className="icon-btn" onClick={() => setShowShortcuts(false)}><X className="w-5 h-5" /></button>
            </div>
            {[
              ['1', 'Passport'], ['2', 'ID Card'], ['3', 'PDF Convert'], ['4', 'PDF Edit'],
              ['D', 'Dark mode'], ['R', 'Reset'], ['Ctrl+E', 'Export'], ['Ctrl+B', 'Border']
            ].map(([k, d]) => (
              <div key={k} className="shortcuts-row">
                <span style={{ fontSize: 14, color: 'var(--text-secondary)' }}>{d}</span>
                <kbd className="kbd">{k}</kbd>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
