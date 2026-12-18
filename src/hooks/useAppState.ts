import { useState, useCallback } from 'react';
import {
  AppMode,
  BackgroundMode,
  ExportFormat,
  ImageAdjustments,
  PrintSettings,
  CropArea,
} from '../types';
import { DEFAULT_ADJUSTMENTS, DEFAULT_PRINT_SETTINGS, PHOTO_SIZES } from '../constants';

export function useAppState() {
  const [mode, setMode] = useState<AppMode>('passport');
  const [darkMode, setDarkMode] = useState(false);

  // Image state
  const [sourceImage, setSourceImage] = useState<string | null>(null);
  const [sourceFileName, setSourceFileName] = useState<string>('');

  // Passport settings
  const [selectedSizeIndex, setSelectedSizeIndex] = useState(0);
  const [customWidth, setCustomWidth] = useState(35);
  const [customHeight, setCustomHeight] = useState(45);
  const [useCustomSize, setUseCustomSize] = useState(false);
  const [photoCount, setPhotoCount] = useState(8);
  const [bgMode, setBgMode] = useState<BackgroundMode>('original');

  // Adjustments
  const [adjustments, setAdjustments] = useState<ImageAdjustments>(DEFAULT_ADJUSTMENTS);

  // Crop
  const [cropArea, setCropArea] = useState<CropArea | null>(null);
  const [isCropping, setIsCropping] = useState(false);

  // Print settings
  const [printSettings, setPrintSettings] = useState<PrintSettings>(DEFAULT_PRINT_SETTINGS);

  // Border
  const [borderEnabled, setBorderEnabled] = useState(false);
  const [borderThickness, setBorderThickness] = useState(1);

  // ID Card
  const [frontImage, setFrontImage] = useState<string | null>(null);
  const [backImage, setBackImage] = useState<string | null>(null);
  const [idCopies, setIdCopies] = useState(1);

  // Export — default to PNG for lossless quality
  const [exportFormat, setExportFormat] = useState<ExportFormat>('png');

  // Sidebar
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const selectedSize = PHOTO_SIZES[selectedSizeIndex];
  const photoWidth = useCustomSize ? customWidth : selectedSize.widthMM;
  const photoHeight = useCustomSize ? customHeight : selectedSize.heightMM;

  const resetAdjustments = useCallback(() => {
    setAdjustments(DEFAULT_ADJUSTMENTS);
  }, []);

  const updateAdjustment = useCallback((key: keyof ImageAdjustments, value: number | boolean) => {
    setAdjustments(prev => ({ ...prev, [key]: value }));
  }, []);

  return {
    mode, setMode,
    darkMode, setDarkMode,
    sourceImage, setSourceImage,
    sourceFileName, setSourceFileName,
    selectedSizeIndex, setSelectedSizeIndex,
    customWidth, setCustomWidth,
    customHeight, setCustomHeight,
    useCustomSize, setUseCustomSize,
    photoCount, setPhotoCount,
    bgMode, setBgMode,
    adjustments, setAdjustments, resetAdjustments, updateAdjustment,
    cropArea, setCropArea,
    isCropping, setIsCropping,
    printSettings, setPrintSettings,
    borderEnabled, setBorderEnabled,
    borderThickness, setBorderThickness,
    frontImage, setFrontImage,
    backImage, setBackImage,
    idCopies, setIdCopies,
    exportFormat, setExportFormat,
    sidebarOpen, setSidebarOpen,
    photoWidth, photoHeight, selectedSize,
  };
}
