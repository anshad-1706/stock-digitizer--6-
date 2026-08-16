import { useEffect, useRef } from 'react';

export interface UseHardwareScannerProps {
  onScan: (barcode: string) => void;
  active: boolean;
  thresholdMs?: number;
}

export function useHardwareScanner({ onScan, active, thresholdMs = 200 }: UseHardwareScannerProps) {
  const barcodeBufferRef = useRef('');
  const lastKeyTimeRef = useRef(0);
  const onScanRef = useRef(onScan);

  useEffect(() => {
    onScanRef.current = onScan;
  }, [onScan]);

  useEffect(() => {
    if (!active) return;

    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      // Skip if focused in an input that isn't specifically intended for hardware scanner capture,
      // but in many cases we want to allow it if the active element is a specific hidden/ready input.
      // We will assume the component using this hook handles its own focus constraints,
      // or we just capture everything if it's rapid.
      const now = Date.now();
      const delay = now - lastKeyTimeRef.current;
      lastKeyTimeRef.current = now;

      if (e.key === 'Enter') {
        const code = barcodeBufferRef.current.trim().toUpperCase();
        barcodeBufferRef.current = '';
        if (code.length >= 3) {
          e.preventDefault();
          onScanRef.current(code);
        }
      } else if (e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) {
        // Reset buffer if gap > threshold (generous threshold for slower guns)
        if (delay > thresholdMs) {
          barcodeBufferRef.current = '';
        }
        barcodeBufferRef.current += e.key;
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [active, thresholdMs]);
}
