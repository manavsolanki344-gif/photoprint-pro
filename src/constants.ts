import { PhotoSize, PrintSettings, ImageAdjustments } from './types';

export const PHOTO_SIZES: PhotoSize[] = [
  { name: 'India Passport', widthMM: 35, heightMM: 45, category: 'Passport' },
  { name: 'US Visa (2x2)', widthMM: 51, heightMM: 51, category: 'Visa' },
  { name: 'Schengen Visa', widthMM: 35, heightMM: 45, category: 'Visa' },
  { name: 'UK Visa', widthMM: 35, heightMM: 45, category: 'Visa' },
  { name: 'Aadhaar Card', widthMM: 25, heightMM: 31, category: 'ID' },
  { name: 'PAN Card', widthMM: 25, heightMM: 31, category: 'ID' },
  { name: 'Driving Licence', widthMM: 25, heightMM: 31, category: 'ID' },
  { name: 'Stamp Size', widthMM: 20, heightMM: 25, category: 'Other' },
  { name: 'Postcard Size', widthMM: 35, heightMM: 50, category: 'Other' },
];

export const DEFAULT_PRINT_SETTINGS: PrintSettings = {
  paperWidth: 4,
  paperHeight: 6,
  dpi: 600,
  orientation: 'landscape', // 6x4 inches for passport photos
  marginMM: 2,
};

export const DEFAULT_ADJUSTMENTS: ImageAdjustments = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  sharpness: 0,
  rotation: 0,
  flipH: false,
  flipV: false,
};

export const MM_TO_INCH = 25.4;
