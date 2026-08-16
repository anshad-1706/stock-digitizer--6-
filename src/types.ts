/**
 * Stock Digitizer Shared Types
 */

export interface CSVColumnMapping {
  productIdColumn: string;
  imageColumnName: string;
  nameColumn?: string;
  categoryColumn?: string;
  metalTypeColumn?: string;
  caratColumn?: string;
}

export interface CSVRecord {
  [columnName: string]: string;
}

export interface CSVFileInfo {
  name: string;
  size: string;
  recordCount: number;
  columns: string[];
  rawContent: string;
}

export type BGRemovalStatus = 'Pending' | 'Success' | 'Failed';
export type MatchStatus = 'Matched' | 'Unmatched';
export type ExportStatus = 'Ready' | 'Pending' | 'Blocked';

export interface ImageNamingConfig {
  prefix: string;
  mode: 'sequence' | 'productId';
}

export interface ProcessedItem {
  id: string; // The Product ID (e.g., NKJ458792) pre-paired or entered
  captureId?: string; // Unique cloud document identifier for real-time sync
  imageName: string; // Original filename or generated custom name
  originalImageUrl: string; // Blob URL or base64
  processedImageUrl: string; // Polished WebP image (Blob URL or base64)
  bgStatus: BGRemovalStatus;
  matchStatus: MatchStatus;
  exportStatus: ExportStatus;
  errorMessage?: string;
  progress: number; // 0 to 100
  currentStage: 'bg' | 'white_bg' | 'webp' | 'match' | 'ready';
  category?: string; // Captured category from CSV (if matched) or default
  details?: {
    carat?: string;
    metalType?: string;
    name?: string;
  };
}

export interface DigitizerState {
  csvRecords: CSVRecord[];
  csvInfo: CSVFileInfo | null;
  mapping: CSVColumnMapping;
  processedItems: ProcessedItem[];
  isProcessing: boolean;
  activeBatchName: string;
  currentStepIndex: number; // For step-by-step UI tracking
  activeTab: 'dashboard' | 'csv-import' | 'image-upload' | 'processing-center' | 'results' | 'export' | 'ai-studio' | 'mapper' | 'settings';
  namingConfig: ImageNamingConfig;
  processingMode?: 'standard' | 'ai';
}
