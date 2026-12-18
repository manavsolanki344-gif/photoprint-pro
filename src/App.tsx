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

  const showToast = useCallback((msg: string) => { setToastMessage(msg); setTimeout(() => setToastMessage(null), 3000); }, []);

  const handleUploadImage = useCallback((dataUrl: string, fileName: string) => {
    state.setSourceImage(dataUrl); state.setSourceFileName(fileName); state.setCropArea(null);
    showToast('Photo uploaded!'); setMobileMenuOpen(false);
  }, [state, showToast]);

  const handleUploadFront = useCallback((_d: string) => { state.setFrontImage(_d); showToast('Front uploaded!'); }, [state, showToast]);
  const handleUploadBack = useCallback((_d: string) => { state.setBackImage(_d); showToast('Back uploaded!'); }, [state, showToast]);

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
    } catch (e) { console.error(e); showToast('Export failed.'); }
  }, [state.exportFormat, state.printSettings, state.mode, showToast]);

  const handleCropComplete = useCallback((c: { x: number; y: number; width: number; height: number }) => {
    state.setCropArea(c); state.setIsCropping(false); showToast('Crop applied!');
  }, [state, showToast]);
  const handleCancelCrop = useCallback(() => state.setIsCropping(false), [state]);

  // Keyboard shortcuts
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
        if (e.key === 'd' || e.key === 'D') state.setDarkMode(!state.darkMode);
        if (e.key === 'r' || e.key === 'R') { state.resetAdjustments(); showToast('Reset!'); }
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [handleExport, state, showToast]);

  const hasContent = state.mode === 'passport' ? !!state.sourceImage : !!(state.frontImage || state.backImage);

  const sp = {
    mode: state.mode, setMode: state.setMode, darkMode: state.darkMode, setDarkMode: state.setDarkMode,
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
      {/* Mobile Header — OUTSIDE the flex layout so it doesn't break it */}
      <div className="fixed top-0 left-0 right-0 z-40 lg:hidden bg-white dark:bg-[#0f1117] border-b border-slate-200 dark:border-slate-800" style={{ boxShadow: '0 1px 4px rgba(0,0,0,0.08)' }}>
        <div className="flex items-center justify-between px-3 h-14">
          <button onClick={(e) => { e.stopPropagation(); setMobileMenuOpen(!mobileMenuOpen); }} className="p-2 -ml-1 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800">
            <Menu className="w-5 h-5 text-slate-600 dark:text-slate-300" />
          </button>
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg flex items-center justify-center shadow-sm"><span className="text-white text-xs font-bold">P</span></div>
            <span className="font-bold text-sm tracking-tight">PhotoPrint Pro</span>
          </div>
          <button onClick={handleExport} disabled={!hasContent} className="p-2 -mr-1 bg-blue-500 text-white rounded-xl disabled:opacity-40 shadow-sm hover:bg-blue-600">
            <Download className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Mobile Sidebar Overlay — always in DOM for animation */}
      <div
        className={`fixed inset-0 z-50 lg:hidden transition-all duration-300 ${mobileMenuOpen ? 'visible' : 'invisible'}`}
        onClick={() => setMobileMenuOpen(false)}
      >
        {/* Backdrop */}
        <div className={`absolute inset-0 transition-opacity duration-300 ${mobileMenuOpen ? 'opacity-100' : 'opacity-0'}`} style={{ backgroundColor: 'rgba(0,0,0,0.6)' }} />
        {/* Sidebar panel */}
        <div
          className={`absolute left-0 top-0 bottom-0 w-[85%] max-w-sm shadow-2xl transition-transform duration-300 ease-out ${mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'}`}
          onClick={(e) => e.stopPropagation()}
        >
          <Sidebar {...sp} isMobile={true} onCloseMobile={() => setMobileMenuOpen(false)} />
        </div>
      </div>

      {/* Main layout */}
      <div className="flex bg-slate-100 dark:bg-[#060609] text-slate-900 dark:text-slate-100 overflow-hidden" style={{ height: '100vh' }}>
        {/* Desktop Sidebar — smooth width animation Win7-safe */}
        <div
          className="hidden lg:block overflow-hidden shrink-0 sidebar-transition"
          style={{ width: state.sidebarOpen ? 320 : 72, flexShrink: 0 }}
        >
          <Sidebar {...sp} isMobile={false} />
        </div>

        {/* Main Content — pt-[56px] (h-14) on mobile for fixed header space */}
        <div className="flex-1 flex flex-col overflow-hidden pt-[56px] lg:pt-0">
          {/* Desktop floating actions */}
          {state.mode === 'passport' && state.sourceImage && (
            <div className="hidden sm:flex absolute top-[68px] lg:top-4 right-4 z-20 gap-2">
              <button onClick={() => state.setIsCropping(true)} className="flex items-center gap-1.5 px-3 py-2 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700" style={{ boxShadow: '0 2px 8px rgba(0,0,0,0.1)' }}><Crop className="w-4 h-4" /> Crop</button>
              {state.cropArea && <button onClick={() => { state.setCropArea(null); showToast('Cleared'); }} className="flex items-center gap-1.5 px-3 py-2 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-red-600 dark:text-red-400" style={{ boxShadow: '0 2px 8px rgba(0,0,0,0.1)' }}><Scissors className="w-4 h-4" /> Clear</button>}
            </div>
          )}

          <button onClick={() => setShowShortcuts(true)} className="hidden lg:flex absolute bottom-4 right-4 z-20 p-2 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300" style={{ boxShadow: '0 2px 8px rgba(0,0,0,0.1)' }} title="Shortcuts (?)"><Keyboard className="w-4 h-4" /></button>

          {/* Preview */}
          {state.mode === 'passport' && (
            <PreviewCanvas mode="passport" sourceImage={state.sourceImage!} adjustments={state.adjustments} bgMode={state.bgMode} cropArea={state.cropArea} photoWidthMM={state.photoWidth} photoHeightMM={state.photoHeight} photoCount={state.photoCount} printSettings={state.printSettings} borderEnabled={state.borderEnabled} borderThickness={state.borderThickness} canvasRef={canvasRef} />
          )}
          {state.mode === 'idcard' && (
            <PreviewCanvas mode="idcard" frontImage={state.frontImage} backImage={state.backImage} copies={state.idCopies} printSettings={state.printSettings} borderEnabled={state.borderEnabled} borderThickness={state.borderThickness} canvasRef={canvasRef} />
          )}
          {state.mode === 'pdfconvert' && (
            <PDFConverter />
          )}
          {state.mode === 'pdfedit' && (
            <PDFEditor />
          )}

          {/* Mobile bottom actions */}
          {state.mode === 'passport' && state.sourceImage && (
            <div className="sm:hidden fixed bottom-4 left-4 right-4 flex gap-2 z-20">
              <button onClick={() => state.setIsCropping(true)} className="flex-1 flex items-center justify-center gap-1.5 py-3 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200" style={{ boxShadow: '0 4px 16px rgba(0,0,0,0.12)' }}><Crop className="w-4 h-4" /> Crop</button>
              {state.cropArea && <button onClick={() => { state.setCropArea(null); showToast('Cleared'); }} className="px-4 py-3 bg-red-500 text-white rounded-2xl shadow-xl font-semibold"><X className="w-4 h-4" /></button>}
            </div>
          )}
        </div>
      </div>

      {/* ── Modals ── */}
      {state.isCropping && state.sourceImage && (
        <CropTool imageUrl={state.sourceImage} aspectRatio={state.photoWidth / state.photoHeight} onCropComplete={handleCropComplete} onCancel={handleCancelCrop} />
      )}

      {cropperInput && (
        <IDCardCropper input={cropperInput} onCropFront={handleCropFront} onCropBack={handleCropBack} onClose={handleCropperClose} />
      )}

      {/* Toast */}
      {toastMessage && (
        <div className="fixed bottom-20 sm:bottom-6 left-1/2 -translate-x-1/2 z-[60] animate-[fadeInUp_0.3s_ease-out]">
          <div className="bg-slate-900 dark:bg-white text-white dark:text-slate-900 px-5 py-3 rounded-2xl shadow-2xl text-sm font-semibold flex items-center gap-2.5">
            <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />{toastMessage}
          </div>
        </div>
      )}

      {/* Shortcuts Modal */}
      {showShortcuts && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" style={{ backgroundColor: 'rgba(0,0,0,0.6)' }} onClick={() => setShowShortcuts(false)}>
          <div className="bg-white dark:bg-[#151821] rounded-2xl shadow-2xl p-5 sm:p-6 max-w-md w-full border border-slate-200 dark:border-slate-700/50" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-lg font-bold text-slate-800 dark:text-white">⌨️ Shortcuts</h3>
              <button onClick={() => setShowShortcuts(false)} className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <div className="space-y-1">
              {[['1', 'Passport'], ['2', 'ID Card'], ['D', 'Dark mode'], ['R', 'Reset'], ['Ctrl+E', 'Export'], ['Ctrl+B', 'Border']].map(([k, d]) => (
                <div key={k} className="flex items-center justify-between py-2 px-2 rounded-lg hover:bg-slate-50 dark:hover:bg-white/5">
                  <span className="text-sm text-slate-600 dark:text-slate-400">{d}</span>
                  <kbd className="px-2.5 py-1 bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-300 text-xs rounded-lg border border-slate-200 dark:border-white/10 font-mono font-semibold">{k}</kbd>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
