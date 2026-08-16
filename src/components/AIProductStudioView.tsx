import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Camera, Smartphone, CheckCircle2, Copy, Barcode } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { CaptureSessionService, SessionData } from '../services/CaptureSessionService';
import { useHardwareScanner } from '../hooks/useHardwareScanner';

export const AIProductStudioView: React.FC = () => {
  const [outputDirectory, setOutputDirectory] = useState('');
  const [sessionName, setSessionName] = useState('');
  const [category, setCategory] = useState('');
  const [sessionId, setSessionId] = useState<string | null>(null);
  
  // Status states
  const [mobileState, setMobileState] = useState<'connecting' | 'ready' | 'capturing' | 'uploading' | 'error' | 'disconnected'>('disconnected');
  const [connectionUrl, setConnectionUrl] = useState('');
  
  // Capture states
  const [isCapturing, setIsCapturing] = useState(false);
  const [captureTimeout, setCaptureTimeout] = useState(false);
  const [capturedPreview, setCapturedPreview] = useState<string | null>(null);
  const [lastCaptureId, setLastCaptureId] = useState<string | null>(null);

  // New Workflow States
  const [currentStep, setCurrentStep] = useState<'capture' | 'review' | 'barcode' | 'saving'>('capture');
  const [barcodeValue, setBarcodeValue] = useState('');
  
  // Batch Management
  const [currentBatchIndex, setCurrentBatchIndex] = useState(1);
  const [batchItems, setBatchItems] = useState<any[]>([]);
  const [savedItemsTotal, setSavedItemsTotal] = useState<any[]>([]);

  // Resume state
  const [resumableSession, setResumableSession] = useState<any>(null);

  useEffect(() => {
    const saved = localStorage.getItem('ai_studio_active_session');
    if (saved) {
      try {
        setResumableSession(JSON.parse(saved));
      } catch (e) { }
    }
  }, []);

  useHardwareScanner({
    active: currentStep === 'barcode',
    onScan: (code) => {
      setBarcodeValue(code.toUpperCase());
    }
  });

  const handleStartSession = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (outputDirectory && sessionName && category) {
      try {
        const generatedId = CaptureSessionService.generateSessionId();
        await CaptureSessionService.createSession(generatedId);
        setSessionId(generatedId);
        
        const host = window.location.hostname;
        const port = window.location.port;
        const protocol = window.location.protocol;
        
        if (host === 'localhost') {
          console.warn("Using localhost! For mobile access, use the LAN IP of this machine.");
        }
        
        const url = `${protocol}//${host}${port ? `:${port}` : ''}/?studio_mobile=true&session=${generatedId}`;
        setConnectionUrl(url);

        // Fetch safe batch number from server
        const initRes = await fetch('/api/studio/init-session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ outputDirectory, category, sessionId: generatedId })
        });
        const initData = await initRes.json();
        if (!initRes.ok) throw new Error(initData.error || 'Failed to initialize safe batch number on server.');

        const safeBatchIndex = initData.batchNumber;
        setCurrentBatchIndex(safeBatchIndex);

        localStorage.setItem('ai_studio_active_session', JSON.stringify({
          sessionId: generatedId,
          sessionName,
          category,
          outputDirectory,
          currentBatchIndex: safeBatchIndex,
          batchItems: [],
          savedItemsTotal: []
        }));
      } catch (err: any) {
        console.error("Failed to start session:", err);
        alert(err.message || "Failed to start session");
      }
    }
  };

  const handleResumeSession = async () => {
    if (!resumableSession) return;
    setSessionId(resumableSession.sessionId);
    setSessionName(resumableSession.sessionName);
    setCategory(resumableSession.category);
    setOutputDirectory(resumableSession.outputDirectory);
    setCurrentBatchIndex(resumableSession.currentBatchIndex || 1);
    setBatchItems(resumableSession.batchItems || []);
    setSavedItemsTotal(resumableSession.savedItemsTotal || []);
    setResumableSession(null);

    const host = window.location.hostname;
    const port = window.location.port;
    const protocol = window.location.protocol;
    const url = `${protocol}//${host}${port ? `:${port}` : ''}/?studio_mobile=true&session=${resumableSession.sessionId}`;
    setConnectionUrl(url);
  };

  const handleClearResume = () => {
    localStorage.removeItem('ai_studio_active_session');
    setResumableSession(null);
  };

  useEffect(() => {
    if (!sessionId) return;

    const unsub = CaptureSessionService.subscribeToSession(sessionId, (session: any) => {
      if (!session) {
        setMobileState('disconnected');
        return;
      }
      
      const data = session as SessionData;
      
      if (data.mobileState) {
        setMobileState(data.mobileState);
      }

      if (data.lastCaptureStatus === 'success' && data.lastCaptureId) {
        setIsCapturing(false);
        setCaptureTimeout(false);
        setLastCaptureId(data.lastCaptureId);
        setCapturedPreview(`/api/studio/preview/${data.lastCaptureId}?t=${Date.now()}`);
        setCurrentStep('review');
      } else if (data.lastCaptureStatus === 'failed') {
        setIsCapturing(false);
        setCaptureTimeout(true);
      }
    });

    return () => unsub();
  }, [sessionId]);

  const handleCapture = async () => {
    if (!sessionId || mobileState !== 'ready') return;
    
    setIsCapturing(true);
    setCaptureTimeout(false);
    setCapturedPreview(null);
    setCurrentStep('capture');
    
    const commandId = crypto.randomUUID();
    await CaptureSessionService.triggerStudioCapture(sessionId, commandId);

    setTimeout(() => {
      setIsCapturing(prev => {
        if (prev) {
          setCaptureTimeout(true);
          return false;
        }
        return prev;
      });
    }, 15000);
  };

  const handleSaveItem = async () => {
    if (!barcodeValue || !lastCaptureId || !sessionId || !category) return;
    
    if (savedItemsTotal.some(i => i.barcode === barcodeValue)) {
      alert("DUPLICATE BARCODE: This barcode is already assigned to another item in this session.");
      return;
    }
    
    setCurrentStep('saving');
    try {
      const batchId = `batch_${currentBatchIndex.toString().padStart(3, '0')}`;
      // Item number relative to this specific batch
      const itemNumber = (batchItems.length + 1).toString().padStart(4, '0');
      const itemId = `ITEM-${itemNumber}`;

      const res = await fetch('/api/studio/save-product', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageId: lastCaptureId,
          outputDirectory,
          category,
          batchId,
          itemId,
          barcode: barcodeValue,
          sessionId
        })
      });
      
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      const newItem = { itemId, barcode: barcodeValue, batchId, image: `${itemId}.jpg` };
      const newBatchItems = [...batchItems, newItem];
      const newSavedItems = [...savedItemsTotal, newItem];
      
      setBatchItems(newBatchItems);
      setSavedItemsTotal(newSavedItems);

      localStorage.setItem('ai_studio_active_session', JSON.stringify({
         sessionId,
         sessionName,
         category,
         outputDirectory,
         currentBatchIndex,
         batchItems: newBatchItems,
         savedItemsTotal: newSavedItems
      }));

      setCapturedPreview(null);
      setBarcodeValue('');
      setCurrentStep('capture');

    } catch (err: any) {
      console.error(err);
      alert("Save failed: " + err.message);
      setCurrentStep('barcode');
    }
  };

  const handleSaveBatch = async () => {
    if (batchItems.length === 0) return;
    if (batchItems.length < 10) {
      if (!window.confirm(`SAVE BATCH WITH ${batchItems.length} ITEMS?`)) {
        return;
      }
    }
    
    try {
      // Ask server for the next safe batch
      const initRes = await fetch('/api/studio/init-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ outputDirectory, category, sessionId })
      });
      const initData = await initRes.json();
      if (!initRes.ok) throw new Error(initData.error || 'Failed to request next batch');

      const nextBatch = initData.batchNumber;
      setCurrentBatchIndex(nextBatch);
      setBatchItems([]); // Item count correctly restarts to 1 for this new batch
      
      localStorage.setItem('ai_studio_active_session', JSON.stringify({
         sessionId,
         sessionName,
         category,
         outputDirectory,
         currentBatchIndex: nextBatch,
         batchItems: [],
         savedItemsTotal
      }));
    } catch (err: any) {
      console.error(err);
      alert("Failed to advance to next batch: " + err.message);
    }
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(connectionUrl);
  };

  return (
    <div className="flex flex-col h-full bg-zinc-950 text-white font-sans overflow-hidden">
      <header className="px-6 py-4 border-b border-zinc-800 bg-zinc-900 flex justify-between items-center z-10 shadow-sm shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-amber-500/10 rounded-xl flex items-center justify-center border border-amber-500/20 text-amber-500 shadow-[0_0_15px_rgba(245,158,11,0.15)]">
            <Camera className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-black tracking-tight text-zinc-100 flex items-center gap-2">
              AI Product Studio
            </h1>
            <p className="text-xs text-zinc-400 font-medium">Batch Capture Workflow</p>
          </div>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto p-6 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] bg-zinc-950/50">
        <div className="max-w-4xl mx-auto space-y-6">
          {!sessionId ? (
            resumableSession ? (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 shadow-xl text-center space-y-6"
              >
                <h2 className="text-xl font-bold text-amber-400">RESUME SESSION</h2>
                <div className="space-y-2 text-zinc-300">
                  <p className="text-lg font-semibold">{resumableSession.category}</p>
                  <p className="text-sm">Session: {resumableSession.sessionName}</p>
                  <p className="text-sm font-bold text-emerald-400">Batch {resumableSession.currentBatchIndex?.toString().padStart(3, '0')}</p>
                  <p className="text-sm text-zinc-400">{resumableSession.savedItemsTotal?.length || 0} items captured overall</p>
                </div>
                <div className="flex gap-4 justify-center pt-4">
                  <button onClick={handleClearResume} className="px-6 py-3 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl font-bold uppercase tracking-wider transition-colors">
                    DISCARD
                  </button>
                  <button onClick={handleResumeSession} className="px-6 py-3 bg-amber-500 hover:bg-amber-400 text-zinc-950 rounded-xl font-bold uppercase tracking-wider transition-colors">
                    RESUME
                  </button>
                </div>
              </motion.div>
            ) : (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 shadow-xl"
              >
                <h2 className="text-xl font-bold mb-4 text-zinc-100">Configure Session</h2>
                <form onSubmit={handleStartSession} className="space-y-4">
                  <div>
                    <label className="block text-sm font-semibold text-zinc-300 mb-1">Parent Output Directory</label>
                    <input
                      type="text"
                      value={outputDirectory}
                      onChange={(e) => setOutputDirectory(e.target.value)}
                      placeholder="e.g. D:\Jewellery\Stock"
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-amber-500 font-mono"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-zinc-300 mb-1">Session Name</label>
                    <input
                      type="text"
                      value={sessionName}
                      onChange={(e) => setSessionName(e.target.value)}
                      placeholder="e.g. Session_2026_08_14"
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-amber-500"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-zinc-300 mb-1">Category (Parent Folder)</label>
                    <input
                      type="text"
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      placeholder="e.g. EARRING"
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-amber-500 uppercase"
                      required
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-6 py-3 bg-amber-500 hover:bg-amber-400 text-zinc-950 rounded-xl font-bold uppercase tracking-wider transition-colors"
                  >
                    Start Session
                  </button>
                </form>
              </motion.div>
            )
          ) : (
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              className="space-y-6"
            >
              <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 shadow-xl flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold text-emerald-400">SESSION ACTIVE</h2>
                  <div className="flex gap-4 mt-2">
                    <p className="text-sm text-zinc-300 font-semibold">{sessionName}</p>
                    <span className="text-zinc-600">|</span>
                    <p className="text-sm text-amber-500 font-bold uppercase">{category}</p>
                  </div>
                </div>
                
                <div className="text-right">
                  <div className="bg-zinc-950 border border-zinc-800 rounded-lg px-4 py-2 text-center">
                    <p className="text-xs text-zinc-500 uppercase font-bold tracking-widest">BATCH {currentBatchIndex.toString().padStart(3, '0')}</p>
                    <p className="text-lg font-black text-white">{batchItems.length} <span className="text-sm text-zinc-400">/ 10</span></p>
                  </div>
                </div>
              </div>
              
              {batchItems.length >= 10 && (
                <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-2xl p-6 text-center space-y-4">
                  <h3 className="text-emerald-400 font-bold text-lg">BATCH {currentBatchIndex.toString().padStart(3, '0')} READY</h3>
                  <p className="text-zinc-300">{batchItems.length} / 10 ITEMS</p>
                  <button onClick={handleSaveBatch} className="px-8 py-3 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black rounded-xl uppercase tracking-widest transition-all shadow-[0_0_20px_rgba(16,185,129,0.3)]">
                    SAVE BATCH
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                
                {/* QR and Mobile Status */}
                <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 shadow-xl flex flex-col items-center justify-center text-center space-y-6">
                  <div className="space-y-2">
                    <h3 className="text-lg font-bold text-zinc-100 flex items-center justify-center gap-2">
                      <Smartphone className="w-5 h-5" /> PHONE CONNECTION
                    </h3>
                    
                    {mobileState === 'disconnected' || mobileState === 'error' ? (
                      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-red-500 bg-red-500/10 px-3 py-1 rounded-full">
                        <div className="w-2 h-2 rounded-full bg-red-500"></div> Phone Not Connected
                      </span>
                    ) : mobileState === 'connecting' ? (
                      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-400 bg-amber-400/10 px-3 py-1 rounded-full">
                        <div className="w-2 h-2 rounded-full bg-amber-400 animate-pulse"></div> Connecting...
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-400 bg-emerald-400/10 px-3 py-1 rounded-full">
                        <CheckCircle2 className="w-4 h-4" /> Camera Ready
                      </span>
                    )}
                  </div>

                  <div className="bg-white p-3 rounded-xl shadow-inner inline-block">
                    <QRCodeSVG value={connectionUrl} size={180} />
                  </div>
                  
                  <button 
                    onClick={handleCopyLink}
                    className="flex items-center gap-2 text-xs font-mono text-zinc-400 bg-zinc-950 px-4 py-2 rounded-lg border border-zinc-800 hover:text-amber-500 transition-colors"
                  >
                    <Copy className="w-3 h-3" /> Copy Connection Link
                  </button>
                  
                  {batchItems.length > 0 && batchItems.length < 10 && (
                    <button onClick={handleSaveBatch} className="text-xs text-zinc-500 hover:text-zinc-300 underline mt-4">
                      Force Save Partial Batch
                    </button>
                  )}
                </div>

                {/* Capture and Review UI */}
                <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 shadow-xl flex flex-col">
                  <div className="flex-1 flex flex-col items-center justify-center space-y-6">
                    {capturedPreview ? (
                      <div className="w-full space-y-4">
                        <div className="flex items-center justify-between mb-2">
                           <h3 className="font-bold text-zinc-400 flex items-center gap-2">
                             <CheckCircle2 className="w-5 h-5 text-emerald-400" /> CAPTURED
                           </h3>
                           <span className="text-xs font-mono text-zinc-500">Item {(savedItemsTotal.length + 1).toString().padStart(4, '0')}</span>
                        </div>
                        
                        <div className="aspect-square w-full bg-black rounded-xl overflow-hidden border border-zinc-700 relative">
                          <img 
                            src={capturedPreview} 
                            alt="Captured" 
                            className="w-full h-full object-contain" 
                          />
                        </div>
                        
                        <div className="pt-2 flex flex-col gap-3">
                          
                          {currentStep === 'review' ? (
                            <>
                              <button
                                type="button"
                                onClick={() => setCurrentStep('barcode')}
                                className="w-full py-4 rounded-xl font-black text-sm uppercase tracking-widest transition-all bg-emerald-600 hover:bg-emerald-500 text-white shadow-[0_0_15px_rgba(16,185,129,0.3)] hover:shadow-[0_0_25px_rgba(16,185,129,0.5)]"
                              >
                                Accept Photo
                              </button>
                              <button
                                type="button"
                                onClick={() => { setCapturedPreview(null); setCurrentStep('capture'); }}
                                className="w-full py-3 rounded-xl font-bold text-sm uppercase tracking-widest transition-all bg-zinc-800 hover:bg-zinc-700 text-zinc-300"
                              >
                                Capture Again (Discard)
                              </button>
                            </>
                          ) : currentStep === 'barcode' ? (
                            <div className="space-y-4">
                              <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-4 text-center">
                                <Barcode className="w-8 h-8 text-amber-500 mx-auto mb-2" />
                                <h4 className="text-sm font-bold text-zinc-300 mb-2">SCAN BARCODE</h4>
                                <input 
                                  autoFocus
                                  value={barcodeValue}
                                  onChange={e => setBarcodeValue(e.target.value.toUpperCase())}
                                  placeholder="Scan or type..."
                                  className="w-full text-center bg-zinc-900 border border-zinc-700 rounded-lg px-4 py-3 font-mono text-lg text-white focus:outline-none focus:border-amber-500"
                                />
                                {savedItemsTotal.some(i => i.barcode === barcodeValue) && (
                                  <p className="text-red-500 text-xs font-bold mt-2 animate-pulse">DUPLICATE BARCODE</p>
                                )}
                              </div>
                              <div className="flex gap-3">
                                <button
                                  type="button"
                                  onClick={() => setBarcodeValue('')}
                                  className="flex-1 py-3 rounded-xl font-bold text-sm uppercase tracking-widest transition-all bg-zinc-800 hover:bg-zinc-700 text-zinc-300"
                                >
                                  Rescan
                                </button>
                                <button
                                  type="button"
                                  onClick={handleSaveItem}
                                  disabled={!barcodeValue || savedItemsTotal.some(i => i.barcode === barcodeValue)}
                                  className="flex-1 py-3 rounded-xl font-black text-sm uppercase tracking-widest transition-all disabled:bg-zinc-800 disabled:text-zinc-600 bg-amber-500 hover:bg-amber-400 text-zinc-950"
                                >
                                  Save Item
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="py-8 text-center">
                              <div className="w-8 h-8 border-4 border-amber-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                              <p className="text-amber-500 font-bold">Saving Item...</p>
                            </div>
                          )}
                          
                        </div>
                      </div>
                    ) : (
                      <div className="text-center space-y-4">
                        <Camera className="w-16 h-16 text-zinc-700 mx-auto" />
                        {isCapturing ? (
                          <p className="text-amber-500 font-bold animate-pulse">Waiting for camera...</p>
                        ) : captureTimeout ? (
                          <div className="space-y-2">
                            <p className="text-red-400 font-bold">Capture timed out.</p>
                            <p className="text-sm text-zinc-500">Ensure the phone is active and unlocked.</p>
                          </div>
                        ) : (
                          <p className="text-zinc-500">Ready for next capture.</p>
                        )}
                      </div>
                    )}
                  </div>

                  {!capturedPreview && (
                    <div className="pt-6 mt-6 border-t border-zinc-800">
                      <button
                        onClick={handleCapture}
                        disabled={mobileState !== 'ready' || isCapturing}
                        className="w-full py-4 rounded-xl font-black text-lg uppercase tracking-widest transition-all
                          disabled:bg-zinc-800 disabled:text-zinc-600 disabled:cursor-not-allowed
                          bg-amber-500 hover:bg-amber-400 text-zinc-950 active:scale-95 shadow-[0_0_20px_rgba(245,158,11,0.2)] hover:shadow-[0_0_30px_rgba(245,158,11,0.4)]"
                      >
                        {captureTimeout ? 'Try Again' : isCapturing ? 'Capturing...' : 'Capture Image'}
                      </button>
                    </div>
                  )}
                </div>

              </div>
            </motion.div>
          )}
        </div>
      </main>
    </div>
  );
};
