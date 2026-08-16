import React from 'react';
import { DigitizerState, CSVColumnMapping, ImageNamingConfig } from '../types';
import { 
  Settings, 
  Cpu, 
  Database, 
  ShieldCheck, 
  HelpCircle, 
  Sparkles,
  RefreshCw,
  Sliders
} from 'lucide-react';

interface SettingsViewProps {
  state: DigitizerState;
  onMappingChanged: (mapping: CSVColumnMapping) => void;
  onClearSession: () => void;
  onResetAll: () => void;
  onNamingConfigChanged: (config: ImageNamingConfig) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  state,
  onMappingChanged,
  onClearSession,
  onResetAll,
  onNamingConfigChanged
}) => {
  return (
    <div className="space-y-8 animate-fade-in text-[#2C2C2C]">
      
      {/* Header */}
      <div>
        <h2 className="text-3xl font-display font-semibold text-[#2C2C2C]">App Settings</h2>
        <p className="text-gray-500 text-sm mt-1">
          Configure physical optical scanners, local server synchronizers, and studio extraction thresholds.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* Left Column (2/3 width) - Parameters list */}
        <div className="col-span-12 lg:col-span-8 space-y-6">
          
          {/* Section 1: Extraction Thresholds */}
          <div className="bg-white border border-[#E5E5E5] rounded-3xl p-6.5 shadow-sm space-y-5">
            <h3 className="text-sm font-display font-semibold text-[#2C2C2C] flex items-center gap-2">
              <Sliders className="w-4 h-4 text-[#D4AF37]" /> Visual Edge Contrast Extraction
            </h3>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div>
                <label className="block text-xs font-semibold text-gray-400 mb-1">THRESHOLD LIMIT (Metallic stock)</label>
                <input 
                  type="range"
                  min="0"
                  max="100"
                  defaultValue="68"
                  className="w-full h-1.5 bg-gray-100 rounded-lg appearance-none cursor-pointer accent-[#D4AF37]"
                />
                <div className="flex justify-between text-[10px] text-gray-400 mt-1 font-semibold">
                  <span>Sensitive (Lower)</span>
                  <span>Coarse (68%)</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-400 mb-1">SHADOW BLUR STUDIO SPREAD</label>
                <input 
                  type="range"
                  min="0"
                  max="100"
                  defaultValue="30"
                  className="w-full h-1.5 bg-gray-100 rounded-lg appearance-none cursor-pointer accent-[#D4AF37]"
                />
                <div className="flex justify-between text-[10px] text-gray-400 mt-1 font-semibold">
                  <span>None</span>
                  <span>Soft Studio Shadow (30px)</span>
                </div>
              </div>
            </div>
          </div>

          {/* New Section 1.5: Naming Patterns & Export Mapping Configuration */}
          <div className="bg-white border border-[#E5E5E5] rounded-3xl p-6.5 shadow-sm space-y-5">
            <h3 className="text-sm font-display font-semibold text-[#2C2C2C] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#D4AF37]" /> Catalog Naming & Export Mapping
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {/* Naming Prefix input */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest leading-none">Image Naming Prefix</label>
                <input 
                  type="text"
                  value={state.namingConfig.prefix}
                  onChange={(e) => onNamingConfigChanged({ ...state.namingConfig, prefix: e.target.value.replace(/\s+/g, '_') })}
                  placeholder="e.g. anklet_NJ_"
                  className="w-full text-xs rounded-xl border border-[#E5E5E5] px-3.5 py-2.5 font-bold font-mono focus:border-[#D4AF37]"
                />
                <p className="text-[10px] text-gray-450 leading-relaxed font-semibold">Prefix combined with Pair ID. Example: <span className="text-[#D4AF37] font-bold">{state.namingConfig.prefix}STK001.webp</span></p>
              </div>

              {/* Export Column drop name */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest leading-none">Export Image Column Name</label>
                <select 
                  value={state.mapping.imageColumnName}
                  onChange={(e) => onMappingChanged({ ...state.mapping, imageColumnName: e.target.value })}
                  className="w-full text-xs rounded-xl border border-[#E5E5E5] px-3.5 py-2.5 font-semibold text-gray-700 bg-white focus:border-[#D4AF37]"
                >
                  <option value="Image">Image (Default)</option>
                  <option value="ProductImage">ProductImage</option>
                  <option value="Photo">Photo</option>
                  <option value="ImageURL">ImageURL</option>
                  <option value="ProductPhoto">ProductPhoto</option>
                </select>
                <p className="text-[10px] text-gray-450 leading-relaxed font-semibold">Sets the photo column header inside exported CSV, Excel, or JSON rosters.</p>
              </div>

              {/* Naming Mode */}
              <div className="space-y-1.5 sm:col-span-2">
                <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest leading-none">Image Filename Mode</label>
                <div className="flex gap-4">
                  <label className="flex items-center gap-2 text-xs font-semibold text-gray-700 cursor-pointer">
                    <input 
                      type="radio" 
                      name="filename-mode" 
                      checked={state.namingConfig.mode === 'productId'}
                      onChange={() => onNamingConfigChanged({ ...state.namingConfig, mode: 'productId' })}
                      className="text-[#D4AF37] focus:ring-[#D4AF37]" 
                    />
                    Prefix + Captured ID (e.g. <span className="font-mono">{state.namingConfig.prefix || 'prefix_'}NKJ32014.webp</span>)
                  </label>
                  <label className="flex items-center gap-2 text-xs font-semibold text-gray-700 cursor-pointer">
                    <input 
                      type="radio" 
                      name="filename-mode" 
                      checked={state.namingConfig.mode === 'sequence'}
                      onChange={() => onNamingConfigChanged({ ...state.namingConfig, mode: 'sequence' })}
                      className="text-[#D4AF37] focus:ring-[#D4AF37]" 
                    />
                    Prefix + Sequence Number (e.g. <span className="font-mono">{state.namingConfig.prefix || 'prefix_'}001.webp</span>)
                  </label>
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Scanners Setup */}
          <div className="bg-white border border-[#E5E5E5] rounded-3xl p-6.5 shadow-sm space-y-5">
            <h3 className="text-sm font-display font-semibold text-[#2C2C2C] flex items-center gap-2">
              <Cpu className="w-4 h-4 text-[#D4AF37]" /> Optical Decoders & OCR Speeds
            </h3>

            <div className="space-y-4">
              <div className="flex items-center justify-between p-3.5 bg-[#FAFAFA] border border-[#E5E5E5] rounded-xl">
                <div>
                  <p className="text-xs font-semibold text-[#2C2C2C] leading-none">Simulate Optical Reading Speeds</p>
                  <p className="text-[10px] text-gray-405 mt-1 font-semibold">Adjust processing speed delays to mimic real physical camera constraints.</p>
                </div>
                
                <select className="text-xs bg-white border border-[#E5E5E5] rounded-xl px-2.5 py-1.5 select select-xs focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37] font-semibold text-gray-700">
                  <option value="turbo">Turbo Engine (200ms)</option>
                  <option value="normal" selected>Consistent Studio (800ms)</option>
                  <option value="slow">Deep Hardware Scan (2000ms)</option>
                </select>
              </div>

              <div className="flex items-center justify-between p-3.5 bg-[#FAFAFA] border border-[#E5E5E5] rounded-xl">
                <div>
                  <p className="text-xs font-semibold text-[#2C2C2C] leading-none">Alphanumeric Wildcard Aligners</p>
                  <p className="text-[10px] text-gray-405 mt-1 font-semibold">Allow loosely-matched IDs when direct match fails (e.g., match partial SKU codes).</p>
                </div>
                
                <div className="relative inline-flex items-center cursor-pointer">
                  <input type="checkbox" defaultChecked className="sr-only peer" id="wildcard-toggler" />
                  <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#D4AF37]"></div>
                </div>
              </div>
            </div>
          </div>

          {/* Section 3: Reset Panel */}
          <div className="bg-white border border-red-250 rounded-3xl p-6.5 shadow-sm space-y-4">
            <h3 className="text-sm font-display font-semibold text-red-700 leading-none">Emergency Area</h3>
            <p className="text-xs text-gray-55 font-medium leading-relaxed">
              Resets application state, removes all cached images, loaded rosters, and mappings. This action cannot be reversed.
            </p>
            
            <div className="flex gap-3 pt-2">
              <button 
                onClick={onClearSession}
                className="px-4 py-2 border border-red-200 text-red-700 font-semibold rounded-xl text-xs hover:bg-red-50 active:scale-95 transition-all cursor-pointer"
              >
                Clear Live Image Set
              </button>
              <button 
                onClick={onResetAll}
                className="px-5 py-2 bg-red-600 text-white font-semibold rounded-xl text-xs hover:bg-red-700 active:scale-95 transition-all cursor-pointer"
              >
                Reset All Configuration
              </button>
            </div>
          </div>

        </div>

         {/* Right column (1/3 width) - Informative */}
        <div className="col-span-12 lg:col-span-4 space-y-6">
          <div className="bg-[#2C2C2C] text-white rounded-3xl p-6 shadow-xl relative overflow-hidden">
            <div className="relative z-10 flex flex-col gap-4">
              <div className="flex items-center gap-2 text-[#D4AF37]">
                <ShieldCheck className="w-5 h-5 fill-current" />
                <span className="text-xs font-bold uppercase tracking-widest leading-none">Privacy Control</span>
              </div>
              
              <h4 className="font-display font-semibold text-sm leading-tight text-white">Full Privacy Encrypted</h4>
              <p className="text-xs text-gray-400 leading-relaxed">
                Stock Digitizer processes all calculations, image edge filters, and CSV synchronizers locally. No unencrypted private data leaves your workspace.
              </p>
            </div>
          </div>
        </div>

      </div>

    </div>
  );
};
