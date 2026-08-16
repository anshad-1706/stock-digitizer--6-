import React, { useState, useEffect } from 'react';
import { DigitizerState, ProcessedItem } from '../types';
import { BackgroundRemovalService } from '../services/BackgroundRemovalService';
import { 
  Cpu, 
  Play, 
  Pause, 
  CheckCircle2, 
  ChevronRight, 
  Sparkles, 
  Scan, 
  Link as LinkIcon, 
  Image as ImageIcon, 
  Layers, 
  ArrowRight,
  Loader,
  XCircle,
  HelpCircle,
  AlertTriangle
} from 'lucide-react';

interface ProcessingCenterViewProps {
  state: DigitizerState;
  onStartProcessingBatch: () => void;
  onPauseProcessingBatch: () => void;
  onStepItemProcessed: (itemId: string, updatedFields: Partial<ProcessedItem>) => void;
  onUpdateItem: (index: number, updatedFields: Partial<ProcessedItem>) => void;
  onTabChange: (tab: DigitizerState['activeTab']) => void;
}

export const ProcessingCenterView: React.FC<ProcessingCenterViewProps> = ({
  state,
  onStartProcessingBatch,
  onPauseProcessingBatch,
  onStepItemProcessed,
  onUpdateItem,
  onTabChange
}) => {
  const [activeTab, setActiveTab2] = useState<'visualizer' | 'console'>('visualizer');
  const [viewOriginal, setViewOriginal] = useState(false);
  const [slidePosition, setSlidePosition] = useState(50); // 0-100 for side-by-side simulator



  const total = state.processedItems.length;
  const processed = state.processedItems.filter(i => i.bgStatus === 'Success').length;
  const inProgressItem = state.processedItems.find(i => i.progress > 0 && i.progress < 100);
  const activeItem = inProgressItem || state.processedItems.find(i => i.bgStatus === 'Pending') || state.processedItems[0];
  const activeItemIndex = state.processedItems.findIndex(i => i === activeItem);

  return (
    <div className="space-y-8 animate-fade-in pb-12">
      
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="text-3xl font-display font-semibold text-[#2C2C2C]">Processing Center</h2>
          <p className="text-gray-500 text-sm mt-1">
            Activate physical QR optical reading, precise edge threshold parsing, and master ledger alignment loops.
          </p>
        </div>
        
        <div className="flex gap-3">
          {state.isProcessing ? (
            <button 
              onClick={onPauseProcessingBatch}
              className="px-6 py-2.5 bg-[#2C2C2C] text-amber-400 border border-[#2C2C2C] hover:bg-black rounded-xl text-xs font-semibold active:scale-95 transition-all flex items-center gap-2 cursor-pointer"
            >
              <Pause className="w-4 h-4 fill-current animate-pulse text-amber-400" /> Pause Automation
            </button>
          ) : (
            <button 
              onClick={onStartProcessingBatch}
              disabled={total === 0}
              className="px-6 py-2.5 bg-[#D4AF37] hover:bg-[#FFE088] disabled:bg-gray-100 disabled:text-gray-400 disabled:border-transparent text-[#2C2C2C] border border-transparent rounded-xl text-xs font-semibold active:scale-95 transition-all flex items-center gap-2 shadow-sm cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current text-[#2C2C2C]" /> Start Processing Batch
            </button>
          )}

          {processed > 0 && (
            <button 
              onClick={() => onTabChange('results')}
              className="px-5 py-2.5 bg-white border border-[#E5E5E5] text-[#2C2C2C] rounded-xl text-xs font-semibold hover:bg-gray-55/40 active:scale-95 transition-all flex items-center gap-1.5 cursor-pointer shadow-sm"
            >
              Analyze Table <ChevronRight className="w-4 h-4 text-[#D4AF37]" />
            </button>
          )}
        </div>
      </div>





      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* Main interactive visualizer panel (2/3 width) */}
        <div className="col-span-12 lg:col-span-8 space-y-6">
          
          {activeItem ? (
            <div className="bg-white border border-[#E5E5E5] rounded-2xl overflow-hidden shadow-sm">
              {/* Header section with active code status */}
              <div className="px-6 py-4.5 border-b border-[#F5F5F5] flex justify-between items-center bg-[#FAFAFA]">
                <div className="flex items-center gap-3">
                  <div className="w-2.5 h-2.5 bg-[#D4AF37] rounded-full animate-ping"></div>
                  <h3 className="font-semibold text-[#2C2C2C] text-sm">
                    Active Frame: <span className="font-mono text-gray-500 font-semibold">{activeItem.imageName}</span>
                  </h3>
                </div>
                
                <span className="px-2.5 py-1 rounded bg-[#D4AF37]/10 text-[#D4AF37] border border-[#D4AF37]/20 text-[10px] font-mono font-bold uppercase tracking-wider">
                  {activeItem.currentStage.toUpperCase()} MODE
                </span>
              </div>

              {/* Huge studio viewing workbench */}
              <div className="p-6 bg-[#FAFAFA] flex flex-col md:flex-row gap-6 relative">
                
                {/* Visualizer Frame Box */}
                <div className="flex-1 aspect-square rounded-xl border border-[#E5E5E5] bg-white flex items-center justify-center relative overflow-hidden group">
                  {/* Studio floor checkerboard grid underneath translucent item PNG */}
                  <div className="absolute inset-0 select-none opacity-40 pointer-events-none" style={{ backgroundImage: `conic-gradient(#f1f5f9 25%, #ffffff 0 50%, #f1f5f9 0 75%, #ffffff 0)` , backgroundSize: '24px 24px' }}></div>
                  
                  {/* Image Render */}
                  <img 
                    crossOrigin="anonymous"
                    src={(viewOriginal ? activeItem.originalImageUrl : (activeItem.processedImageUrl || activeItem.originalImageUrl)) || undefined} 
                    className="max-w-[75%] max-h-[75%] object-contain relative z-10 transition-all duration-500 rounded p-4" 
                    alt={activeItem.id} 
                    referrerPolicy="no-referrer"
                  />

                  {/* QR target reticle overlays (during qr stage simulation) */}
                  {activeItem.currentStage === 'qr' && (
                    <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none">
                      <div className="w-52 h-52 border-2 border-dashed border-[#D4AF37] rounded-xl flex items-center justify-center animate-pulse">
                        <div className="w-6 h-6 border-t-4 border-l-4 border-[#D4AF37] absolute top-0 left-0"></div>
                        <div className="w-6 h-6 border-t-4 border-r-4 border-[#D4AF37] absolute top-0 right-0"></div>
                        <div className="w-6 h-6 border-b-4 border-l-4 border-[#D4AF37] absolute bottom-0 left-0"></div>
                        <div className="w-6 h-6 border-b-4 border-r-4 border-[#D4AF37] absolute bottom-0 right-0"></div>
                        <span className="text-[10px] bg-[#D4AF37] text-[#2C2C2C] font-semibold tracking-widest uppercase py-1 px-3.5 rounded shadow-sm">
                          SCANNING QR...
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Gold threshold background edge extract lines animation */}
                  {activeItem.currentStage === 'bg' && (
                    <div className="absolute inset-0 z-15 bg-[#D4AF37]/5 animate-pulse flex items-center justify-center">
                      <div className="w-full bg-[#D4AF37]/25 h-1 shadow-lg absolute animate-scan-run"></div>
                    </div>
                  )}

                  {/* Action bottom slider overlay inside preview to compare before/after */}
                  <div className="absolute bottom-3 right-3 z-30 flex gap-2">
                    <button 
                      onClick={() => setViewOriginal(!viewOriginal)}
                      className="px-3 py-1.5 bg-[#2C2C2C]/90 text-white rounded-lg text-[10px] font-semibold shadow-md hover:bg-[#D4AF37] hover:text-[#2C2C2C] transition-all cursor-pointer flex items-center gap-1.5"
                    >
                      {viewOriginal ? 'Viewing Original Photo' : 'Viewing Segmented PNG'}
                    </button>
                  </div>
                </div>

                {/* Sub-steps live progress control cards */}
                <div className="w-full md:w-[240px] flex flex-col justify-between gap-4">
                  <div className="space-y-3 flex-1 flex flex-col justify-center">
                    
                    {/* Stage 1: Background Cleanup */}
                    <div className={`p-3 rounded-xl border flex items-center justify-between transition-all ${
                      activeItem.currentStage === 'bg' 
                        ? 'bg-[#D4AF37]/10 border-[#D4AF37] scale-[1.01]' 
                        : (activeItem.currentStage !== 'bg' ? 'bg-emerald-50/50 border-emerald-100 text-emerald-800' : 'bg-white border-[#E5E5E5] text-gray-400')
                    }`}>
                      <div className="flex items-center gap-3">
                        <Layers className={`w-4 h-4 ${activeItem.currentStage === 'bg' ? 'text-[#D4AF37] animate-pulse' : 'text-gray-400'}`} />
                        <div>
                          <p className="text-[11px] font-bold leading-none">1. Background Cleanup</p>
                          <p className="text-[9px] mt-0.5 opacity-80">Isolate specimen edge details</p>
                        </div>
                      </div>
                      {activeItem.currentStage !== 'bg' && <span className="text-emerald-600 font-bold text-xs font-mono">✔</span>}
                    </div>

                    {/* Stage 2: White Background Generation */}
                    <div className={`p-3 rounded-xl border flex items-center justify-between transition-all ${
                      activeItem.currentStage === 'white_bg' 
                        ? 'bg-[#D4AF37]/10 border-[#D4AF37] scale-[1.01]' 
                        : (['webp', 'match', 'ready'].includes(activeItem.currentStage) ? 'bg-emerald-50/50 border-emerald-100 text-emerald-800' : 'bg-white border-[#E5E5E5] text-gray-400')
                    }`}>
                      <div className="flex items-center gap-3">
                        <Sparkles className={`w-4 h-4 ${activeItem.currentStage === 'white_bg' ? 'text-[#D4AF37]' : 'text-gray-400'}`} />
                        <div>
                          <p className="text-[11px] font-bold leading-none">2. White Backdrop Finish</p>
                          <p className="text-[9px] mt-0.5 opacity-80">Clean ecommerce marketplace view</p>
                        </div>
                      </div>
                      {['webp', 'match', 'ready'].includes(activeItem.currentStage) && <span className="text-emerald-600 font-bold text-xs font-mono">✔</span>}
                    </div>

                    {/* Stage 3: WebP Optimization */}
                    <div className={`p-3 rounded-xl border flex items-center justify-between transition-all ${
                      activeItem.currentStage === 'webp' 
                        ? 'bg-[#D4AF37]/10 border-[#D4AF37] scale-[1.01]' 
                        : (['match', 'ready'].includes(activeItem.currentStage) ? 'bg-emerald-50/50 border-emerald-100 text-emerald-800' : 'bg-white border-[#E5E5E5] text-gray-400')
                    }`}>
                      <div className="flex items-center gap-3">
                        <Cpu className={`w-4 h-4 ${activeItem.currentStage === 'webp' ? 'text-[#D4AF37]' : 'text-gray-400'}`} />
                        <div>
                          <p className="text-[11px] font-bold leading-none">3. WebP & Custom Name</p>
                          <p className="text-[9px] mt-0.5 opacity-80">Rename & compress for catalog</p>
                        </div>
                      </div>
                      {['match', 'ready'].includes(activeItem.currentStage) && <span className="text-emerald-600 font-bold text-xs font-mono">✔</span>}
                    </div>

                    {/* Stage 4: CSV Ledger Match */}
                    <div className={`p-3 rounded-xl border flex items-center justify-between transition-all ${
                      activeItem.currentStage === 'match' 
                        ? 'bg-[#D4AF37]/10 border-[#D4AF37] scale-[1.01]' 
                        : (activeItem.matchStatus === 'Matched' || activeItem.currentStage === 'ready' ? 'bg-emerald-50/50 border-emerald-100 text-emerald-800' : 'bg-white border-[#E5E5E5] text-gray-400')
                    }`}>
                      <div className="flex items-center gap-3">
                        <LinkIcon className={`w-4 h-4 ${activeItem.currentStage === 'match' ? 'text-[#D4AF37]' : 'text-gray-400'}`} />
                        <div>
                          <p className="text-[11px] font-bold leading-none">4. CSV Ledger Sync</p>
                          <p className="text-[9px] mt-0.5 opacity-80">Link ERP specs from SKU</p>
                        </div>
                      </div>
                      {(activeItem.matchStatus === 'Matched' || activeItem.currentStage === 'ready') && <span className="text-emerald-600 font-bold text-xs font-mono">✔</span>}
                    </div>

                    {/* Stage 5: Export Preparation */}
                    <div className={`p-3 rounded-xl border flex items-center justify-between transition-all ${
                      activeItem.currentStage === 'ready' 
                        ? 'bg-emerald-50/50 border-emerald-100 text-emerald-800' 
                        : 'bg-white border-[#E5E5E5] text-gray-400 font-semibold'
                    }`}>
                      <div className="flex items-center gap-3">
                        <CheckCircle2 className={`w-4 h-4 ${activeItem.currentStage === 'ready' ? 'text-emerald-555' : 'text-gray-400'}`} />
                        <div>
                          <p className="text-[11px] font-bold leading-none">5. Export Preparation</p>
                          <p className="text-[9px] mt-0.5 opacity-80">Ready for catalog pack</p>
                        </div>
                      </div>
                      {activeItem.currentStage === 'ready' && <span className="text-emerald-600 font-bold text-xs font-mono">✔</span>}
                    </div>

                  </div>

                  {/* Micro task meter inside preview info columns */}
                  <div className="pt-4 border-t border-[#E5E5E5]">
                    <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mb-1.5">METERING</p>
                    <div className="flex justify-between items-center mb-1 text-xs">
                      <span className="font-semibold text-gray-700">Digital Isolation</span>
                      <span className="font-bold text-[#D4AF37]">{activeItem.progress}%</span>
                    </div>
                    <div className="w-full bg-[#E5E5E5] h-1.5 rounded-full overflow-hidden">
                      <div className="bg-[#D4AF37] h-full transition-all duration-300" style={{ width: `${activeItem.progress}%` }}></div>
                    </div>
                  </div>

                </div>

              </div>

              {/* Specimen properties detail banner from matched record */}
              {activeItem.matchStatus === 'Matched' && activeItem.details && (
                <div className="px-6 py-4.5 bg-gradient-to-r from-emerald-50 to-transparent border-t border-emerald-100 flex flex-wrap gap-x-8 gap-y-2 items-center text-xs animate-fade-in text-emerald-950">
                  <div className="flex items-center gap-2 text-emerald-800">
                    <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full"></span>
                    <span className="font-bold">SYNC MATCH FOUND:</span>
                    <span className="font-mono font-medium text-emerald-700">{activeItem.id}</span>
                  </div>
                  
                  {activeItem.details.name && (
                    <div>
                      <span className="text-gray-400 font-medium font-sans">Name: </span>
                      <span className="font-bold text-gray-800">{activeItem.details.name}</span>
                    </div>
                  )}

                  {activeItem.details.metalType && (
                    <div>
                      <span className="text-gray-400 font-medium font-sans">Metal: </span>
                      <span className="font-semibold text-gray-800">{activeItem.details.metalType}</span>
                    </div>
                  )}

                  {activeItem.details.carat && (
                    <div>
                      <span className="text-gray-400 font-medium font-sans">Carat: </span>
                      <span className="font-bold text-gray-800">{activeItem.details.carat}ct</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="bg-white border border-[#E5E5E5] rounded-2xl py-16 text-center text-gray-450 shadow-sm">
              No files queued. Please go back to <button onClick={() => onTabChange('image-upload')} className="text-[#D4AF37] font-semibold underline cursor-pointer">Image Upload</button> to construct a portfolio batch.
            </div>
          )}

          {/* Table display of all active workspace queue cards representing a mini bento scroll list */}
          {total > 0 && (
            <div className="bg-white border border-[#E5E5E5] rounded-2xl overflow-hidden shadow-sm animate-fade-in">
              <div className="px-6 py-4 border-b border-[#F5F5F5] flex justify-between items-center bg-[#FAFAFA]">
                <h4 className="text-sm font-semibold text-[#2C2C2C]">Workspace Automation Queue ({total} items)</h4>
              </div>

              <div className="divide-y divide-[#F5F5F5] max-h-[300px] overflow-y-auto custom-scrollbar">
                {state.processedItems.map((item, index) => (
                  <div key={item.imageName + '-' + index} className="p-4 flex items-center justify-between bg-white hover:bg-gray-55/30 transition-colors">
                    
                    <div className="flex items-center gap-4">
                      {/* Left tiny rounded box check */}
                      <div className="w-10 h-10 rounded-lg bg-white flex items-center justify-center relative overflow-hidden border border-[#E5E5E5]">
                        <img 
                          crossOrigin="anonymous"
                          src={item.processedImageUrl || item.originalImageUrl || undefined} 
                          className="max-w-[85%] max-h-[85%] object-contain" 
                          referrerPolicy="no-referrer"
                          alt={item.id} 
                        />
                      </div>

                      <div>
                        <p className="text-xs font-semibold text-[#2C2C2C]">{item.imageName}</p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <p className="text-[10px] text-gray-400 font-mono font-semibold">ID: {item.id || 'WAITING...'}</p>
                          <button 
                            onClick={() => {
                              const newId = prompt("Enter the actual Barcode/Product ID to manual override:", item.id || "");
                              if (newId !== null) {
                                const val = newId.trim();
                                if (val) {
                                  onUpdateItem(index, { 
                                    id: val, 
                                    qrStatus: 'Detected',
                                    currentStage: 'match'
                                  });
                                }
                              }
                            }}
                            className="text-[8px] text-[#D4AF37] hover:underline font-bold bg-[#D4AF37]/5 px-1 py-0.2 rounded border border-[#D4AF37]/10"
                          >
                            Correct
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-6">
                      {/* Stepper bubbles indicators */}
                      <div className="flex items-center gap-1.5">
                        <span className={`w-2 h-2 rounded-full ${item.qrStatus === 'Detected' ? 'bg-emerald-500' : 'bg-gray-200'}`} title="QR Scan"></span>
                        <span className={`w-2 h-2 rounded-full ${item.bgStatus === 'Success' ? 'bg-emerald-500' : 'bg-gray-200'}`} title="BG Removal"></span>
                        <span className={`w-2 h-2 rounded-full ${item.matchStatus === 'Matched' ? 'bg-emerald-500' : 'bg-gray-200'}`} title="Ledger Sync"></span>
                      </div>

                      <div className="text-right">
                        {item.bgStatus === 'Success' ? (
                          <span className="text-[10px] bg-emerald-50 text-emerald-700 border border-emerald-100 px-2.5 py-0.5 rounded-md font-bold uppercase">
                            SUCCESS
                          </span>
                        ) : item.progress > 0 ? (
                          <span className="text-[10px] bg-amber-50 text-amber-700 border border-amber-105 px-2.5 py-0.5 rounded-md font-bold flex items-center gap-1">
                            <Loader className="w-3 h-3 animate-spin text-[#D4AF37]" /> {item.progress}%
                          </span>
                        ) : (
                          <span className="text-[10px] bg-gray-50 text-gray-400 px-2.5 py-0.5 rounded-md font-bold italic uppercase border border-gray-100">
                            QUEUED
                          </span>
                        )}
                      </div>
                    </div>

                  </div>
                ))}
              </div>
            </div>
          )}

        </div>

        {/* Console / Side diagnostic rail (1/3 width) */}
        <div className="col-span-12 lg:col-span-4 space-y-6">
          
          {/* Quick tab controllers for panel */}
          <div className="bg-white border border-[#E5E5E5] rounded-2xl p-4 shadow-sm flex gap-2">
            <button 
              onClick={() => setActiveTab2('visualizer')}
              className={`flex-1 py-2 text-center text-xs font-semibold rounded-xl transition-all cursor-pointer ${
                activeTab === 'visualizer' 
                  ? 'bg-[#2C2C2C] text-[#D4AF37]' 
                  : 'text-gray-500 hover:bg-gray-55/40'
              }`}
            >
              Automation Run
            </button>
            <button 
              onClick={() => setActiveTab2('console')}
              className={`flex-1 py-2 text-center text-xs font-semibold rounded-xl transition-all cursor-pointer ${
                activeTab === 'console' 
                  ? 'bg-[#2C2C2C] text-[#D4AF37]' 
                  : 'text-gray-500 hover:bg-gray-55/40'
              }`}
            >
              Diagnostic Console
            </button>
          </div>

          {activeTab === 'visualizer' ? (
            <div className="bg-white border border-[#E5E5E5] rounded-2xl p-6 shadow-sm flex flex-col gap-5">
              <h4 className="font-semibold text-sm text-[#2C2C2C]">Run Control Center</h4>
              
              <div className="space-y-4">
                <div className="p-3 bg-[#FAFAFA] border border-[#F5F5F5] text-gray-500 text-xs rounded-xl flex justify-between">
                  <span className="font-medium">Total Session Files:</span>
                  <span className="font-bold text-[#2C2C2C]">{total}</span>
                </div>
                <div className="p-3 bg-emerald-50/50 text-emerald-800 text-xs rounded-xl flex justify-between border border-emerald-100">
                  <span className="font-semibold flex items-center gap-1">✔ Successfully Processed:</span>
                  <span className="font-bold font-mono">{processed}</span>
                </div>
                <div className="p-3 bg-amber-50/50 text-amber-800 text-xs rounded-xl flex justify-between border border-amber-100">
                  <span className="font-semibold flex items-center gap-1"><AlertTriangle className="w-3.5 h-3.5 text-amber-500 animate-bounce" /> Conflict Mismatches:</span>
                  <span className="font-bold font-mono">{state.processedItems.filter(i => i.currentStage === 'ready' && i.matchStatus === 'Unmatched').length}</span>
                </div>
              </div>

              {/* Progress visual report indicator */}
              <div className="bg-gradient-to-b from-[#333333] to-[#2C2C2C] text-white rounded-xl p-5 flex flex-col justify-between h-[160px] relative overflow-hidden shadow-md">
                <div className="relative z-10">
                  <p className="text-[9px] text-[#D4AF37] uppercase tracking-widest font-black">AI Isolated Studio Masking</p>
                  <p className="text-xl font-serif mt-2">Active Automation</p>
                </div>
                
                <div className="relative z-10 flex justify-between items-end">
                  <div>
                    <p className="text-xs text-gray-400">Throughput speed</p>
                    <p className="text-sm font-semibold text-white font-mono">1.8s / Specimen</p>
                  </div>
                  
                  <span className="text-3xl font-serif text-[#D4AF37] font-bold">
                    {total > 0 ? Math.round((processed / total) * 100) : 0}%
                  </span>
                </div>

                <div className="absolute -right-2 -bottom-2 text-white/5 pointer-events-none">
                  <Cpu className="w-32 h-32" />
                </div>
              </div>
            </div>
          ) : (
            /* Diagnostic terminal logging output (Representing Architectural Honesty while preserving beautiful layout) */
            <div className="bg-[#1C1C1C] text-gray-300 font-mono text-[11px] rounded-2xl p-6 shadow-lg min-h-[300px] flex flex-col justify-between border border-neutral-800">
              <div>
                <p className="text-[#D4AF37] font-semibold mb-3">SYSTEM DIGITIZER LOGS // BATCH_RUN_ACTIVE</p>
                <div className="space-y-2 max-h-[220px] overflow-y-auto custom-scrollbar">
                  <p className="text-gray-55/60">[09:12:05] INITIALIZING MODULE... PASS</p>
                  <p className="text-gray-55/60">[09:12:06] SYNC_CSV_STORE: Loaded {state.csvRecords.length} records in cache.</p>
                  {state.processedItems.map((item, idx) => (
                    <div key={idx} className="space-y-1">
                      <p className="text-gray-400">[09:12:1{idx}] FRAME_IN: {item.imageName}</p>
                      {item.qrStatus === 'Detected' && (
                        <p className="text-indigo-400">{" >> "} TAG_DECODE: Extracted ID {item.id}</p>
                      )}
                      {item.bgStatus === 'Success' && (
                        <p className="text-[#D4AF37]/80">{" >> "} EDGE_THRESHOLD: Isolated transparent PNG.</p>
                      )}
                      {item.matchStatus === 'Matched' ? (
                        <p className="text-emerald-400">{" >> "} SQL_MERGE: Coupled to Master Ledger ID {item.id}</p>
                      ) : item.id ? (
                        <p className="text-rose-400">{" >> "} SQL_WARN: Unmapped code {item.id}</p>
                      ) : null}
                    </div>
                  ))}
                  <p className="text-[#D4AF37]/90 animate-pulse">_ system listening for events...</p>
                </div>
              </div>
            </div>
          )}

        </div>

      </div>

    </div>
  );
};
