// CRITICAL NOTE: Mobile camera and barcode QR scanning requires a secure origin (HTTPS/localhost).
// If connecting a remote phone, please serve the application over HTTPS, otherwise browser camera API is blocked.
import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import jsQR from 'jsqr';
import { Html5Qrcode } from 'html5-qrcode';
import { 
  Camera, 
  Check, 
  RefreshCw, 
  ScanLine, 
  Smartphone, 
  CheckCircle2, 
  X, 
  ShieldCheck, 
  PartyPopper,
  Zap,
  RotateCcw
} from 'lucide-react';
import { CaptureSessionService } from '../services/CaptureSessionService';
import { useHardwareScanner } from '../hooks/useHardwareScanner';

interface CaptureTerminalViewProps {
  sessionId: string;
  onSessionFinished?: () => void;
}

export const CaptureTerminalView: React.FC<CaptureTerminalViewProps> = ({
  sessionId,
  onSessionFinished
}) => {
  const [currentStep, setCurrentStep] = useState<'register' | 'scan' | 'photo' | 'confirm' | 'saving' | 'finished' | 'closed'>('register');
  const [deviceName, setDeviceName] = useState('');
  const [deviceId] = useState(() => 'dev_' + Math.random().toString(36).substr(2, 9));
  const [productId, setProductId] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState('');
  const [scanError, setScanError] = useState('');
  const [isInitializingCamera, setIsInitializingCamera] = useState(false);
  const [lastSavedId, setLastSavedId] = useState('');
  const [saveError, setSaveError] = useState('');
  const [sessionCaptures, setSessionCaptures] = useState<any[]>([]);
  const [scanMode, setScanMode] = useState<'qr' | 'barcode'>('qr');

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const html5QrcodeRef = useRef<Html5Qrcode | null>(null);
  const isScanningRef = useRef(false);

  const hardwareInputRef = useRef<HTMLInputElement>(null);
  const [autoFocusLock, setAutoFocusLock] = useState(true);

  // Auto-focus lock to support physical USB/Bluetooth barcode guns fluidly
  useEffect(() => {
    if (currentStep === 'scan' && autoFocusLock) {
      const focusInterval = setInterval(() => {
        if (document.activeElement !== hardwareInputRef.current && hardwareInputRef.current) {
          hardwareInputRef.current.focus();
        }
      }, 800);
      return () => clearInterval(focusInterval);
    }
  }, [currentStep, autoFocusLock]);

  useHardwareScanner({
    active: true,
    onScan: (code) => {
      // Elegant system validation beep sound
      try {
        const context = new (window.AudioContext || (window as any).webkitAudioContext)();
        if (context.state === 'suspended') context.resume();
        const osc = context.createOscillator();
        const gain = context.createGain();
        osc.connect(gain);
        gain.connect(context.destination);
        osc.type = 'sine';
        osc.frequency.value = 1000;
        gain.gain.setValueAtTime(0.08, context.currentTime);
        osc.start();
        osc.stop(context.currentTime + 0.12);
      } catch (_) {}

      if (currentStep === 'scan') {
        setProductId(code);
        stopCamera();
        setCurrentStep('photo');
      } else if (currentStep === 'photo') {
        setProductId(code);
      } else if (currentStep === 'confirm') {
        const oldSku = productId;
        const oldPhoto = photoDataUrl; // capture before clearing
        
        // Compress then save in background
        compressImageForFirestore(oldPhoto, 350).then(compressed => {
          return CaptureSessionService.addCaptureRecord(sessionId, oldSku, compressed);
        }).then(() => {
          setLastSavedId(oldSku);
        }).catch(err => {
          console.error('Cascade background save failed:', err);
        });

        setProductId(code);
        setPhotoDataUrl('');
        stopCamera();
        setCurrentStep('photo');
      }
    }
  });

  // Initialize and register device
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalName = deviceName.trim() || 'Mobile Scanner Daemon';
    await CaptureSessionService.connectDevice(sessionId, finalName, deviceId);
    setCurrentStep('scan');
  };

  // Subscriptions for capturing state and connected devices
  useEffect(() => {
    if (currentStep === 'register' || !sessionId) return;

    const unsubSession = CaptureSessionService.subscribeToSession(sessionId, (session) => {
      if (!session) {
        setCurrentStep('register');
        return;
      }
      
      const isStillConnected = session.connectedDevices?.some(d => d.id === deviceId);
      if (!isStillConnected) {
        setCurrentStep('register');
      }
    });

    const unsubCaptures = CaptureSessionService.subscribeToCaptures(sessionId, (captures) => {
      setSessionCaptures(captures);
    });

    return () => {
      unsubSession();
      unsubCaptures();
    };
  }, [currentStep, sessionId, deviceId]);

  // Synchronized camera & scanner controllers
  useEffect(() => {
    const syncCameraState = async () => {
      await stopScanner();
      stopCamera();

      if (currentStep === 'scan') {
        await startScanner();
      } else if (currentStep === 'photo') {
        await startCamera();
      }
    };

    syncCameraState();

    return () => {
      stopScanner();
      stopCamera();
    };
  }, [currentStep, scanMode]);

  const compressImageForFirestore = (base64DataUrl: string, maxSizeKB: number = 400): Promise<string> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        let quality = 0.75;
        let width = img.width;
        let height = img.height;
        
        // Downscale if large
        const maxDim = 800;
        if (width > maxDim || height > maxDim) {
          const scale = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * scale);
          height = Math.round(height * scale);
        }
        
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) { resolve(base64DataUrl); return; }
        ctx.drawImage(img, 0, 0, width, height);
        
        // Try progressively lower quality until under maxSizeKB
        const tryCompress = (q: number) => {
          const compressed = canvas.toDataURL('image/jpeg', q);
          const sizeKB = Math.round((compressed.length * 3) / 4 / 1024);
          if (sizeKB <= maxSizeKB || q <= 0.25) {
            resolve(compressed);
          } else {
            tryCompress(q - 0.1);
          }
        };
        tryCompress(quality);
      };
      img.onerror = () => resolve(base64DataUrl);
      img.src = base64DataUrl;
    });
  };

  const startScanner = async () => {
    if (isScanningRef.current) return;
    setIsInitializingCamera(true);
    setScanError('');
    
    // Robust polling loop to ensure container element is fully mounted and ready in the DOM
    let container = null;
    for (let i = 0; i < 25; i++) {
      container = document.getElementById('qr-reader');
      if (container) break;
      await new Promise(resolve => setTimeout(resolve, 100));
    }

    if (!container) {
      setScanError('QR Reader viewport container not found. Please rotate your screen or tap Retry Connection.');
      setIsInitializingCamera(false);
      return;
    }

    try {
      // Clear container child elements to ensure clean slate for Html5Qrcode initialization
      container.innerHTML = '';

      // Force permission check prior to initialization and handle SSL requirement
      await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });

      const html5Qrcode = new Html5Qrcode("qr-reader");
      html5QrcodeRef.current = html5Qrcode;

      await html5Qrcode.start(
        { facingMode: "environment" },
        {
          fps: 15,
          aspectRatio: 1.0, // force square 1:1 format (critical for mobile qr target sizing)
          qrbox: (width, height) => {
            const size = Math.min(width, height) * 0.75;
            return { width: size, height: size };
          }
        },
        (decodedText) => {
          if (decodedText && decodedText.trim()) {
            // Elegant validation beep
            try {
              const context = new (window.AudioContext || (window as any).webkitAudioContext)();
              if (context.state === 'suspended') {
                context.resume();
              }
              const osc = context.createOscillator();
              const gain = context.createGain();
              osc.connect(gain);
              gain.connect(context.destination);
              osc.type = 'sine';
              osc.frequency.value = 880;
              gain.gain.setValueAtTime(0.08, context.currentTime);
              osc.start();
              osc.stop(context.currentTime + 0.1);
            } catch (e) {
              console.warn('Audio feedback blocked:', e);
            }

            setProductId(decodedText.trim());
            
            // Stop scanning and transit to photo
            html5Qrcode.stop().then(() => {
              isScanningRef.current = false;
              setCurrentStep('photo');
            }).catch(stopErr => {
              console.error("Scanner stop error:", stopErr);
              isScanningRef.current = false;
              setCurrentStep('photo');
            });
          }
        },
        () => {
          // Frame scanner failed silently to ignore false results
        }
      );

      isScanningRef.current = true;
      setIsInitializingCamera(false);
    } catch (err: any) {
      console.error('Html5Qrcode startup failed:', err);
      setScanError(err?.message || "Failed to launch laser scan reader. Note: Remote camera scanning requires HTTPS. Verify your camera permissions.");
      setIsInitializingCamera(false);
    }
  };

  const stopScanner = async () => {
    isScanningRef.current = false;
    if (html5QrcodeRef.current) {
      const scanner = html5QrcodeRef.current;
      html5QrcodeRef.current = null;
      try {
        await scanner.stop();
      } catch (err) {
        console.warn("Cleaned up scanner instance that was not active or already stopped:", err);
      }
    }
  };

  const startCamera = async () => {
    setIsInitializingCamera(true);
    setScanError('');
    try {
      if (streamRef.current) {
        stopCamera();
      }
      
      const constraints: MediaStreamConstraints = {
        video: { 
          facingMode: 'environment',
          width: { ideal: 1280 },
          height: { ideal: 1280 }
        },
        audio: false
      };
      
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = stream;
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.setAttribute('playsinline', 'true');
        await videoRef.current.play();
      }

      setIsInitializingCamera(false);
    } catch (err: any) {
      console.error('Camera capture lookup failed:', err);
      setScanError('Camera access denied or unavailable. Please grant permissions.');
      setIsInitializingCamera(false);
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
  };

  // Step B: Take Product Photo
  const handleTakePhoto = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = 800;
    canvas.height = 800;
    
    // Crop center square to match marketplace photography proportions (1:1)
    const minDim = Math.min(video.videoWidth, video.videoHeight);
    const sx = (video.videoWidth - minDim) / 2;
    const sy = (video.videoHeight - minDim) / 2;

    ctx.drawImage(video, sx, sy, minDim, minDim, 0, 0, 800, 800);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    
    setPhotoDataUrl(dataUrl);
    stopCamera();
    setCurrentStep('confirm');
  };

  // Step C: Save and Upload live to Firestore Session
  const handleSaveCapture = async () => {
    setCurrentStep('saving');
    setSaveError('');
    try {
      const compressedPhoto = await compressImageForFirestore(photoDataUrl, 350);
      await CaptureSessionService.addCaptureRecord(sessionId, productId, compressedPhoto);
      setLastSavedId(productId);
      
      // Clear variables before re-looping
      setProductId('');
      setPhotoDataUrl('');
      setCurrentStep('scan');
    } catch (err: any) {
      setSaveError(err?.message || 'Failed to synchronize capture records to Desktop. Please check connection.');
      setCurrentStep('confirm');
    }
  };

  const handleDirectClose = () => {
    stopCamera();
    try {
      window.close();
    } catch (e) {
      console.error('Failed to close window natively:', e);
    }
    setCurrentStep('closed');
  };

  const handleFinishAndExit = async () => {
    setCurrentStep('saving');
    try {
      await CaptureSessionService.finishSession(sessionId);
      // Wait 2 seconds for desktop to receive the Firestore snapshot
      await new Promise(resolve => setTimeout(resolve, 2000));
    } catch (err) {
      console.error('Failed to finish session:', err);
    }
    handleDirectClose();
  };

  const handleSaveAndFinalize = async () => {
    setCurrentStep('saving');
    setSaveError('');
    try {
      const compressedPhoto = await compressImageForFirestore(photoDataUrl, 350);
      await CaptureSessionService.addCaptureRecord(sessionId, productId, compressedPhoto);
      await CaptureSessionService.finishSession(sessionId);
      // Wait 2 seconds for desktop to receive the Firestore snapshot
      await new Promise(resolve => setTimeout(resolve, 2000));
      handleDirectClose();
    } catch (err: any) {
      setSaveError(err?.message || 'Failed to finalize batch.');
      setCurrentStep('confirm');
    }
  };

  return (
    <div id="mob-capture-ctr" className="fixed inset-0 z-[100] bg-zinc-950 font-sans text-white overflow-y-auto flex flex-col justify-between">
      
      {/* Immersive Mobile Top Header */}
      <header className="px-5 py-4 bg-zinc-900 border-b border-zinc-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Smartphone className="w-5 h-5 text-[#D4AF37]" />
          <div>
            <h1 className="text-xs font-bold uppercase tracking-widest text-[#D4AF37]">Capture Terminal V2</h1>
            <p className="text-[9px] text-zinc-400 font-semibold font-mono">{sessionId}</p>
          </div>
        </div>
        <button 
          onClick={handleDirectClose}
          className="p-1 px-3 bg-zinc-800 text-xs text-zinc-300 rounded-lg hover:bg-zinc-700 active:scale-95 transition-all font-semibold"
        >
          Exit
        </button>
      </header>

      {/* Primary View Area */}
      <main className="flex-1 flex flex-col justify-center items-center p-5 max-w-md w-full mx-auto relative">
        <AnimatePresence mode="wait">
          
          {/* STEP 0: Device Registration */}
          {currentStep === 'register' && (
            <motion.div 
              key="register-view"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              className="w-full space-y-6 text-center"
            >
              <div className="w-16 h-16 bg-[#D4AF37]/10 text-[#D4AF37] rounded-full flex items-center justify-center mx-auto border border-[#D4AF37]/20 shadow-lg">
                <Smartphone className="w-8 h-8" />
              </div>
              <div>
                <h2 className="text-xl font-bold tracking-tight text-zinc-100">Connect Lens</h2>
                <p className="text-xs text-zinc-400 mt-2 leading-relaxed">
                  Register this handset or tablet as a secure physical inventory lens to start real-time cloud capture.
                </p>
              </div>

              <form onSubmit={handleRegister} className="space-y-4">
                <input 
                  type="text" 
                  value={deviceName}
                  onChange={(e) => setDeviceName(e.target.value)}
                  placeholder="e.g. Phone Camera Lens A" 
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-[#D4AF37] text-center font-semibold"
                  required
                />
                <button 
                  type="submit"
                  className="w-full py-3.5 bg-[#D4AF37] hover:bg-[#FFE088] text-zinc-950 rounded-xl text-xs font-bold uppercase tracking-wider transition-all scale-100 active:scale-98 shadow-md"
                >
                  Link Device
                </button>
              </form>

              <div className="flex items-center gap-2 text-[10px] text-zinc-500 justify-center">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Encrypted secure handshaking • Local processing node</span>
              </div>
            </motion.div>
          )}

          {/* STEP A & STEP B: Video Feed Frame */}
          {(currentStep === 'scan' || currentStep === 'photo') && (
            <motion.div 
              key="cam-container"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="w-full flex flex-col justify-between items-center h-full gap-4 max-h-[80vh]"
            >
              {/* Status Header */}
              <div className="text-center w-full">
                <h2 className="text-sm font-bold tracking-widest text-[#D4AF37] uppercase flex items-center justify-center gap-1.5 leading-none">
                  {currentStep === 'scan' ? (
                    <>
                      <ScanLine className="w-4 h-4 text-[#D4AF37] animate-pulse" /> SCAN PRODUCT BARCODE / QR
                    </>
                  ) : (
                    <>
                      <Camera className="w-4 h-4 text-[#D4AF37]" /> TAKE SPECMEN PHOTO
                    </>
                  )}
                </h2>
                <p className="text-[10px] text-zinc-400 mt-1 font-semibold">
                  {currentStep === 'scan' ? 'Align card inside guiding reticle' : `Paired ID: ${productId}`}
                </p>

                {currentStep === 'scan' && (
                  <div className="flex bg-zinc-900 border border-zinc-800 p-1 rounded-xl max-w-[270px] mx-auto mt-2.5 gap-1 shadow-inner">
                    <button
                      onClick={() => setScanMode('qr')}
                      className={`flex-1 py-1.5 text-[9px] font-bold uppercase rounded-lg cursor-pointer transition-all ${
                        scanMode === 'qr' 
                          ? 'bg-[#D4AF37] text-zinc-950 font-black shadow-md scale-[1.02]' 
                          : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-850'
                      }`}
                    >
                      🔳 Scan QR Code
                    </button>
                    <button
                      onClick={() => setScanMode('barcode')}
                      className={`flex-1 py-1.5 text-[9px] font-bold uppercase rounded-lg cursor-pointer transition-all ${
                        scanMode === 'barcode' 
                          ? 'bg-[#D4AF37] text-zinc-950 font-black shadow-md scale-[1.02]' 
                          : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-850'
                      }`}
                    >
                      ➖ Scan Barcode
                    </button>
                  </div>
                )}
              </div>

              {/* Real Camera Video Output */}
              <div className="w-full aspect-square border-4 border-zinc-800 bg-zinc-900 rounded-2xl relative overflow-hidden flex items-center justify-center shadow-lg">
                {isInitializingCamera ? (
                  <div className="flex flex-col items-center gap-3 text-zinc-400 text-xs">
                    <RefreshCw className="w-6 h-6 animate-spin text-[#D4AF37]" />
                    <span>Spinning up focal camera...</span>
                  </div>
                ) : scanError ? (
                  <div className="p-6 text-center text-xs text-rose-450 font-semibold space-y-3 font-sans">
                    <p className="leading-relaxed">{scanError}</p>
                    <button 
                      onClick={async () => {
                        setScanError('');
                        if (currentStep === 'scan') {
                          await stopScanner();
                          await startScanner();
                        } else if (currentStep === 'photo') {
                          stopCamera();
                          await startCamera();
                        }
                      }} 
                      className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 rounded-lg text-[10px] text-[#D4AF37] hover:text-[#FFE088] cursor-pointer font-bold uppercase tracking-wider transition-colors"
                    >
                      Retry Connection
                    </button>
                  </div>
                ) : null}

                <div 
                  id="qr-reader" 
                  className={`w-full h-full rounded-xl overflow-hidden ${currentStep === 'scan' ? 'block' : 'hidden'}`}
                />

                <video 
                  ref={videoRef}
                  className={`w-full h-full object-cover rounded-xl ${currentStep === 'photo' ? 'block' : 'hidden'}`}
                  playsInline
                  autoPlay
                  muted
                />
                
                {/* Background canvas for frame parsing (invisible but active in render tree to guarantee GPU buffer sync) */}
                <canvas 
                  ref={canvasRef} 
                  className="absolute pointer-events-none opacity-0 invisible"
                  style={{ width: '1px', height: '1px' }}
                />

                {/* Overlaid QR Target Rect */}
                {currentStep === 'scan' && !isInitializingCamera && !scanError && (
                  <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                    <div className={`border-2 border-[#D4AF37] border-dashed rounded-xl relative flex items-center justify-center animate-pulse shadow-[0_0_80px_rgba(212,175,55,0.15)] bg-[#D4AF37]/5 transition-all duration-300 ${
                      scanMode === 'barcode' ? 'w-[80%] h-24' : 'w-56 h-56'
                    }`}>
                      <div className="w-5 h-5 border-t-4 border-l-4 border-amber-300 absolute top-0 left-0"></div>
                      <div className="w-5 h-5 border-t-4 border-r-4 border-amber-300 absolute top-0 right-0"></div>
                      <div className="w-5 h-5 border-b-4 border-l-4 border-amber-300 absolute bottom-0 left-0"></div>
                      <div className="w-5 h-5 border-b-4 border-r-4 border-amber-300 absolute bottom-0 right-0"></div>
                      <span className="text-[9px] text-zinc-100 font-bold bg-[#D4AF37] px-2 py-0.5 rounded shadow-sm text-zinc-900 font-sans tracking-wide">
                        {scanMode === 'barcode' ? 'BARCODE GUIDE' : 'QR CODE GUIDE'}
                      </span>
                    </div>
                  </div>
                )}

                {/* Overlaid Camera Crosshairs */}
                {currentStep === 'photo' && !isInitializingCamera && (
                  <div className="absolute inset-0 pointer-events-none flex items-center justify-center border-2 border-zinc-800/10">
                    {/* Grid guidelines to keep photography aligned */}
                    <div className="absolute left-1/3 top-0 bottom-0 w-[0.5px] bg-zinc-400/20"></div>
                    <div className="absolute left-2/3 top-0 bottom-0 w-[0.5px] bg-zinc-400/20"></div>
                    <div className="absolute top-1/3 left-0 right-0 h-[0.5px] bg-zinc-400/20"></div>
                    <div className="absolute top-2/3 left-0 right-0 h-[0.5px] bg-zinc-400/20"></div>
                    <div className="w-16 h-16 border border-zinc-200/40 rounded-full flex items-center justify-center">
                      <div className="w-2 h-2 bg-zinc-200/55 rounded-full"></div>
                    </div>
                  </div>
                )}
              </div>

              {/* Action Controls */}
              <div className="w-full space-y-3">
                {currentStep === 'scan' && (
                  <div className="w-full bg-zinc-900 border border-zinc-800 p-3.5 rounded-xl space-y-3">
                    <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                      <span>🔌 HARDWARE SCANNER / MANUAL KEYPAD</span>
                      <label className="flex items-center gap-1.5 cursor-pointer text-[#D4AF37] hover:text-[#FFE088]">
                        <input 
                          type="checkbox" 
                          className="rounded bg-zinc-950 border-zinc-800 text-[#D4AF37] focus:ring-0 w-3.5 h-3.5 cursor-pointer"
                          checked={autoFocusLock}
                          onChange={(e) => setAutoFocusLock(e.target.checked)}
                        />
                        <span>Scanner Focus Lock</span>
                      </label>
                    </div>

                    <form 
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (productId.trim()) {
                          // Play sound beep
                          try {
                            const context = new (window.AudioContext || (window as any).webkitAudioContext)();
                            if (context.state === 'suspended') context.resume();
                            const osc = context.createOscillator();
                            const gain = context.createGain();
                            osc.connect(gain);
                            gain.connect(context.destination);
                            osc.type = 'sine';
                            osc.frequency.value = 950;
                            gain.gain.setValueAtTime(0.08, context.currentTime);
                            osc.start();
                            osc.stop(context.currentTime + 0.1);
                          } catch (err) {}
                          stopCamera();
                          setCurrentStep('photo');
                        }
                      }}
                      className="flex gap-2"
                    >
                      <input 
                        ref={hardwareInputRef}
                        type="text" 
                        placeholder={autoFocusLock ? "⚡ Ready! Scan with handheld gun gun..." : "Type custom ID or SKU..."}
                        value={productId}
                        onChange={(e) => setProductId(e.target.value)}
                        className={`flex-1 bg-zinc-950 border rounded-lg px-3 py-2 text-xs text-white placeholder-zinc-600 focus:outline-none transition-all font-mono font-bold ${
                          autoFocusLock 
                            ? 'border-amber-500/40 focus:border-amber-400 shadow-[0_0_8px_rgba(212,175,55,0.12)] bg-amber-505/[0.01]' 
                            : 'border-zinc-800 focus:border-[#D4AF37]'
                        }`}
                      />
                      <button
                        type="submit"
                        disabled={!productId.trim()}
                        className="px-4 py-2 bg-[#D4AF37] disabled:bg-zinc-850 disabled:text-zinc-600 text-zinc-950 rounded-lg text-xs font-black uppercase tracking-wider transition-all hover:bg-[#FFE088] cursor-pointer"
                      >
                        Confirm
                      </button>
                    </form>

                    <div className="text-[9px] text-zinc-500 flex items-center justify-between font-mono">
                      <span>💡 USB & Bluetooth hand scanners trigger an Enter click</span>
                      <span className="text-[#D4AF37] animate-pulse">● Receiver Node Active</span>
                    </div>
                  </div>
                )}

                {currentStep === 'scan' && sessionCaptures.length > 0 && (
                  <div className="w-full bg-zinc-900 border border-zinc-850 rounded-xl p-3.5 space-y-3">
                    <div className="flex justify-between items-center text-[10px] text-zinc-400 font-bold uppercase tracking-wider">
                      <span>Live Ledger Queue ({sessionCaptures.length})</span>
                      <span className="text-[#D4AF37] flex items-center gap-1">
                        <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse inline-block"></span>
                        Live Sync
                      </span>
                    </div>
                    {/* Horizontal scroll of captured thumbnails */}
                    <div className="flex gap-2 overflow-x-auto pb-1.5 custom-scrollbar">
                      {sessionCaptures.map((cap, i) => (
                        <div key={i} className="relative w-14 h-14 shrink-0 rounded-lg border border-zinc-800 bg-zinc-950 flex items-center justify-center overflow-hidden">
                          <img src={cap.image} className="w-full h-full object-cover" alt="prev cap" />
                          <div className="absolute inset-x-0 bottom-0 bg-black/75 text-[8px] font-mono text-center truncate px-0.5 text-zinc-350 leading-none py-0.5">
                            {cap.productId}
                          </div>
                        </div>
                      ))}
                    </div>
                    {/* Big direct Process Button */}
                    <button
                      onClick={handleFinishAndExit}
                      className="w-full py-2.5 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 text-white rounded-lg text-xs font-black uppercase tracking-widest transition-transform active:scale-[0.97] flex items-center justify-center gap-1.5 shadow-md cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4 text-emerald-100" /> Finish Scan & Process ({sessionCaptures.length})
                    </button>
                  </div>
                )}

                <div className="w-full flex justify-center gap-4">
                  {currentStep === 'photo' && (
                    <button 
                      onClick={() => {
                        stopCamera();
                        setCurrentStep('scan');
                      }}
                      className="flex-1 py-3 bg-zinc-850 hover:bg-zinc-800 text-zinc-400 border border-zinc-800 rounded-xl text-xs font-semibold uppercase active:scale-95 transition-transform cursor-pointer"
                    >
                      Back to Scan
                    </button>
                  )}
                  
                  {currentStep === 'photo' ? (
                    <button 
                      onClick={handleTakePhoto}
                      className="flex-2 py-3.5 bg-emerald-500 hover:bg-emerald-600 text-zinc-950 font-bold text-xs rounded-xl uppercase tracking-wider active:scale-95 transition-transform flex items-center justify-center gap-1.5 shadow-md cursor-pointer"
                    >
                      <Camera className="w-4 h-4 text-zinc-950" /> Capture Specimen
                    </button>
                  ) : (
                    <div className="text-center text-[11px] text-zinc-500 py-2 mx-auto">
                      {lastSavedId && currentStep === 'scan' && (
                        <span className="flex items-center gap-1 text-emerald-400 font-semibold italic">
                          <Check className="w-3.5 h-3.5" /> Successfully synchronized "{lastSavedId}"
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          )}

          {/* STEP C: Confirmation */}
          {currentStep === 'confirm' && (
            <motion.div 
              key="confirm-view"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="w-full space-y-6 flex flex-col items-center"
            >
              <div className="text-center space-y-1">
                <CheckCircle2 className="w-8 h-8 text-emerald-550 mx-auto" />
                <h2 className="text-xl font-bold text-zinc-100">Capture Verified</h2>
                <p className="text-xs text-zinc-400 leading-none">Confirm metadata to commit ledger pairing</p>
              </div>

              {saveError && (
                <div id="save-err-notif" className="w-full bg-rose-950/40 border border-rose-900 rounded-2xl p-4 text-xs text-rose-350 font-semibold text-center flex flex-col gap-1">
                  <span className="text-rose-400 font-bold uppercase tracking-wide">Synchronization Failure</span>
                  <span className="text-zinc-300 font-mono text-[10px] break-all">{saveError}</span>
                </div>
              )}

              {/* Paired Card */}
              <div className="w-full bg-zinc-900 border border-zinc-850 rounded-2xl p-4 space-y-4 shadow-xl">
                <div className="aspect-square w-full rounded-xl border border-zinc-800 overflow-hidden bg-black flex items-center justify-center relative">
                  <img src={photoDataUrl} className="max-w-[90%] max-h-[90%] object-contain" alt="Taken specimen" />
                  <div className="absolute top-3 left-3 bg-[#D4AF37] px-3 py-1 text-zinc-950 font-black font-mono text-[10px] rounded shadow-md">
                    PAIRED LENS
                  </div>
                </div>

                <div className="space-y-2 font-sans">
                  <div className="flex justify-between text-xs border-b border-zinc-850 pb-2">
                    <span className="text-zinc-500 font-semibold">Ledger Key (Product ID):</span>
                    <span className="font-bold text-[#D4AF37] font-mono select-all text-sm">{productId}</span>
                  </div>
                  <div className="flex justify-between text-[11px] pt-1 text-zinc-450">
                    <span>Generated Timestamp:</span>
                    <span>{new Date().toLocaleTimeString()}</span>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="w-full space-y-3 font-sans">
                <div className="grid grid-cols-2 gap-3">
                  <button 
                    onClick={() => {
                      setPhotoDataUrl('');
                      setCurrentStep('photo');
                    }}
                    className="py-3 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 rounded-xl text-xs font-bold uppercase transition-transform active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Retake Photo
                  </button>
                  <button 
                    onClick={handleSaveCapture}
                    className="py-3 bg-zinc-850 hover:bg-zinc-800 border border-zinc-800 text-[#D4AF37] rounded-xl text-xs font-bold uppercase tracking-wider transition-transform active:scale-95 flex items-center justify-center gap-1.5 shadow-md cursor-pointer"
                  >
                    Save & Scan Next
                  </button>
                </div>

                 <button 
                  onClick={handleSaveAndFinalize}
                  className="w-full py-3.5 bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-400 hover:to-emerald-400 text-zinc-950 rounded-xl text-xs font-black uppercase tracking-widest transition-transform active:scale-95 flex items-center justify-center gap-1.5 shadow-lg cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4 text-zinc-950" /> Save & Finalize Batch
                </button>
              </div>
            </motion.div>
          )}

          {/* Core loading/saving panel */}
          {currentStep === 'saving' && (
            <motion.div 
              key="saving-view"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex-1 flex flex-col items-center justify-center gap-4 p-8 w-full text-center"
            >
              {saveError ? (
                <>
                  <div className="w-14 h-14 rounded-full bg-red-500/20 flex items-center justify-center mx-auto">
                    <span className="text-red-400 text-2xl font-black">✗</span>
                  </div>
                  <p className="text-red-400 text-sm text-center font-semibold">{saveError}</p>
                  <button
                    onClick={() => { setSaveError(''); setCurrentStep('confirm'); }}
                    className="px-6 py-3 bg-zinc-800 hover:bg-zinc-700 text-white text-sm rounded-xl font-bold cursor-pointer transition-colors"
                  >
                    Go Back & Retry
                  </button>
                </>
              ) : (
                <>
                  <RefreshCw className="w-8 h-8 animate-spin text-[#D4AF37] mx-auto" />
                  <h3 className="text-sm font-semibold text-zinc-300">Synchronizing to cloud...</h3>
                  <p className="text-[10px] text-zinc-500 italic">Writing pairing packets to Cloud Firestore</p>
                </>
              )}
            </motion.div>
          )}

          {/* STEP D: Finished/Completed success interface */}
          {currentStep === 'finished' && (
            <motion.div 
              key="finished-view"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="w-full space-y-6 text-center py-6"
            >
              <div className="w-16 h-16 bg-gradient-to-tr from-teal-500 to-emerald-500 text-zinc-950 rounded-full flex items-center justify-center mx-auto border-3 border-emerald-400 shadow-xl animate-bounce">
                <Check className="w-9 h-9 stroke-[4px]" />
              </div>
              
              <div className="space-y-2">
                <h2 className="text-2xl font-serif text-[#D4AF37] tracking-wide">Sync Finalized!</h2>
                <p className="text-xs text-zinc-300 leading-relaxed max-w-sm mx-auto font-sans">
                  The active batch has been locked and securely synchronized. Your high-fidelity specimens have been committed to the Firestore digital ledger.
                </p>
              </div>

              {/* Scanned Items Summary Box */}
              <div className="w-full bg-zinc-900 border border-zinc-850 rounded-2xl p-4 text-left space-y-3.5">
                <div className="flex justify-between items-center border-b border-zinc-800 pb-2 text-[10px] text-zinc-400 font-bold uppercase tracking-wider">
                  <span>Batch Specimen Roll ({sessionCaptures.length})</span>
                  <span className="text-green-400 font-mono">Status: Synced ✔</span>
                </div>
                
                {sessionCaptures.length > 0 ? (
                  <div className="grid grid-cols-4 gap-2 max-h-[140px] overflow-y-auto pr-1">
                    {sessionCaptures.map((cap, i) => (
                      <div key={i} className="relative aspect-square rounded-lg border border-zinc-800 bg-zinc-950 overflow-hidden group flex items-center justify-center">
                        <img src={cap.image} className="w-full h-full object-cover" alt="Saved capture" />
                        <span className="absolute bottom-0 inset-x-0 bg-black/85 text-[8px] font-mono text-zinc-400 truncate text-center px-0.5 leading-none py-0.5">
                          {cap.productId}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center text-xs text-zinc-500 py-3 italic">
                    No active specimens were recorded.
                  </div>
                )}
              </div>

              <div className="space-y-3">
                <button 
                  onClick={() => {
                    // Start fresh scans
                    setProductId('');
                    setPhotoDataUrl('');
                    setLastSavedId('');
                    setCurrentStep('scan');
                  }}
                  className="w-full py-3 bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-400 hover:to-[#57E0A2] text-zinc-950 rounded-xl text-xs font-black uppercase tracking-widest active:scale-95 transition-transform flex items-center justify-center gap-1.5 shadow-lg cursor-pointer font-bold"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Start New Scan Batch
                </button>

                <button 
                  onClick={handleDirectClose}
                  className="w-full py-3.5 bg-zinc-900 hover:bg-zinc-800 border border-[#2D2D2D] text-zinc-400 rounded-xl text-xs font-bold uppercase tracking-wider active:scale-95 transition-transform flex items-center justify-center gap-1.5 cursor-pointer font-semibold"
                >
                  <X className="w-3.5 h-3.5 text-zinc-400" /> Disconnect Scanner Lens
                </button>
              </div>
            </motion.div>
          )}

          {currentStep === 'closed' && (
            <motion.div 
              key="closed-view"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="w-full flex flex-col justify-center items-center text-center py-12 px-6 space-y-6"
            >
              <div className="w-16 h-16 bg-zinc-900 border border-zinc-800 rounded-full flex items-center justify-center mx-auto shadow-xl">
                <Smartphone className="w-8 h-8 text-[#D4AF37] opacity-40 animate-pulse" />
              </div>
              
              <div className="space-y-3">
                <h2 className="text-xl font-semibold text-[#D4AF37] tracking-tight">Terminal Disconnected</h2>
                <p className="text-sm text-zinc-455 leading-relaxed max-w-sm mx-auto font-sans">
                  The active camera synchronization session was finalized. This terminal has been locked and securely switched off.
                </p>
                <div className="inline-block px-3 py-1 bg-zinc-900 border border-zinc-850 rounded-full text-[10px] text-zinc-500 font-mono tracking-wider">
                  SECURE PEER DISMISSAL • 100% DISCONNECTED
                </div>
              </div>

              <div className="w-full pt-4">
                <button 
                  onClick={() => {
                    try {
                      window.close();
                    } catch (e) {
                      console.error(e);
                    }
                  }}
                  className="w-full py-4 bg-zinc-900 hover:bg-zinc-850 border border-zinc-800 text-zinc-350 hover:text-white rounded-xl text-xs font-bold uppercase tracking-wider active:scale-95 transition-all flex items-center justify-center gap-2 shadow-md cursor-pointer font-sans"
                >
                  <X className="w-4 h-4 text-zinc-500" /> Close This Browser Tab
                </button>
              </div>

              <p className="text-[10px] text-zinc-500 font-sans italic">
                If the window doesn't close automatically, you can safely dismiss this tab in your browser's tabs menu.
              </p>
            </motion.div>
          )}

        </AnimatePresence>

        {/* Custom inline styling rules for html5Qrcode video tag scale overrides */}
        <style>{`
          #qr-reader {
            width: 100% !important;
            height: 100% !important;
            border: none !important;
          }
          #qr-reader__scan_region {
            width: 100% !important;
            height: 100% !important;
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
            overflow: hidden !important;
            border-radius: 12px !important;
            background: #09090b !important;
          }
          #qr-reader video {
            width: 100% !important;
            height: 100% !important;
            object-fit: cover !important;
            border-radius: 12px !important;
          }
          #qr-reader__dashboard {
            display: none !important;
          }
        `}</style>
      </main>

      {/* Footer Branding info */}
      <footer className="px-5 py-4 bg-zinc-950 border-t border-zinc-900 text-center text-[9px] text-zinc-650 flex flex-col md:flex-row justify-between items-center">
        <span>STOCK DIGITIZER LENS TERMINAL v2.0 • ALL RIGHTS RESERVED</span>
        <span className="mt-1 md:mt-0 flex items-center gap-1.5 text-zinc-500 font-semibold justify-center">
          <Zap className="w-3 h-3 text-[#D4AF37] fill-current" /> Peer-to-peer live synchronizer node
        </span>
      </footer>

    </div>
  );
};
