import React from 'react';
import { DigitizerState } from '../types';
import { StockDigitizerLogo } from './StockDigitizerLogo';
import { 
  LayoutDashboard, 
  FileSpreadsheet, 
  Image as ImageIcon, 
  Cpu, 
  CheckSquare, 
  Share2, 
  Sparkles,
  Settings,
  HelpCircle,
  Github,
  MapIcon
} from 'lucide-react';

interface SidebarProps {
  state: DigitizerState;
  onTabChange: (tab: DigitizerState['activeTab']) => void;
  onNewDigitization: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ state, onNewDigitization, onTabChange }) => {
  const tabs = [
    { id: 'dashboard' as const, label: 'Dashboard', icon: LayoutDashboard },
    { id: 'ai-studio' as const, label: 'AI Product Studio', icon: Sparkles },
    { id: 'mapper' as const, label: 'Image Mapper', icon: MapIcon },
    { id: 'csv-import' as const, label: 'CSV Import', icon: FileSpreadsheet, badge: state.csvRecords.length ? `${state.csvRecords.length}` : undefined },
    { id: 'image-upload' as const, label: 'Image Upload', icon: ImageIcon, badge: state.processedItems.length ? `${state.processedItems.length}` : undefined },
    { id: 'processing-center' as const, label: 'Processing Center', icon: Cpu, badge: state.isProcessing ? 'LIVE' : undefined },
    { id: 'results' as const, label: 'Results', icon: CheckSquare },
    { id: 'export' as const, label: 'Export', icon: Share2, badge: state.processedItems.filter(i => i.bgStatus === 'Success').length ? 'READY' : undefined },
  ];

  return (
    <aside id="sidebar-asg" className="w-64 bg-[#2C2C2C] flex flex-col border-r border-[#E5E5E5] h-screen sticky top-0 left-0 z-40 text-gray-300">
      
      {/* Brand Identity / Header (Derived from design guidelines) */}
      <div className="p-8 pb-4 flex items-center gap-3">
        <StockDigitizerLogo className="w-8 h-8 shrink-0" />
        <span className="text-white font-bold tracking-tight text-lg uppercase font-display">Stock Digitizer</span>
      </div>

      {/* Primary Navigation link list */}
      <nav className="flex-1 px-4 mt-6 space-y-1">
        {tabs.map((tab) => {
          const isActive = state.activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={`flex items-center justify-between w-full px-4 py-3 rounded-lg transition-all duration-200 text-left active:scale-[0.99] group ${
                isActive
                  ? 'bg-[#3D3D3D] text-white font-medium'
                  : 'text-gray-400 hover:text-white hover:bg-[#3D3D3D]/30 transition-colors'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className={`w-2 h-2 rounded-full transition-all duration-200 ${
                  isActive ? 'bg-[#D4AF37]' : 'bg-transparent'
                }`} />
                <span className="text-sm">{tab.label}</span>
              </div>
              
              {tab.badge && (
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wider ${
                  tab.badge === 'LIVE' || tab.badge === 'READY'
                    ? 'bg-[#D4AF37] text-[#2C2C2C]'
                    : 'bg-white/10 text-gray-300'
                }`}>
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom control links and premium actions */}
      <div className="px-4 pb-4 space-y-2 mt-auto">
        <button
          onClick={onNewDigitization}
          className="w-full bg-[#D4AF37] hover:brightness-110 text-[#2C2C2C] font-bold py-2.5 px-4 rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-[#D4AF37]/10 transition-all active:scale-[0.98] cursor-pointer text-xs uppercase tracking-wider"
        >
          <Sparkles className="w-3.5 h-3.5 fill-current" />
          <span>New Digitization</span>
        </button>

        <button 
          onClick={() => onTabChange('settings')}
          className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm text-gray-400 hover:bg-white/5 hover:text-white transition-all text-left ${
            state.activeTab === 'settings' ? 'text-white bg-[#3D3D3D]' : ''
          }`}
        >
          <div className={`w-2 h-2 rounded-full transition-all ${
            state.activeTab === 'settings' ? 'bg-[#D4AF37]' : 'bg-transparent'
          }`} />
          <span>Settings</span>
        </button>
        
        <div className="p-4 bg-[#3D3D3D] rounded-xl border border-[#4D4D4D] mt-4">
          <div className="flex justify-between items-center mb-2">
            <span className="text-[10px] uppercase tracking-widest text-[#D4AF37] font-bold">Storage</span>
            <span className="text-[10px] text-white font-semibold">84%</span>
          </div>
          <div className="w-full h-1 bg-[#2C2C2C] rounded-full overflow-hidden">
            <div className="h-full bg-[#D4AF37]" style={{ width: '84%' }}></div>
          </div>
        </div>

        <div className="p-3 bg-white/5 hover:bg-white/10 rounded-xl border border-white/10 mt-2 flex flex-col gap-1.5 transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold flex items-center gap-1.5 text-white">
              <Github className="w-3.5 h-3.5 text-[#D4AF37]" /> Open Source Hub
            </span>
            <span className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-1.5 py-0.5 rounded text-[8px] font-mono font-bold leading-none">MIT</span>
          </div>
          <div className="flex justify-between items-center text-[10px] text-gray-400 font-medium">
            <span className="flex items-center gap-1">✨ 1.4k Stars</span>
            <span className="flex items-center gap-1">🌿 428 Forks</span>
          </div>
        </div>
      </div>
    </aside>
  );
};
