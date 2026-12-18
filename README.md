# PhotoPrint Pro – Advanced Studio Software

Live Preview -- https://manavsolanki344-gif.github.io/photoprint-pro/u

**PhotoPrint Pro** is a professional-grade web application designed for photo studios, Xerox centers, and digital service shops. It provides an all-in-one solution for passport photo generation, ID card layout preparation, and advanced PDF management.

---

## 🚀 Key Features

### 1. 📸 Passport Photo Generator
- **Auto-Layout:** Automatically generate 2, 4, 6, 8, 10, or 12 photos on a single sheet.
- **Paper Size:** Optimized for standard **6×4 inch landscape** photo paper.
- **Size Presets:** Support for India Passport, US Visa, Aadhaar, PAN, and custom dimensions.
- **Background Control:** Instantly switch between Original, White, or Light Blue backgrounds.
- **Image Editing:** Professional tools for Brightness, Contrast, Saturation, Sharpen, Rotate, and Flip.
- **High-End Cropping:** Interactive crop tool with aspect ratio lock and rule-of-thirds grid.

### 2. 🪪 ID Card Layout Maker (Aadhaar Style)
- **Aadhaar Optimized:** Creates professional vertical stacks (Front on top, Back below) centered perfectly.
- **✂️ Smart Cut Line:** Automatically draws a dashed cut-line divider with a professional label.
- **Glossy 4×6 Support:** Specifically designed to fill **4×6 inch glossy paper** with maximum width.
- **Dual Mode Upload:** 
  - **Single File:** Upload one scan/PDF and crop both sides.
  - **Separate Sides:** Upload front and back images separately and open the vertical stack editor.
- **Vertical Stacking:** Smart logic to arrange multiple copies in columns of pairs.

### 3. 📄 Advanced PDF Text Editor
- **Direct Editing:** Click on existing PDF text to edit sentences or full paragraphs directly.
- **Paragraph Grouping:** Smart logic merges lines into editable paragraph blocks.
- **Style Preservation:** Automatically detects and preserves **Bold** and *Italic* styles from the original PDF.
- **Rich Formatting:** Change font family, size, color, bold, italic, and underline for any selected text.
- **🇮🇳 Gujarati Support:** Full support for **Gujarati (Noto Sans)** and English fonts.
- **Privacy:** Old text is completely covered and replaced, not just overlaid.

### 4. ⚡ PDF to Image Converter
- **Batch Processing:** Convert entire PDF documents into high-quality images.
- **Multiple Formats:** Export as lossless **PNG** or high-quality **JPG**.
- **A4 Precision:** Exact A4 dimensions preserved at all DPI levels.
- **ZIP Download:** Automatically packs multiple converted pages into a single ZIP file for convenience.

---

## 💎 Premium Quality & Performance

- **Ultra HD Resolutions:** Support for **150, 300, 600 (HD), and 900 (Ultra)** DPI.
- **Lossless Exports:** Default PNG export ensures zero quality loss (WhatsApp Document ready).
- **🔒 Security:** Full support for **password-protected PDFs** with a show/hide password toggle.
- **Low-End PC Ready:** Optimized rendering with 300ms debounce to prevent freezing on older Windows 7+ machines.
- **Fully Responsive:** Professional UI that works perfectly on Desktop, Tablet, and Mobile.
- **Theme Support:** Polished Light and Dark modes with glass-morphism effects.

---

## 🛠️ Technology Stack

- **React.js** (Latest)
- **Tailwind CSS** (v4)
- **TypeScript**
- **PDF.js** (Advanced Text Extraction & Rendering)
- **jsPDF** (Lossless PDF Export)
- **JSZip** (Batch Download Support)
- **HTML5 Canvas** (High-Performance Image Processing)

---

## 📖 How to Run Locally

1. **Download and Extract** the project ZIP.
2. Open your terminal in the project folder.
3. Install dependencies:
   ```bash
   npm install
   ```
4. Start the development server:
   ```bash
   npm run dev
   ```
5. Build for production:
   ```bash
   npm run build
   ```
   *Note: The entire app compiles into a single, portable `dist/index.html` file.*

---

## 📜 License
This project is built for professional studio use. All image processing happens locally in the browser — no data is sent to a server, ensuring 100% privacy for sensitive ID documents.
