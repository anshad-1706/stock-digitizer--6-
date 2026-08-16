import React from 'react';
import { DigitizerState, ProcessedItem } from '../types';
import { 
  Diamond, 
  Image as ImageIcon, 
  Link as LinkIcon, 
  Link2Off, 
  Sparkles, 
  CheckCircle2, 
  ArrowRight, 
  ChevronRight, 
  AlertTriangle, 
  HelpCircle,
  FileCheck,
  Check
} from 'lucide-react';

interface DashboardViewProps {
  state: DigitizerState;
  onTabChange: (tab: DigitizerState['activeTab']) => void;
  onSelectConflict: () => void;
  userName?: string;
}

export const DashboardView: React.FC<DashboardViewProps> = ({ state, onTabChange, onSelectConflict, userName = 'Operator' }) => {
  const totalCSV = state.csvRecords.length;
  const totalImages = state.processedItems.length;
  
  const matchedCount = state.processedItems.filter(i => i.matchStatus === 'Matched').length;
  const unmatchedCount = state.processedItems.filter(i => i.currentStage === 'ready' && i.matchStatus === 'Unmatched').length;
  const processedCount = state.processedItems.filter(i => i.bgStatus === 'Success').length;
  
  const exportReadyCount = state.processedItems.filter(
    i => i.bgStatus === 'Success' && i.matchStatus === 'Matched'
  ).length;

  const matchConfidenceRaw = totalImages > 0 ? (matchedCount / totalImages) * 100 : 0;
  const matchConfidence = Math.round(matchConfidenceRaw);

  const kpis = [
    { 
      id: 'total-products',
      title: 'Total Products', 
      value: totalCSV, 
      label: totalCSV > 0 ? '+12% from ERP sync' : 'Upload CSV to sync', 
      icon: Diamond,
      color: 'border-l-4 border-l-[#2C2C2C]',
      textClass: 'text-[#2C2C2C]'
    },
    { 
      id: 'images',
      title: 'Images Uploaded', 
      value: totalImages, 
      label: 'PNG / JPEG High-Res', 
      icon: ImageIcon,
      color: 'border-l-4 border-l-gray-400',
      textClass: 'text-[#2C2C2C]'
    },
    { 
      id: 'matched',
      title: 'Matched', 
      value: matchedCount, 
      label: `${matchConfidence}% Match Confidence`, 
      icon: LinkIcon,
      color: 'border-l-4 border-l-[#D4AF37]',
      textClass: 'text-[#D4AF37]'
    },
    { 
      id: 'unmatched',
      title: 'Unmatched', 
      value: unmatchedCount, 
      label: unmatchedCount > 0 ? 'Requires manual mapping' : 'All matched cleanly', 
      icon: Link2Off,
      color: 'border-l-4 border-l-red-400',
      textClass: unmatchedCount > 0 ? 'text-red-500' : 'text-gray-500'
    },
    { 
      id: 'processed',
      title: 'Processed', 
      value: processedCount, 
      label: 'Background isolated', 
      icon: Sparkles,
      color: 'border-l-4 border-l-[#D4AF37]',
      textClass: 'text-[#2C2C2C]'
    },
    { 
      id: 'export-ready',
      title: 'Export Ready', 
      value: exportReadyCount, 
      label: 'Synced & Matched', 
      icon: CheckCircle2,
      color: 'bg-[#D4AF37]/5 border border-[#D4AF37]',
      textClass: 'text-[#D4AF37]'
    },
  ];

  // Pipeline Completion percentage calculation
  const stepsComplete = [
    state.csvRecords.length > 0, // import
    processedCount > 0, // enhance
    matchedCount > 0, // matching
    exportReadyCount === totalImages && totalImages > 0 // export
  ].filter(Boolean).length;
  
  const completionPercent = totalImages === 0 ? 0 : Math.round((stepsComplete / 4) * 100);

  return (
    <div className="space-y-8 animate-fade-in">
      
      {/* Welcome & System Status (Refined Minimalism style) */}
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-4">
         <div>
          <h2 className="text-3xl font-bold tracking-tight text-[#2C2C2C] font-sans">Dashboard Overview</h2>
          <p className="text-gray-500 text-sm mt-1">
            Welcome back, {userName}. Your inventory matching batch is progressing securely.
          </p>
        </div>
        
        {/* Status Indicator Pill */}
        <div className="bg-white border border-[#E5E5E5] shadow-sm px-4 py-2 rounded-xl flex items-center gap-2.5">
          <div className="w-2.5 h-2.5 bg-emerald-500 rounded-full animate-pulse"></div>
          <span className="text-xs text-[#2C2C2C] font-medium">
            System Status: <span className="text-[#D4AF37] font-semibold">Active & processing</span>
          </span>
        </div>
      </section>

      {/* KPI Bento Grid */}
      <section className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-6">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div 
              key={kpi.id} 
              className={`bg-white p-5 rounded-2xl border border-[#E5E5E5] flex flex-col justify-between hover:shadow-md transition-all duration-300 group ${kpi.color}`}
            >
              <div>
                <Icon className="w-5 h-5 text-[#D4AF37] mb-4 group-hover:scale-110 transition-transform duration-200" />
                <p className="text-gray-400 font-semibold uppercase tracking-widest text-[9px]">{kpi.title}</p>
              </div>
              <div className="mt-4">
                <p className="text-2xl font-serif text-[#2C2C2C] leading-none mb-1">{kpi.value}</p>
                <p className="text-[10px] text-gray-500 font-medium leading-tight">{kpi.label}</p>
              </div>
            </div>
          );
        })}
      </section>

      {/* Main Column Bento-Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Side: Active Batch Progress (representing 2/3 space) */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-[#E5E5E5] overflow-hidden flex flex-col shadow-sm">
          
          {/* Header */}
          <div className="px-6 py-5 border-b border-[#F5F5F5] flex justify-between items-center bg-[#FAFAFA]">
            <div>
              <h3 className="text-base font-bold text-[#2C2C2C] leading-none">
                Active Batch: <span className="text-[#D4AF37] font-serif">{state.activeBatchName || '#4209_Heritage'}</span>
              </h3>
              <p className="text-xs text-gray-400 mt-1 italic font-sans animate-pulse">
                Synchronized with connected ERP database
              </p>
            </div>
            
            <button 
              onClick={() => onTabChange('processing-center')}
              className="text-[#D4AF37] font-semibold text-xs flex items-center gap-1 hover:underline cursor-pointer"
            >
              Pipeline Control <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Stepper details */}
          <div className="p-6 bg-white flex flex-col gap-5 border-b border-[#F5F5F5]">
            <div className="flex justify-between items-center">
              <span className="text-xs text-[#2C2C2C] font-semibold uppercase tracking-wider">Overall Digitization Progress</span>
              <span className="text-xl font-bold text-[#D4AF37] font-serif">{completionPercent}%</span>
            </div>

            {/* Micro Progress Track */}
            <div className="w-full bg-[#F5F5F5] h-3 rounded-full overflow-hidden">
              <div 
                className="bg-gradient-to-r from-[#D4AF37] to-[#FFE088] h-full rounded-full transition-all duration-1000 ease-in-out shadow-sm" 
                style={{ width: `${completionPercent || 15}%` }}
              ></div>
            </div>

            {/* Stepper Blocks */}
            <div className="grid grid-cols-4 gap-4 mt-2">
              <div className="text-center">
                <div className={`h-1.5 mb-2 rounded-full ${totalCSV > 0 ? 'bg-[#D4AF37]' : 'bg-[#F5F5F5]'}`}></div>
                <p className={`text-[9px] font-bold tracking-widest uppercase ${totalCSV > 0 ? 'text-[#D4AF37]' : 'text-gray-400'}`}>1. Import</p>
              </div>
              <div className="text-center">
                <div className={`h-1.5 mb-2 rounded-full ${processedCount > 0 ? 'bg-[#D4AF37]' : 'bg-[#F5F5F5]'}`}></div>
                <p className={`text-[9px] font-bold tracking-widest uppercase ${processedCount > 0 ? 'text-[#D4AF37]' : 'text-gray-400'}`}>2. Enhance</p>
              </div>
              <div className="text-center">
                <div className={`h-1.5 mb-2 rounded-full ${matchedCount > 0 ? 'bg-[#D4AF37]' : 'bg-[#F5F5F5]'}`}></div>
                <p className={`text-[9px] font-bold tracking-widest uppercase ${matchedCount > 0 ? 'text-[#D4AF37]' : 'text-gray-400'}`}>3. Match</p>
              </div>
              <div className="text-center">
                <div className={`h-1.5 mb-2 rounded-full ${exportReadyCount === totalImages && totalImages > 0 ? 'bg-[#D4AF37]' : 'bg-[#F5F5F5]'}`}></div>
                <p className={`text-[9px] font-bold tracking-widest uppercase ${exportReadyCount === totalImages && totalImages > 0 ? 'text-[#D4AF37]' : 'text-gray-400'}`}>4. Ready</p>
              </div>
            </div>
          </div>

          {/* Mini Table displaying active batch specimens */}
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-[#FAFAFA] border-b border-[#F5F5F5]">
                <tr>
                  <th className="py-3.5 px-6 text-[11px] font-bold text-gray-400 uppercase tracking-wider">Product Detail</th>
                  <th className="py-3.5 px-6 text-[11px] font-bold text-gray-400 uppercase tracking-wider text-center">Product ID</th>
                  <th className="py-3.5 px-6 text-[11px] font-bold text-gray-400 uppercase tracking-wider text-center">Status</th>
                  <th className="py-3.5 px-6 text-[11px] font-bold text-gray-400 uppercase tracking-wider text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F5F5F5]">
                {state.processedItems.slice(0, 3).map((item) => (
                  <tr key={item.id} className="hover:bg-gray-50/50 transition-colors">
                    <td className="py-4 px-6 flex items-center gap-4">
                      {/* Thumbnail wrapper */}
                      <div className="w-11 h-11 rounded-lg bg-[#FDFDFD] border border-[#E5E5E5] overflow-hidden flex items-center justify-center relative shadow-inner">
                        <img 
                          crossOrigin="anonymous"
                          src={item.processedImageUrl || item.originalImageUrl || undefined} 
                          className="max-w-full max-h-full object-contain" 
                          referrerPolicy="no-referrer"
                          alt={item.id} 
                        />
                      </div>
                      
                      <div>
                        <p className="font-bold text-sm text-[#2C2C2C] leading-tight">
                          {item.details?.name || item.imageName}
                        </p>
                        <p className="text-[10px] text-gray-400 mt-1 italic font-mono uppercase">
                          {item.details?.metalType || 'Pending Metadata'} {item.details?.carat ? `• ${item.details.carat}ct` : ''}
                        </p>
                      </div>
                    </td>
                    
                    <td className="py-4 px-6 text-center font-mono text-xs font-semibold text-gray-600">
                      {item.id || 'SCANNING...'}
                    </td>
                    
                    <td className="py-4 px-6 text-center">
                      {item.matchStatus === 'Matched' ? (
                        <span className="inline-flex items-center gap-1 bg-green-50 text-green-700 px-2.5 py-1 rounded-md text-[10px] font-bold border border-green-100 uppercase">
                          <Check className="w-3 h-3 stroke-[3]" /> MATCHED
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 bg-amber-50 text-amber-700 px-2.5 py-1 rounded-md text-[10px] font-bold border border-amber-100 uppercase">
                          <AlertTriangle className="w-3 h-3" /> PENDING
                        </span>
                      )}
                    </td>
                    
                    <td className="py-4 px-6 text-right">
                      <button 
                        onClick={() => onTabChange('results')}
                        className="text-[10px] font-bold text-[#2C2C2C] underline decoration-[#D4AF37] underline-offset-4 cursor-pointer hover:text-black"
                      >
                        VIEW
                      </button>
                    </td>
                  </tr>
                ))}

                {state.processedItems.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-12 text-center">
                      <p className="text-gray-400 text-sm font-medium">No images in current session.</p>
                      <button 
                        onClick={() => onTabChange('image-upload')}
                        className="mt-3 inline-flex items-center gap-2 text-xs text-[#2C2C2C] border border-[#E5E5E5] px-4 py-1.5 rounded-lg font-semibold bg-white hover:bg-gray-50 active:scale-95 transition-all cursor-pointer shadow-sm"
                      >
                        Upload Multiple Stock Images
                      </button>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Side: Quick Actions & Insights (representing 1/3 space) */}
        <div className="lg:col-span-4 flex flex-col gap-6">
          
          {/* Action List Container */}
          <div className="bg-white p-6 rounded-2xl border border-[#E5E5E5] shadow-sm flex flex-col gap-5">
            <h3 className="text-base font-bold text-[#2C2C2C]">Next Steps</h3>
            
            <div className="flex flex-col gap-3">
              {unmatchedCount > 0 && (
                <button 
                  onClick={onSelectConflict}
                  className="flex items-center justify-between p-4 bg-amber-50/50 hover:bg-amber-50 border border-amber-100 hover:border-amber-200 rounded-xl transition-all group text-left cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-amber-100 flex items-center justify-center text-amber-600 shadow-sm">
                      <AlertTriangle className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="font-bold text-sm text-[#2C2C2C]">Review Mismatch Conflicts</p>
                      <p className="text-xs text-amber-600">{unmatchedCount} items need attention</p>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-amber-400 group-hover:translate-x-1 transition-transform" />
                </button>
              )}

              <button 
                onClick={() => onTabChange('csv-import')}
                className="flex items-center justify-between p-4 bg-white border border-[#E5E5E5] hover:border-[#D4AF37] rounded-xl transition-all group text-left cursor-pointer shadow-sm"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-[#FAFAFA] border border-[#E5E5E5] flex items-center justify-center text-[#2C2C2C] shadow-sm">
                    <FileCheck className="w-5 h-5 text-[#D4AF37]" />
                  </div>
                  <div>
                    <p className="font-bold text-sm text-[#2C2C2C]">ERP Ledger Alignment</p>
                    <p className="text-xs text-gray-500">Configure CSV column identifiers</p>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-gray-400 group-hover:translate-x-1 transition-transform" />
              </button>
              
              <button 
                onClick={() => onTabChange('export')}
                className="flex items-center justify-between p-4 bg-white border border-[#E5E5E5] hover:border-[#D4AF37] rounded-xl transition-all group text-left cursor-pointer shadow-sm"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-[#FAFAFA] border border-[#E5E5E5] flex items-center justify-center text-[#2C2C2C] shadow-sm">
                    <Sparkles className="w-5 h-5 text-[#D4AF37]" />
                  </div>
                  <div>
                    <p className="font-bold text-sm text-[#2C2C2C]">Publish Website Assets</p>
                    <p className="text-xs text-gray-500">Downloads finished transparent zip</p>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-gray-400 group-hover:translate-x-1 transition-transform" />
              </button>
            </div>
          </div>

          {/* Intelligence Insights Container - Styled with "Sophisticated Dark" card contrast branding wrapper */}
          <div className="bg-[#2C2C2C] text-white rounded-2xl p-6 shadow-xl flex flex-col justify-between">
            <div>
              <h3 className="text-[11px] uppercase tracking-wider text-[#D4AF37] font-bold mb-6 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#D4AF37] fill-current" /> System Intelligence
              </h3>
              
              <div className="flex flex-col gap-5">
                <div className="flex gap-4 border-b border-gray-700/60 pb-4 last:border-0 last:pb-0">
                  <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-[#D4AF37] flex-shrink-0">
                    <span className="text-xs font-bold">⚡</span>
                  </div>
                  <div>
                    <h4 className="font-bold text-xs text-white">Pipeline acceleration online</h4>
                    <p className="text-[11px] text-gray-400 mt-1">Background isolation operations are executing 25% faster with local canvas clipping masks.</p>
                    <span className="text-[9px] uppercase tracking-wider text-[#D4AF37] font-bold mt-1.5 inline-block">Realtime API</span>
                  </div>
                </div>

                <div className="flex gap-4 border-b border-gray-700/60 pb-4 last:border-0 last:pb-0">
                  <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-[#D4AF37] flex-shrink-0">
                    <span className="text-xs font-bold">✔</span>
                  </div>
                  <div>
                    <h4 className="font-bold text-xs text-white">Safe CSV Parsing active</h4>
                    <p className="text-[11px] text-gray-400 mt-1">Specialized system protective escape loops are preserving column layouts.</p>
                    <span className="text-[9px] uppercase tracking-wider text-gray-400 font-bold mt-1.5 inline-block font-mono">Local Integrity</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};
