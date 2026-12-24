import { useCallback, useState, useRef } from 'react';
import { Upload, Image as ImageIcon } from 'lucide-react';

interface DropZoneProps {
  onImageSelect: (dataUrl: string, fileName: string) => void;
  label?: string;
  accept?: string;
  compact?: boolean;
  currentImage?: string | null;
}

export default function DropZone({ onImageSelect, label = 'Upload Photo', accept = 'image/*', compact = false, currentImage }: DropZoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = useCallback((file: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      if (e.target?.result) onImageSelect(e.target.result as string, file.name);
    };
    reader.readAsDataURL(file);
  }, [onImageSelect]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }, [handleFile]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  };

  if (compact && currentImage) {
    return (
      <div className="dz-thumb" onClick={() => inputRef.current?.click()}>
        <img src={currentImage} alt="Uploaded" />
        <div className="dz-thumb__overlay">Change</div>
        <input ref={inputRef} type="file" accept={accept} onChange={handleChange} style={{ display: 'none' }} />
      </div>
    );
  }

  return (
    <div
      className="dz"
      style={isDragging ? { borderColor: '#60a5fa', backgroundColor: '#eff6ff' } : undefined}
      onDrop={handleDrop}
      onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
      onDragLeave={() => setIsDragging(false)}
      onClick={() => inputRef.current?.click()}
    >
      <input ref={inputRef} type="file" accept={accept} onChange={handleChange} style={{ display: 'none' }} />
      <div className="dz__inner">
        <div className="dz__icon">{currentImage ? <ImageIcon className="w-5 h-5" /> : <Upload className="w-5 h-5" />}</div>
        <div className="dz__title">{label}</div>
        <div className="dz__hint">Tap to browse</div>
      </div>
    </div>
  );
}
