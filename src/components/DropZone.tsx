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
      if (e.target?.result) {
        onImageSelect(e.target.result as string, file.name);
      }
    };
    reader.readAsDataURL(file);
  }, [onImageSelect]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }, [handleFile]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback(() => {
    setIsDragging(false);
  }, []);

  const handleClick = () => inputRef.current?.click();

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  };

  if (compact && currentImage) {
    return (
      <div className="relative group cursor-pointer rounded-xl overflow-hidden" onClick={handleClick}>
        <img src={currentImage} alt="Uploaded" className="w-full h-24 sm:h-32 object-cover" />
        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 active:opacity-100 transition-all flex items-center justify-center ">
          <span className="text-white text-xs sm:text-sm font-semibold">Change</span>
        </div>
        <input ref={inputRef} type="file" accept={accept} onChange={handleChange} className="hidden" />
      </div>
    );
  }

  return (
    <div
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onClick={handleClick}
      className={`
        relative cursor-pointer rounded-xl transition-all duration-200 active:scale-[0.98]
        ${compact ? 'p-3 sm:p-4' : 'p-4 sm:p-5'}
        ${isDragging
          ? 'border-2 border-dashed border-blue-500 bg-blue-50 dark:bg-blue-500/10 shadow-lg shadow-blue-500/10'
          : 'border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-400 dark:hover:border-blue-500/50 bg-slate-50/50 dark:bg-white/[0.02] hover:bg-blue-50/30 dark:hover:bg-blue-500/5'
        }
      `}
    >
      <input ref={inputRef} type="file" accept={accept} onChange={handleChange} className="hidden" />
      <div className="flex flex-col items-center gap-2">
        <div className={`
          rounded-full bg-blue-100 dark:bg-blue-500/10 flex items-center justify-center
          ${compact ? 'w-8 h-8 sm:w-10 sm:h-10' : 'w-11 h-11 sm:w-12 sm:h-12'}
        `}>
          {currentImage ? (
            <ImageIcon className={`text-blue-600 dark:text-blue-400 ${compact ? 'w-4 h-4 sm:w-5 sm:h-5' : 'w-5 h-5 sm:w-6 sm:h-6'}`} />
          ) : (
            <Upload className={`text-blue-600 dark:text-blue-400 ${compact ? 'w-4 h-4 sm:w-5 sm:h-5' : 'w-5 h-5 sm:w-6 sm:h-6'}`} />
          )}
        </div>
        <div className="text-center">
          <p className={`font-semibold text-slate-700 dark:text-slate-200 ${compact ? 'text-xs sm:text-sm' : 'text-sm'}`}>{label}</p>
          <p className={`text-slate-400 dark:text-slate-500 mt-0.5 ${compact ? 'text-[10px] sm:text-xs' : 'text-xs'}`}>
            Tap to browse
          </p>
        </div>
      </div>
    </div>
  );
}
