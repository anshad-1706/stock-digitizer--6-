import React, { useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, AlertCircle, RefreshCw, XCircle } from 'lucide-react';
import { CaptureSessionService, SessionData } from '../services/CaptureSessionService';

export const AIProductStudioMobileView: React.FC = () => {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [status, setStatus] = useState<'initializing' | 'ready' | 'capturing' | 'uploading' | 'error' | 'disconnected'>('initializing');
  const [errorMsg, setErrorMsg] = useState('');
  const [lastCommandId, setLastCommandId] = useState<string | null>(null);
  const [sessionName, setSessionName] = useState<string>('Unknown');
  const [diagnosticPreview, setDiagnosticPreview] = useState<string | null>(null);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // 1. Read session ID
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sid = params.get('session');
    if (sid) {
      setSessionId(sid);
      // Generate a unique device ID for this session connection
      const devId = 'mob_' + Math.random().toString(36).substring(2, 9);
      sessionStorage.setItem('ai_studio_device_id', devId);
    } else {
      setStatus('error');
      setErrorMsg('No session ID found in URL.');
    }
  }, []);

  // 2. Start Camera
  const startCamera = async () => {
    try {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(t => t.stop());
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 4096 }, height: { ideal: 4096 } },
        audio: false
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.setAttribute('playsinline', 'true');
        await videoRef.current.play();
      }
      return true;
    } catch (err: any) {
      console.error('Camera error:', err);
      setStatus('error');
      setErrorMsg(err.message || 'Camera permission denied or insecure context. Ensure HTTPS is used.');
      return false;
    }
  };

  // 3. Connect to Firebase & listen to commands
  useEffect(() => {
    if (!sessionId) return;
    const deviceId = sessionStorage.getItem('ai_studio_device_id') || 'unknown';

    let isMounted = true;
    
    const init = async () => {
      setStatus('initializing');
      const camStarted = await startCamera();
      if (!camStarted || !isMounted) return;

      // Register device and set ready state
      await CaptureSessionService.registerStudioMobile(sessionId, deviceId);
      if (isMounted) setStatus('ready');
    };

    init();

    // Listen to session changes
    const unsub = CaptureSessionService.subscribeToSession(sessionId, async (session: any) => {
      const data = session as SessionData;
      if (!data) {
        setStatus('disconnected');
        setErrorMsg('Session not found or ended by desktop.');
        return;
      }
      
      setSessionName(data.id || 'Unknown'); // Actual name isn't stored in basic SessionData right now, just ID

      // Check for capture command
      if (data.captureCommandId && data.captureCommandId !== lastCommandId) {
        setLastCommandId(data.captureCommandId); // prevent duplicate triggers
        
        // Execute Capture Flow
        if (isMounted) setStatus('capturing');
        await CaptureSessionService.updateMobileState(sessionId, 'capturing');
        
        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (!video || !canvas) {
          if (isMounted) {
            setStatus('error');
            setErrorMsg('Camera elements missing.');
          }
          return;
        }

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        console.log(`[Studio Capture] Starting capture sequence.`);
        console.log(`[Studio Capture] video.readyState=${video.readyState}, video.videoWidth=${video.videoWidth}, video.videoHeight=${video.videoHeight}`);
        console.log(`[Studio Capture] currentTime=${video.currentTime}, paused=${video.paused}, ended=${video.ended}`);
        
        const stream = video.srcObject as MediaStream;
        console.log(`[Studio Capture] srcObject exists: ${!!stream}`);
        if (stream) {
          const track = stream.getVideoTracks()[0];
          console.log(`[Studio Capture] videoTrack.readyState=${track?.readyState}, enabled=${track?.enabled}`);
        }

        // Wait for an actual rendered frame
        const executeCapture = async () => {
          console.log(`[Studio Frame Ready] currentTime=${video.currentTime}, videoWidth=${video.videoWidth}, videoHeight=${video.videoHeight}`);
          
          if (video.readyState < 3 || video.videoWidth === 0 || video.videoHeight === 0) {
            console.error("Video still not ready after frame callback.");
            await CaptureSessionService.confirmStudioCaptureFailure(sessionId);
            if (isMounted) {
              setStatus('error');
              setErrorMsg('Camera stream not rendering frames. Please reload.');
            }
            return;
          }

          // Use the actual native camera dimensions to preserve aspect ratio (do not force 4096)
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

          console.log(`[Studio Canvas] canvas.width=${canvas.width}, canvas.height=${canvas.height}`);

          // Local diagnostic preview
          const dataUrl = canvas.toDataURL("image/jpeg", 0.95);
          if (isMounted) {
            setDiagnosticPreview(dataUrl);
            setStatus('uploading');
          }
          await CaptureSessionService.updateMobileState(sessionId, 'uploading');

          canvas.toBlob(async (blob) => {
            if (!blob || blob.size < 50000) { // Require at least 50KB to ensure it's not an empty/black 4K JPEG
              console.error(`Blob invalid or too small. size=${blob?.size}`);
              await CaptureSessionService.confirmStudioCaptureFailure(sessionId);
              if (isMounted) {
                setStatus('error');
                setErrorMsg(`Captured image too small (${blob?.size} bytes). Possibly black frame.`);
              }
              return;
            }

            console.log(`[Studio Canvas] Blob generated: ${blob.size} bytes, type: ${blob.type}`);

            const formData = new FormData();
            formData.append('image', blob, `capture_${Date.now()}.jpg`);

            try {
              const res = await fetch('/api/studio/upload', {
                method: 'POST',
                body: formData
              });

              if (!res.ok) throw new Error(`Upload failed with status ${res.status}`);
              const result = await res.json();

              await CaptureSessionService.confirmStudioCaptureSuccess(sessionId, result.imageId);
              
              if (isMounted) {
                setStatus('ready');
                // Clear diagnostic preview after a few seconds
                setTimeout(() => {
                  if (isMounted) setDiagnosticPreview(null);
                }, 3000);
              }

            } catch (err: any) {
              console.error('Upload error:', err);
              await CaptureSessionService.confirmStudioCaptureFailure(sessionId);
              if (isMounted) {
                setStatus('error');
                setErrorMsg(err.message || 'Failed to upload image.');
              }
            }
          }, 'image/jpeg', 0.95);
        };

        // Try requestVideoFrameCallback first (best for accurate frame syncing)
        if ('requestVideoFrameCallback' in HTMLVideoElement.prototype) {
          (video as any).requestVideoFrameCallback(() => executeCapture());
        } else {
          // Fallback
          requestAnimationFrame(() => requestAnimationFrame(() => executeCapture()));
        }
      }
    });

    return () => {
      isMounted = false;
      unsub();
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(t => t.stop());
      }
    };
  }, [sessionId, lastCommandId]);

  return (
    <div className="fixed inset-0 flex flex-col bg-zinc-950 text-white font-sans z-[9999]">
      <header className="p-4 bg-zinc-900 border-b border-zinc-800 flex justify-between items-center shadow-lg">
        <div>
          <h1 className="text-xs font-black tracking-widest text-zinc-400 uppercase">Stock Digitizer</h1>
          <h2 className="text-base font-bold text-amber-500">AI Product Studio</h2>
        </div>
      </header>

      <div className="bg-zinc-950 px-4 py-2 flex justify-between items-center border-b border-zinc-800 text-sm font-medium">
        <span className="text-zinc-400">Session: <span className="text-zinc-100">{sessionId || '...'}</span></span>
        
        {status === 'ready' && <span className="flex items-center gap-1.5 text-emerald-400"><span className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse"></span> Connected</span>}
        {status === 'initializing' && <span className="flex items-center gap-1 text-amber-400"><RefreshCw className="w-3 h-3 animate-spin" /> Starting...</span>}
        {status === 'capturing' && <span className="flex items-center gap-1 text-purple-400 font-bold animate-pulse"><Camera className="w-3 h-3" /> CAPTURING</span>}
        {status === 'uploading' && <span className="flex items-center gap-1 text-blue-400 animate-pulse">Uploading...</span>}
        {(status === 'error' || status === 'disconnected') && <span className="flex items-center gap-1 text-red-500"><XCircle className="w-3 h-3" /> Offline</span>}
      </div>

      <main className="flex-1 relative flex flex-col items-center justify-center bg-black overflow-hidden">
        {status === 'error' || status === 'disconnected' ? (
          <div className="p-6 text-center space-y-4">
            <AlertCircle className="w-12 h-12 text-red-500 mx-auto" />
            <h3 className="text-lg font-bold text-red-400">Connection Failed</h3>
            <p className="text-sm text-zinc-400">{errorMsg}</p>
            <button 
              onClick={() => window.location.reload()}
              className="mt-4 px-6 py-2 bg-zinc-800 rounded-lg text-sm font-semibold active:bg-zinc-700"
            >
              Reload / Reconnect
            </button>
          </div>
        ) : (
          diagnosticPreview ? (
            <div className="absolute inset-0 bg-black z-50 flex flex-col items-center justify-center">
              <div className="absolute top-4 bg-black/60 px-4 py-2 rounded-full text-white font-bold text-sm z-50">
                Captured Frame Preview
              </div>
              <img src={diagnosticPreview} className="w-full h-full object-contain" alt="Diagnostic Preview" />
            </div>
          ) : (
            <>
              <video 
                ref={videoRef}
                className="w-full h-full object-cover"
                autoPlay
                playsInline
                muted
              />
              {/* Guidelines overlay */}
              <div className="absolute inset-0 pointer-events-none border-2 border-amber-500/20 m-4 rounded-xl flex items-center justify-center">
                 <div className="w-16 h-16 border border-zinc-200/30 rounded-full flex items-center justify-center">
                    <div className="w-2 h-2 bg-amber-500/50 rounded-full"></div>
                 </div>
              </div>
              
              {status === 'ready' && (
                <div className="absolute bottom-10 left-0 right-0 text-center pointer-events-none">
                  <span className="bg-zinc-900/80 backdrop-blur-md px-4 py-2 rounded-full text-xs font-bold text-emerald-400 border border-emerald-500/20 shadow-lg inline-flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4" /> Camera Ready
                  </span>
                  <p className="text-[10px] text-zinc-400 mt-3 px-8 font-medium">Keep your phone fixed in the jewellery photography setup.</p>
                </div>
              )}
            </>
          )
        )}
      </main>

      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
};
