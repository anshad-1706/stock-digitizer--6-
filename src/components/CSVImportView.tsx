import React, { useState, useRef } from 'react';
import { DigitizerState, CSVColumnMapping, CSVRecord } from '../types';
import { CSVService } from '../services/CSVService';
import { 
  FileSpreadsheet, 
  UploadCloud, 
  ArrowRight, 
  CheckCircle, 
  Download, 
  Settings, 
  HelpCircle,
  Sparkles,
  Info,
  Trash2,
  RefreshCw,
  Table
} from 'lucide-react';

interface CSVImportViewProps {
  state: DigitizerState;
  onCSVImported: (records: CSVRecord[], fileInfo: any) => void;
  onMappingChanged: (mapping: CSVColumnMapping) => void;
  onResetCSV: () => void;
  onTabChange: (tab: DigitizerState['activeTab']) => void;
}

export const CSVImportView: React.FC<CSVImportViewProps> = ({
  state,
  onCSVImported,
  onMappingChanged,
  onResetCSV,
  onTabChange
}) => {
  const [isDragOver, setIsDragOver] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isParsing, setIsParsing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Parse original file
  const handleCSVFile = (file: File) => {
    const filename = file.name.toLowerCase();
    const isExcel = filename.endsWith('.xlsx') || filename.endsWith('.xls');
    const isJson = filename.endsWith('.json');
    const isCsv = filename.endsWith('.csv');
    const isText = filename.endsWith('.txt') || filename.endsWith('.tsv') || filename.endsWith('.tab');

    if (!isExcel && !isJson && !isCsv && !isText) {
      setErrorMessage('Unsupported format: Please upload a valid ledger sheet (.CSV, .XLSX, .XLS, .JSON, .TXT, .TSV)');
      return;
    }

    setErrorMessage('');
    setIsParsing(true);

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        let parsed: { headers: string[]; records: CSVRecord[] };

        if (isExcel) {
          const buffer = e.target?.result as ArrayBuffer;
          parsed = CSVService.parseExcel(buffer);
        } else if (isJson) {
          const text = e.target?.result as string;
          parsed = CSVService.parseJSON(text);
        } else {
          // Plain Text: csv, tsv, tab, txt
          const text = e.target?.result as string;
          parsed = CSVService.autoDetectAndParse(text);
        }

        if (parsed.headers.length === 0 || parsed.records.length === 0) {
          setErrorMessage('Invalid file: The file appears empty or missing correctly formatted columns.');
          setIsParsing(false);
          return;
        }

        // Generate automatic mappings based on detected synonym match
        const headersUpper = parsed.headers.map(h => h.toUpperCase().trim());
        
        let initialId = parsed.headers[0]; // fallback
        const idSynonyms = ['PRODUCT ID', 'PRODUCTID', 'SKU', 'ID', 'CODE', 'PRODUCT_ID', 'REFERENCE'];
        for (const syn of idSynonyms) {
          const idx = headersUpper.findIndex(h => h === syn || h.includes(syn));
          if (idx !== -1) {
            initialId = parsed.headers[idx];
            break;
          }
        }

        let initialName = '';
        const nameSynonyms = ['NAME', 'TITLE', 'PRODUCT', 'DESCRIPTION', 'LABEL'];
        for (const syn of nameSynonyms) {
          const idx = headersUpper.findIndex(h => h === syn || h.includes(syn));
          if (idx !== -1) {
            initialName = parsed.headers[idx];
            break;
          }
        }

        let initialCategory = '';
        const catSynonyms = ['CATEGORY', 'TYPE', 'CLASS', 'GROUP'];
        for (const syn of catSynonyms) {
          const idx = headersUpper.findIndex(h => h === syn || h.includes(syn));
          if (idx !== -1) {
            initialCategory = parsed.headers[idx];
            break;
          }
        }

        let initialMetal = '';
        const metalSynonyms = ['METAL', 'METAL TYPE', 'PURITY', 'MATERIAL'];
        for (const syn of metalSynonyms) {
          const idx = headersUpper.findIndex(h => h === syn || h.includes(syn));
          if (idx !== -1) {
            initialMetal = parsed.headers[idx];
            break;
          }
        }

        let initialCarat = '';
        const caratSynonyms = ['CARAT', 'WEIGHT', 'CT', 'SIZE'];
        for (const syn of caratSynonyms) {
          const idx = headersUpper.findIndex(h => h === syn || h.includes(syn));
          if (idx !== -1) {
            initialCarat = parsed.headers[idx];
            break;
          }
        }

        // Clean initial mapping
        onMappingChanged({
          productIdColumn: initialId,
          imageColumnName: state.mapping.imageColumnName || 'Image',
          nameColumn: initialName || undefined,
          categoryColumn: initialCategory || undefined,
          metalTypeColumn: initialMetal || undefined,
          caratColumn: initialCarat || undefined,
        });

        // Trigger onCSVImported (keep the name for compatibility)
        onCSVImported(parsed.records, {
          name: file.name,
          size: (file.size / (1024 * 1024)).toFixed(2) + ' MB',
          recordCount: parsed.records.length,
          columns: parsed.headers,
          rawContent: !isExcel ? (e.target?.result as string) : '[Binary Excel Data]'
        });

      } catch (err: any) {
        console.error(err);
        setErrorMessage(err?.message || 'Syntax parse failure: Could not extract details correctly.');
      } finally {
        setIsParsing(false);
      }
    };
    
    reader.onerror = () => {
      setErrorMessage('Read error: File could not be completely parsed.');
      setIsParsing(false);
    };

    if (isExcel) {
      reader.readAsArrayBuffer(file);
    } else {
      reader.readAsText(file);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleCSVFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      handleCSVFile(e.target.files[0]);
    }
  };

  // Triggers sample download
  const handleDownloadTemplate = () => {
    const csvContent = CSVService.getSampleCSV();
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', 'stock_inventory_export.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-8 animate-fade-in">
      
      {/* Page Header */}
      <div>
        <h2 className="text-3xl font-display font-semibold text-[#2C2C2C]">Import Stock Inventory</h2>
        <p className="text-gray-500 text-sm mt-1">
          Upload CSV, Excel, TXT or JSON files to synchronize physical stock quantities with the digital ledger.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* Left main: Drag & drop upload or parsed state */}
        <div className="col-span-12 lg:col-span-7 space-y-6">
          
          {!state.csvInfo ? (
            <div 
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-2xl py-12 px-6 flex flex-col items-center justify-center text-center transition-all duration-300 cursor-pointer min-h-[320px] relative overflow-hidden group ${
                isDragOver 
                  ? 'border-[#D4AF37] bg-[#D4AF37]/5 scale-[0.99] shadow-inner' 
                  : 'border-[#E5E5E5] hover:border-[#D4AF37] hover:bg-gray-55/40'
              }`}
            >
              {/* Abstract decorative subtle gold points */}
              <div className="absolute inset-0 opacity-[0.01] pointer-events-none" style={{ backgroundImage: 'radial-gradient(#d4af37 1px, transparent 1px)', backgroundSize: '16px 16px' }}></div>
              
              <input 
                type="file" 
                ref={fileInputRef} 
                onChange={handleFileSelect} 
                accept=".csv,.xlsx,.xls,.json,.txt,.tsv" 
                className="hidden" 
              />
              
              <div className={`w-16 h-16 rounded-full bg-gray-55/70 border border-[#E5E5E5] flex items-center justify-center mb-5 group-hover:scale-105 transition-transform duration-300 ${isDragOver ? 'animate-bounce' : ''}`}>
                <UploadCloud className="w-8 h-8 text-[#D4AF37]" />
              </div>
              
              <h3 className="text-lg font-bold text-[#2C2C2C] mb-1 leading-tight">Drag and drop stock files</h3>
              <p className="text-gray-500 text-sm max-w-sm mb-6 leading-relaxed">
                Seamlessly synchronize your stock collection by dropping your inventory ledger sheet here.
              </p>
              
              <button className="bg-[#D4AF37] hover:bg-[#FFE088] text-[#2C2C2C] font-semibold px-8 py-3 rounded-xl shadow-md transition-all font-sans text-xs active:scale-95 cursor-pointer">
                {isParsing ? 'Parsing Ledger...' : 'Browse File'}
              </button>
              
              <div className="mt-6 flex flex-wrap justify-center gap-3 items-center text-[10px] text-gray-400 font-semibold uppercase tracking-wider">
                <span className="flex items-center gap-1.5 px-2 py-1 bg-gray-50 border border-gray-100 rounded-md"><CheckCircle className="w-3.5 h-3.5 text-green-600" /> .CSV</span>
                <span className="flex items-center gap-1.5 px-2 py-1 bg-gray-50 border border-gray-100 rounded-md"><CheckCircle className="w-3.5 h-3.5 text-green-600" /> Excel (.XLSX)</span>
                <span className="flex items-center gap-1.5 px-2 py-1 bg-gray-50 border border-gray-100 rounded-md"><CheckCircle className="w-3.5 h-3.5 text-green-600" /> .JSON</span>
                <span className="flex items-center gap-1.5 px-2 py-1 bg-gray-50 border border-gray-100 rounded-md"><CheckCircle className="w-3.5 h-3.5 text-green-600" /> .TXT/.TSV</span>
              </div>
            </div>
          ) : (
            /* Upload Success Block (Matched UI reference) */
            <div className="bg-white border border-[#E5E5E5] rounded-2xl p-5 flex items-center justify-between shadow-sm animate-fade-in">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-green-50 flex items-center justify-center text-green-600 border border-green-100">
                  <FileSpreadsheet className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="font-bold text-[#2C2C2C] text-sm truncate max-w-xs">{state.csvInfo.name}</h4>
                    <span className="px-2 py-0.5 rounded-full bg-green-50 text-green-700 text-[9px] font-extrabold uppercase tracking-widest border border-green-100">
                      SUCCESS
                    </span>
                  </div>
                  <p className="text-xs text-gray-400 mt-0.5">
                    {state.csvInfo.recordCount} records loaded • {state.csvInfo.size}
                  </p>
                </div>
              </div>
              
              <div className="flex gap-2">
                <button 
                  onClick={onResetCSV}
                  className="p-2 hover:bg-red-50 text-gray-400 hover:text-red-500 rounded-xl transition-colors cursor-pointer border border-transparent hover:border-red-100"
                  title="Remove file"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                <button 
                  onClick={() => fileInputRef.current?.click()}
                  className="px-4 py-2 border border-[#E5E5E5] text-[#2C2C2C] rounded-xl text-xs font-semibold hover:bg-gray-50 active:scale-95 transition-all flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-gray-400" /> Re-upload
                </button>
              </div>
            </div>
          )}

          {errorMessage && (
            <div className="p-4 bg-red-50 border border-red-100 text-red-700 text-xs rounded-xl flex items-start gap-2 leading-relaxed">
              <span className="font-bold">Error:</span> {errorMessage}
            </div>
          )}

          {/* Table Preview section (Only visible when file is loaded) */}
          {state.csvInfo && (
            <div className="bg-white border border-[#E5E5E5] rounded-2xl overflow-hidden shadow-sm animate-fade-in">
              <div className="px-6 py-4.5 border-b border-[#F5F5F5] flex justify-between items-center bg-[#FAFAFA]">
                <h3 className="text-sm font-semibold text-[#2C2C2C] flex items-center gap-2">
                  <Table className="w-4 h-4 text-[#D4AF37]" /> File Preview (First 5 Rows)
                </h3>
              </div>
              
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-[#FAFAFA] text-gray-400 font-semibold tracking-wider font-mono border-b border-[#F5F5F5]">
                    <tr>
                      {state.csvInfo.columns.map((column) => (
                        <th key={column} className="px-5 py-3 truncate uppercase text-[11px]">
                          {column}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F5F5F5] text-gray-600">
                    {state.csvRecords.slice(0, 5).map((record, rIdx) => (
                      <tr key={rIdx} className="hover:bg-gray-50/50 transition-colors">
                        {state.csvInfo!.columns.map((column) => (
                          <td key={column} className="px-5 py-3.5 max-w-[200px] truncate text-[#2C2C2C] font-medium">
                            {record[column] || <span className="text-gray-300 italic">null</span>}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              
              <div className="p-4 bg-[#FAFAFA] border-t border-[#F5F5F5] flex justify-end">
                <button 
                  onClick={() => onTabChange('image-upload')}
                  className="bg-[#D4AF37] hover:bg-[#FFE088] text-[#2C2C2C] font-semibold text-xs py-2 px-6 rounded-xl shadow-md flex items-center gap-2 active:scale-95 transition-all cursor-pointer"
                >
                  Finalize Import <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

        </div>

        {/* Right side: Guidelines & configurable Mapping Mapping Configuration panel */}
        <div className="col-span-12 lg:col-span-5 space-y-6">
          
          {/* Mapping configuration panel */}
          <div className="bg-white border border-[#E5E5E5] rounded-2xl p-6 shadow-sm">
            <div className="flex items-center gap-2 mb-4 text-[#2C2C2C]">
              <Settings className="w-5 h-5 text-[#D4AF37]" />
              <h3 className="font-semibold text-sm tracking-wide text-[#2C2C2C]">Column Mapping Configuration</h3>
            </div>
            
            <p className="text-xs text-gray-500 mb-5 leading-relaxed">
              Every logistics or sales team exports customized columns. Drag or match headers to lock ERP Product IDs before starting background extraction.
            </p>

            {state.csvInfo ? (
              <div className="space-y-4">
                {/* Product ID Mapping */}
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1 flex items-center justify-between">
                    <span>PRODUCT ID (Primary Key) *</span>
                    <span className="text-[10px] text-[#D4AF37] tracking-wider uppercase font-mono">Matched to QR</span>
                  </label>
                  <select 
                    value={state.mapping.productIdColumn}
                    onChange={(e) => onMappingChanged({ ...state.mapping, productIdColumn: e.target.value })}
                    className="w-full text-xs rounded-xl border-[#E5E5E5] focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37] bg-white py-2 px-3 text-[#2C2C2C] shadow-sm"
                  >
                    {state.csvInfo.columns.map(col => (
                      <option key={col} value={col}>{col}</option>
                    ))}
                  </select>
                </div>

                {/* Name Mapping */}
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">PRODUCT NAME</label>
                  <select 
                    value={state.mapping.nameColumn || ''}
                    onChange={(e) => onMappingChanged({ ...state.mapping, nameColumn: e.target.value || undefined })}
                    className="w-full text-xs rounded-xl border-[#E5E5E5] focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37] bg-white py-2 px-3 text-[#2C2C2C] shadow-sm"
                  >
                    <option value="">-- Ignore --</option>
                    {state.csvInfo.columns.map(col => (
                      <option key={col} value={col}>{col}</option>
                    ))}
                  </select>
                </div>

                {/* Category Mapping */}
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">INVENTORY CATEGORY</label>
                  <select 
                    value={state.mapping.categoryColumn || ''}
                    onChange={(e) => onMappingChanged({ ...state.mapping, categoryColumn: e.target.value || undefined })}
                    className="w-full text-xs rounded-xl border-[#E5E5E5] focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37] bg-white py-2 px-3 text-[#2C2C2C] shadow-sm"
                  >
                    <option value="">-- Ignore --</option>
                    {state.csvInfo.columns.map(col => (
                      <option key={col} value={col}>{col}</option>
                    ))}
                  </select>
                </div>

                {/* Metal Type Mapping */}
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">SPECIFICATION / MATERIAL TYPE</label>
                  <select 
                    value={state.mapping.metalTypeColumn || ''}
                    onChange={(e) => onMappingChanged({ ...state.mapping, metalTypeColumn: e.target.value || undefined })}
                    className="w-full text-xs rounded-xl border-[#E5E5E5] focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37] bg-white py-2 px-3 text-[#2C2C2C] shadow-sm"
                  >
                    <option value="">-- Ignore --</option>
                    {state.csvInfo.columns.map(col => (
                      <option key={col} value={col}>{col}</option>
                    ))}
                  </select>
                </div>

                {/* Output Image Column Name */}
                <div className="pt-2 border-t border-[#F5F5F5]">
                  <label className="block text-xs font-semibold text-[#D4AF37] mb-1 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" /> AGENT OUTPUT COLUMN (Configurable)
                  </label>
                  <input 
                    type="text"
                    value={state.mapping.imageColumnName}
                    onChange={(e) => onMappingChanged({ ...state.mapping, imageColumnName: e.target.value })}
                    placeholder="e.g. Image, WebPhoto, file_path"
                    className="w-full text-xs rounded-xl border-[#E5E5E5] focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37] bg-white py-2 px-3 text-[#2C2C2C] shadow-sm font-semibold"
                  />
                  <p className="text-[10px] text-gray-400 mt-1">
                    Exported rows will merge matched PNG path names into this custom target header name.
                  </p>
                </div>
              </div>
            ) : (
              <div className="py-8 text-center text-gray-400 text-xs border border-dashed border-[#E5E5E5] rounded-xl">
                Please upload an inventory sheet to activate dynamic column mapping.
              </div>
            )}
          </div>

          {/* GUIDELINES CARD */}
          <div className="bg-white border border-[#E5E5E5] rounded-2xl p-6 flex flex-col gap-4 shadow-sm">
            <h4 className="text-[11px] uppercase tracking-widest font-bold text-[#D4AF37]">Import Guidelines</h4>
            
            <ul className="space-y-4">
              <li className="flex gap-3 leading-snug">
                <span className="text-[#D4AF37] text-sm">✦</span>
                <p className="text-xs text-gray-600">
                  Ensure <span className="font-bold text-[#2C2C2C]">Product ID</span> is unique (primary key) for every item inside your ERP software to prevent duplicates.
                </p>
              </li>
              <li className="flex gap-3 leading-snug">
                <span className="text-[#D4AF37] text-sm">✦</span>
                <p className="text-xs text-gray-600">
                  Stock quantities are processed as numeric values, avoiding custom symbols or trailing text tags.
                </p>
              </li>
              <li className="flex gap-3 leading-snug">
                <span className="text-[#D4AF37] text-sm">✦</span>
                <p className="text-xs text-gray-600">
                  Supported export columns can link category filters: <span className="italic text-gray-800">Electronics, Sensors, Computing, Audio, Mechanical, General.</span>
                </p>
              </li>
            </ul>

            <div 
              onClick={handleDownloadTemplate}
              className="mt-2 p-3 bg-white hover:bg-[#FAFAFA] border border-[#E5E5E5] rounded-xl flex items-center justify-between cursor-pointer transition-colors group shadow-sm"
            >
              <span className="text-xs font-semibold text-gray-700 flex items-center gap-2 group-hover:text-[#D4AF37]">
                <FileSpreadsheet className="w-4 h-4 text-[#D4AF37]" /> Download CSV Template
              </span>
              <Download className="w-4 h-4 text-gray-400 group-hover:scale-110 transition-transform" />
            </div>
          </div>

        </div>

      </div>

    </div>
  );
};
