import { ProcessedItem, CSVRecord } from '../types';

// Let's create beautiful procedural SVG image representations of high-value technical gear
// Because we want extremely scalable and visually striking vectors that render transparently.

// 1. VR Headset Elite SVG
const headsetSvg = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400">
  <circle cx="200" cy="200" r="190" fill="%23FFFFFF" stroke="%23E5E7EB" stroke-width="1"/>
  <!-- headband -->
  <path d="M120 220 Q200 80 280 220" fill="none" stroke="%232C2C2C" stroke-width="16" stroke-linecap="round" />
  <!-- Main Visor -->
  <rect x="110" y="190" width="180" height="80" rx="24" fill="%233A3A3A" stroke="%232C2C2C" stroke-width="4" />
  <path d="M110 215 C130 205, 270 205, 290 215" stroke="%23D4AF37" stroke-width="3" fill="none" />
  <circle cx="140" cy="230" r="8" fill="%23D4AF37" />
  <circle cx="260" cy="230" r="8" fill="%23D4AF37" />
  <!-- Ear cups -->
  <rect x="95" y="205" width="20" height="50" rx="10" fill="%23D4AF37" stroke="%232C2C2C" stroke-width="2" />
  <rect x="285" y="205" width="20" height="50" rx="10" fill="%23D4AF37" stroke="%232C2C2C" stroke-width="2" />
  <!-- Studio floor reflection shadow -->
  <ellipse cx="200" cy="355" rx="80" ry="10" fill="rgba(0,0,0,0.06)" />
</svg>`;

// 2. Premium Mechanical Keyboard SVG
const keyboardSvg = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400">
  <circle cx="200" cy="200" r="190" fill="%23FFFFFF" stroke="%23E5E7EB" stroke-width="1"/>
  <rect x="100" y="160" width="200" height="85" rx="12" fill="%233A3A3A" stroke="%232C2C2C" stroke-width="4" />
  <!-- Keys row 1 -->
  <rect x="112" y="172" width="22" height="18" rx="3" fill="%23D4AF37" />
  <rect x="139" y="172" width="22" height="18" rx="3" fill="%23FAFAFA" />
  <rect x="166" y="172" width="22" height="18" rx="3" fill="%23FAFAFA" />
  <rect x="193" y="172" width="22" height="18" rx="3" fill="%23FAFAFA" />
  <rect x="220" y="172" width="22" height="18" rx="3" fill="%23FAFAFA" />
  <rect x="247" y="172" width="40" height="18" rx="3" fill="%232C2C2C" stroke="%23D4AF37" stroke-width="1" />
  <!-- Keys row 2 (space & modifiers) -->
  <rect x="112" y="198" width="30" height="18" rx="3" fill="%234B5563" />
  <rect x="147" y="198" width="105" height="18" rx="3" fill="%23FAFAFA" />
  <rect x="257" y="198" width="30" height="18" rx="3" fill="%23D4AF37" />
  <!-- Studio floor reflection shadow -->
  <ellipse cx="200" cy="350" rx="95" ry="10" fill="rgba(0,0,0,0.06)" />
</svg>`;

// 3. Acoustic Studio Microphone SVG
const microphoneSvg = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400">
  <circle cx="200" cy="200" r="190" fill="%23FFFFFF" stroke="%23E5E7EB" stroke-width="1"/>
  <!-- Stand -->
  <path d="M200 240 L200 330" stroke="%232C2C2C" stroke-width="10" stroke-linecap="round" />
  <ellipse cx="200" cy="330" rx="40" ry="8" fill="%232C2C2C" />
  <!-- Mic Shockmount cradle -->
  <circle cx="200" cy="180" r="45" fill="none" stroke="%23D4AF37" stroke-width="6" />
  <!-- Mic Capsule -->
  <rect x="180" y="130" width="40" height="90" rx="20" fill="%233A3A3A" stroke="%232C2C2C" stroke-width="3" />
  <rect x="185" y="135" width="30" height="35" rx="5" fill="%23D4AF37" opacity="0.9" />
  <!-- Studio floor reflection shadow -->
  <ellipse cx="200" cy="350" rx="60" ry="8" fill="rgba(0,0,0,0.06)" />
