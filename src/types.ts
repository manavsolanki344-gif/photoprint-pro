export interface PhotoSize {
  name: string;
  widthMM: number;
  heightMM: number;
  category: string;
}

export interface PrintSettings {
  paperWidth: number; // inches
  paperHeight: number; // inches
  dpi: 150 | 300 | 600 | 900;
  orientation: 'portrait' | 'landscape';
  marginMM: number;
}

export interface ImageAdjustments {
  brightness: number;
  contrast: number;
  saturation: number;
  sharpness: number;
  rotation: number;
  flipH: boolean;
  flipV: boolean;
}

export interface CropArea {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type BackgroundMode = 'original' | 'white' | 'lightblue';

export type ExportFormat = 'png' | 'jpeg' | 'pdf';

export type AppMode = 'passport' | 'idcard' | 'pdfconvert' | 'pdfedit';

export interface IDCardState {
  frontImage: string | null;
  backImage: string | null;
  copies: number;
}
