import React, { useState } from 'react';
import { DigitizerState } from '../types';
import { ExportService } from '../services/ExportService';
import { 
  Share2, 
  Download, 
  FileSpreadsheet, 
  Image as ImageIcon, 
  CheckCircle2, 
  Diamond, 
  AlertTriangle, 
  FolderLock, 
  Sparkles,
  ArrowUpRight,
  RefreshCw,
  FolderOpen,
  Check
} from 'lucide-react';

interface ExportViewProps {
  state: DigitizerState;
  onTabChange: (tab: DigitizerState['activeTab']) => void;
}

type CatalogFormat = 'csv' | 'xlsx' | 'json' | 'xml' | 'html';
type ImageFormat = 'png' | 'jpeg' | 'webp';

export const ExportView: React.FC<ExportViewProps> = ({ state, onTabChange }) => {
  const [catalogFormat, setCatalogFormat] = useState<CatalogFormat>('csv');
  const [imageFormat, setImageFormat] = useState<ImageFormat>('png');
  const [isExportingCatalog, setIsExportingCatalog] = useState(false);
  const [isExportingZIP, setIsExportingZIP] = useState(false);
  const [exportComplete, setExportComplete] = useState(false);
  const [downloadedType, setDownloadedType] = useState('');

  const totalImages = state.processedItems.length;
  const readyItems = state.processedItems.filter(i => i.bgStatus === 'Success');
  const matchedCount = state.processedItems.filter(i => i.matchStatus === 'Matched').length;
  const unmatchedCount = state.processedItems.filter(i => i.matchStatus === 'Unmatched').length;
  const failedCount = state.processedItems.filter(i => i.bgStatus === 'Failed' || i.qrStatus === 'Format Error').length;

  const successRate = totalImages > 0 ? Math.round((readyItems.length / totalImages) * 100) : 100;
  
  // Triggers catalog export based on selected format
  const handleExportCatalog = () => {
    setIsExportingCatalog(true);
    setExportComplete(false);
    setTimeout(() => {
      try {
        const headers = state.csvInfo ? state.csvInfo.columns : ['ProductID', state.mapping.imageColumnName];
        let blob: Blob;
        let filename = `${state.activeBatchName || 'stock_ledger'}_digitized`;

        if (catalogFormat === 'csv') {
          const csvText = ExportService.generateCSV(
            state.csvRecords,
            state.processedItems,
            state.mapping,
            headers
          );
          blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
          filename += '.csv';
        } else if (catalogFormat === 'xlsx') {
          blob = ExportService.generateXLSXBlob(
            state.csvRecords,
            state.processedItems,
            state.mapping,
            headers
          );
          filename += '.xlsx';
        } else if (catalogFormat === 'json') {
          blob = ExportService.generateJSONBlob(
            state.csvRecords,
            state.processedItems,
            state.mapping,
            headers
          );
          filename += '.json';
        } else if (catalogFormat === 'xml') {
          blob = ExportService.generateXMLBlob(
            state.csvRecords,
            state.processedItems,
            state.mapping,
            headers
          );
          filename += '.xml';
        } else {
          // HTML
          blob = ExportService.generateHTMLBlob(
            state.csvRecords,
            state.processedItems,
            state.mapping,
            headers,
            state.activeBatchName || 'Default Batch'
          );
          filename += '.html';
        }

        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.setAttribute('href', url);
        link.setAttribute('download', filename);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        setDownloadedType(`Enriched Catalog (${catalogFormat.toUpperCase()})`);
        setExportComplete(true);
      } catch (err) {
        console.error('Catalog export error:', err);
      } finally {
        setIsExportingCatalog(false);
      }
    }, 600);
  };

  // Triggers zip packaging and download in browser via JSZip
  const handleExportZIP = async () => {
    setIsExportingZIP(true);
    setExportComplete(false);
    setTimeout(async () => {
      try {
        const zipBlob = await ExportService.generateImagesZip(state.processedItems, imageFormat);
        const url = URL.createObjectURL(zipBlob);
        const link = document.createElement('a');
        link.setAttribute('href', url);
        link.setAttribute('download', `${state.activeBatchName || 'stock_assets'}_isolated_${imageFormat}s.zip`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        setDownloadedType(`Transparent ZIP (${imageFormat.toUpperCase()})`);
        setExportComplete(true);
      } catch (err) {
        console.error('ZIP compilation crash:', err);
      } finally {
        setIsExportingZIP(false);
      }
    }, 1200);
  };

  return (
    <div className="space-y-8 animate-fade-in">
      
      {/* Page Header */}
      <div>
        <h2 className="text-3xl font-display font-semibold text-[#2C2C2C]">Export Center</h2>
        <p className="text-gray-500 text-sm mt-1">
          Compile matching stock manifests and package isolated studio assets for direct ERP publishing.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* Main action cards (2/3 width) */}
        <div className="col-span-12 lg:col-span-8 space-y-6">
          
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            
            {/* Box 1: Spreadsheets / Databases Export */}
            <div className="bg-white border border-[#E5E5E5] rounded-3xl p-6 flex flex-col justify-between hover:shadow-md transition-all duration-300 min-h-[380px]">
              <div>
                <div className="w-11 h-11 bg-amber-55/40 text-[#D4AF37] rounded-xl flex items-center justify-center mb-4 border border-[#E5E5E5]">
                  <FileSpreadsheet className="w-5 h-5 text-[#D4AF37]" />
                </div>
                
                <h3 className="text-base font-display font-bold text-gray-800 leading-none">Export Enriched Catalog</h3>
                <p className="text-gray-400 text-xs mt-2 leading-relaxed">
                  Merge digitizer camera records with original physical stock ledgers in your preferred catalog format.
                </p>

                {/* format selector dropdown/segmented control */}
                <div className="mt-4 space-y-2">
                  <span className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest">Select Output Extension</span>
                  <div className="grid grid-cols-5 gap-1 bg-gray-50 p-1.2 rounded-xl border border-gray-100">
                    {(['csv', 'xlsx', 'json', 'xml', 'html'] as CatalogFormat[]).map((fmt) => (
                      <button
                        key={fmt}
                        onClick={() => setCatalogFormat(fmt)}
                        className={`text-[10px] font-extrabold uppercase py-1.5 rounded-lg transition-all ${
                          catalogFormat === fmt
                            ? 'bg-[#2C2C2C] text-white shadow-xs'
                            : 'text-gray-400 hover:text-gray-800 hover:bg-gray-100/50'
                        }`}
                      >
                        .{fmt}
                      </button>
                    ))}
                  </div>
                  <p className="text-[10px] text-gray-400 italic mt-1 leading-snug">
                    {catalogFormat === 'csv' && '✦ Text-based spreadsheet, optimal fallback for direct Shopify imports.'}
                    {catalogFormat === 'xlsx' && '✦ Genuine Excel Workbook, highly readable with native table formulas.'}
                    {catalogFormat === 'json' && '✦ JavaScript database object, perfect for headless static web frameworks.'}
                    {catalogFormat === 'xml' && '✦ Extensible Markup Language database ledger sheets.'}
                    {catalogFormat === 'html' && '✦ Beautiful interactive list including manual lookup details, print-ready.'}
                  </p>
                </div>
              </div>

              <div className="pt-5 border-t border-gray-50">
                <button 
                  onClick={handleExportCatalog}
                  disabled={totalImages === 0}
                  className="w-full bg-[#D4AF37] hover:bg-[#FFE088] disabled:bg-gray-100 disabled:text-gray-400 text-[#2C2C2C] font-semibold py-3 px-4 rounded-xl text-xs active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                >
                  {isExportingCatalog ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin text-[#2C2C2C]" /> compiling...
                    </>
                  ) : (
                    <>
                      <Download className="w-4 h-4" /> Download Enriched .{catalogFormat.toUpperCase()}
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Box 2: Visual Assets package */}
            <div className="bg-white border border-[#E5E5E5] rounded-3xl p-6 flex flex-col justify-between hover:shadow-md transition-all duration-300 min-h-[380px]">
              <div>
                <div className="w-11 h-11 bg-[#FAFAFA] text-[#2C2C2C] rounded-xl flex items-center justify-center mb-4 border border-[#E5E5E5]">
                  <ImageIcon className="w-5 h-5 text-[#2C2C2C]" />
                </div>
                
                <h3 className="text-base font-display font-bold text-gray-800 leading-none">Package Product Outlines</h3>
                <p className="text-gray-400 text-xs mt-2 leading-relaxed">
                  Compresses background-isolated visual specimens into an asset bundle named precisely with their Product ID.
                </p>

                {/* image format selector */}
                <div className="mt-4 space-y-2">
                  <span className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest">Select Image Type</span>
                  <div className="grid grid-cols-3 gap-1 bg-gray-50 p-1.2 rounded-xl border border-gray-100">
                    {(['png', 'jpeg', 'webp'] as ImageFormat[]).map((fmt) => (
                      <button
                        key={fmt}
                        onClick={() => setImageFormat(fmt)}
                        className={`text-[10px] font-extrabold uppercase py-1.5 rounded-lg transition-all ${
                          imageFormat === fmt
                            ? 'bg-[#2C2C2C] text-[#D4AF37] shadow-xs'
                            : 'text-gray-400 hover:text-gray-800 hover:bg-gray-100/50'
                        }`}
                      >
                        {fmt === 'png' ? 'PNG (Trans)' : fmt === 'jpeg' ? 'JPEG (White)' : 'WebP (HQ)'}
                      </button>
                    ))}
                  </div>
                  <p className="text-[10px] text-gray-400 italic mt-1 leading-snug">
                    {imageFormat === 'png' && '✦ Preserves alpha transparency. Excellent for high-end catalog branding.'}
                    {imageFormat === 'jpeg' && '✦ Solid white backdrop, universally compatible with traditional platforms.'}
                    {imageFormat === 'webp' && '✦ Next-generation performance compression, perfect for fastest loads.'}
                  </p>
                </div>
              </div>

              <div className="pt-5 border-t border-gray-50">
                <button 
                  onClick={handleExportZIP}
                  disabled={readyItems.length === 0}
                  className="w-full bg-[#2C2C2C] text-[#D4AF37] hover:bg-[#1f1f1f] disabled:bg-gray-100 disabled:text-gray-400 font-semibold py-3 px-4 rounded-xl text-xs active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer border border-[#E5E5E5] shadow-sm"
                >
                  {isExportingZIP ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin text-[#D4AF37]" /> Compiling Zip...
                    </>
                  ) : (
                    <>
                      <Download className="w-4 h-4 text-[#D3AF37]" /> Download Images (ZIP)
                    </>
                  )}
                </button>
              </div>
            </div>

          </div>

          {/* Folder Package Content preview diagram */}
          {readyItems.length > 0 && (
            <div className="bg-white border border-[#E5E5E5] rounded-2xl overflow-hidden shadow-xs animate-fade-in">
              <div className="px-6 py-4 border-b border-[#F5F5F5] flex items-center justify-between bg-[#FAFAFA]">
                <h4 className="text-xs font-semibold text-gray-850 flex items-center gap-2">
                  <FolderOpen className="w-4 h-4 text-[#D4AF37]" /> ZIP Package File Preview System
                </h4>
                <span className="text-[9px] font-bold text-gray-400 uppercase tracking-widest">Active Preview Structure</span>
              </div>
              
              <div className="p-5 bg-white space-y-3 font-mono text-xs text-gray-600">
                <div className="flex items-center gap-2 font-bold text-gray-800">
                  <span>📁</span> <span>{state.activeBatchName || 'stock_digitizer_assets'}_isolated/</span>
                </div>
                
                <div className="pl-6 space-y-2">
                  <div className="flex items-center justify-between border-b border-dashed border-[#E5E5E5] pb-2">
                    <span className="flex items-center gap-2 text-gray-500">
                      <span>📄</span> {state.activeBatchName || 'stock_ledger'}_digitized.{catalogFormat}
                    </span>
                    <span className="text-[10px] text-gray-400 tracking-wide">Contains matching {catalogFormat.toUpperCase()} columns</span>
                  </div>

                  {readyItems.slice(0, 3).map((item) => (
                    <div key={item.id} className="flex items-center justify-between border-b border-dashed border-gray-100 pb-2 last:border-0 last:pb-0">
                      <span className="flex items-center gap-2 text-gray-700 font-semibold">
                        <span>🖼️</span> {item.id}.{imageFormat}
                      </span>
                      <span className="text-[10px] text-emerald-600 font-semibold border border-emerald-50 bg-emerald-50/40 px-1.5 py-0.5 rounded uppercase">
                        {imageFormat === 'png' ? 'Transparent' : imageFormat === 'jpeg' ? 'White Backdrop' : 'WebP Optimized'}
                      </span>
                    </div>
                  ))}
                  {readyItems.length > 3 && (
                    <div className="text-gray-400 font-semibold text-[11px] pt-1 italic">
                      + {readyItems.length - 3} more product assets inside archive...
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

        </div>

        {/* Right sidebar session performance columns */}
        <div className="col-span-12 lg:col-span-4 space-y-6">
          
          {/* Performance scorecard */}
          <div className="bg-white border border-[#E5E5E5] rounded-2xl p-6 shadow-xs space-y-4">
            <h4 className="font-display font-bold text-[#2C2C2C] text-sm uppercase tracking-wide">Batch Specification Details</h4>
            
            <div className="space-y-3 pt-2">
              <div className="flex justify-between items-center text-xs text-gray-600">
                <span className="font-medium">Total Processed:</span>
                <span className="font-bold font-mono text-gray-800">{totalImages} items</span>
              </div>
              <div className="flex justify-between items-center text-xs text-gray-600">
                <span className="font-medium">Matched:</span>
                <span className="font-bold font-mono text-emerald-600">{matchedCount} matches</span>
              </div>
              <div className="flex justify-between items-center text-xs text-gray-600">
                <span className="font-medium">Failed:</span>
                <span className="font-bold font-mono text-rose-500">{failedCount} errors</span>
              </div>
              <div className="flex justify-between items-center text-xs text-gray-600">
                <span className="font-medium">Generated WEBP Files:</span>
                <span className="font-extrabold font-mono text-violet-600">{readyItems.length} optimised</span>
              </div>
              <div className="flex justify-between items-center text-xs text-gray-600">
                <span className="font-medium font-sans">Naming Pattern Used:</span>
                <span className="font-bold font-mono text-gray-650 text-[10px] bg-gray-50 px-1.5 py-0.5 rounded truncate max-w-[130px]" title={state.namingConfig.prefix + (state.namingConfig.mode === 'productId' ? '[CORESKU].webp' : 'Sequential.webp')}>
                  {state.namingConfig.prefix}{state.namingConfig.mode === 'productId' ? '[ID].webp' : '[001].webp'}
                </span>
              </div>
              <div className="flex justify-between items-center text-xs text-gray-600 pb-3 border-b border-[#F5F5F5]">
                <span className="font-medium font-sans">Export Column Name Used:</span>
                <span className="font-black font-mono text-amber-600 text-[10px] bg-amber-50 px-1.5 py-0.5 rounded border border-amber-100">
                  {state.mapping.imageColumnName}
                </span>
              </div>
              
              <div className="flex justify-between items-center pt-2 animate-fade-in">
                <div>
                  <p className="text-xs font-bold text-gray-800 leading-none font-sans uppercase">Precision Extracted</p>
                  <p className="text-[10px] text-gray-400 mt-1 font-semibold">WebP compressed and ready</p>
                </div>
                <span className="text-3xl font-black text-[#D4AF37] font-mono leading-none">{successRate}%</span>
              </div>
            </div>
          </div>

          {/* Export success pop message */}
          {exportComplete && (
            <div className="p-5 bg-white border border-green-100 text-gray-700 rounded-2xl flex gap-3 animate-bounce-subtle shadow-sm leading-relaxed">
              <div className="w-8 h-8 rounded-full bg-green-50 border border-green-100 flex items-center justify-center text-green-600 flex-shrink-0">
                <Check className="w-4 h-4" />
              </div>
              <div className="flex-1">
                <p className="font-semibold text-sm text-[#2C2C2C] leading-none">Download Complete</p>
                <p className="text-xs text-gray-500 mt-1.5 leading-relaxed font-sans">
                  Exported <span className="font-bold text-gray-800">{downloadedType}</span> successfully! Connect this schema file into Shopify, WooCommerce, or your master ERP.
                </p>
              </div>
            </div>
          )}

        </div>

      </div>

    </div>
  );
};
