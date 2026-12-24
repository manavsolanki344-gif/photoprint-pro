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

function chip(active: boolean) { return active ? 'choice-btn choice-btn--active' : 'choice-btn'; }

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

  if (!sidebarOpen && !isMobile) {
    return (
      <div className="sb-collapsed animate-sidebar-collapsed">
        <button className="icon-btn" onClick={() => setSidebarOpen(true)}><ChevronRight className="w-5 h-5" /></button>
        <button className={mode === 'passport' ? 'card-btn card-btn--primary' : 'icon-btn'} onClick={() => setMode('passport')} title="Passport"><Camera className="w-5 h-5" /></button>
        <button className={mode === 'idcard' ? 'card-btn card-btn--primary' : 'icon-btn'} onClick={() => setMode('idcard')} title="ID Card"><CreditCard className="w-5 h-5" /></button>
        <button className={mode === 'pdfconvert' ? 'card-btn card-btn--primary' : 'icon-btn'} onClick={() => setMode('pdfconvert')} title="PDF Convert"><FileImage className="w-5 h-5" /></button>
        <button className={mode === 'pdfedit' ? 'card-btn card-btn--primary' : 'icon-btn'} onClick={() => setMode('pdfedit')} title="PDF Edit"><FileText className="w-5 h-5" /></button>
        <div style={{ flex: 1 }} />
        <button className="icon-btn" onClick={() => setDarkMode(!darkMode)}>{darkMode ? <Sun className="w-5 h-5 text-amber-400" /> : <Moon className="w-5 h-5" />}</button>
      </div>
    );
  }

  return (
    <div className="sb-root animate-sidebar-expanded">
      <div className="sb-header">
        <div className="sb-header__left">
          <div className="brand-badge"><Camera className="w-5 h-5" /></div>
          <div>
            <div className="brand-title">PhotoPrint Pro</div>
            <div style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 600 }}>Studio Edition</div>
          </div>
        </div>
        <div className="sb-header__actions">
          <button className="icon-btn" onClick={() => setDarkMode(!darkMode)}>{darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}</button>
          {isMobile ? <button className="icon-btn" onClick={onCloseMobile}><X className="w-4 h-4" /></button> : <button className="icon-btn" onClick={() => setSidebarOpen(false)}><ChevronLeft className="w-4 h-4" /></button>}
        </div>
      </div>

      <div className="sb-tabs">
        {[
          { key: 'passport' as const, icon: Camera, label: 'Photo' },
          { key: 'idcard' as const, icon: CreditCard, label: 'ID' },
          { key: 'pdfconvert' as const, icon: FileImage, label: 'Convert' },
          { key: 'pdfedit' as const, icon: FileText, label: 'Edit' },
        ].map(m => (
          <button key={m.key} className={mode === m.key ? 'sb-tab sb-tab--active' : 'sb-tab'} onClick={() => setMode(m.key)}>
            <m.icon className="w-4 h-4" /><span>{m.label}</span>
          </button>
        ))}
      </div>

      <div className="sb-scroll">
        {mode === 'passport' && (
          <>
            <Section title="Upload Photo" icon={<Camera className="w-3.5 h-3.5" />}>
              <DropZone onImageSelect={onUploadImage} label="Upload Portrait Photo" compact={!!sourceImage} currentImage={sourceImage} />
            </Section>

            <Section title="Photo Size" icon={<Square className="w-3.5 h-3.5" />}>
              <div className="sb-section">
                <label style={{ display: 'flex', alignItems: 'center', fontSize: 14, color: 'var(--text-secondary)' }}>
                  <input type="checkbox" checked={useCustomSize} onChange={(e) => setUseCustomSize(e.target.checked)} style={{ marginRight: 8 }} />
                  Custom size
                </label>
                {useCustomSize ? (
                  <div className="sb-grid-2">
                    <div><label className="field-label">Width (mm)</label><input className="input" type="number" value={customWidth} onChange={(e) => setCustomWidth(Number(e.target.value))} /></div>
                    <div><label className="field-label">Height (mm)</label><input className="input" type="number" value={customHeight} onChange={(e) => setCustomHeight(Number(e.target.value))} /></div>
                  </div>
                ) : (
                  <select className="select" value={selectedSizeIndex} onChange={(e) => setSelectedSizeIndex(Number(e.target.value))}>
                    {PHOTO_SIZES.map((s, i) => <option key={i} value={i}>{s.name} ({s.widthMM}×{s.heightMM}mm)</option>)}
                  </select>
                )}
                <div>
                  <label className="field-label">Photos Count</label>
                  <div className="sb-grid-6">
                    {[2, 4, 6, 8, 10, 12].map(n => <button key={n} className={chip(photoCount === n)} onClick={() => setPhotoCount(n)}>{n}</button>)}
                  </div>
                </div>
              </div>
            </Section>

            <Section title="Background" icon={<Settings className="w-3.5 h-3.5" />}>
              <div className="sb-grid-3">
                <button className={chip(bgMode === 'original')} onClick={() => setBgMode('original')}>Original</button>
                <button className={chip(bgMode === 'white')} onClick={() => setBgMode('white')}>White</button>
                <button className={chip(bgMode === 'lightblue')} onClick={() => setBgMode('lightblue')}>Blue</button>
              </div>
            </Section>

            <Section title="Adjustments" icon={<Sliders className="w-3.5 h-3.5" />} collapsible defaultOpen={false}>
              <div className="sb-section">
                <SliderControl label="Brightness" value={adjustments.brightness} min={50} max={150} unit="%" onChange={(v) => updateAdjustment('brightness', v)} onReset={() => updateAdjustment('brightness', 100)} defaultValue={100} />
                <SliderControl label="Contrast" value={adjustments.contrast} min={50} max={150} unit="%" onChange={(v) => updateAdjustment('contrast', v)} onReset={() => updateAdjustment('contrast', 100)} defaultValue={100} />
                <SliderControl label="Saturation" value={adjustments.saturation} min={0} max={200} unit="%" onChange={(v) => updateAdjustment('saturation', v)} onReset={() => updateAdjustment('saturation', 100)} defaultValue={100} />
                <SliderControl label="Sharpen" value={adjustments.sharpness} min={0} max={100} unit="%" onChange={(v) => updateAdjustment('sharpness', v)} onReset={() => updateAdjustment('sharpness', 0)} defaultValue={0} />
                <div className="sb-grid-4">
                  <button className="choice-btn" onClick={() => updateAdjustment('rotation', ((adjustments.rotation - 90) + 360) % 360)}><RotateCcw className="w-4 h-4" /></button>
                  <button className="choice-btn" onClick={() => updateAdjustment('rotation', (adjustments.rotation + 90) % 360)}><RotateCw className="w-4 h-4" /></button>
                  <button className={adjustments.flipH ? 'choice-btn choice-btn--active' : 'choice-btn'} onClick={() => updateAdjustment('flipH', !adjustments.flipH)}><FlipHorizontal className="w-4 h-4" /></button>
                  <button className={adjustments.flipV ? 'choice-btn choice-btn--active' : 'choice-btn'} onClick={() => updateAdjustment('flipV', !adjustments.flipV)}><FlipVertical className="w-4 h-4" /></button>
                </div>
                <button className="card-btn card-btn--danger" style={{ width: '100%' }} onClick={resetAdjustments}>Reset All</button>
              </div>
            </Section>
          </>
        )}

        {mode === 'idcard' && (
          <>
            <Section title="Crop from File" icon={<Scissors className="w-3.5 h-3.5" />}>
              <div className="sb-section">
                <p style={{ fontSize: 12, color: 'var(--text-secondary)', margin: 0 }}>Upload one image or PDF, then crop front & back.</p>
                <FileUploadButton onUpload={props.onUploadFileForCrop} />
              </div>
            </Section>
            <Section title="Upload Each Side" icon={<ImageIcon className="w-3.5 h-3.5" />}>
              <div className="sb-section">
                <p style={{ fontSize: 12, color: 'var(--text-secondary)', margin: 0 }}>Upload separately, then open crop editor.</p>
                <div><label className="field-label">① Front</label><DropZone onImageSelect={onUploadFront} label="Upload Front" compact={!!frontImage} currentImage={frontImage} /></div>
                <div><label className="field-label">② Back</label><DropZone onImageSelect={onUploadBack} label="Upload Back" compact={!!backImage} currentImage={backImage} /></div>
                {(frontImage || backImage) && props.onOpenCropEditor && (
                  <button className="card-btn card-btn--primary" style={{ width: '100%' }} onClick={() => props.onOpenCropEditor!(frontImage, backImage)}><Scissors className="w-4 h-4" /> Open Crop Editor</button>
                )}
              </div>
            </Section>
            <Section title="Copies" icon={<Printer className="w-3.5 h-3.5" />}>
              <div className="sb-grid-6">
                {[1, 2, 3, 4, 6, 8].map(n => <button key={n} className={chip(idCopies === n)} onClick={() => setIdCopies(n)}>{n}×</button>)}
              </div>
            </Section>
          </>
        )}

        {mode === 'pdfconvert' && (
          <div className="sb-section">
            <div className="note note--green">
              <div style={{ fontWeight: 700, marginBottom: 6 }}>PDF to Image</div>
              <div>Convert PDF pages to high-quality PNG or JPG.</div>
              <div style={{ marginTop: 6 }}>Supports password-protected PDFs.</div>
            </div>
          </div>
        )}

        {mode === 'pdfedit' && (
          <div className="sb-section">
            <div className="note note--blue">
              <div style={{ fontWeight: 700, marginBottom: 6 }}>PDF Editor</div>
              <div>Edit existing text blocks, whiteout, highlight and draw.</div>
              <div style={{ marginTop: 6 }}>Supports Gujarati + English.</div>
            </div>
          </div>
        )}

        {(mode === 'passport' || mode === 'idcard') && (
          <>
            <Section title="Border" icon={<Square className="w-3.5 h-3.5" />}>
              <div className="sb-section">
                <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 14, color: 'var(--text-secondary)' }}>
                  <span>Black Border</span>
                  <button className={borderEnabled ? 'choice-btn choice-btn--active' : 'choice-btn'} style={{ minWidth: 64 }} onClick={() => setBorderEnabled(!borderEnabled)}>{borderEnabled ? 'ON' : 'OFF'}</button>
                </label>
                {borderEnabled && <SliderControl label="Thickness" value={borderThickness} min={1} max={5} step={0.5} unit="px" onChange={setBorderThickness} />}
              </div>
            </Section>

            <Section title="Print Settings" icon={<Printer className="w-3.5 h-3.5" />} collapsible defaultOpen={false}>
              <div className="sb-section">
                <label className="field-label" style={{ textTransform: 'uppercase', letterSpacing: '.12em' }}>DPI Quality</label>
                <div className="sb-grid-4">
                  {([
                    { val: 150 as const, sub: 'Draft' },
                    { val: 300 as const, sub: 'Good' },
                    { val: 600 as const, sub: 'HD' },
                    { val: 900 as const, sub: 'Ultra' },
                  ]).map(({ val, sub }) => (
                    <button key={val} className={chip(printSettings.dpi === val)} onClick={() => setPrintSettings({ ...printSettings, dpi: val })}>
                      <div style={{ fontSize: 14, fontWeight: 800 }}>{val}</div>
                      <div style={{ fontSize: 9, opacity: .7 }}>DPI</div>
                      <div style={{ fontSize: 9 }}>{sub}</div>
                    </button>
                  ))}
                </div>
                <div className="note note--blue">{mode === 'passport' ? '📐 Paper: 6×4" Landscape' : '🪪 Paper: 4×6" Glossy'}</div>
                {printSettings.dpi === 900 && <div className="note note--amber">⚠️ 900 DPI creates large files. Use 600 DPI on slow PCs.</div>}
                <SliderControl label="Margin" value={printSettings.marginMM} min={0} max={10} step={0.5} unit="mm" onChange={(v) => setPrintSettings({ ...printSettings, marginMM: v })} />
                <div className="note" style={{ background: 'var(--bg-canvas)', color: 'var(--text-secondary)', fontFamily: 'monospace' }}>
                  {mode === 'passport'
                    ? <><div>6×4" landscape</div><div>{printSettings.paperHeight * printSettings.dpi}×{printSettings.paperWidth * printSettings.dpi} px</div></>
                    : <><div>4×6" glossy</div><div>{printSettings.paperWidth * printSettings.dpi}×{printSettings.paperHeight * printSettings.dpi} px</div></>}
                </div>
              </div>
            </Section>

            <Section title="Download" icon={<Download className="w-3.5 h-3.5" />}>
              <div className="sb-section">
                <label className="field-label" style={{ textTransform: 'uppercase', letterSpacing: '.12em' }}>Quality (DPI)</label>
                <div className="sb-grid-4">
                  {([
                    { val: 150 as const, sub: 'Draft' },
                    { val: 300 as const, sub: 'Standard' },
                    { val: 600 as const, sub: 'Full HD' },
                    { val: 900 as const, sub: 'Ultra HD' },
                  ]).map(({ val, sub }) => (
                    <button key={val} className={chip(printSettings.dpi === val)} onClick={() => setPrintSettings({ ...printSettings, dpi: val })}>
                      <div style={{ fontSize: 14, fontWeight: 800 }}>{val}</div>
                      <div style={{ fontSize: 9, opacity: .7 }}>DPI</div>
                      <div style={{ fontSize: 9 }}>{sub}</div>
                    </button>
                  ))}
                </div>
                <div className="note" style={{ background: 'var(--bg-canvas)', color: 'var(--text-secondary)', fontFamily: 'monospace' }}>
                  Output: {mode === 'passport'
                    ? `${(printSettings.paperHeight * printSettings.dpi).toLocaleString()} × ${(printSettings.paperWidth * printSettings.dpi).toLocaleString()}`
                    : `${(printSettings.paperWidth * printSettings.dpi).toLocaleString()} × ${(printSettings.paperHeight * printSettings.dpi).toLocaleString()}`} px
                </div>
                {printSettings.dpi === 900 && <div className="note note--amber">⚠️ Ultra HD — large files. Use 600 DPI on slow PCs.</div>}
                <label className="field-label" style={{ textTransform: 'uppercase', letterSpacing: '.12em' }}>Format</label>
                <div className="sb-grid-3">
                  {(['png', 'jpeg', 'pdf'] as ExportFormat[]).map(fmt => (
                    <button key={fmt} className={chip(exportFormat === fmt)} onClick={() => setExportFormat(fmt)}>
                      <div style={{ fontSize: 12, fontWeight: 800 }}>{fmt === 'jpeg' ? 'JPG' : fmt.toUpperCase()}</div>
                      <div style={{ fontSize: 8, opacity: .7 }}>{fmt === 'png' ? 'Lossless' : fmt === 'jpeg' ? 'Smaller' : 'Print'}</div>
                    </button>
                  ))}
                </div>
                <div className="note note--green">Best quality: PNG or PDF (lossless). DSLR photos: 600 DPI + PNG.</div>
                <button className="card-btn card-btn--primary" style={{ width: '100%' }} onClick={onExport}><Download className="w-5 h-5" /> Download {exportFormat === 'jpeg' ? 'JPG' : exportFormat.toUpperCase()} — {printSettings.dpi} DPI</button>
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
    <div className="sb-section">
      <button className={collapsible ? 'sb-section__title sb-section__title--clickable' : 'sb-section__title'} onClick={collapsible ? () => setOpen(!open) : undefined}>
        {icon}<span style={{ flex: 1 }}>{title}</span>{collapsible ? <ChevronRight className="w-3.5 h-3.5" style={{ transform: open ? 'rotate(90deg)' : 'rotate(0deg)', transition: 'transform .2s ease' }} /> : null}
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
    const isImage = file.type.indexOf('image/') === 0;
    if (!isPDF && !isImage) { alert('Please upload a PDF or image file.'); return; }
    const reader = new FileReader();
    reader.onload = (ev) => { if (ev.target && ev.target.result) onUpload(ev.target.result as string, isPDF ? 'pdf' : 'image'); };
    reader.onerror = () => { alert('Failed to read file.'); };
    reader.readAsDataURL(file);
    if (inputRef.current) inputRef.current.value = '';
  };
  return (
    <div className="sb-section">
      <input ref={inputRef} type="file" accept="application/pdf,image/jpeg,image/png,image/webp,image/jpg" onChange={handleChange} style={{ display: 'none' }} />
      <button className="card-btn card-btn--primary" style={{ width: '100%' }} onClick={() => inputRef.current && inputRef.current.click()}><FileText className="w-4 h-4" /> Upload Image or PDF</button>
      <div style={{ fontSize: 10, color: 'var(--text-muted)', textAlign: 'center' }}>JPG, PNG, WebP, PDF</div>
    </div>
  );
}
