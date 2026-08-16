/**
 * ImageProcessingService
 * 
 * Handles V2 processing pipeline:
 * 1. Background Cleanup (transparent PNG isolation)
 * 2. White Background Generation (ecommerce catalog finish)
 * 3. WebP Conversion (high compression & quality optimization)
 */
import { BackgroundRemovalService } from './BackgroundRemovalService';

export class ImageProcessingService {
  /**
   * Stage 1: Pure transparent backdrop isolation (Background Cleanup)
   */
  public static async cleanupBackground(
    sourceUrl: string,
    onProgress?: (progress: number) => void
  ): Promise<string> {
    // Reuses the advanced flood-fill segmentation from BackgroundRemovalService,
    // which has been optimized to bypass QR checks.
    return await BackgroundRemovalService.removeBackground(sourceUrl, onProgress);
  }

  /**
   * Stage 2: White Background Generation (professional marketplace photo)
   */
  public static async generateWhiteBackground(transparentPngBase64: string): Promise<string> {
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = 800;
          canvas.height = 800;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(transparentPngBase64);
            return;
          }

          // Draw solid, absolute white background
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, 800, 800);

          // Apply subtle, high-end e-commerce drop shadow
          ctx.shadowColor = 'rgba(0, 0, 0, 0.04)';
          ctx.shadowBlur = 16;
          ctx.shadowOffsetX = 0;
          ctx.shadowOffsetY = 8;

          // Draw transparent merchandise image in center
          ctx.drawImage(img, 0, 0, 800, 800);

          resolve(canvas.toDataURL('image/png'));
        } catch (error) {
          console.error("Failed to generate white background canvas:", error);
          resolve(transparentPngBase64);
        }
      };
      img.onerror = () => {
        resolve(transparentPngBase64);
      };
      img.src = transparentPngBase64;
    });
  }

  /**
   * Stage 3: WebP Conversion (performance optimization)
   */
  public static async convertToWebP(imageBase64: string, quality = 0.85): Promise<string> {
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth || 800;
          canvas.height = img.naturalHeight || 800;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(imageBase64);
            return;
          }

          ctx.drawImage(img, 0, 0);
          
          // Browser native conversion to high-performance WEBP
          const webpDataUrl = canvas.toDataURL('image/webp', quality);
          resolve(webpDataUrl);
        } catch (error) {
          console.error("WebP transcoding failed:", error);
          resolve(imageBase64);
        }
      };
      img.onerror = () => {
        resolve(imageBase64);
      };
      img.src = imageBase64;
    });
  }

  /**
   * Processes a naming prefix and item index/product ID to build a final filename.
   */
  public static generateFilename(
    productId: string,
    prefix: string,
    mode: 'sequence' | 'productId',
    index: number
  ): string {
    const cleanedPrefix = prefix.trim() ? prefix.trim().replace(/_$/, '') : 'product';
    if (mode === 'productId' && productId) {
      return `${cleanedPrefix}_${productId}.webp`;
    } else {
      const sequenceStr = String(index + 1).padStart(3, '0');
      return `${cleanedPrefix}_${sequenceStr}.webp`;
    }
  }
}
