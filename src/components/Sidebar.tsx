import React from 'react';
import {
  Camera, CreditCard, Sun, Moon,
  RotateCcw, RotateCw, FlipHorizontal, FlipVertical,
  Square, Download, ChevronLeft, ChevronRight, Printer, Sliders, Settings, FileText, X, Scissors, Image as ImageIcon, FileImage
} from 'lucide-react';
import { PHOTO_SIZES } from '../constants';
import { AppMode, BackgroundMode, ExportFormat, ImageAdjustments, PrintSettings } from '../types';
import SliderControl from './SliderControl';
import DropZone from './DropZone';

interface SidebarProps {
  mode: AppMode; setMode: (m: AppMode) => void;
  darkMode: boolean; setDarkMode: (v: boolean) => void;
  sidebarOpen: boolean; setSidebarOpen: (v: boolean) => void;
  sourceImage: string | null;
  onUploadImage: (dataUrl: string, fileName: string) => void;
  selectedSizeIndex: number; setSelectedSizeIndex: (i: number) => void;
  useCustomSize: boolean; setUseCustomSize: (v: boolean) => void;
  customWidth: number; setCustomWidth: (v: number) => void;
  customHeight: number; setCustomHeight: (v: number) => void;
  photoCount: number; setPhotoCount: (v: number) => void;
  bgMode: BackgroundMode; setBgMode: (v: BackgroundMode) => void;
  adjustments: ImageAdjustments;
  updateAdjustment: (key: keyof ImageAdjustments, value: number | boolean) => void;
  resetAdjustments: () => void;
  borderEnabled: boolean; setBorderEnabled: (v: boolean) => void;
  borderThickness: number; setBorderThickness: (v: number) => void;
  printSettings: PrintSettings; setPrintSettings: (s: PrintSettings) => void;
  exportFormat: ExportFormat; setExportFormat: (f: ExportFormat) => void;
  onExport: () => void;
  frontImage: string | null; backImage: string | null;
  onUploadFront: (dataUrl: string, fileName: string) => void;
  onUploadBack: (dataUrl: string, fileName: string) => void;
  idCopies: number; setIdCopies: (v: number) => void;
  onUploadFileForCrop: (dataUrl: string, fileType: 'pdf' | 'image') => void;
  onOpenCropEditor?: (frontUrl: string | null, backUrl: string | null) => void;
  isMobile?: boolean; onCloseMobile?: () => void;
}

// Shared button class helpers
const btnActive = 'bg-blue-500 text-white shadow-sm';
const btnInactive = 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700';
const inputCls = 'w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition-all';

