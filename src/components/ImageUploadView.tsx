import React, { useState, useEffect, useRef } from 'react';
import QRCode from 'qrcode';
import { DigitizerState, ProcessedItem } from '../types';
import { getVectorStockPlaceholder } from '../data/SampleData';
import { 
  Upload, 
  Image as ImageIcon, 
  FolderOpen, 
  UploadCloud, 
  CheckCircle2, 
  Trash2, 
  X, 
  Zap, 
  FolderPlus,
  Play,
  RotateCcw,
  Smartphone,
  Video,
  ExternalLink,
  Users,
  Check,
  AlertCircle,
  HelpCircle,
  Clock,
  Edit,
  Copy,
  CameraOff
} from 'lucide-react';
import { CaptureSessionService, ConnectedDevice, CaptureRecord } from '../services/CaptureSessionService';
import { motion, AnimatePresence } from 'motion/react';

interface ImageUploadViewProps {
  state: DigitizerState;
  onImagesSelected: (files: FileList | File[]) => void;
  onRemoveUploadItem: (index: number) => void;
  onClearSession: () => void;
  onTabChange: (tab: DigitizerState['activeTab']) => void;
  onStartProcessingBatch: (mode: 'standard' | 'ai') => void;
  onUpdateItem: (index: number, updatedFields: Partial<ProcessedItem>) => void;
  activeSessionId: string | null;
  connectedDevices: ConnectedDevice[];
  onStartCaptureSession: () => void;
  onCloseCaptureSession: () => void;
}

