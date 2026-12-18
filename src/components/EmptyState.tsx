import React from 'react';
import { Camera, CreditCard, Upload, Printer, Download, Square } from 'lucide-react';

interface EmptyStateProps {
  mode: 'passport' | 'idcard';
}

export default function EmptyState({ mode }: EmptyStateProps) {
  return (
    <div className="flex-1 flex items-center justify-center p-4 sm:p-8">
      <div className="max-w-lg text-center">
        {/* Hero Icon */}
        <div className="relative mx-auto w-20 h-20 sm:w-28 sm:h-28 mb-6 sm:mb-8">
          <div className="absolute inset-0 bg-gradient-to-br from-blue-500/20 to-indigo-500/20 rounded-2xl sm:rounded-3xl rotate-6" />
          <div className="absolute inset-0 bg-gradient-to-br from-blue-500/10 to-indigo-500/10 rounded-2xl sm:rounded-3xl -rotate-3" />
          <div className="relative w-full h-full bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-950/40 dark:to-indigo-950/40 rounded-2xl sm:rounded-3xl flex items-center justify-center shadow-lg dark:shadow-blue-500/5">
            {mode === 'passport' ? (
              <Camera className="w-10 h-10 sm:w-12 sm:h-12 text-blue-500 dark:text-blue-400" />
            ) : (
              <CreditCard className="w-10 h-10 sm:w-12 sm:h-12 text-blue-500 dark:text-blue-400" />
            )}
          </div>
        </div>

        {/* Title */}
        <h2 className="text-xl sm:text-2xl font-bold text-slate-800 dark:text-white mb-2 sm:mb-3 tracking-tight">
          {mode === 'passport' ? 'Passport Photo Generator' : 'ID Card Layout Maker'}
        </h2>
        <p className="text-slate-500 dark:text-slate-400 mb-6 sm:mb-8 text-xs sm:text-sm leading-relaxed max-w-md mx-auto">
          {mode === 'passport'
            ? 'Upload a portrait photo to generate print-ready passport photos on 6×4" paper.'
            : 'Upload front and back images of an ID card to create a print layout.'
          }
        </p>

        {/* Steps */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 text-left">
          {mode === 'passport' ? (
            <>
              <Step icon={<Upload className="w-4 h-4 sm:w-5 sm:h-5" />} step={1} title="Upload" desc="Upload portrait photo" />
              <Step icon={<Square className="w-4 h-4 sm:w-5 sm:h-5" />} step={2} title="Configure" desc="Choose size & adjustments" />
              <Step icon={<Download className="w-4 h-4 sm:w-5 sm:h-5" />} step={3} title="Export" desc="Download at 600 DPI" />
            </>
          ) : (
            <>
              <Step icon={<Upload className="w-4 h-4 sm:w-5 sm:h-5" />} step={1} title="Upload" desc="Upload front & back" />
              <Step icon={<Printer className="w-4 h-4 sm:w-5 sm:h-5" />} step={2} title="Arrange" desc="Set copies" />
              <Step icon={<Download className="w-4 h-4 sm:w-5 sm:h-5" />} step={3} title="Export" desc="Download print-ready" />
            </>
          )}
        </div>

        {/* Hint */}
        <p className="mt-6 text-[10px] sm:text-xs text-slate-400 dark:text-slate-600">
          Open menu to upload • Supports JPG, PNG, WebP
        </p>
      </div>
    </div>
  );
}

function Step({ icon, step, title, desc }: { icon: React.ReactNode; step: number; title: string; desc: string }) {
  return (
    <div className="flex sm:flex-col items-center sm:items-start gap-3 sm:gap-2 bg-white dark:bg-slate-800 rounded-xl p-3 sm:p-4 border border-slate-100 dark:border-slate-700 shadow-sm dark:shadow-none">
      <div className="flex items-center gap-2 sm:mb-1">
        <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-blue-100 dark:bg-blue-500/10 flex items-center justify-center text-blue-600 dark:text-blue-400">
          {icon}
        </div>
        <span className="text-xs font-bold text-blue-500 dark:text-blue-400 sm:hidden">Step {step}</span>
      </div>
      <div className="flex-1 sm:flex-none">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-blue-500 dark:text-blue-400 hidden sm:inline">Step {step}</span>
          <h3 className="font-semibold text-sm text-slate-800 dark:text-slate-100">{title}</h3>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-500 mt-0.5">{desc}</p>
      </div>
    </div>
  );
}