export default function Sidebar(props: SidebarProps) {
  const {
    mode, setMode, darkMode, setDarkMode, sidebarOpen, setSidebarOpen,
    sourceImage, onUploadImage,
    selectedSizeIndex, setSelectedSizeIndex,
    useCustomSize, setUseCustomSize,
    customWidth, setCustomWidth, customHeight, setCustomHeight,
    photoCount, setPhotoCount,
    bgMode, setBgMode,
    adjustments, updateAdjustment, resetAdjustments,
    borderEnabled, setBorderEnabled,
    borderThickness, setBorderThickness,
    printSettings, setPrintSettings,
    exportFormat, setExportFormat,
    onExport,
    frontImage, backImage,
    onUploadFront, onUploadBack,
    idCopies, setIdCopies,
    isMobile, onCloseMobile,
  } = props;

  // Collapsed sidebar (desktop only)
  if (!sidebarOpen && !isMobile) {
    return (
      <div className="w-full h-full flex flex-col items-center py-4 px-2 bg-white dark:bg-[#0f1117] border-r border-slate-200 dark:border-slate-800 gap-3 animate-sidebar-collapsed">
        <button onClick={() => setSidebarOpen(true)} className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"><ChevronRight className="w-5 h-5 text-slate-500" /></button>
        <button onClick={() => setMode('passport')} className={`p-2.5 rounded-xl ${mode === 'passport' ? btnActive : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`} title="Passport"><Camera className="w-5 h-5" /></button>
        <button onClick={() => setMode('idcard')} className={`p-2.5 rounded-xl ${mode === 'idcard' ? btnActive : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`} title="ID Card"><CreditCard className="w-5 h-5" /></button>
        <button onClick={() => setMode('pdfconvert')} className={`p-2.5 rounded-xl ${mode === 'pdfconvert' ? btnActive : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`} title="PDF Convert"><FileImage className="w-5 h-5" /></button>
        <button onClick={() => setMode('pdfedit')} className={`p-2.5 rounded-xl ${mode === 'pdfedit' ? btnActive : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`} title="PDF Edit"><FileText className="w-5 h-5" /></button>
        <div className="flex-1" />
        <button onClick={() => setDarkMode(!darkMode)} className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800">
          {darkMode ? <Sun className="w-5 h-5 text-amber-400" /> : <Moon className="w-5 h-5 text-slate-500" />}
        </button>
      </div>
    );
  }

  return (
    <div className={`${isMobile ? 'w-full' : 'w-full'} bg-white dark:bg-[#0f1117] border-r border-slate-200 dark:border-slate-800 flex flex-col h-full animate-sidebar-expanded`}>
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center shadow-md shadow-blue-500/20">
            <Camera className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-sm font-bold text-slate-800 dark:text-white tracking-tight">PhotoPrint Pro</h1>
            <p className="text-[10px] text-slate-400 dark:text-slate-500 font-medium">Studio Edition</p>
          </div>
        </div>
        <div className="flex items-center gap-0.5">
          <button onClick={() => setDarkMode(!darkMode)} className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800">
            {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-400" />}
          </button>
          {isMobile
            ? <button onClick={onCloseMobile} className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"><X className="w-4 h-4 text-slate-400" /></button>
            : <button onClick={() => setSidebarOpen(false)} className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"><ChevronLeft className="w-4 h-4 text-slate-400" /></button>
          }
        </div>
      </div>

      {/* Mode Tabs */}
      <div className="flex border-b border-slate-200 dark:border-slate-800">
        {([
          { key: 'passport' as const, icon: Camera, label: 'Photo' },
          { key: 'idcard' as const, icon: CreditCard, label: 'ID' },
          { key: 'pdfconvert' as const, icon: FileImage, label: 'Convert' },
          { key: 'pdfedit' as const, icon: FileText, label: 'Edit' },
        ]).map(m => (
          <button key={m.key} onClick={() => setMode(m.key)}
            className={`flex-1 py-3 text-[11px] sm:text-sm font-semibold flex items-center justify-center gap-1 sm:gap-1.5 transition-all
              ${mode === m.key ? 'text-blue-600 dark:text-blue-400 border-b-2 border-blue-500 bg-blue-50/50 dark:bg-blue-500/5' : 'text-slate-400 dark:text-slate-500 hover:text-slate-600'}`}>
            <m.icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <span>{m.label}</span>
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-3 sm:px-4 py-3 space-y-5">
        {mode === 'passport' && (
          <>
            <Section title="Upload Photo" icon={<Camera className="w-3.5 h-3.5" />}>
              <DropZone onImageSelect={onUploadImage} label="Upload Portrait Photo" compact={!!sourceImage} currentImage={sourceImage} />
            </Section>

            <Section title="Photo Size" icon={<Square className="w-3.5 h-3.5" />}>
              <div className="space-y-3">
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input type="checkbox" checked={useCustomSize} onChange={(e) => setUseCustomSize(e.target.checked)} className="w-4 h-4 rounded" />
                  <span className="text-slate-600 dark:text-slate-400">Custom size</span>
                </label>
                {useCustomSize ? (
                  <div className="grid grid-cols-2 gap-2">
                    <div><label className="text-xs text-slate-500 mb-1 block">Width (mm)</label><input type="number" value={customWidth} onChange={(e) => setCustomWidth(Number(e.target.value))} className={inputCls} /></div>
                    <div><label className="text-xs text-slate-500 mb-1 block">Height (mm)</label><input type="number" value={customHeight} onChange={(e) => setCustomHeight(Number(e.target.value))} className={inputCls} /></div>
                  </div>
                ) : (
                  <select value={selectedSizeIndex} onChange={(e) => setSelectedSizeIndex(Number(e.target.value))} className={inputCls}>
                    {PHOTO_SIZES.map((s, i) => <option key={i} value={i}>{s.name} ({s.widthMM}×{s.heightMM}mm)</option>)}
                  </select>
                )}
                <div>
                  <label className="text-xs text-slate-500 mb-1.5 block">Photos Count</label>
                  <div className="grid grid-cols-6 gap-1.5">
                    {[2, 4, 6, 8, 10, 12].map(n => (
                      <button key={n} onClick={() => setPhotoCount(n)} className={`py-2 text-xs rounded-lg font-semibold ${photoCount === n ? btnActive : btnInactive}`}>{n}</button>
                    ))}
                  </div>
                </div>
              </div>
            </Section>

            <Section title="Background" icon={<Settings className="w-3.5 h-3.5" />}>
              <div className="grid grid-cols-3 gap-2">
                {([{ key: 'original', label: 'Original', color: 'bg-gradient-to-br from-slate-300 to-slate-400' }, { key: 'white', label: 'White', color: 'bg-white border border-slate-200 dark:border-slate-600' }, { key: 'lightblue', label: 'Blue', color: 'bg-gradient-to-br from-blue-200 to-blue-300' }] as { key: BackgroundMode; label: string; color: string }[]).map(opt => (
                  <button key={opt.key} onClick={() => setBgMode(opt.key)}
                    className={`flex flex-col items-center gap-1.5 py-2.5 rounded-xl text-xs font-medium transition-all ${bgMode === opt.key ? 'ring-2 ring-blue-500 bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400' : 'bg-slate-50 dark:bg-slate-800 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700'}`}>
                    <div className={`w-7 h-7 rounded-full ${opt.color}`} />
                    {opt.label}
                  </button>
                ))}
              </div>
            </Section>

            <Section title="Adjustments" icon={<Sliders className="w-3.5 h-3.5" />} collapsible defaultOpen={false}>
              <div className="space-y-3">
                <SliderControl label="Brightness" value={adjustments.brightness} min={50} max={150} unit="%" onChange={(v) => updateAdjustment('brightness', v)} onReset={() => updateAdjustment('brightness', 100)} defaultValue={100} />
                <SliderControl label="Contrast" value={adjustments.contrast} min={50} max={150} unit="%" onChange={(v) => updateAdjustment('contrast', v)} onReset={() => updateAdjustment('contrast', 100)} defaultValue={100} />
                <SliderControl label="Saturation" value={adjustments.saturation} min={0} max={200} unit="%" onChange={(v) => updateAdjustment('saturation', v)} onReset={() => updateAdjustment('saturation', 100)} defaultValue={100} />
                <SliderControl label="Sharpen" value={adjustments.sharpness} min={0} max={100} unit="%" onChange={(v) => updateAdjustment('sharpness', v)} onReset={() => updateAdjustment('sharpness', 0)} defaultValue={0} />
                <div className="grid grid-cols-4 gap-1.5">
                  <button onClick={() => updateAdjustment('rotation', ((adjustments.rotation - 90) + 360) % 360)} className={`flex items-center justify-center py-2.5 rounded-xl ${btnInactive}`} title="Rotate Left"><RotateCcw className="w-4 h-4" /></button>
                  <button onClick={() => updateAdjustment('rotation', (adjustments.rotation + 90) % 360)} className={`flex items-center justify-center py-2.5 rounded-xl ${btnInactive}`} title="Rotate Right"><RotateCw className="w-4 h-4" /></button>
                  <button onClick={() => updateAdjustment('flipH', !adjustments.flipH)} className={`flex items-center justify-center py-2.5 rounded-xl ${adjustments.flipH ? btnActive : btnInactive}`} title="Flip H"><FlipHorizontal className="w-4 h-4" /></button>
                  <button onClick={() => updateAdjustment('flipV', !adjustments.flipV)} className={`flex items-center justify-center py-2.5 rounded-xl ${adjustments.flipV ? btnActive : btnInactive}`} title="Flip V"><FlipVertical className="w-4 h-4" /></button>
                </div>
                <button onClick={resetAdjustments} className="w-full py-2 text-xs rounded-xl bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-500/20 font-semibold">Reset All</button>
              </div>
            </Section>
          </>
        )}
        {mode === 'idcard' && (
          <>
            <Section title="Crop from File" icon={<Scissors className="w-3.5 h-3.5" />}>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">Upload one image or PDF, then crop front & back.</p>
              <FileUploadButton onUpload={props.onUploadFileForCrop} />
            </Section>

            <Section title="Upload Each Side" icon={<ImageIcon className="w-3.5 h-3.5" />}>
              <div className="space-y-3">
                <p className="text-xs text-slate-500 dark:text-slate-400">Upload separately, then open crop editor.</p>
                <div><label className="text-xs text-slate-500 mb-1 block font-semibold">① Front</label><DropZone onImageSelect={onUploadFront} label="Upload Front" compact={!!frontImage} currentImage={frontImage} /></div>
                <div><label className="text-xs text-slate-500 mb-1 block font-semibold">② Back</label><DropZone onImageSelect={onUploadBack} label="Upload Back" compact={!!backImage} currentImage={backImage} /></div>
                {(frontImage || backImage) && props.onOpenCropEditor && (
                  <button onClick={() => props.onOpenCropEditor!(frontImage, backImage)}
                    className="w-full py-3 bg-gradient-to-r from-emerald-500 to-green-600 text-white text-sm font-semibold rounded-xl hover:from-emerald-600 hover:to-green-700 shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2">
                    <Scissors className="w-4 h-4" /> Open Crop Editor
                  </button>
                )}
              </div>
            </Section>

            <Section title="Copies" icon={<Printer className="w-3.5 h-3.5" />}>
              <div className="grid grid-cols-6 gap-1.5">
                {[1, 2, 3, 4, 6, 8].map(n => (
                  <button key={n} onClick={() => setIdCopies(n)} className={`py-2 text-xs rounded-lg font-semibold ${idCopies === n ? btnActive : btnInactive}`}>{n}×</button>
                ))}
              </div>
            </Section>
          </>
        )}
        {mode === 'pdfconvert' && (
          <>
            {/* PDF Convert mode — settings are in the main area */}
            <div className="flex flex-col items-center gap-4 py-6 text-center">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-red-500/10 to-orange-500/10 dark:from-red-500/20 dark:to-orange-500/20 flex items-center justify-center">
                <FileImage className="w-7 h-7 text-red-500 dark:text-red-400" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-800 dark:text-white mb-1">PDF to Image</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">Convert PDF pages to<br/>high-quality PNG or JPEG</p>
              </div>
              <div className="w-full p-3 bg-emerald-50 dark:bg-emerald-500/10 rounded-xl text-[11px] text-emerald-700 dark:text-emerald-300 text-left space-y-1">
                <p>✅ Full HD — up to 600 DPI</p>
                <p>✅ A4 size output</p>
                <p>✅ Lossless PNG or JPEG</p>
                <p>✅ No quality loss</p>
              </div>
            </div>
          </>
        )}
        {mode === 'pdfedit' && (
          <>
            <div className="flex flex-col items-center gap-4 py-6 text-center">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-500/10 to-indigo-500/10 dark:from-blue-500/20 dark:to-indigo-500/20 flex items-center justify-center">
                <FileText className="w-7 h-7 text-blue-500 dark:text-blue-400" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-800 dark:text-white mb-1">PDF Editor</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">Add text, whiteout, highlight<br/>and draw on PDF pages</p>
              </div>
              <div className="w-full p-3 bg-blue-50 dark:bg-blue-500/10 rounded-xl text-[11px] text-blue-700 dark:text-blue-300 text-left space-y-1">
                <p>✏️ Add text — English + ગુજરાતી</p>
                <p>⬜ White-out existing content</p>
                <p>🖍️ Highlight important areas</p>
                <p>✍️ Freehand draw & annotate</p>
                <p>💾 Export as edited PDF</p>
              </div>
              <div className="w-full p-3 bg-amber-50 dark:bg-amber-500/10 rounded-xl text-[11px] text-amber-700 dark:text-amber-300 text-left space-y-1">
                <p className="font-semibold">Supported Fonts:</p>
                <p>• Inter, Roboto, Arial, Times New Roman</p>
                <p>• Noto Sans Gujarati (નોટો સાન્સ ગુજરાતી)</p>
              </div>
            </div>
          </>
        )}

        {/* Border, Print, Export — only for passport/idcard */}
        {(mode === 'passport' || mode === 'idcard') && (
          <>
            <Section title="Border" icon={<Square className="w-3.5 h-3.5" />}>
              <div className="space-y-3">
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-sm text-slate-600 dark:text-slate-400">Black Border</span>
                  <div onClick={() => setBorderEnabled(!borderEnabled)}
                    className={`relative w-11 h-6 rounded-full transition-colors cursor-pointer ${borderEnabled ? 'bg-blue-500' : 'bg-slate-300 dark:bg-slate-600'}`}>
                    <div className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-md transition-transform ${borderEnabled ? 'translate-x-5' : 'translate-x-0.5'}`} />
                  </div>
                </label>
                {borderEnabled && <SliderControl label="Thickness" value={borderThickness} min={1} max={5} step={0.5} unit="px" onChange={setBorderThickness} />}
              </div>
            </Section>

            <Section title="Print Settings" icon={<Printer className="w-3.5 h-3.5" />} collapsible defaultOpen={false}>
              <div className="space-y-3">
                <div>
                  <label className="text-xs text-slate-500 mb-1.5 block uppercase tracking-widest font-bold">DPI Quality</label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {([
                      { val: 150 as const, sub: 'Draft' },
                      { val: 300 as const, sub: 'Good' },
                      { val: 600 as const, sub: 'HD' },
                      { val: 900 as const, sub: 'Ultra' },
                    ]).map(({ val, sub }) => (
                      <button key={val} onClick={() => setPrintSettings({ ...printSettings, dpi: val })}
                        className={`py-3 rounded-xl text-xs font-bold flex flex-col items-center gap-1 transition-all
                          ${printSettings.dpi === val ? 'bg-blue-500 text-white shadow-md shadow-blue-500/20' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'}`}>
                        <span className="text-sm font-extrabold">{val}</span>
                        <span className="font-normal uppercase text-[9px] opacity-70">DPI</span>
                        <span className={`text-[9px] font-semibold px-1.5 py-0.5 rounded-full ${
                          printSettings.dpi === val ? 'bg-white/20' : 'bg-slate-200 dark:bg-slate-700'
                        }`}>{sub}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <div className="p-2.5 bg-blue-50 dark:bg-blue-500/10 rounded-xl text-xs text-blue-600 dark:text-blue-400 font-medium">
                  {mode === 'passport' ? '📐 Paper: 6×4" Landscape' : '🪪 Paper: 4×6" Glossy'}
                </div>
                {printSettings.dpi === 900 && (
                  <div className="p-2 bg-amber-50 dark:bg-amber-500/10 rounded-xl text-[10px] text-amber-700 dark:text-amber-300">
                    ⚠️ 900 DPI creates very large files. Use 600 DPI on slow PCs.
                  </div>
                )}
                <SliderControl label="Margin" value={printSettings.marginMM} min={0} max={10} step={0.5} unit="mm" onChange={(v) => setPrintSettings({ ...printSettings, marginMM: v })} />
                <div className="p-2.5 bg-slate-50 dark:bg-slate-800 rounded-xl text-[11px] text-slate-500 font-mono tabular-nums">
                  {mode === 'passport'
                    ? <><p>6×4" landscape</p><p>{printSettings.paperHeight * printSettings.dpi}×{printSettings.paperWidth * printSettings.dpi} px</p></>
                    : <><p>4×6" glossy</p><p>{printSettings.paperWidth * printSettings.dpi}×{printSettings.paperHeight * printSettings.dpi} px</p></>}
                </div>
              </div>
            </Section>

            <Section title="Download" icon={<Download className="w-3.5 h-3.5" />}>
              <div className="space-y-3">
                {/* DPI Quality — same style as PDF to JPG */}
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2 block">Quality (DPI)</label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {([
                      { val: 150 as const, sub: 'Draft' },
                      { val: 300 as const, sub: 'Standard' },
                      { val: 600 as const, sub: 'Full HD' },
                      { val: 900 as const, sub: 'Ultra HD' },
                    ]).map(({ val, sub }) => (
                      <button key={val} onClick={() => setPrintSettings({ ...printSettings, dpi: val })}
                        className={`py-3 rounded-xl text-xs font-bold flex flex-col items-center gap-1 transition-all
                          ${printSettings.dpi === val ? 'bg-blue-500 text-white shadow-md shadow-blue-500/20' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'}`}>
                        <span className="text-sm font-extrabold">{val}</span>
                        <span className="font-normal uppercase text-[9px] opacity-70">DPI</span>
                        <span className={`text-[9px] font-semibold px-1.5 py-0.5 rounded-full ${
                          printSettings.dpi === val ? 'bg-white/20' : 'bg-slate-200 dark:bg-slate-700'
                        }`}>{sub}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Output size info */}
                <div className="flex items-center justify-between p-2.5 bg-slate-50 dark:bg-slate-800 rounded-xl text-[10px] sm:text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                  <span>Output:</span>
                  <span className="font-bold text-slate-700 dark:text-slate-200">
                    {mode === 'passport'
                      ? `${(printSettings.paperHeight * printSettings.dpi).toLocaleString()} × ${(printSettings.paperWidth * printSettings.dpi).toLocaleString()}`
                      : `${(printSettings.paperWidth * printSettings.dpi).toLocaleString()} × ${(printSettings.paperHeight * printSettings.dpi).toLocaleString()}`
                    } px
                  </span>
                </div>

                {printSettings.dpi === 900 && (
                  <div className="flex items-start gap-2 p-2.5 bg-amber-50 dark:bg-amber-500/10 rounded-xl text-[10px] text-amber-700 dark:text-amber-400">
                    <span className="shrink-0">⚠️</span>
                    <span>Ultra HD — large files. Use 600 DPI on slow PCs.</span>
                  </div>
                )}

                {/* Format */}
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2 block">Format</label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['png', 'jpeg', 'pdf'] as ExportFormat[]).map(fmt => (
                      <button key={fmt} onClick={() => setExportFormat(fmt)}
                        className={`py-2.5 rounded-xl text-xs font-bold flex flex-col items-center gap-0.5 transition-all uppercase
                          ${exportFormat === fmt ? 'bg-blue-500 text-white shadow-md shadow-blue-500/20' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'}`}>
                        <span>{fmt === 'jpeg' ? 'JPG' : fmt.toUpperCase()}</span>
                        <span className="text-[8px] font-normal opacity-70 normal-case">{fmt === 'png' ? 'Lossless' : fmt === 'jpeg' ? 'Smaller' : 'Print'}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Download button */}
                <button onClick={onExport}
                  className="w-full py-3.5 bg-gradient-to-r from-blue-500 to-indigo-600 text-white text-sm font-bold rounded-xl hover:from-blue-600 hover:to-indigo-700 shadow-lg shadow-blue-500/25 flex items-center justify-center gap-2 active:scale-[0.97] transition-all">
                  <Download className="w-5 h-5" />
                  Download {exportFormat === 'jpeg' ? 'JPG' : exportFormat.toUpperCase()} — {printSettings.dpi} DPI
                </button>
              </div>
            </Section>
          </>
        )}
      </div>
    </div>
  );
}

function Section({ title, icon, children, collapsible, defaultOpen = true }: { title: string; icon?: React.ReactNode; children: React.ReactNode; collapsible?: boolean; defaultOpen?: boolean }) {
  const [open, setOpen] = React.useState(defaultOpen);
  return (
    <div className="space-y-2">
      <button onClick={collapsible ? () => setOpen(!open) : undefined}
        className={`flex items-center gap-2 w-full text-left ${collapsible ? 'cursor-pointer' : 'cursor-default'} group`}>
        {icon && <span className="text-slate-400 dark:text-slate-600 group-hover:text-blue-500 transition-colors">{icon}</span>}
        <span className="text-[11px] font-bold uppercase tracking-widest text-slate-400 dark:text-slate-600 flex-1">{title}</span>
        {collapsible && <ChevronRight className={`w-3.5 h-3.5 text-slate-400 transition-transform ${open ? 'rotate-90' : ''}`} />}
      </button>
      {open && children}
    </div>
  );
}

function FileUploadButton({ onUpload }: { onUpload: (dataUrl: string, fileType: 'pdf' | 'image') => void }) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isPDF = file.type === 'application/pdf';
    const isImage = file.type.startsWith('image/');
    if (!isPDF && !isImage) { alert('Please upload a PDF or image file.'); return; }
    const reader = new FileReader();
    reader.onload = (ev) => { if (ev.target?.result) onUpload(ev.target.result as string, isPDF ? 'pdf' : 'image'); };
    reader.onerror = () => { alert('Failed to read file.'); };
    reader.readAsDataURL(file);
    if (inputRef.current) inputRef.current.value = '';
  };
  return (
    <>
      <input ref={inputRef} type="file" accept="application/pdf,image/jpeg,image/png,image/webp,image/jpg" onChange={handleChange} className="hidden" />
      <button onClick={() => inputRef.current?.click()}
        className="w-full py-3 bg-gradient-to-r from-purple-500 to-indigo-600 text-white text-sm font-semibold rounded-xl hover:from-purple-600 hover:to-indigo-700 shadow-lg shadow-purple-500/20 flex items-center justify-center gap-2 active:scale-[0.97]">
        <FileText className="w-4 h-4" /> Upload Image or PDF
      </button>
      <p className="text-[10px] text-slate-400 dark:text-slate-600 text-center mt-1">JPG, PNG, WebP, PDF</p>
    </>
  );
}
