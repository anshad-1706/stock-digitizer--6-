import React, { useState } from 'react';
import { FolderOpen, Save, Trash2, CheckCircle2, ChevronRight, X, Image as ImageIcon } from 'lucide-react';

export const ImageMapperView: React.FC = () => {
  const [batchPath, setBatchPath] = useState('');
  const [generatedPath, setGeneratedPath] = useState('');
  
  const [originals, setOriginals] = useState<any[]>([]);
  const [generatedImages, setGeneratedImages] = useState<string[]>([]);
  
  const [activeOriginal, setActiveOriginal] = useState<any | null>(null);
  
  // Mapping: barcode -> string[] of generated image filenames
  const [mappings, setMappings] = useState<Record<string, string[]>>({});
  
  const [isLoading, setIsLoading] = useState(false);
  const [saveStatus, setSaveStatus] = useState<string | null>(null);

  const handleLoad = async () => {
    setIsLoading(true);
    setSaveStatus(null);
    setOriginals([]);
    setGeneratedImages([]);
    setMappings({});
    setActiveOriginal(null);

    try {
      const res = await fetch('/api/mapper/list', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ batchPath, generatedPath })
      });
      
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setOriginals(data.originals || []);
      setGeneratedImages(data.generated || []);
      
      // Initialize mappings
      const initialMappings: Record<string, string[]> = {};
      (data.originals || []).forEach((orig: any) => {
        if (orig.barcode) {
          initialMappings[orig.barcode] = [];
        }
      });
      setMappings(initialMappings);
      
      if (data.originals && data.originals.length > 0) {
        setActiveOriginal(data.originals[0]);
      }
    } catch (err: any) {
      alert("Load Failed: " + err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const toggleMapping = (genImage: string) => {
    if (!activeOriginal) return;
    const barcode = activeOriginal.barcode;
    
    console.log('[MAPPER] generated clicked', genImage);
    console.log('[MAPPER] active original', barcode);
    
    setMappings(prev => {
      console.log('[MAPPER] current mapping', prev);
      const newMappings: Record<string, string[]> = {};
      
      // Deep clone arrays for pure immutability
      for (const b in prev) {
        newMappings[b] = [...(prev[b] || [])];
      }
      
      // Find if it's already mapped somewhere
      let currentlyMappedTo = null;
      for (const b in newMappings) {
        if (newMappings[b].includes(genImage)) {
          currentlyMappedTo = b;
          break;
        }
      }

      if (currentlyMappedTo === barcode) {
        // Toggle OFF: remove from current
        newMappings[barcode] = newMappings[barcode].filter(img => img !== genImage);
      } else {
        // Move or Add
        if (currentlyMappedTo) {
          newMappings[currentlyMappedTo] = newMappings[currentlyMappedTo].filter(img => img !== genImage);
        }
        if (!newMappings[barcode]) {
          newMappings[barcode] = [];
        }
        newMappings[barcode].push(genImage);
      }
      
      return newMappings;
    });
  };

  const handleSave = async () => {
    if (!window.confirm("Save these mappings? Images will be copied to the mapped directory.")) return;
    
    setIsLoading(true);
    setSaveStatus("Saving mappings...");
    try {
      const payload = originals.map(orig => ({
        originalId: orig.id,
        barcode: orig.barcode,
        generatedImages: mappings[orig.barcode] || []
      }));

      const res = await fetch('/api/mapper/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mappings: payload })
      });
      
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || data.error || 'Unknown error');

      setSaveStatus(`Saved successfully:\nBARCODE: ${data.savedBarcodes?.join(', ') || 'N/A'}\nImages: ${data.copiedCount}\nCompressed: ${data.copiedCount}/${data.copiedCount}\nMaximum size: 150 KB`);
    } catch (err: any) {
      setSaveStatus(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteSource = async () => {
    if (!window.confirm("WARNING: This will permanently delete the selected generated source folder. Are you absolutely sure?")) return;
    
    setIsLoading(true);
    try {
      const res = await fetch('/api/mapper/delete-source', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirm: true })
      });
      
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      alert("Source folder deleted successfully.");
      setGeneratedImages([]); // Clear UI
    } catch (err: any) {
      alert("Delete Error: " + err.message);
    } finally {
      setIsLoading(false);
    }
  };

  // Helper to find which original an image belongs to
  const getMappedBarcode = (genImage: string) => {
    for (const barcode in mappings) {
      if (mappings[barcode].includes(genImage)) {
        return barcode;
      }
    }
    return null;
  };

  const getOriginalIndex = (barcode: string) => {
    return originals.findIndex(o => o.barcode === barcode) + 1;
  };

  return (
    <div className="flex flex-col h-full bg-zinc-950 text-white font-sans overflow-hidden">
      <header className="px-6 py-4 border-b border-zinc-800 bg-zinc-900 flex justify-between items-center z-10 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-indigo-500/10 rounded-xl flex items-center justify-center border border-indigo-500/20 text-indigo-400">
            <ImageIcon className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-black tracking-tight text-zinc-100 flex items-center gap-2">
              Image Mapper
            </h1>
            <p className="text-xs text-zinc-400 font-medium">Deterministic Manual Assignment</p>
          </div>
        </div>
        
        {originals.length > 0 && (
          <div className="flex items-center gap-3">
            {saveStatus && <div className="text-xs text-amber-400 font-bold whitespace-pre-wrap text-right">{saveStatus}</div>}
            <button
              onClick={handleSave}
              disabled={isLoading}
              className="px-6 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-bold flex items-center gap-2 transition-colors disabled:opacity-50"
            >
              <Save className="w-4 h-4" /> Save Mappings
            </button>
            <button
              onClick={handleDeleteSource}
              disabled={isLoading || generatedImages.length === 0}
              className="px-4 py-2 bg-red-900/50 hover:bg-red-800/80 text-red-300 border border-red-800/50 rounded-lg font-bold flex items-center gap-2 transition-colors disabled:opacity-50"
            >
              <Trash2 className="w-4 h-4" /> Delete Source
            </button>
          </div>
        )}
      </header>

      <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-6">
        {/* Load Config */}
        <div className="bg-zinc-900 border border-zinc-800 p-6 rounded-2xl flex flex-col md:flex-row gap-4 items-end">
          <div className="flex-1 w-full">
            <label className="block text-xs font-bold text-zinc-400 uppercase tracking-widest mb-2">Original Batch Folder (Contains manifest.json)</label>
            <input
              type="text"
              value={batchPath}
              onChange={e => setBatchPath(e.target.value)}
              placeholder="e.g. D:\Jewellery\EARRING\originals\batch_001"
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-indigo-500 font-mono"
            />
          </div>
          <div className="flex-1 w-full">
            <label className="block text-xs font-bold text-zinc-400 uppercase tracking-widest mb-2">Generated Images Folder</label>
            <input
              type="text"
              value={generatedPath}
              onChange={e => setGeneratedPath(e.target.value)}
              placeholder="e.g. C:\Downloads\Flow_Gen"
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-indigo-500 font-mono"
            />
          </div>
          <button
            onClick={handleLoad}
            disabled={isLoading || !batchPath || !generatedPath}
            className="px-8 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold transition-colors disabled:opacity-50"
          >
            {isLoading ? 'Loading...' : 'Load'}
          </button>
        </div>

        {/* Workspace */}
        {originals.length > 0 && (
          <div className="flex-1 flex gap-6 min-h-[500px]">
            
            {/* LEFT: Originals List */}
            <div className="w-1/3 bg-zinc-900 border border-zinc-800 rounded-2xl p-4 flex flex-col">
              <h2 className="text-sm font-bold text-zinc-400 uppercase tracking-widest mb-4">Original Items ({originals.length})</h2>
              <div className="flex-1 overflow-y-auto space-y-2 pr-2">
                {originals.map((orig, idx) => {
                  const isActive = activeOriginal?.barcode === orig.barcode;
                  const mappedCount = (mappings[orig.barcode] || []).length;
                  
                  return (
                    <div 
                      key={orig.barcode}
                      onClick={() => setActiveOriginal(orig)}
                      className={`p-3 rounded-xl border cursor-pointer transition-all flex gap-3 items-center ${isActive ? 'bg-indigo-900/30 border-indigo-500/50' : 'bg-zinc-950 border-zinc-800 hover:border-zinc-700'}`}
                    >
                      <div className="w-12 h-12 bg-black rounded-lg overflow-hidden border border-zinc-700 shrink-0">
                        <img src={`/api/mapper/image?type=original&filename=${encodeURIComponent(orig.originalFilename)}`} alt="original" className="w-full h-full object-cover" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${isActive ? 'bg-indigo-500 text-white' : 'bg-zinc-800 text-zinc-400'}`}>
                            {idx + 1}
                          </span>
                          <p className="font-mono text-sm font-bold truncate text-zinc-200">{orig.barcode}</p>
                        </div>
                        <p className="text-xs text-zinc-500 truncate">{orig.originalFilename}</p>
                      </div>
                      <div className="text-right">
                        <span className={`inline-block px-2 py-1 rounded-md text-xs font-bold ${mappedCount > 0 ? 'bg-emerald-500/20 text-emerald-400' : 'bg-zinc-800 text-zinc-500'}`}>
                          {mappedCount}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* RIGHT: Generated Grid */}
            <div className="w-2/3 bg-zinc-900 border border-zinc-800 rounded-2xl p-4 flex flex-col">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-sm font-bold text-zinc-400 uppercase tracking-widest">Generated Candidates ({generatedImages.length})</h2>
                {activeOriginal && (
                  <div className="bg-indigo-500/10 border border-indigo-500/30 px-3 py-1.5 rounded-lg">
                    <p className="text-xs text-indigo-300 font-bold">Assigning to: <span className="text-white font-mono">{activeOriginal.barcode}</span></p>
                  </div>
                )}
              </div>
              
              <div className="flex-1 overflow-y-auto pr-2">
                <div className="grid grid-cols-3 xl:grid-cols-4 gap-3">
                  {generatedImages.map(genImg => {
                    const mappedBarcode = getMappedBarcode(genImg);
                    const isMappedToCurrent = mappedBarcode === activeOriginal?.barcode;
                    const isMappedToOther = mappedBarcode && !isMappedToCurrent;
                    const mappingIdx = mappedBarcode ? getOriginalIndex(mappedBarcode) : null;
                    
                    return (
                      <div 
                        key={genImg}
                        onClick={() => toggleMapping(genImg)}
                        className={`relative aspect-square rounded-xl overflow-hidden border-2 cursor-pointer transition-all ${
                          isMappedToCurrent ? 'border-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.3)]' : 
                          isMappedToOther ? 'border-zinc-700 opacity-50' : 
                          'border-zinc-800 hover:border-zinc-600'
                        }`}
                      >
                        <img 
                          src={`/api/mapper/image?type=generated&filename=${encodeURIComponent(genImg)}`} 
                          alt="gen" 
                          className="w-full h-full object-cover bg-black" 
                        />
                        
                        {/* Number Overlay */}
                        {mappingIdx && (
                          <div className={`absolute top-2 right-2 w-8 h-8 rounded-full flex items-center justify-center text-sm font-black border-2 ${
                            isMappedToCurrent ? 'bg-emerald-500 border-white text-zinc-950' : 'bg-zinc-800 border-zinc-900 text-zinc-400'
                          }`}>
                            {mappingIdx}
                          </div>
                        )}
                        
                        <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/80 to-transparent p-2">
                          <p className="text-[10px] font-mono text-zinc-300 truncate">{genImg}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

          </div>
        )}
      </div>
    </div>
  );
};
