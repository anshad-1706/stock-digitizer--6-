/**
 * BackgroundRemovalService
 * 
 * Abstraction for isolating specimen edges and generating a clean, transparent PNG.
 * Uses an advanced locally-adaptive flood-fill (BFS) segmentation algorithm.
 */
export class BackgroundRemovalService {
  /**
   * Processes a source image URL, scans & hides the backdrop,
   * and isolates the specimen using real-time automatic BFS segmentation.
   */
  public static async removeBackground(
    sourceUrl: string,
    progressCallback?: (progress: number) => void
  ): Promise<string> {
    return new Promise((resolve) => {
      let progress = 0;
      const interval = setInterval(() => {
        progress += 25;
        if (progressCallback) progressCallback(progress);
        if (progress >= 100) {
          clearInterval(interval);
          
          const processImage = (imgElement: HTMLImageElement) => {
            try {
              // 1. Create high-resolution working canvas
              const canvas = document.createElement('canvas');
              const w = imgElement.width;
              const h = imgElement.height;
              canvas.width = w;
              canvas.height = h;
              const ctx = canvas.getContext('2d');
              if (!ctx) {
                resolve(sourceUrl);
                return;
              }

              // Draw original image first
              ctx.drawImage(imgElement, 0, 0, w, h);

              // 2. Low Resolution Alpha Mask estimation set
              const MASK_SIZE = 500;
              const maskCanvas = document.createElement('canvas');
              maskCanvas.width = MASK_SIZE;
              maskCanvas.height = MASK_SIZE;
              const maskCtx = maskCanvas.getContext('2d');
              
              const drawingCanvas = document.createElement('canvas');
              drawingCanvas.width = MASK_SIZE;
              drawingCanvas.height = MASK_SIZE;
              const drawCtx = drawingCanvas.getContext('2d');

              if (!maskCtx || !drawCtx) {
                resolve(sourceUrl);
                return;
              }

              // Fit and center current image onto low-res working canvas
              const scaleLow = Math.min(MASK_SIZE / w, MASK_SIZE / h);
              const wLow = w * scaleLow;
              const hLow = h * scaleLow;
              const xLow = (MASK_SIZE - wLow) / 2;
              const yLow = (MASK_SIZE - hLow) / 2;

              drawCtx.fillStyle = '#FFFFFF';
              drawCtx.fillRect(0, 0, MASK_SIZE, MASK_SIZE);
              drawCtx.drawImage(canvas, 0, 0, w, h, xLow, yLow, wLow, hLow);

              const lowImgData = drawCtx.getImageData(0, 0, MASK_SIZE, MASK_SIZE);
              const pixels = lowImgData.data;

              // Create Alpha Mask
              const maskImgData = maskCtx.createImageData(MASK_SIZE, MASK_SIZE);
              const mData = maskImgData.data;

              // BFS auto-detect border background
              const samples: { r: number; g: number; b: number }[] = [];
              const sampleStrips = [
                { sx: 0, sy: 0, ex: MASK_SIZE, ey: 15 },
                { sx: 0, sy: MASK_SIZE - 15, ex: MASK_SIZE, ey: MASK_SIZE },
                { sx: 0, sy: 15, ex: 15, ey: MASK_SIZE - 15 },
                { sx: MASK_SIZE - 15, sy: 15, ex: MASK_SIZE, ey: MASK_SIZE - 15 },
              ];

              sampleStrips.forEach(strip => {
                for (let py = strip.sy; py < strip.ey; py += 3) {
                  for (let px = strip.sx; px < strip.ex; px += 3) {
                    const idx = (py * MASK_SIZE + px) * 4;
                    samples.push({
                      r: pixels[idx],
                      g: pixels[idx + 1],
                      b: pixels[idx + 2],
                    });
                  }
                }
              });

              let bgR = 245, bgG = 244, bgB = 245;
              if (samples.length > 0) {
                const sumR = samples.reduce((acc, s) => acc + s.r, 0);
                const sumG = samples.reduce((acc, s) => acc + s.g, 0);
                const sumB = samples.reduce((acc, s) => acc + s.b, 0);
                bgR = Math.round(sumR / samples.length);
                bgG = Math.round(sumG / samples.length);
                bgB = Math.round(sumB / samples.length);
              }

              const visited = new Uint8Array(MASK_SIZE * MASK_SIZE);
              const queue: number[] = [];
              const defaultTolerance = 75;

              const getBgDistance = (r: number, g: number, b: number) => {
                const dR = r - bgR;
                const dG = g - bgG;
                const dB = b - bgB;
                return Math.sqrt(dR * dR * 0.299 + dG * dG * 0.587 + dB * dB * 0.114);
              };

              for (let y = 0; y < MASK_SIZE; y++) {
                for (let x = 0; x < MASK_SIZE; x++) {
                  if (x <= 6 || x >= MASK_SIZE - 7 || y <= 6 || y >= MASK_SIZE - 7) {
                    const idx = y * MASK_SIZE + x;
                    const pIdx = idx * 4;
                    const dist = getBgDistance(pixels[pIdx], pixels[pIdx + 1], pixels[pIdx + 2]);
                    if (dist < defaultTolerance) {
                      queue.push(idx);
                      visited[idx] = 1;
                    }
                  }
                }
              }

              let head = 0;
              while (head < queue.length) {
                const idx = queue[head++];
                const x = idx % MASK_SIZE;
                const y = Math.floor(idx / MASK_SIZE);

                const neighbors = [
                  { x: x - 1, y },
                  { x: x + 1, y },
                  { x, y: y - 1 },
                  { x, y: y + 1 }
                ];

                for (const n of neighbors) {
                  if (n.x >= 0 && n.x < MASK_SIZE && n.y >= 0 && n.y < MASK_SIZE) {
                    const nIdx = n.y * MASK_SIZE + n.x;
                    if (visited[nIdx] === 0) {
                      const pIdx = nIdx * 4;
                      const dist = getBgDistance(pixels[pIdx], pixels[pIdx + 1], pixels[pIdx + 2]);
                      
                      let localTolerance = defaultTolerance;
                      if (n.x > 1 && n.x < MASK_SIZE - 2 && n.y > 1 && n.y < MASK_SIZE - 2) {
                        const idxLeft = (n.y * MASK_SIZE + (n.x - 1)) * 4;
                        const idxRight = (n.y * MASK_SIZE + (n.x + 1)) * 4;
                        const idxUp = ((n.y - 1) * MASK_SIZE + n.x) * 4;
                        const idxDown = ((n.y + 1) * MASK_SIZE + n.x) * 4;

                        const gR = Math.abs(pixels[idxLeft] - pixels[idxRight]) + Math.abs(pixels[idxUp] - pixels[idxDown]);
                        const gG = Math.abs(pixels[idxLeft+1] - pixels[idxRight+1]) + Math.abs(pixels[idxUp+1] - pixels[idxDown+1]);
                        const gB = Math.abs(pixels[idxLeft+2] - pixels[idxRight+2]) + Math.abs(pixels[idxUp+2] - pixels[idxDown+2]);
                        const gradient = (gR + gG + gB) / 3;

                        if (gradient > 22) {
                          localTolerance = Math.max(15, defaultTolerance - (gradient * 1.5));
                        }
                      }

                      if (dist < localTolerance) {
                        queue.push(nIdx);
                        visited[nIdx] = 1;
                      }
                    }
                  }
                }
              }

              for (let i = 0; i < MASK_SIZE * MASK_SIZE; i++) {
                const mIdx = i * 4;
                if (visited[i] === 1) {
                  mData[mIdx] = 0;
                  mData[mIdx + 1] = 0;
                  mData[mIdx + 2] = 0;
                  mData[mIdx + 3] = 0;
                } else {
                  mData[mIdx] = 255;
                  mData[mIdx + 1] = 255;
                  mData[mIdx + 2] = 255;
                  mData[mIdx + 3] = 255;
                }
              }

              const finalMaskData = new Uint8Array(MASK_SIZE * MASK_SIZE);
              for (let y = 1; y < MASK_SIZE - 1; y++) {
                for (let x = 1; x < MASK_SIZE - 1; x++) {
                  const idx = y * MASK_SIZE + x;
                  if (visited[idx] === 0) {
                    let bgCount = 0;
                    for (let dy = -1; dy <= 1; dy++) {
                      for (let dx = -1; dx <= 1; dx++) {
                        if (visited[(y + dy) * MASK_SIZE + (x + dx)] === 1) {
                          bgCount++;
                        }
                      }
                    }
                    if (bgCount > 0) {
                      finalMaskData[idx] = Math.max(50, Math.round(255 * (9 - bgCount) / 9));
                    } else {
                      finalMaskData[idx] = 255;
                    }
                  } else {
                    finalMaskData[idx] = 0;
                  }
                }
              }

              for (let i = 0; i < MASK_SIZE * MASK_SIZE; i++) {
                mData[i * 4 + 3] = finalMaskData[i];
              }
              maskCtx.putImageData(maskImgData, 0, 0);

              // 7. Render high-resolution finalized catalog-ready photo (800x800)
              const finalCanvas = document.createElement('canvas');
              finalCanvas.width = 800;
              finalCanvas.height = 800;
              const finalCtx = finalCanvas.getContext('2d');

              if (!finalCtx) {
                resolve(sourceUrl);
                return;
              }

              const scaleHigh = Math.min(700 / w, 700 / h);
              const wHigh = w * scaleHigh;
              const hHigh = h * scaleHigh;
              const xHigh = (800 - wHigh) / 2;
              const yHigh = (800 - hHigh) / 2;

              // Draw soft shadow
              finalCtx.shadowColor = 'rgba(0, 0, 0, 0.09)';
              finalCtx.shadowBlur = 24;
              finalCtx.shadowOffsetX = 0;
              finalCtx.shadowOffsetY = 12;

              // Draw original image centered
              finalCtx.drawImage(canvas, 0, 0, w, h, xHigh, yHigh, wHigh, hHigh);
              finalCtx.shadowColor = 'transparent';
              finalCtx.shadowBlur = 0;

              // Apply the feathered alpha mask
              const scaledMaskCanvas = document.createElement('canvas');
              scaledMaskCanvas.width = 800;
              scaledMaskCanvas.height = 800;
              const scaledMaskCtx = scaledMaskCanvas.getContext('2d');
              
              if (scaledMaskCtx) {
                scaledMaskCtx.filter = 'blur(1.5px)';
                scaledMaskCtx.drawImage(
                  maskCanvas, 
                  0, 0, MASK_SIZE, MASK_SIZE, 
                  xHigh, yHigh, wHigh, hHigh
                );
              }

              finalCtx.globalCompositeOperation = 'destination-in';
              finalCtx.drawImage(scaledMaskCanvas, 0, 0);
              finalCtx.globalCompositeOperation = 'source-over';

              const transparentUrl = finalCanvas.toDataURL('image/png');
              console.log('Automated BackgroundRemoval: Successfully generated transparent output.');
              resolve(transparentUrl);
            } catch (err) {
              console.error('Core BackgroundRemoval fatal crash:', err);
              resolve(sourceUrl);
            }
          };

          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => processImage(img);
          img.onerror = () => {
            console.log('BackgroundRemoval CORS error retry...');
            const imgRetry = new Image();
            imgRetry.onload = () => processImage(imgRetry);
            imgRetry.onerror = () => resolve(sourceUrl);
            imgRetry.src = sourceUrl;
          };
          img.src = sourceUrl;
        }
      }, 100);
    });
  }
}
