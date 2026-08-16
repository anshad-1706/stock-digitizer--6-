import React, { useState, useRef } from 'react';
import { DigitizerState, ProcessedItem } from '../types';
import { 
  Search, 
  Trash2, 
  RotateCw, 
  Upload, 
  Check, 
  AlertTriangle, 
  X, 
  Layers, 
  Eye, 
  ChevronDown, 
  Edit3,
  HelpCircle,
  FileSpreadsheet,
  Link2Off,
  Filter
} from 'lucide-react';

interface ResultsViewProps {
  state: DigitizerState;
  onUpdateItem: (index: number, updatedFields: Partial<ProcessedItem>) => void;
  onRemoveItem: (index: number) => void;
  onRetryItem: (index: number) => void;
  onReplaceImage: (index: number, file: File) => void;
  onTabChange: (tab: DigitizerState['activeTab']) => void;
}

export const ResultsView: React.FC<ResultsViewProps> = ({
  state,
  onUpdateItem,
  onRemoveItem,
  onRetryItem,
  onReplaceImage,
  onTabChange
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Matched' | 'Unmatched' | 'Failed'>('All');
  
  // Modal states for comparing original vs processed transparent
  const [selectedItemForCompare, setSelectedItemForCompare] = useState<{ item: ProcessedItem; index: number } | null>(null);
  const [editingIdIndex, setEditingIdIndex] = useState<number | null>(null);
  const [editingIdValue, setEditingIdValue] = useState('');
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [replacingIndex, setReplacingIndex] = useState<number | null>(null);

  // Filter items
  const filteredItems = state.processedItems.filter((item) => {
    const matchesSearch = 
      item.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.imageName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.details?.name || '').toLowerCase().includes(searchQuery.toLowerCase());

    if (!matchesSearch) return false;

    if (statusFilter === 'All') return true;
    if (statusFilter === 'Matched') return item.matchStatus === 'Matched';
    if (statusFilter === 'Unmatched') return item.matchStatus === 'Unmatched';
    if (statusFilter === 'Failed') return item.bgStatus === 'Failed' || item.qrStatus === 'Format Error';

    return true;
  });

  const handleStartEditingId = (index: number, currentId: string) => {
    setEditingIdIndex(index);
    setEditingIdValue(currentId);
  };

  const handleSaveEditedId = (index: number) => {
    // Determine match status with CSV based on manual entry
    const matchedRecord = state.csvRecords.find(
      (record) => {
        const idKey = state.mapping.productIdColumn;
        if (!idKey) return false;
        const csvVal = (record[idKey] || '').toString().toUpperCase().replace('#', '').trim();
        return csvVal === editingIdValue.toUpperCase().trim();
      }
    );

    const updatedFields: Partial<ProcessedItem> = {
      id: editingIdValue.toUpperCase().trim(),
      matchStatus: matchedRecord ? 'Matched' : 'Unmatched',
      exportStatus: matchedRecord ? 'Ready' : 'Blocked'
    };

    if (matchedRecord) {
      // Pull name columns
      const nameKey = state.mapping.nameColumn || 'NAME';
      const categoryKey = state.mapping.categoryColumn || 'CATEGORY';
      updatedFields.category = matchedRecord[categoryKey];
      updatedFields.details = {
        name: matchedRecord[nameKey],
        carat: matchedRecord[state.mapping.caratColumn || 'CARAT'],
        metalType: matchedRecord[state.mapping.metalTypeColumn || 'METAL TYPE']
      };
    }

    onUpdateItem(index, updatedFields);
    setEditingIdIndex(null);
  };

  const triggerImageReplacement = (index: number) => {
    setReplacingIndex(index);
    fileInputRef.current?.click();
  };

  const handleFileReplacement = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0 && replacingIndex !== null) {
      onReplaceImage(replacingIndex, e.target.files[0]);
      setReplacingIndex(null);
    }
  };

  return (
    <div className="space-y-8 animate-fade-in">
      
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="text-3xl font-display font-semibold text-[#2C2C2C]">Processing Table</h2>
          <p className="text-gray-500 text-sm mt-1">
            Re-align mismatched QR codes, trigger selective background isolations, or replace imagery in your active set.
          </p>
        </div>
      </div>

      {/* SEARCH AND FILTERS BAR */}
      <div className="bg-white border border-[#E5E5E5] rounded-2xl p-4.5 flex flex-col md:flex-row gap-4 justify-between items-center shadow-sm">
        
        {/* Search input field */}
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input 
            type="text"
            placeholder="Search Product ID, filename..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full text-xs rounded-xl border-[#E5E5E5] pl-10 pr-4 py-2.5 bg-white text-gray-850 shadow-sm focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37]"
          />
        </div>

        {/* Filters checklist selectors */}
        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <span className="text-xs text-gray-400 font-bold uppercase tracking-wider flex items-center gap-1.5 mr-2">
            <Filter className="w-3.5 h-3.5 text-[#D4AF37]" /> Filtering by:
          </span>
          
          {(['All', 'Matched', 'Unmatched', 'Failed'] as const).map((filter) => {
            const count = state.processedItems.filter((item) => {
              if (filter === 'All') return true;
              if (filter === 'Matched') return item.matchStatus === 'Matched';
              if (filter === 'Unmatched') return item.matchStatus === 'Unmatched';
              if (filter === 'Failed') return item.bgStatus === 'Failed' || item.qrStatus === 'Format Error';
              return true;
            }).length;

            return (
              <button
                key={filter}
                onClick={() => setStatusFilter(filter)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-all ${
                  statusFilter === filter 
                    ? 'bg-[#2C2C2C] text-[#D4AF37] shadow-sm' 
                    : 'bg-white border border-[#E5E5E5] text-[#2C2C2C] hover:bg-gray-55/40'
                }`}
              >
                {filter} <span className="opacity-60 text-[10px] ml-1">({count})</span>
              </button>
            );
          })}
        </div>

      </div>

      {/* PRIMARY PROCESSING DATA TABLE */}
      <div className="bg-white border border-[#E5E5E5] rounded-2xl overflow-hidden shadow-sm">
        
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-[#2C2C2C] text-gray-350">
              <tr>
                <th className="py-4 px-6 text-[10px] uppercase tracking-widest font-semibold">Image Preview</th>
                <th className="py-4 px-6 text-[10px] uppercase tracking-widest font-semibold">Product ID</th>
                <th className="py-4 px-6 text-[10px] uppercase tracking-widest font-semibold text-center">Processing Status</th>
                <th className="py-4 px-6 text-[10px] uppercase tracking-widest font-semibold text-center">CSV Match Status</th>
                <th className="py-4 px-6 text-[10px] uppercase tracking-widest font-semibold text-center">Export Status</th>
                <th className="py-4 px-6 text-[10px] uppercase tracking-widest font-semibold text-center">Generated File Name</th>
                <th className="py-4 px-6 text-[10px] uppercase tracking-widest font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F5F5F5] bg-white">
              {filteredItems.map((item, index) => {
                const actualIndex = state.processedItems.findIndex(i => i.imageName === item.imageName);
                const isEditingId = editingIdIndex === actualIndex;

                let processingStatusLabel = 'Standby';
                if (item.currentStage === 'bg') processingStatusLabel = 'Background Cleanup';
                else if (item.currentStage === 'white_bg') processingStatusLabel = 'White Backdrop';
                else if (item.currentStage === 'webp') processingStatusLabel = 'WebP Compressing';
                else if (item.currentStage === 'match') processingStatusLabel = 'CSV Ledger Link';
                else if (item.currentStage === 'ready') processingStatusLabel = 'Processed & Packaged';

                return (
                  <tr key={item.imageName} className="hover:bg-gray-55/30 transition-all">
                    
                    {/* Thumbnail slot */}
                    <td className="py-4.5 px-6">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-lg bg-white border border-[#E5E5E5] overflow-hidden flex items-center justify-center relative shadow-inner">
                          {/* Translucent checker board layer */}
                          <div className="absolute inset-0 select-none opacity-20 pointer-events-none" style={{ backgroundImage: `conic-gradient(#cbd5e1 25%, #ffffff 0 50%, #cbd5e1 0 75%, #ffffff 0)`, backgroundSize: '12px 12px' }}></div>
                          
                          <img 
                            crossOrigin="anonymous"
                            src={item.processedImageUrl || item.originalImageUrl || undefined} 
                            className="max-w-[85%] max-h-[85%] object-contain relative z-10 p-1" 
                            referrerPolicy="no-referrer"
                            alt={item.id} 
                          />
                        </div>
                        
                        <div>
                          <p className="text-xs font-bold text-[#2C2C2C] leading-none truncate max-w-[120px]">{item.imageName.split('_remote')[0].split('_raw')[0]}</p>
                          <p className="text-[9px] text-gray-400 mt-1 font-semibold">Macro Lens HDR</p>
                        </div>
                      </div>
                    </td>

                    {/* Alphanumeric ID selector (Enables inline corrections for mismatched ones) */}
                    <td className="py-4.5 px-6">
                      {isEditingId ? (
                        <div className="flex items-center gap-1.5 animate-pulse">
                          <input 
                            type="text"
                            value={editingIdValue}
                            onChange={(e) => setEditingIdValue(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleSaveEditedId(actualIndex)}
                            className="text-xs w-28 border border-[#E5E5E5] rounded px-2 py-1 focus:border-[#D4AF37] uppercase font-mono font-semibold"
                            autoFocus
                          />
                          <button 
                            onClick={() => handleSaveEditedId(actualIndex)}
                            className="p-1 bg-[#D4AF37] hover:bg-[#FFE088] text-[#2C2C2C] rounded cursor-pointer"
                          >
                            <Check className="w-3 h-3" />
                          </button>
                          <button 
                            onClick={() => setEditingIdIndex(null)}
                            className="p-1 bg-gray-100 hover:bg-gray-200 text-gray-600 rounded cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 group">
                          <span className="font-mono text-xs font-semibold text-[#2C2C2C] bg-[#FAFAFA] hover:bg-gray-100 duration-200 px-2.5 py-1 rounded border border-[#E5E5E5]">
                            {item.id || 'N/A'}
                          </span>
                          <button 
                            onClick={() => handleStartEditingId(actualIndex, item.id)}
                            className="text-gray-400 hover:text-[#D4AF37] opacity-0 group-hover:opacity-100 transition-all cursor-pointer p-0.5"
                            title="Edit ID"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </td>

                    {/* Processing Status badge */}
                    <td className="py-4.5 px-6 text-center">
                      <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[9px] font-bold uppercase tracking-wider border ${
                        item.currentStage === 'ready'
                          ? 'bg-emerald-50 text-emerald-805 border-emerald-100'
                          : 'bg-amber-50 text-amber-705 border-amber-100'
                      }`}>
                        {processingStatusLabel}
                      </span>
                    </td>

                    {/* Match Status badge */}
                    <td className="py-4.5 px-6 text-center">
                      {item.matchStatus === 'Matched' ? (
                        <span className="inline-flex items-center gap-1 bg-teal-50 text-teal-700 px-2.5 py-1 rounded-md text-[9px] font-semibold uppercase tracking-wider border border-teal-100">
                          Matched
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 bg-amber-55/60 text-amber-800 px-2.5 py-1 rounded-md text-[9px] font-semibold uppercase tracking-wider border border-amber-100 animate-pulse">
                          Unmatched
                        </span>
                      )}
                    </td>

                    {/* Export status badge */}
                    <td className="py-4.5 px-6 text-center">
                      {item.exportStatus === 'Ready' ? (
                        <span className="inline-flex items-center gap-1 bg-amber-50 text-amber-700 border border-amber-150 px-2.5 py-1 rounded-md text-[9px] font-semibold uppercase tracking-wider">
                          Ready
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 bg-[#FAFAFA] text-gray-405 border border-[#E5E5E5] px-2.5 py-1 rounded-md text-[9px] font-semibold uppercase tracking-wider font-semibold">
                          Blocked
                        </span>
                      )}
                    </td>

                    {/* Generated File Name column display */}
                    <td className="py-4.5 px-6 text-center font-mono font-bold text-[10px] text-gray-650">
                      {item.imageName}
                    </td>

                    {/* Action drop buttons */}
                    <td className="py-4.5 px-6 text-right">
                      <div className="flex gap-1.5 justify-end">
                        <button 
                          onClick={() => setSelectedItemForCompare({ item, index: actualIndex })}
                          className="bg-white outline-none border border-[#E5E5E5] hover:border-[#D4AF37] text-gray-600 hover:text-[#2C2C2C] p-2 rounded-xl transition-all cursor-pointer shadow-sm"
                          title="Interactive Studio Comparator"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={() => onRetryItem(actualIndex)}
                          className="bg-white border border-[#E5E5E5] hover:border-[#D4AF37] hover:text-[#D4AF37] text-gray-500 p-2 rounded-xl transition-all cursor-pointer shadow-sm hover:rotate-180 duration-500"
                          title="Retry pipeline"
                        >
                          <RotateCw className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={() => triggerImageReplacement(actualIndex)}
                          className="bg-white border border-[#E5E5E5] hover:border-[#D4AF37] text-gray-500 p-2 rounded-xl transition-all cursor-pointer shadow-sm"
                          title="Replace photo source file"
                        >
                          <Upload className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={() => onRemoveItem(actualIndex)}
                          className="bg-white border border-[#E5E5E5] hover:border-red-500 hover:bg-rose-50 hover:text-red-600 text-gray-400 p-2 rounded-xl transition-all cursor-pointer shadow-sm ml-1"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>

                  </tr>
                );
              })}

              {filteredItems.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-16 text-center">
                    <p className="text-gray-405 text-sm font-medium">No items matching current filters or keyword.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

      </div>

      {state.processedItems.filter(i => i.currentStage === 'ready' && i.matchStatus === 'Unmatched').length > 0 && (
        <div className="bg-white border border-[#E5E5E5] rounded-2xl p-5 flex flex-col md:flex-row gap-4 justify-between items-center animate-fade-in shadow-sm">
          <div className="flex gap-3 leading-relaxed">
            <AlertTriangle className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5 animate-bounce" />
            <div>
              <p className="font-semibold text-sm text-[#2C2C2C] leading-none">Unmapped master ledger rows detected</p>
              <p className="text-xs text-gray-500 mt-1.5 leading-relaxed">
                Some QR scans did not correspond with identifiers in your CSV. Click the <span className="font-semibold inline-block bg-gray-50 border border-[#E5E5E5] px-1.5 py-0.5 rounded text-[10px] text-[#2C2C2C] mr-1">Edit ID icon ✎</span> to manually wire the ERP primary keys.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Hidden file input for replacement */}
      <input 
        type="file"
        ref={fileInputRef}
        onChange={handleFileReplacement}
        accept="image/*"
        className="hidden"
      />

      {/* BEFORE / AFTER STUDIO COMPARATOR DIALOG MODAL LAYOUT */}
      {selectedItemForCompare && (
        <div className="fixed inset-0 bg-[#2C2C2C]/80 backdrop-blur-xs flex items-center justify-center p-6 z-50 animate-fade-in-quick">
          <div className="bg-white rounded-3xl w-full max-w-4xl max-h-[85vh] overflow-hidden shadow-2xl flex flex-col border border-[#E5E5E5]">
            
            {/* Modal Header */}
            <div className="px-6 py-5 border-b border-[#F5F5F5] flex justify-between items-center bg-[#FAFAFA]">
              <div>
                <h3 className="font-serif text-[#2C2C2C] text-lg">Studio Mask Comparator</h3>
                <p className="text-xs text-gray-400 mt-1 italic font-mono uppercase">{selectedItemForCompare.item.imageName}</p>
              </div>
              <button 
                onClick={() => setSelectedItemForCompare(null)}
                className="p-2 hover:bg-gray-100 rounded-full transition-colors cursor-pointer text-gray-400 hover:text-gray-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Main side-by-side comparative viewport */}
            <div className="p-8 flex-1 grid grid-cols-1 md:grid-cols-2 gap-8 bg-[#FAFAFA] overflow-y-auto">
              
              {/* Left Side: Original workbench with photo */}
              <div className="space-y-3">
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest pl-1 leading-none">Original Camera Capture</p>
                <div className="aspect-square border border-[#E5E5E5] bg-white rounded-2xl overflow-hidden flex items-center justify-center relative shadow-sm">
                  <img 
                    crossOrigin="anonymous"
                    src={selectedItemForCompare.item.originalImageUrl || undefined} 
                    className="max-w-[85%] max-h-[85%] object-contain" 
                    referrerPolicy="no-referrer"
                    alt="Original Photo" 
                  />
                  <span className="absolute top-3 left-3 px-2.5 py-1 text-[9px] font-bold bg-[#2C2C2C] text-white rounded-md uppercase tracking-wider shadow-sm select-none">
                    Raw Frame
                  </span>
                </div>
              </div>

              {/* Right Side: Alpha isolated transparent stock items with studio checkerboard */}
              <div className="space-y-3">
                <p className="text-[10px] font-bold text-[#D4AF37] uppercase tracking-widest pl-1 leading-none">Isolated Alpha Mask Output</p>
                <div className="aspect-square border border-[#E5E5E5] bg-white rounded-2xl overflow-hidden flex items-center justify-center relative shadow-sm">
                  {/* Checkerboard backing */}
                  <div className="absolute inset-0 select-none opacity-30 pointer-events-none" style={{ backgroundImage: `conic-gradient(#cbd5e1 25%, #ffffff 0 50%, #cbd5e1 0 75%, #ffffff 0)`, backgroundSize: '24px 24px' }}></div>
                  
                  <img 
                    crossOrigin="anonymous"
                    src={selectedItemForCompare.item.processedImageUrl || selectedItemForCompare.item.originalImageUrl || undefined} 
                    className="max-w-[85%] max-h-[85%] object-contain relative z-10" 
                    referrerPolicy="no-referrer"
                    alt="Processed Transparent" 
                  />
                  <span className="absolute top-3 left-3 px-2.5 py-1 text-[9px] font-semibold bg-[#D4AF37] text-[#2C2C2C] rounded-md uppercase tracking-wider shadow-sm select-none">
                    Studio isolated
                  </span>
                </div>
              </div>

            </div>

            {/* Footer with detail summaries and metadata alignments */}
            <div className="px-6 py-4 border-t border-[#F5F5F5] bg-[#FAFAFA] flex flex-wrap gap-4 justify-between items-center">
              <div className="flex items-center gap-3">
                <div className="w-2.5 h-2.5 bg-emerald-500 rounded-full animate-ping"></div>
                <span className="text-xs font-semibold text-gray-700">Digital edge extraction successful at 800px × 800px</span>
              </div>

              <div className="flex gap-2">
                <button 
                  onClick={() => {
                    onRetryItem(selectedItemForCompare.index);
                    setSelectedItemForCompare(null);
                  }}
                  className="px-4 py-2 bg-white border border-[#E5E5E5] text-[#2C2C2C] rounded-xl text-xs font-semibold hover:bg-gray-100 transition-colors cursor-pointer"
                >
                  Force Reprocess
                </button>
                <button 
                  onClick={() => setSelectedItemForCompare(null)}
                  className="px-5 py-2 bg-[#D4AF37] hover:bg-[#FFE088] text-[#2C2C2C] rounded-xl text-xs font-semibold transition-colors cursor-pointer"
                >
                  Close Viewer
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

    </div>
  );
};