</svg>`;

// 4. LiDAR Optical Sensor Box SVG
const sensorSvg = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400">
  <circle cx="200" cy="200" r="190" fill="%23FFFFFF" stroke="%23E5E7EB" stroke-width="1"/>
  <!-- Main body -->
  <rect x="120" y="130" width="160" height="140" rx="16" fill="%233A3A3A" stroke="%232C2C2C" stroke-width="4" />
  <!-- Bezel sensor array -->
  <rect x="140" y="150" width="120" height="60" rx="8" fill="%23D4AF37" stroke="%232C2C2C" stroke-width="2" />
  <circle cx="170" cy="180" r="18" fill="%232C2C2C" />
  <circle cx="173" cy="177" r="6" fill="%23FFFFFF" />
  <circle cx="225" cy="180" r="12" fill="%232C2C2C" />
  <circle cx="227" cy="177" r="4" fill="%23FFFFFF" />
  <!-- LED bar status indicator -->
  <rect x="150" y="230" width="100" height="12" rx="4" fill="%232C2C2C" />
  <circle cx="165" cy="236" r="4" fill="%2310B981" />
  <circle cx="185" cy="236" r="4" fill="%2310B981" />
  <circle cx="205" cy="236" r="4" fill="%2310B981" />
  <circle cx="225" cy="236" r="4" fill="%23FBBF24" />
  <!-- Studio floor reflection shadow -->
  <ellipse cx="200" cy="350" rx="85" ry="10" fill="rgba(0,0,0,0.06)" />
</svg>`;

export const SAMPLE_PRODUCTS_CSV = `PRODUCT ID,NAME,CATEGORY,SPECIFICATION,PRICE,STOCK
STK458792,Elite VR Headset,Electronics,4K Dual OLED,799,12
STK458793,CNC Custom Keyboard,Computing,CNC Anodized Brass,350,5
STK458794,Professional XLR Mic,Audio Equipment,Studio Condenser,280,18
STK458795,LiDAR Range Sensor,Sensors,LiDAR Scan 30m,420,8
`;

export const getSampleProcessedItems = (): ProcessedItem[] => [
  {
    id: 'STK458792',
    imageName: 'IMG_9921_headset_raw.jpg',
    originalImageUrl: headsetSvg,
    processedImageUrl: headsetSvg,
    bgStatus: 'Success',
    matchStatus: 'Matched',
    exportStatus: 'Ready',
    progress: 100,
    currentStage: 'ready',
    category: 'Electronics',
    details: {
      name: 'Elite VR Headset',
      metalType: '4K Dual OLED', // Mapped from specification column
      carat: '12 units' // Mapped from Stock column
    }
  },
  {
    id: 'STK458795',
    imageName: 'IMG_9923_lidar_raw.jpg',
    originalImageUrl: sensorSvg,
    processedImageUrl: sensorSvg,
    bgStatus: 'Success',
    matchStatus: 'Matched',
    exportStatus: 'Ready',
    progress: 100,
    currentStage: 'ready',
    category: 'Sensors',
    details: {
      name: 'LiDAR Range Sensor',
      metalType: 'LiDAR Scan 30m',
      carat: '8 units'
    }
  },
  {
    id: 'STK458794',
    imageName: 'IMG_9922_microphone_raw.jpg',
    originalImageUrl: microphoneSvg,
    processedImageUrl: microphoneSvg,
    bgStatus: 'Success',
    matchStatus: 'Matched',
    exportStatus: 'Ready',
    progress: 100,
    currentStage: 'ready',
    category: 'Audio Equipment',
    details: {
      name: 'Professional XLR Mic',
      metalType: 'Studio Condenser',
      carat: '18 units'
    }
  },
  {
    id: 'STK458793',
    imageName: 'IMG_9924_keyboard_raw.jpg',
    originalImageUrl: keyboardSvg,
    processedImageUrl: keyboardSvg,
    bgStatus: 'Success',
    matchStatus: 'Matched',
    exportStatus: 'Ready',
    progress: 100,
    currentStage: 'ready',
    category: 'Computing',
    details: {
      name: 'CNC Custom Keyboard',
      metalType: 'CNC Anodized Brass',
      carat: '5 units'
    }
  }
];

export const getVectorStockPlaceholder = (index: number): string => {
  const svgs = [headsetSvg, sensorSvg, microphoneSvg, keyboardSvg];
  return svgs[index % svgs.length];
};
