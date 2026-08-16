import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { DigitizerState, CSVRecord, CSVColumnMapping, ProcessedItem } from './types';
import { Sidebar } from './components/Sidebar';
import { DashboardView } from './components/DashboardView';
import { CSVImportView } from './components/CSVImportView';
import { ImageUploadView } from './components/ImageUploadView';
import { ProcessingCenterView } from './components/ProcessingCenterView';
import { ResultsView } from './components/ResultsView';
import { ExportView } from './components/ExportView';
import { SettingsView } from './components/SettingsView';
import { AIProductStudioView } from './components/AIProductStudioView';
import { AIProductStudioMobileView } from './components/AIProductStudioMobileView';
import { ImageMapperView } from './components/ImageMapperView';
import { getSampleProcessedItems, SAMPLE_PRODUCTS_CSV, getVectorStockPlaceholder } from './data/SampleData';
import { QRService } from './services/QRService';
import { BackgroundRemovalService } from './services/BackgroundRemovalService';
import { MatchingService } from './services/MatchingService';
import { Sparkles, HelpCircle, User, Bell, LogOut, Loader, ArrowRight, Barcode, Check } from 'lucide-react';
import { auth } from './services/firebase';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { db } from './services/firebase';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { AuthView } from './components/AuthView';
import { CaptureTerminalView } from './components/CaptureTerminalView';
import { CaptureSessionService, ConnectedDevice } from './services/CaptureSessionService';


const flattenImageOnWhiteBackground = (transparentDataUrl: string): Promise<string> => {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(transparentDataUrl);
          return;
        }
        
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0);
        
        resolve(canvas.toDataURL('image/jpeg', 0.95));
      } catch (err) {
        console.error("Flattening background failed:", err);
        resolve(transparentDataUrl);
      }
    };
    img.onerror = (e) => {
      console.error("Flatten image onload error:", e);
      resolve(transparentDataUrl);
    };
    img.src = transparentDataUrl;
  });
};