export const ImageUploadView: React.FC<ImageUploadViewProps> = ({
  state,
  onImagesSelected,
  onRemoveUploadItem,
  onClearSession,
  onTabChange,
  onStartProcessingBatch,
  onUpdateItem,
  activeSessionId,
  connectedDevices,
  onStartCaptureSession,
  onCloseCaptureSession
}) => {
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  // Active Capture Session state
  const [localCamActive, setLocalCamActive] = useState(false);
  const [localSkuInput, setLocalSkuInput] = useState('');
  const [localCamError, setLocalCamError] = useState('');
  const [linkCopied, setLinkCopied] = useState(false);
  const [localQrDataUrl, setLocalQrDataUrl] = useState('');
  const [webcamSaving, setWebcamSaving] = useState(false);
  const [lastWebcamSaved, setLastWebcamSaved] = useState('');



  const localVideoRef = useRef<HTMLVideoElement>(null);
  const localCanvasRef = useRef<HTMLCanvasElement>(null);
  const localStreamRef = useRef<MediaStream | null>(null);

  const sessionLink = activeSessionId ? CaptureSessionService.getSessionLink(activeSessionId) : '';

  // Generate a highly reliable offline base64 QR Code locally
  useEffect(() => {
    if (sessionLink) {
      QRCode.toDataURL(sessionLink, { width: 300, margin: 2, errorCorrectionLevel: 'M' })
        .then(url => {
          setLocalQrDataUrl(url);
        })
        .catch(err => {
          console.error("Local QR Code Generation Failed:", err);
        });
    } else {
      setLocalQrDataUrl('');
    }
  }, [sessionLink]);

  const desktopBufferRef = useRef<string>('');
  const desktopLastKeyTimeRef = useRef<number>(0);

  const localCamActiveRef = useRef(false);
  const triggerWebcamCaptureWithSkuRef = useRef<(sku: string) => void>(() => {});

  // Keep refs updated:
  useEffect(() => { localCamActiveRef.current = localCamActive; }, [localCamActive]);
  useEffect(() => { triggerWebcamCaptureWithSkuRef.current = triggerWebcamCaptureWithSku; });

  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (document.activeElement?.tagName === 'INPUT') {
        const inputEl = document.activeElement as HTMLInputElement;
        if (inputEl.type === 'text' && inputEl.id !== 'gun-scan-receiver') return;
      }

      const now = Date.now();
      const delay = now - desktopLastKeyTimeRef.current;
      desktopLastKeyTimeRef.current = now;

      if (e.key === 'Enter') {
        const code = desktopBufferRef.current.trim().toUpperCase();
        desktopBufferRef.current = '';
        if (code.length >= 3) {
          e.preventDefault();
          // Play beep
          try {
            const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.connect(gain); gain.connect(ctx.destination);
            osc.frequency.value = 885;
            gain.gain.setValueAtTime(0.08, ctx.currentTime);
            osc.start(); osc.stop(ctx.currentTime + 0.1);
          } catch (_) {}
          
          if (localCamActiveRef.current) {
            triggerWebcamCaptureWithSkuRef.current(code);
          } else {
            setLocalSkuInput(code);
          }
        }
      } else if (e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) {
        if (delay > 200) desktopBufferRef.current = '';
        desktopBufferRef.current += e.key;
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, []); // Empty deps — register once only

  const triggerWebcamCaptureWithSku = async (sku: string) => {
    const video = localVideoRef.current;
    const canvas = localCanvasRef.current;
    if (!video || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = 800;
    canvas.height = 800;
    const size = Math.min(video.videoWidth, video.videoHeight);
    const sx = (video.videoWidth - size) / 2;
    const sy = (video.videoHeight - size) / 2;
    ctx.drawImage(video, sx, sy, size, size, 0, 0, 800, 800);
    const base64 = canvas.toDataURL('image/jpeg', 0.85);

    if (activeSessionId) {
      await CaptureSessionService.addCaptureRecord(activeSessionId, sku, base64);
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
      onImagesSelected(e.dataTransfer.files);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onImagesSelected(e.target.files);
    }
  };

  const triggerFileSelect = () => {
    fileInputRef.current?.click();
  };

  const triggerFolderSelect = () => {
    folderInputRef.current?.click();
  };

  const handleStartCaptureSession = async () => {
    onStartCaptureSession();
  };

  const handleCloseCaptureSession = () => {
    onCloseCaptureSession();
    stopLocalCamera();
  };

  // Local Webcam simulator
  const startLocalCamera = async () => {
    setLocalCamError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 640 }, audio: false });
      localStreamRef.current = stream;
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
        localVideoRef.current.play();
        setLocalCamActive(true);
      }
    } catch (err) {
      setLocalCamError('Webcam access failed. You can still import captured files manually below.');
    }
  };

  const stopLocalCamera = () => {
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(t => t.stop());
      localStreamRef.current = null;
    }
    setLocalCamActive(false);
  };

  const handleLocalWebcamCapture = async () => {
    const video = localVideoRef.current;
    const canvas = localCanvasRef.current;
    if (!video || !canvas) return;

    const sku = localSkuInput.trim().toUpperCase() || 'SIM-' + Math.floor(1000 + Math.random() * 9000);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = 800;
    canvas.height = 800;
    const size = Math.min(video.videoWidth, video.videoHeight);
    const sx = (video.videoWidth - size) / 2;
    const sy = (video.videoHeight - size) / 2;
    ctx.drawImage(video, sx, sy, size, size, 0, 0, 800, 800);
    const base64 = canvas.toDataURL('image/jpeg', 0.85);

    if (!activeSessionId) {
      setLocalCamError('No active session. Please start a capture session first.');
      return;
    }

    setWebcamSaving(true);
    try {
      await CaptureSessionService.addCaptureRecord(activeSessionId, sku, base64);
      setLastWebcamSaved(sku);
      setLocalSkuInput('');
      // Clear success message after 3 seconds
      setTimeout(() => setLastWebcamSaved(''), 3000);
    } catch (err: any) {
      setLocalCamError('Save failed: ' + (err?.message || 'Unknown error'));
    } finally {
      setWebcamSaving(false);
    }
  };

  const handleCopyLink = () => {
    if (sessionLink) {
      navigator.clipboard.writeText(sessionLink);
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2000);
    }
  };

  const totalFiles = state.processedItems.length;
  const pendingCount = state.processedItems.filter(i => i.bgStatus === 'Pending').length;
  const processedPercent = totalFiles > 0 ? Math.round(((totalFiles - pendingCount) / totalFiles) * 100) : 0;

  return (
    <div className="space-y-8 animate-fade-in">
      
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="text-3xl font-display font-semibold text-[#2C2C2C]">Media Upload & Capture</h2>
          <p className="text-gray-500 text-sm mt-1">
            Initiate a high-resolution cloud-paired capture session or drop static local photography files directly.
          </p>
        </div>
        
        <div className="flex gap-3">
          {/* Main Action: Bring up the beautiful V2 Capture Session */}
          {!activeSessionId ? (
            <button 
              onClick={handleStartCaptureSession}
              className="px-5 py-2.5 bg-[#2C2C2C] text-[#D4AF37] border border-[#2C2C2C] hover:bg-black rounded-xl text-xs font-bold active:scale-95 transition-all flex items-center gap-2 cursor-pointer shadow-md"
            >
              <Smartphone className="w-4 h-4 text-[#D4AF37] animate-pulse" /> Create Capture Session
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button 
                onClick={handleCloseCaptureSession}
                className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white border border-transparent rounded-xl text-xs font-bold active:scale-95 transition-all flex items-center gap-1.5 cursor-pointer shadow-md"
              >
                <X className="w-4 h-4" /> Close Capture Session
              </button>
              <button
                onClick={async () => {
                  try {
                    const captures = await CaptureSessionService.getCaptures(activeSessionId);
                    console.log('Manual fetch — captures found:', captures.length, captures.map(c => c.productId));
                    alert(`Found ${captures.length} captures in Firestore. Check console for details.`);
                  } catch (err) {
                    console.error('Manual fetch failed:', err);
                    alert('Fetch failed — check console for Firestore permission errors.');
                  }
                }}
                className="text-xs text-zinc-500 hover:text-zinc-800 underline px-3 py-1 font-sans cursor-pointer"
              >
                Debug: Check Sync ({activeSessionId})
              </button>
            </div>
          )}

          <input 
            type="file" 
            ref={folderInputRef}
            onChange={handleFileChange}
            multiple
            webkitdirectory=""
            className="hidden"
          />
          <button 
            onClick={triggerFolderSelect}
            className="px-4 py-2.5 border border-[#E5E5E5] rounded-xl text-xs font-semibold text-[#2C2C2C] bg-white hover:bg-gray-55/40 active:scale-95 transition-all flex items-center gap-1.5 cursor-pointer shadow-sm"
          >
            <FolderOpen className="w-4 h-4 text-gray-400" /> Catalog Folder
          </button>
        </div>
      </div>

      {/* Cloud Capture Sync UI Center */}
      <AnimatePresence>
        {activeSessionId && (
          <motion.div 
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="bg-white border border-[#D4AF37]/50 rounded-2xl overflow-hidden shadow-lg grid grid-cols-1 md:grid-cols-12"
          >
            {/* Left QR Code handshaking block */}
            <div className="md:col-span-5 p-6 bg-gradient-to-br from-amber-50/40 to-white border-r border-[#F0F0F0] flex flex-col justify-between gap-6">
              <div className="space-y-2">
                <span className="px-2.5 py-1 rounded bg-[#D4AF37]/15 text-[#D4AF37] border border-[#D4AF37]/20 text-[9px] font-mono font-bold uppercase tracking-wider block self-start w-fit">
                  Live Cloud Sync Session Active
                </span>
                <h3 className="text-lg font-bold text-[#2C2C2C] font-display">Active Capture Controller Pair</h3>
                <p className="text-xs text-gray-500 leading-relaxed">
                  Connect your handheld mobile camera instantly to transmit pictures wirelessly to this desktop digitizer sheet.
                </p>
              </div>

              {/* Unique Session Details Panel */}
              <div className="bg-gray-50/50 border border-gray-150 rounded-2xl p-4 space-y-4">
                
                {/* 1. Session ID */}
                <div className="space-y-1">
                  <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider block">Session ID</span>
                  <div className="flex items-center justify-between bg-white px-3 py-2 rounded-xl border border-gray-250">
                    <span className="text-sm font-black font-mono text-[#D4AF37] tracking-tight">{activeSessionId}</span>
                    <span className="text-[9px] font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-100">Live & Listening</span>
                  </div>
                </div>

                {/* 2. Session Link Card */}
                <div className="space-y-1.5">
                  <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider block">Session Link</span>
                  <div className="flex gap-2">
                    <input 
                      type="text" 
                      readOnly 
                      value={sessionLink} 
                      className="flex-1 min-w-0 bg-white text-[10px] font-mono font-medium text-gray-600 px-3 py-1.5 rounded-lg border border-gray-250 select-all overflow-hidden text-ellipsis"
                    />
                    <button 
                      onClick={handleCopyLink}
                      className="px-3 bg-white border border-[#E5E5E5] hover:bg-gray-50 text-gray-700 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors shrink-0"
                    >
                      {linkCopied ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-500" /> <span className="text-emerald-500">Copied!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3 text-gray-400" /> <span>Copy</span>
                        </>
                      )}
                    </button>
                    <a 
                      href={sessionLink} 
                      target="_blank" 
                      rel="noreferrer"
                      className="px-3 bg-[#2C2C2C] text-white hover:bg-black rounded-lg text-xs font-bold flex items-center justify-center gap-1 cursor-pointer shrink-0"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>

                {/* 3. Session QR Code */}
                <div className="space-y-1.5 pt-1 border-t border-gray-200/60">
                  <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider block">Session QR Code</span>
                  <div className="flex items-center gap-4 bg-white p-3 rounded-xl border border-gray-150">
                    <div className="p-1.5 bg-zinc-900 rounded-lg flex items-center justify-center shadow-inner shrink-0">
                      {localQrDataUrl ? (
                        <img 
                          src={localQrDataUrl} 
                          className="w-24 h-24 object-contain rounded" 
                          alt="Session connection QR" 
                        />
                      ) : (
                        <div className="w-24 h-24 bg-zinc-800 rounded animate-pulse" />
                      )}
                    </div>
                    <div className="space-y-1 my-auto">
                      <p className="text-[10px] text-gray-500 leading-snug">
                        Point your mobile camera at this QR code to connect and run the camera terminal on your phone.
                      </p>
                    </div>
                  </div>
                </div>

              </div>

              {/* Connected devices count */}
              <div className="pt-3 border-t border-[#F0F0F0] flex flex-col gap-2 text-xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-gray-600 font-semibold">
                    <Users className="w-4 h-4 text-gray-400" />
                    <span>Linked Lenses (Remote Devices):</span>
                  </div>
                  {connectedDevices.length === 0 ? (
                    <span className="text-gray-400 italic">Waiting...</span>
                  ) : (
                    <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 text-[10px] font-bold rounded-full font-mono">
                      {connectedDevices.length} Active
                    </span>
                  )}
                </div>

                {connectedDevices.length > 0 && (
                  <div className="space-y-1 bg-gray-50 p-2.5 rounded-xl border border-gray-100 max-h-[140px] overflow-y-auto font-sans">
                    {connectedDevices.map((dev) => (
                      <div key={dev.id} className="text-[10px] text-gray-600 flex items-center justify-between py-1 border-b border-gray-100/50 last:border-0 gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shrink-0"></div>
                          <span className="font-semibold text-gray-700 truncate font-mono" title={dev.name}>{dev.name}</span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            onClick={async () => {
                              if (activeSessionId) {
                                await CaptureSessionService.disconnectDevice(activeSessionId, dev.id);
                              }
                            }}
                            className="bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-zinc-700 px-1.5 py-0.5 rounded text-[8px] font-bold cursor-pointer transition-colors flex items-center gap-0.5"
                            title="Stop camera session sharing with this device"
                          >
                            <CameraOff className="w-2.5 h-2.5" /> Stop Sharing
                          </button>
                          <button
                            onClick={async () => {
                              if (activeSessionId) {
                                await CaptureSessionService.disconnectDevice(activeSessionId, dev.id);
                              }
                            }}
                            className="bg-rose-50 text-rose-600 border border-rose-150 hover:bg-rose-100 px-1.5 py-0.5 rounded text-[8px] font-bold cursor-pointer transition-colors flex items-center gap-0.5"
                            title="Disconnect and remove this device lens permanently"
                          >
                            <Trash2 className="w-2.5 h-2.5 shrink-0" /> Remove Lens
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Right Local Simulated Camera Console */}
            <div className="md:col-span-7 p-6 bg-[#FAFAFA] flex flex-col justify-between space-y-4">
              <div className="space-y-1.5">
                <h4 className="text-sm font-semibold text-[#2C2C2C]">Device Simulator (Alternate Terminal)</h4>
                <p className="text-xs text-gray-500">
                  Don't have a mobile device handy? Test the camera-linked V2 pipeline directly here using your web browser's camera.
                </p>
              </div>

              {localCamActive ? (
                <div className="flex flex-col sm:flex-row gap-4">
                  <div className="w-44 h-44 border-2 border-zinc-200 bg-black rounded-xl overflow-hidden relative">
                    <video ref={localVideoRef} className="w-full h-full object-cover scale-x-[-1]" playsInline muted />
                    <canvas ref={localCanvasRef} className="hidden" />
                  </div>
                  <div className="flex-1 space-y-3 font-sans">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold uppercase text-gray-400 leading-none">Simulated Product ID (Barcode):</label>
                      <input 
                        type="text" 
                        value={localSkuInput}
                        onChange={(e) => setLocalSkuInput(e.target.value)}
                        placeholder="e.g. STK302041" 
                        className="w-full bg-white border border-[#E5E5E5] px-3 py-2 rounded-lg text-xs font-bold text-[#2C2C2C]"
                      />
                    </div>
                    <div className="flex flex-col gap-2">
                      <div className="flex gap-2">
                        <button 
                          onClick={handleLocalWebcamCapture}
                          disabled={webcamSaving || !localCamActive}
                          className="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-zinc-950 text-xs font-bold rounded-lg cursor-pointer disabled:opacity-50"
                        >
                          {webcamSaving ? 'Saving...' : 'Capture Specimen'}
                        </button>
                        <button 
                          onClick={stopLocalCamera}
                          className="px-3 py-2 bg-white border border-[#E5E5E5] text-gray-550 text-xs font-semibold rounded-lg cursor-pointer"
                        >
                          Disable Cam
                        </button>
                      </div>
                      {lastWebcamSaved && (
                        <p className="text-xs text-emerald-600 font-semibold text-center mt-1">
                          ✓ Saved: {lastWebcamSaved}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center p-6 bg-white border border-dashed border-gray-200 rounded-xl space-y-3">
                  <Video className="w-7 h-7 text-gray-300" />
                  <p className="text-xs text-gray-500 font-semibold text-center">Use your built-in PC webcam or choose files below</p>
                  <button 
                    onClick={startLocalCamera}
                    className="px-3.5 py-1.5 bg-white border border-[#E5E5E5] text-gray-700 hover:bg-gray-50 text-[11px] font-bold rounded-lg cursor-pointer shadow-xs"
                  >
                    Activate Webcam Console
                  </button>
                  {localCamError && <p className="text-[10px] text-amber-500 font-semibold">{localCamError}</p>}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bento Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* Core Media Workspace (2/3 width) */}
        <div className="col-span-12 lg:col-span-8 space-y-6">
          
          <input 
            type="file" 
            ref={fileInputRef}
            onChange={handleFileChange}
            multiple
            accept="image/*"
            className="hidden"
          />

          {/* Fallback Drag & Drop static uploader */}
          <div 
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={triggerFileSelect}
            className={`border-2 border-dashed rounded-2xl py-12 px-6 flex flex-col items-center justify-center text-center transition-all duration-300 cursor-pointer relative group overflow-hidden ${
              isDragOver 
                ? 'border-[#D4AF37] bg-[#D4AF37]/5 scale-[0.99] shadow-inner' 
                : 'border-[#E5E5E5] hover:border-[#D4AF37] hover:bg-gray-55/40'
            }`}
          >
            <div className="absolute inset-0 opacity-[0.015] pointer-events-none" style={{ backgroundImage: 'radial-gradient(#d4af37 1px, transparent 1px)', backgroundSize: '16px 16px' }}></div>
            
            <div className="w-16 h-16 bg-[#D4AF37]/10 text-[#D4AF37] rounded-full flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-300">
              <UploadCloud className="w-7 h-7" />
            </div>
            
            <h3 className="text-base font-bold text-[#2C2C2C] mb-1 leading-none">Traditional Offline File Import</h3>
            <p className="text-gray-400 text-xs max-w-sm mb-4 leading-relaxed font-semibold">
              Drop static JPEG/PNG files. Filename will stand in as the primary ERP Key.
            </p>
            
            <span className="text-[10px] font-bold py-1 px-3 bg-[#F5F5F5] text-gray-500 rounded-lg">
              {totalFiles} Process Ready Items
            </span>
          </div>

          {/* SPECIFICATION: REPLACED UPLOADED GRID WITH CAPTURED RECORDS TABLE */}
          <div className="bg-white border border-[#E5E5E5] rounded-2xl overflow-hidden shadow-sm">
            <div className="p-5 border-b border-[#F5F5F5] flex justify-between items-center bg-[#FAFAFA]">
              <h4 className="text-sm font-semibold text-[#2C2C2C] flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#D4AF37]" /> Captured Records (Active Queue)
              </h4>
              <div className="flex items-center gap-4">
                <span className="text-xs text-gray-400 font-semibold font-mono">Count: {totalFiles}</span>
                {totalFiles > 0 && (
                  <button 
                    onClick={onClearSession}
                    className="text-xs text-red-500 hover:text-red-700 cursor-pointer font-bold"
                  >
                    Remove All
                  </button>
                )}
              </div>
            </div>

            {/* Robust Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-gray-100 bg-[#FAFAFA] text-[10px] text-gray-400 font-bold uppercase tracking-wider font-sans">
                    <th className="py-3.5 px-6">Product ID (QR Identity)</th>
                    <th className="py-3.5 px-4 w-32">Thumbnail</th>
                    <th className="py-3.5 px-4">Capture Source</th>
                    <th className="py-3.5 px-4">Ledger Status</th>
                    <th className="py-3.5 px-6 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50 font-sans text-xs">
                  {totalFiles === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-12 px-6 text-center text-gray-400 italic font-medium">
                        <div className="flex flex-col items-center justify-center gap-2 py-4">
                          <ImageIcon className="w-8 h-8 text-gray-300 animate-pulse" />
                          <span>No specimens in active queue. Scan QR codes and capture photos on your phone terminal to add them here in real-time, or import local files.</span>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    state.processedItems.map((item, index) => {
                      const isRemoteLive = item.originalImageUrl.startsWith('data:') || item.captureId;
                      return (
                        <tr key={index} className="hover:bg-gray-55/20 transition-colors">
                          <td className="py-4 px-6">
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-black text-gray-800 bg-gray-100 px-2 py-1 rounded">
                                {item.id || 'BLANK (ERP PENDING)'}
                              </span>
                              <button 
                                onClick={() => {
                                  const key = prompt("Manually re-key Product ID:", item.id);
                                  if (key !== null) {
                                    onUpdateItem(index, { id: key.trim().toUpperCase() });
                                  }
                                }}
                                className="p-1 hover:bg-[#D4AF37]/10 text-gray-450 hover:text-[#D4AF37] rounded"
                                title="Re-key ID"
                              >
                                <Edit className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="w-12 h-12 rounded-lg border border-gray-100 bg-black flex items-center justify-center overflow-hidden">
                              <img 
                                src={item.originalImageUrl || getVectorStockPlaceholder(index)} 
                                className="max-w-[90%] max-h-[90%] object-contain" 
                                referrerPolicy="no-referrer"
                                alt={item.imageName} 
                              />
                            </div>
                          </td>
                          <td className="py-4 px-4 text-gray-500 font-mono text-[11px]">
                            {isRemoteLive ? (
                              <span className="text-emerald-600 font-bold flex items-center gap-1">
                                <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full"></span> Cloud Capture Lens
                              </span>
                            ) : (
                              <span className="text-gray-500 flex items-center gap-1">
                                <FolderOpen className="w-3 h-3" /> Drag & Drop File
                              </span>
                            )}
                          </td>
                          <td className="py-4 px-4">
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide bg-amber-50 text-amber-600 border border-amber-150">
                              PENDING SYNC
                            </span>
                          </td>
                          <td className="py-4 px-6 text-right">
                            <button 
                              onClick={() => onRemoveUploadItem(index)}
                              className="p-1.5 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                              title="Delete record"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Progress and trigger action footer inside table board */}
            <div className="p-5 bg-[#FAFAFA] border-t border-[#F5F5F5] flex flex-col sm:flex-row items-center justify-between gap-4 font-sans">
              <span className="text-xs text-gray-550 font-semibold">
                Queue contains <strong className="text-gray-800">{totalFiles} items</strong> ready for high-throughput isolation
              </span>
              <div className="flex flex-wrap gap-3">
                {/* Button 2 [Automate] */}
                <button 
                  onClick={() => onStartProcessingBatch('standard')}
                  disabled={totalFiles === 0}
                  className={`font-semibold text-xs py-2.5 px-5 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 cursor-pointer flex items-center gap-1.5 active:scale-95 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-xs`}
                  title="Run offline background removal, white flattening and matching"
                >
                  <Play className="w-3.5 h-3.5 text-gray-400 fill-current" />
                  Automate
                </button>


              </div>
            </div>
          </div>

        </div>

        {/* Right side status column */}
        <div className="col-span-12 lg:col-span-4 space-y-6">
          
          {/* Progress overview */}
          <div className="bg-white border border-[#E5E5E5] rounded-2xl p-6 shadow-sm">
            <div className="flex justify-between items-start mb-4">
              <div>
                <h4 className="font-semibold text-sm text-[#2C2C2C] leading-none">Integration Monitor</h4>
                <p className="text-[10px] text-gray-400 mt-1 italic">Real-time sync telemetry</p>
              </div>
              <span className="text-xl font-bold font-serif text-[#D4AF37]">{processedPercent}%</span>
            </div>

            {/* Micro bar */}
            <div className="w-full h-2 bg-[#F5F5F5] rounded-full overflow-hidden mb-4 font-mono">
              <div 
                className="h-full bg-gradient-to-r from-[#D4AF37] to-[#FFE088] transition-all duration-500 ease-out" 
                style={{ width: `${processedPercent}%` }}
              ></div>
            </div>

            {/* Quick stats panel */}
            <div className="grid grid-cols-2 gap-4 mt-4 font-sans">
              <div className="p-3 bg-white border border-[#E5E5E5] rounded-xl shadow-sm">
                <p className="text-[9px] uppercase tracking-wider text-gray-400 font-bold mb-1">TOTAL IMPORT</p>
                <p className="text-base font-bold text-[#2C2C2C] font-mono">{totalFiles}</p>
              </div>
              <div className="p-3 bg-white border border-[#E5E5E5] rounded-xl shadow-sm">
                <p className="text-[9px] uppercase tracking-wider text-gray-400 font-bold mb-1">REMAINING</p>
                <p className="text-base font-bold text-[#D4AF37] font-mono animate-pulse">{pendingCount}</p>
              </div>
            </div>
          </div>

          {/* Guidelines on correct V2 flow */}
          <div className="bg-[#2C2C2C] text-white rounded-2xl p-6 shadow-xl relative overflow-hidden font-sans">
            <div className="relative z-10 flex flex-col gap-4">
              <div className="flex items-center gap-2 text-[#D4AF37]">
                <Zap className="w-5 h-5 fill-current" />
                <span className="text-xs font-bold uppercase tracking-widest leading-none">PROFESSIONAL WORKFLOW V2</span>
              </div>
              
              <h5 className="font-bold text-sm text-white leading-tight">No QRs In Photography</h5>
              <p className="text-xs text-gray-300 leading-relaxed">
                The new Capture Session workflow operates separately. Scan item tags with your phone browser, photograph the item, and the Cloud connects the pairs with zero sticker residue in the output files!
              </p>
              
              <ul className="space-y-2.5 pt-3 border-t border-gray-700 text-gray-300">
                <li className="flex items-start gap-2 text-[10px] font-medium">
                  <span className="text-[#D4AF37]">✦</span> Step 1: Link phone camera lens with Session QR
                </li>
                <li className="flex items-start gap-2 text-[10px] font-medium">
                  <span className="text-[#D4AF37]">✦</span> Step 2: Use phone to scan physical barcode sticker
                </li>
                <li className="flex items-start gap-2 text-[10px] font-medium">
                  <span className="text-[#D4AF37]">✦</span> Step 3: Take clean photo without sticker in shot
                </li>
                <li className="flex items-start gap-2 text-[10px] font-medium">
                  <span className="text-[#D4AF37]">✦</span> Step 4: Run batch isolation to get pure e-commerce assets!
                </li>
              </ul>
            </div>
          </div>

        </div>
      </div>



    </div>
  );
};
