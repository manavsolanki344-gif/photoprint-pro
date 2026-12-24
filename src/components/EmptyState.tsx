import React from 'react';
import { Camera, CreditCard, Upload, Printer, Download, Square } from 'lucide-react';

interface EmptyStateProps {
  mode: 'passport' | 'idcard';
}

export default function EmptyState({ mode }: EmptyStateProps) {
  return (
    <div className="empty-root">
      <div className="empty-panel">
        <div className="empty-hero">
          <div className="empty-hero__back" />
          <div className="empty-hero__mid" />
          <div className="empty-hero__front">
            {mode === 'passport'
              ? <Camera className="w-12 h-12 text-blue-500" />
              : <CreditCard className="w-12 h-12 text-blue-500" />}
          </div>
        </div>

        <h2 className="empty-title">{mode === 'passport' ? 'Passport Photo Generator' : 'ID Card Layout Maker'}</h2>
        <p className="empty-sub">
          {mode === 'passport'
            ? 'Upload a portrait photo to generate print-ready passport photos on 6×4" paper.'
            : 'Upload front and back images of an ID card to create a print layout.'}
        </p>

        <div className="empty-grid">
          {mode === 'passport' ? (
            <>
              <Step icon={<Upload className="w-5 h-5" />} step={1} title="Upload" desc="Upload portrait photo" />
              <Step icon={<Square className="w-5 h-5" />} step={2} title="Configure" desc="Choose size & adjustments" />
              <Step icon={<Download className="w-5 h-5" />} step={3} title="Export" desc="Download at 600/900 DPI" />
            </>
          ) : (
            <>
              <Step icon={<Upload className="w-5 h-5" />} step={1} title="Upload" desc="Upload front & back" />
              <Step icon={<Printer className="w-5 h-5" />} step={2} title="Arrange" desc="Set copies" />
              <Step icon={<Download className="w-5 h-5" />} step={3} title="Export" desc="Download print-ready" />
            </>
          )}
        </div>

        <div className="empty-hint">Open the menu to upload • Supports JPG, PNG, WebP</div>
      </div>
    </div>
  );
}

function Step({ icon, step, title, desc }: { icon: React.ReactNode; step: number; title: string; desc: string }) {
  return (
    <div className="empty-step">
      <div className="empty-step__icon">{icon}</div>
      <div>
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <span style={{ fontSize: 11, fontWeight: 800, color: '#3b82f6', marginRight: 8 }}>Step {step}</span>
          <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>{title}</span>
        </div>
        <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>{desc}</p>
      </div>
    </div>
  );
}