export default function App() {
  // Initialize state with empty/null defaults
  const [state, setState] = useState<DigitizerState>(() => {
    return {
      csvRecords: [],
      csvInfo: null,
      mapping: {
        productIdColumn: '',
        imageColumnName: 'Image',
        nameColumn: '',
        categoryColumn: '',
        metalTypeColumn: '',
        caratColumn: ''
      },
      processedItems: [],
      isProcessing: false,
      activeBatchName: 'Stock_Catalog_2026',
      currentStepIndex: 0,
      activeTab: 'dashboard',
      namingConfig: {
        prefix: 'anklet_NJ_',
        mode: 'productId'
      }
    };
  });

  const [currentUser, setCurrentUser] = useState<{
    email: string;
    displayName: string;
    phoneNumber?: string;
    isDemo?: boolean;
  } | null>(null);
  const [isAuthChecking, setIsAuthChecking] = useState<boolean>(true);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState<boolean>(false);
  const [showBarcodeMatchModal, setShowBarcodeMatchModal] = useState<boolean>(false);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('session');
  });
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [connectedDevices, setConnectedDevices] = useState<ConnectedDevice[]>([]);

  // Sync processedItems and session config with Firestore on mount or login
  const saveUserSession = async (email: string, data: {
    csvInfo: any;
    mapping: any;
    activeBatchName: string;
    namingConfig: any;
  }) => {
    try {
      const cleanEmail = email.replace(/[^a-zA-Z0-9_]/g, '_');
      const sessionRef = doc(db, 'userSessions', cleanEmail);
      await setDoc(sessionRef, { ...data, updatedAt: Date.now() }, { merge: true });
    } catch (e) {
      console.error('Failed to save session:', e);
    }
  };

  const loadUserSession = async (email: string) => {
    try {
      const cleanEmail = email.replace(/[^a-zA-Z0-9_]/g, '_');
      const sessionRef = doc(db, 'userSessions', cleanEmail);
      const snap = await getDoc(sessionRef);
      if (snap.exists()) {
        return snap.data();
      }
    } catch (e) {
      console.error('Failed to load session:', e);
    }
    return null;
  };

  useEffect(() => {
    if (currentUser?.email) {
      // Load processed items
      CaptureSessionService.getProcessedItems(currentUser.email).then(items => {
        setState(prev => ({
          ...prev,
          processedItems: items
        }));
      });

      // Load saved session config
      loadUserSession(currentUser.email).then(session => {
        if (session) {
          setState(prev => ({
            ...prev,
            csvInfo: session.csvInfo || null,
            csvRecords: [], // CSV records are too large to store — user re-uploads the file
            mapping: session.mapping || prev.mapping,
            activeBatchName: session.activeBatchName || prev.activeBatchName,
            namingConfig: session.namingConfig || prev.namingConfig,
          }));
        }
      });
    }
  }, [currentUser]);

  useEffect(() => {
    if (currentUser?.email) {
      saveUserSession(currentUser.email, {
        csvInfo: state.csvInfo,
        mapping: state.mapping,
        activeBatchName: state.activeBatchName,
        namingConfig: state.namingConfig,
      });
    }
  }, [state.csvInfo, state.mapping, state.activeBatchName, state.namingConfig]);

  // Real-time Cloud Capture Session Subscription
  useEffect(() => {
    if (!activeSessionId) {
      setConnectedDevices([]);
      return;
    }

    // Subscribe to Session metadata for connected devices
    const unsubSession = CaptureSessionService.subscribeToSession(activeSessionId, async (session) => {
      if (session) {
        setConnectedDevices(session.connectedDevices || []);

        if (session.status === 'finished') {
          // IMPORTANT: Capture the sessionId in a local variable BEFORE clearing it
          const closingSessionId = activeSessionId;
          
          // Stop listening first
          setActiveSessionId(null);

          // Now fetch with the captured local variable (not from state)
          try {
            const finalCaptures = await CaptureSessionService.getCaptures(closingSessionId);
            
            if (finalCaptures.length > 0) {
              setState(prev => {
                const existingCaptureIds = new Set(prev.processedItems.map(i => i.captureId).filter(Boolean));
                const missingCaptures = finalCaptures.filter(c => c.id && !existingCaptureIds.has(c.id));

                if (missingCaptures.length === 0) {
                  return { ...prev, activeTab: 'image-upload' };
                }

                const newProcessedItems: ProcessedItem[] = missingCaptures.map(c => ({
                  id: c.productId,
                  captureId: c.id,
                  imageName: `${prev.namingConfig.prefix}${c.productId}.webp`,
                  originalImageUrl: c.image,
                  processedImageUrl: '',
                  bgStatus: 'Pending' as const,
                  matchStatus: 'Unmatched' as const,
                  exportStatus: 'Pending' as const,
                  progress: 0,
                  currentStage: 'bg' as const,
                }));

                // Save to Firestore (async, no await needed here)
                if (currentUser?.email) {
                  newProcessedItems.forEach(item => {
                    CaptureSessionService.saveProcessedItem(currentUser!.email, item);
                  });
                }

                return {
                  ...prev,
                  processedItems: [...prev.processedItems, ...newProcessedItems],
                  activeTab: 'image-upload'
                };
              });
            } else {
              setState(prev => ({ ...prev, activeTab: 'image-upload' }));
            }
          } catch (err) {
            console.error('Failed to fetch final captures:', err);
            setState(prev => ({ ...prev, activeTab: 'image-upload' }));
          }
        }
      }
    });

    // Subscribe to real-time Captures subcollection
    const unsubCaptures = CaptureSessionService.subscribeToCaptures(activeSessionId, (captures) => {
      if (captures.length > 0) {
        setState(prev => {
          const existingCaptureIds = new Set(prev.processedItems.map(i => i.captureId).filter(Boolean));
          const missingCaptures = captures.filter(c => c.id && !existingCaptureIds.has(c.id));

          if (missingCaptures.length === 0) return prev;

          const newProcessedItems: ProcessedItem[] = missingCaptures.map(c => {
            const customName = `${prev.namingConfig.prefix}${c.productId}.webp`;
            return {
              id: c.productId,
              captureId: c.id,
              imageName: customName,
              originalImageUrl: c.image,
              processedImageUrl: '',
              bgStatus: 'Pending',
              matchStatus: 'Unmatched',
              exportStatus: 'Pending',
              progress: 0,
              currentStage: 'bg'
            };
          });

          // Persist raw captures as processedItems to Firestore
          if (currentUser?.email) {
            newProcessedItems.forEach(item => {
              CaptureSessionService.saveProcessedItem(currentUser!.email, item);
            });
          }

          return {
            ...prev,
            processedItems: [...prev.processedItems, ...newProcessedItems],
            activeTab: 'image-upload'  // Auto-switch to table when first capture arrives
          };
        });
      }
    });

    return () => {
      unsubSession();
      unsubCaptures();
    };
  }, [activeSessionId, currentUser]);

  const handleStartCaptureSession = async () => {
    const sessId = CaptureSessionService.generateSessionId();
    await CaptureSessionService.createSession(sessId);
    setActiveSessionId(sessId);
  };

  const handleCloseCaptureSession = async () => {
    if (activeSessionId) {
      // Exhaustive fetch right before closing session
      const finalCaptures = await CaptureSessionService.getCaptures(activeSessionId);
      if (finalCaptures.length > 0) {
        setState(prev => {
          const existingCaptureIds = new Set(prev.processedItems.map(i => i.captureId).filter(Boolean));
          const missingCaptures = finalCaptures.filter(c => c.id && !existingCaptureIds.has(c.id));

          if (missingCaptures.length === 0) return prev;

          const newProcessedItems: ProcessedItem[] = missingCaptures.map(c => {
            const customName = `${prev.namingConfig.prefix}${c.productId}.webp`;
            return {
              id: c.productId,
              captureId: c.id,
              imageName: customName,
              originalImageUrl: c.image,
              processedImageUrl: '',
              bgStatus: 'Pending',
              matchStatus: 'Unmatched',
              exportStatus: 'Pending',
              progress: 0,
              currentStage: 'bg'
            };
          });

          // Persist raw captures as processedItems to Firestore
          if (currentUser?.email) {
            newProcessedItems.forEach(item => {
              CaptureSessionService.saveProcessedItem(currentUser!.email, item);
            });
          }

          return {
            ...prev,
            processedItems: [...prev.processedItems, ...newProcessedItems]
          };
        });
      }
      CaptureSessionService.finishSession(activeSessionId);
    }
    setActiveSessionId(null);
  };

  // Track Firebase Auth session states
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (authUser) => {
      if (authUser) {
        setCurrentUser({
          email: authUser.email || '',
          displayName: authUser.displayName || authUser.email?.split('@')[0] || 'Operator',
          phoneNumber: authUser.phoneNumber || undefined,
          isDemo: false
        });
      } else {
        setCurrentUser(prev => prev?.isDemo ? prev : null);
      }
      setIsAuthChecking(false);
    });

    return () => unsubscribe();
  }, []);

  const handleSignOut = () => {
    setShowLogoutConfirm(true);
  };

  const handleConfirmSignOut = async () => {
    try {
      await signOut(auth);
    } catch (err) {
      console.error("Sign out error", err);
    }
    setCurrentUser(null);
    setShowLogoutConfirm(false);
  };

  const processingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Background Batch Automation Loop
  useEffect(() => {
    if (!state.isProcessing) return;

    // Find first item that hasn't finished processing, or is currently running
    const nextItemIndex = state.processedItems.findIndex(i => i.currentStage !== 'ready');

    if (nextItemIndex === -1) {
      // All items processed successfully! Auto pause
      setState(prev => ({ ...prev, isProcessing: false }));
      return;
    }

    const item = state.processedItems[nextItemIndex];

    const runPipeline = async () => {
      if (item.currentStage === 'ready') return;


      // 1. Background Cleanup
      if (item.currentStage === 'bg') {
        try {
          const transparentResult = await BackgroundRemovalService.removeBackground(
            item.originalImageUrl,
            (prog) => {
              setState(prev => {
                const arr = [...prev.processedItems];
                if (!arr[nextItemIndex]) return prev;
                arr[nextItemIndex] = { 
                  ...arr[nextItemIndex], 
                  progress: Math.round(prog * 40) // 0 to 40%
                };
                return { ...prev, processedItems: arr };
              });
            }
          );

          setState(prev => {
            const arr = [...prev.processedItems];
            if (!arr[nextItemIndex]) return prev;
            arr[nextItemIndex] = {
              ...arr[nextItemIndex],
              processedImageUrl: transparentResult,
              bgStatus: 'Success',
              currentStage: 'white_bg',
              progress: 40
            };
            return { ...prev, processedItems: arr };
          });
        } catch (error) {
          console.error("Background removal failed:", error);
          const failedItem: ProcessedItem = {
            ...item,
            bgStatus: 'Failed',
            currentStage: 'ready',
            progress: 100,
            errorMessage: error instanceof Error ? error.message : 'Background removal failed'
          };
          if (currentUser?.email) {
            CaptureSessionService.saveProcessedItem(currentUser.email, failedItem);
          }
          setState(prev => {
            const arr = [...prev.processedItems];
            if (!arr[nextItemIndex]) return prev;
            arr[nextItemIndex] = failedItem;
            return { ...prev, processedItems: arr };
          });
        }
        return;
      }

      // 2. White Background Generation
      if (item.currentStage === 'white_bg') {
        try {
          const whiteBgResult = await flattenImageOnWhiteBackground(item.processedImageUrl || item.originalImageUrl);
          setState(prev => {
            const arr = [...prev.processedItems];
            if (!arr[nextItemIndex]) return prev;
            arr[nextItemIndex] = {
              ...arr[nextItemIndex],
              processedImageUrl: whiteBgResult,
              currentStage: 'webp',
              progress: 75
            };
            return { ...prev, processedItems: arr };
          });
        } catch (error) {
          console.error("White background flattening error, continuing anyway:", error);
          setState(prev => {
            const arr = [...prev.processedItems];
            if (!arr[nextItemIndex]) return prev;
            arr[nextItemIndex] = {
              ...arr[nextItemIndex],
              currentStage: 'webp',
              progress: 75
            };
            return { ...prev, processedItems: arr };
          });
        }
        return;
      }

      // 3. WebP Optimizer with custom naming Prefix + ID
      if (item.currentStage === 'webp') {
        setState(prev => {
          const arr = [...prev.processedItems];
          if (!arr[nextItemIndex]) return prev;
          
          const currentItem = arr[nextItemIndex];
          // Determine Product ID key
          const erpId = currentItem.id || 'STK' + Math.floor(100 + Math.random() * 900);
          
          let compressedName = '';
          if (prev.namingConfig.mode === 'sequence') {
            compressedName = `${prev.namingConfig.prefix}${(nextItemIndex + 1).toString().padStart(3, '0')}.webp`;
          } else {
            compressedName = `${prev.namingConfig.prefix}${erpId}.webp`;
          }

          arr[nextItemIndex] = {
            ...currentItem,
            id: erpId,
            imageName: compressedName,
            progress: 90,
            currentStage: 'match'
          };
          return { ...prev, processedItems: arr };
        });
        return;
      }

      // 4. Ledger Sync and Export Prep
      if (item.currentStage === 'match') {
        const matchResult = MatchingService.matchProduct(
          item.id,
          state.csvRecords,
          state.mapping
        );

        const matchedItem: ProcessedItem = {
          ...item,
          matchStatus: matchResult.matched ? 'Matched' : 'Unmatched',
          exportStatus: matchResult.matched ? 'Ready' : 'Blocked',
          category: matchResult.details?.category,
          details: matchResult.details,
          currentStage: 'ready',
          progress: 100
        };

        if (currentUser?.email) {
          CaptureSessionService.saveProcessedItem(currentUser.email, matchedItem);
        }

        setState(prev => {
          const arr = [...prev.processedItems];
          if (!arr[nextItemIndex]) return prev;
          arr[nextItemIndex] = matchedItem;
          return { ...prev, processedItems: arr };
        });
        return;
      }
    };

    processingTimeoutRef.current = setTimeout(() => {
      runPipeline();
    }, 400);

    return () => {
      if (processingTimeoutRef.current) clearTimeout(processingTimeoutRef.current);
    };

  }, [state.isProcessing, state.processedItems, state.csvRecords, state.mapping, state.processingMode, state.namingConfig]);

  // Handlers
  const handleTabChange = (tab: DigitizerState['activeTab']) => {
    setState(prev => ({ ...prev, activeTab: tab }));
  };

  const handleCSVImported = (records: CSVRecord[], fileInfo: any) => {
    setState(prev => ({
      ...prev,
      csvRecords: records,
      csvInfo: fileInfo,
      activeBatchName: fileInfo.name.replace('.csv', '')
    }));
  };

  const handleMappingChanged = (newMapping: CSVColumnMapping) => {
    setState(prev => ({ ...prev, mapping: newMapping }));
  };

  const handleResetCSV = () => {
    setState(prev => ({
      ...prev,
      csvRecords: [],
      csvInfo: null
    }));
  };

  const handleImagesSelected = async (items: FileList | File[]) => {
    const fileListArray = Array.from(items);
    const resolvedItems: ProcessedItem[] = [];

    for (let i = 0; i < fileListArray.length; i++) {
      const file = fileListArray[i];
      const pairedId = (file as any)._pairedId || '';
      const pairedImage = (file as any)._pairedImage || '';

      let base64Url = '';
      if (pairedImage) {
        base64Url = pairedImage;
      } else if (file.size > 0) {
        base64Url = await new Promise<string>((resolve) => {
          const r = new FileReader();
          r.onloadend = () => resolve(r.result as string);
          r.readAsDataURL(file);
        });
      } else {
        base64Url = getVectorStockPlaceholder(i);
      }

      const fallbackId = pairedId || file.name.replace(/\.[^/.]+$/, "").replace(/[^A-Z0-9_-]/ig, "").toUpperCase().substring(0, 15);
      const customName = `${state.namingConfig.prefix}${fallbackId || 'SIM'}.webp`;

      const newItem: ProcessedItem = {
        id: fallbackId,
        imageName: customName,
        originalImageUrl: base64Url,
        processedImageUrl: '',
        bgStatus: 'Pending',
        matchStatus: 'Unmatched',
        exportStatus: 'Pending',
        progress: 0,
        currentStage: 'bg'
      };

      resolvedItems.push(newItem);

      if (currentUser?.email) {
        await CaptureSessionService.saveProcessedItem(currentUser.email, newItem);
      }
    }

    setState(prev => ({
      ...prev,
      processedItems: [...prev.processedItems, ...resolvedItems],
      activeTab: 'image-upload'
    }));
  };

  const handleRemoveUploadItem = async (index: number) => {
    const item = state.processedItems[index];
    if (item && currentUser?.email) {
      await CaptureSessionService.deleteProcessedItem(currentUser.email, item.id);
    }
    setState(prev => {
      const arr = [...prev.processedItems];
      arr.splice(index, 1);
      return { ...prev, processedItems: arr };
    });
  };

  const handleUpdateItem = (index: number, updatedFields: Partial<ProcessedItem>) => {
    setState(prev => {
      const arr = [...prev.processedItems];
      if (!arr[index]) return prev;
      
      const mergedItem = { ...arr[index], ...updatedFields };

      // If ID changed or stage is match/ready, re-run matching
      if (updatedFields.id !== undefined || updatedFields.currentStage === 'match' || updatedFields.currentStage === 'ready') {
        const matchResult = MatchingService.matchProduct(
          mergedItem.id,
          prev.csvRecords,
          prev.mapping
        );
        mergedItem.matchStatus = matchResult.matched ? 'Matched' : 'Unmatched';
        mergedItem.exportStatus = matchResult.matched ? 'Ready' : 'Blocked';
        mergedItem.category = matchResult.details?.category;
        mergedItem.details = matchResult.details;
      }

      arr[index] = mergedItem;

      if (currentUser?.email) {
        CaptureSessionService.saveProcessedItem(currentUser.email, mergedItem);
      }

      return { ...prev, processedItems: arr };
    });
  };

  const handleRemoveItem = async (index: number) => {
    const item = state.processedItems[index];
    if (item && currentUser?.email) {
      await CaptureSessionService.deleteProcessedItem(currentUser.email, item.id);
    }
    setState(prev => {
      const arr = [...prev.processedItems];
      arr.splice(index, 1);
      return { ...prev, processedItems: arr };
    });
  };

  const handleRetryItem = (index: number) => {
    setState(prev => {
      const arr = [...prev.processedItems];
      if (!arr[index]) return prev;
      const updated = {
        ...arr[index],
        progress: 0,
        bgStatus: 'Pending',
        matchStatus: 'Unmatched',
        exportStatus: 'Pending',
        currentStage: 'bg',
        errorMessage: undefined
      };
      arr[index] = updated;

      if (currentUser?.email) {
        CaptureSessionService.saveProcessedItem(currentUser.email, updated);
      }

      return { ...prev, processedItems: arr, isProcessing: true };
    });
  };

  const handleReplaceImage = async (index: number, file: File) => {
    const base64Url = await new Promise<string>((resolve) => {
      const r = new FileReader();
      r.onloadend = () => resolve(r.result as string);
      r.readAsDataURL(file);
    });

    setState(prev => {
      const arr = [...prev.processedItems];
      if (!arr[index]) return prev;
      const updated = {
        ...arr[index],
        imageName: file.name,
        originalImageUrl: base64Url,
        processedImageUrl: '',
        progress: 0,
        bgStatus: 'Pending',
        matchStatus: 'Unmatched',
        exportStatus: 'Pending',
        currentStage: 'bg'
      };
      arr[index] = updated;

      if (currentUser?.email) {
        CaptureSessionService.saveProcessedItem(currentUser.email, updated);
      }

      return { ...prev, processedItems: arr, isProcessing: true };
    });
  };

  const handleStartProcessingBatch = (mode: 'standard' | 'ai' = 'standard') => {
    if (state.csvInfo && state.csvInfo.columns && state.csvInfo.columns.length > 0 && !state.mapping.productIdColumn) {
      setState(prev => ({ ...prev, processingMode: mode }));
      setShowBarcodeMatchModal(true);
    } else {
      setState(prev => ({ ...prev, processingMode: mode, isProcessing: true, activeTab: 'processing-center' }));
    }
  };

  const handleSelectBarcodeField = (columnName: string) => {
    setState(prev => ({
      ...prev,
      mapping: { ...prev.mapping, productIdColumn: columnName },
      isProcessing: true,
      activeTab: 'processing-center'
    }));
    setShowBarcodeMatchModal(false);
  };

  const handlePauseProcessingBatch = () => {
    setState(prev => ({ ...prev, isProcessing: false }));
  };

  const handleClearSession = async () => {
    if (currentUser?.email) {
      await CaptureSessionService.clearAllProcessedItems(currentUser.email);
    }
    setState(prev => ({
      ...prev,
      processedItems: [],
      isProcessing: false
    }));
  };

  const handleResetAll = async () => {
    if (currentUser?.email) {
      await CaptureSessionService.clearAllProcessedItems(currentUser.email);
    }
    setState({
      csvRecords: [],
      csvInfo: null,
      mapping: {
        productIdColumn: 'PRODUCT ID',
        imageColumnName: 'Image'
      },
      processedItems: [],
      isProcessing: false,
      activeBatchName: 'General_Batch',
      currentStepIndex: 0,
      activeTab: 'dashboard',
      namingConfig: {
        prefix: 'anklet_NJ_',
        mode: 'productId'
      }
    });
  };

  const handleNewDigitization = () => {
    handleResetAll();
    handleTabChange('csv-import');
  };

  const handleStepItemProcessed = (itemId: string, updatedFields: Partial<ProcessedItem>) => {
    setState(prev => {
      const arr = prev.processedItems.map(item => {
        if (item.id === itemId) return { ...item, ...updatedFields };
        return item;
      });
      return { ...prev, processedItems: arr };
    });
  };

  if (new URLSearchParams(window.location.search).get('studio_mobile') === 'true') {
    return <AIProductStudioMobileView />;
  }

  // Legacy Mobile capture terminal takeover
  if (currentSessionId && state.activeTab !== 'ai-studio') {
    return (
      <CaptureTerminalView 
        sessionId={currentSessionId} 
        onSessionFinished={() => {
          const url = new URL(window.location.href);
          url.searchParams.delete('session');
          window.history.pushState({}, '', url.toString());
          setCurrentSessionId(null);
        }}
      />
    );
  }

  if (isAuthChecking) {
    return (
      <div className="min-h-screen bg-[#F9F9F9] flex flex-col items-center justify-center p-6 text-center">
        <Loader className="w-8 h-8 animate-spin text-[#D4AF37] mb-4" />
        <h3 className="font-serif text-[#2C2C2C] text-lg">Acquiring Session Authority...</h3>
        <p className="text-xs text-gray-400 mt-1">Contacting secure key vault</p>
      </div>
    );
  }

  if (!currentUser) {
    return <AuthView onAuthSuccess={(user) => setCurrentUser(user)} />;
  }

  return (
    <div id="root-asg" className="min-h-screen bg-[#F9F9F9] flex font-sans">
      
      {/* Sidebar navigation */}
      <Sidebar 
        state={state} 
        onTabChange={handleTabChange} 
        onNewDigitization={handleNewDigitization} 
      />

      {/* Main viewport */}
      <div className="flex-1 flex flex-col min-w-0">
        
        {/* Top bar header */}
        <header className="h-20 bg-white border-b border-[#E5E5E5] px-8 flex items-center justify-between sticky top-0 z-30">
          
          <div>
            <h2 className="text-xs uppercase tracking-widest text-gray-400 font-bold mb-1">Pipeline Status</h2>
            <div className="flex items-center gap-2">
              {state.csvInfo ? (
                <span className="text-sm font-semibold text-[#2C2C2C] flex items-center gap-2">
                  <span className="w-2.5 h-2.5 bg-green-500 rounded-full animate-pulse inline-block"></span>
                  Active Batch: {state.activeBatchName}
                </span>
              ) : (
                <span className="text-sm font-semibold text-[#2C2C2C]">Standby</span>
              )}
              <span className="bg-green-50 text-green-700 text-[10px] font-bold px-2 py-0.5 rounded border border-green-100 uppercase tracking-tighter">Live Queue</span>
            </div>
          </div>

          <div className="flex items-center gap-6">
            <button className="p-2 hover:bg-gray-100 rounded-full text-gray-400 hover:text-gray-600 transition-colors cursor-pointer relative">
              <Bell className="w-5 h-5" />
              {state.processedItems.filter(i => i.matchStatus === 'Unmatched').length > 0 && (
                <div className="w-2 h-2 bg-[#D4AF37] rounded-full absolute top-1 right-1"></div>
              )}
            </button>
            
            {/* User portrait matching Sophisticated Dark styling */}
            <div className="flex items-center gap-4">
              <div className="flex flex-col items-end">
                <span className="text-sm font-semibold text-[#2C2C2C] leading-none">{currentUser.displayName}</span>
                <span className="text-[10px] text-gray-400 mt-1">{currentUser.phoneNumber ? 'Verified Mobile' : currentUser.isDemo ? 'Preview Account' : 'Authorized Personnel'}</span>
              </div>
              <div className="w-10 h-10 rounded-full bg-[#F5F5F5] border border-[#E5E5E5] flex items-center justify-center font-serif italic text-[#D4AF37] text-lg shadow-sm">
                {currentUser.displayName.charAt(0).toUpperCase()}
              </div>
              <button 
                onClick={handleSignOut}
                className="p-2.5 bg-[#FAFAFA] border border-[#E5E5E5] hover:bg-rose-50 hover:text-red-600 font-semibold rounded-xl text-gray-400 transition-all cursor-pointer shadow-sm hover:scale-105"
                title="Sign out / Terminate session"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

        </header>

        {/* Content Area */}
        <main className="flex-1 p-8 overflow-y-auto max-w-[1400px] w-full mx-auto">
          
          {state.activeTab === 'dashboard' && (
            <DashboardView 
              state={state} 
              onTabChange={handleTabChange} 
              onSelectConflict={() => {
                setState(prev => ({ ...prev, activeTab: 'results' }));
              }}
              userName={currentUser?.displayName}
            />
          )}

          {state.activeTab === 'csv-import' && (
            <CSVImportView 
              state={state} 
              onCSVImported={handleCSVImported} 
              onMappingChanged={handleMappingChanged} 
              onResetCSV={handleResetCSV}
              onTabChange={handleTabChange}
            />
          )}

          {state.activeTab === 'image-upload' && (
            <ImageUploadView 
              state={state} 
              onImagesSelected={handleImagesSelected} 
              onRemoveUploadItem={handleRemoveUploadItem} 
              onClearSession={handleClearSession}
              onTabChange={handleTabChange}
              onStartProcessingBatch={handleStartProcessingBatch}
              onUpdateItem={handleUpdateItem}
              activeSessionId={activeSessionId}
              connectedDevices={connectedDevices}
              onStartCaptureSession={handleStartCaptureSession}
              onCloseCaptureSession={handleCloseCaptureSession}
            />
          )}

          {state.activeTab === 'processing-center' && (
            <ProcessingCenterView 
              state={state} 
              onStartProcessingBatch={handleStartProcessingBatch} 
              onPauseProcessingBatch={handlePauseProcessingBatch} 
              onStepItemProcessed={handleStepItemProcessed}
              onUpdateItem={handleUpdateItem}
              onTabChange={handleTabChange}
            />
          )}

          {state.activeTab === 'results' && (
            <ResultsView 
              state={state} 
              onUpdateItem={handleUpdateItem} 
              onRemoveItem={handleRemoveItem} 
              onRetryItem={handleRetryItem} 
              onReplaceImage={handleReplaceImage}
              onTabChange={handleTabChange}
            />
          )}

          {state.activeTab === 'export' && (
            <ExportView 
              state={state} 
              onTabChange={handleTabChange} 
            />
          )}
          
          {state.activeTab === 'ai-studio' && (
            <AIProductStudioView />
          )}
          
          {state.activeTab === 'mapper' && (
            <ImageMapperView />
          )}

          {state.activeTab === 'settings' && (
            <SettingsView 
              state={state} 
              onMappingChanged={handleMappingChanged} 
              onClearSession={handleClearSession} 
              onResetAll={handleResetAll}
              onNamingConfigChanged={(cfg) => setState(prev => ({ ...prev, namingConfig: cfg }))}
            />
          )}

        </main>
      </div>

      {/* Logout Confirmation Dialog (Modal Overlay with blur bg) */}
      {showLogoutConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-xs transition-opacity" onClick={() => setShowLogoutConfirm(false)}></div>
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white border border-[#E5E5E5] rounded-3xl p-8 max-w-sm w-full relative z-10 shadow-2xl"
          >
            <div className="text-center mb-6 flex flex-col items-center">
              <div className="w-12 h-12 bg-rose-50 border border-rose-100 rounded-full flex items-center justify-center mb-4">
                <LogOut className="w-5 h-5 text-rose-600" />
              </div>
              <h3 className="text-lg font-semibold text-[#2C2C2C] leading-normal font-sans">Verify Workspace Exit</h3>
              <p className="text-xs text-gray-500 mt-2 leading-relaxed font-sans">
                Are you sure you want to terminate your current **Stock Digitizer** session? This locks the administration dashboard interface.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 font-sans">
              <button
                onClick={() => setShowLogoutConfirm(false)}
                className="bg-white hover:bg-gray-50 border border-[#E5E5E5] text-gray-600 rounded-xl py-3 font-semibold text-xs active:scale-[0.98] transition-all cursor-pointer shadow-xs"
              >
                Abort Exit
              </button>
              <button
                onClick={handleConfirmSignOut}
                className="bg-[#2C2C2C] text-[#D4AF37] border border-transparent hover:bg-black rounded-xl py-3 font-semibold text-xs active:scale-[0.98] transition-all cursor-pointer shadow-sm flex items-center justify-center gap-2"
              >
                Confirm Sign Out <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Barcode Target Column Selector Modal Popup */}
      {showBarcodeMatchModal && state.csvInfo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-xs transition-opacity" onClick={() => setShowBarcodeMatchModal(false)}></div>
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white border border-[#E5E5E5] rounded-3xl p-8 max-w-lg w-full relative z-10 shadow-2xl"
          >
            <div className="mb-6">
              <div className="w-12 h-12 bg-amber-50 border border-amber-100 rounded-full flex items-center justify-center mb-4 text-[#D4AF37]">
                <Barcode className="w-5 h-5 text-[#D4AF37]" />
              </div>
              <h3 className="text-xl font-display font-semibold text-[#2C2C2C] leading-tight">Select Barcode Link Field</h3>
              <p className="text-xs text-gray-500 mt-2 leading-relaxed">
                Before initiating batch automation syncing, identify which ledger field represents the product code or unique barcode. This maps your camera scans with accuracy.
              </p>
            </div>

            <div className="space-y-2.5 max-h-[220px] overflow-y-auto pr-1">
              {state.csvInfo.columns.map((column) => {
                const isSelected = state.mapping.productIdColumn === column;
                return (
                  <button
                    key={column}
                    onClick={() => handleSelectBarcodeField(column)}
                    className={`w-full text-left p-3.5 rounded-xl border transition-all flex items-center justify-between cursor-pointer ${
                      isSelected 
                        ? 'border-[#D4AF37] bg-amber-55/20 text-[#2C2C2C]' 
                        : 'border-[#F0F0F0] hover:border-gray-300 bg-white text-gray-700'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-2 h-2 rounded-full ${isSelected ? 'bg-[#D4AF37]' : 'bg-gray-300'}`}></div>
                      <span className="text-xs font-bold font-mono tracking-wide">{column}</span>
                    </div>
                    {isSelected ? (
                      <span className="p-1 rounded-full bg-[#D4AF37] text-white">
                        <Check className="w-3.5 h-3.5 text-white stroke-[3px]" />
                      </span>
                    ) : (
                      <span className="text-[10px] text-gray-400 font-semibold group-hover:text-gray-750">Connect Field ➔</span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-3 pt-6 mt-4 border-t border-[#F5F5F5]">
              <button
                onClick={() => setShowBarcodeMatchModal(false)}
                className="bg-white hover:bg-gray-50 border border-[#E5E5E5] text-gray-500 rounded-xl py-3 font-semibold text-xs active:scale-[0.98] transition-all cursor-pointer"
              >
                Abort Sync
              </button>
              <button
                onClick={() => handleSelectBarcodeField(state.mapping.productIdColumn || state.csvInfo?.columns[0] || 'PRODUCT ID')}
                className="bg-[#2C2C2C] hover:bg-black text-amber-400 rounded-xl py-3 font-bold text-xs active:scale-[0.98] transition-all cursor-pointer flex items-center justify-center gap-2 border border-transparent shadow-sm"
              >
                Keep Mapped "{state.mapping.productIdColumn}"
              </button>
            </div>
          </motion.div>
        </div>
      )}

    </div>
  );
}
