import { config } from 'dotenv';
config(); // Loads .env
import express from 'express';
import path from 'path';
import fs from 'fs';
import https from 'https';
import { createServer as createViteServer } from 'vite';
import multer from 'multer';
import { getCertificate } from '@vitejs/plugin-basic-ssl';
import sharp from 'sharp';
const upload = multer({ dest: 'uploads/temp/' });

// In-memory tracking for secure Image Mapper file access without arbitrary path traversal
let currentMapperSession: { batchPath: string | null, generatedPath: string | null } = {
  batchPath: null,
  generatedPath: null
};

async function startServer() {
  const app = express();
  const PORT = parseInt(process.env.PORT || '3000', 10);
  const isProduction = process.env.NODE_ENV === 'production';

  // Increase payload limit for base64 images
  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ limit: '50mb', extended: true }));

  // API Route: Health check
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', environment: process.env.NODE_ENV || 'development' });
  });

  // ==========================================
  // IMAGE MAPPER ENDPOINTS
  // ==========================================

  app.post('/api/mapper/list', (req, res) => {
    try {
      const { batchPath, generatedPath } = req.body;
      
      console.log(`\n=== MAPPER LOAD REQUEST ===`);
      console.log(`Original Batch Path: ${batchPath}`);
      console.log(`Generated Path: ${generatedPath}`);

      if (!batchPath || !generatedPath) {
        console.log(`Error: Missing paths`);
        return res.status(400).json({ 
          success: false, 
          error: 'MISSING_PATHS', 
          message: 'Both original batch path and generated folder path are required.' 
        });
      }

      if (!fs.existsSync(batchPath) || !fs.statSync(batchPath).isDirectory()) {
        console.log(`Error: Invalid original batch path`);
        return res.status(400).json({ 
          success: false, 
          error: 'INVALID_ORIGINAL_BATCH', 
          message: 'Original batch folder does not exist or is not a directory.' 
        });
      }

      if (!fs.existsSync(generatedPath) || !fs.statSync(generatedPath).isDirectory()) {
        console.log(`Error: Invalid generated path`);
        return res.status(400).json({ 
          success: false, 
          error: 'INVALID_GENERATED_FOLDER', 
          message: 'Generated images path does not exist or is not a directory.' 
        });
      }

      // Read manifest
      const originalsDir = path.dirname(batchPath);
      const categoryDir = path.dirname(originalsDir);
      const manifestPath = path.join(categoryDir, 'manifest.json');
      const batchId = path.basename(batchPath);
      
      console.log(`Manifest Path: ${manifestPath}, Batch ID: ${batchId}`);
      
      let originals = [];
      if (fs.existsSync(manifestPath)) {
        try {
          const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
          const batch = manifest.batches?.find((b: any) => b.batchId === batchId);
          
          if (!batch || !batch.items) {
            return res.status(404).json({ 
              success: false, 
              error: 'BATCH_NOT_FOUND', 
              message: `Batch ${batchId} not found in manifest.` 
            });
          }

          // Validate barcodes
          for (const item of batch.items) {
            if (!item.barcode || item.barcode.trim() === '') {
              return res.status(400).json({ 
                success: false, 
                error: 'BARCODE_MISSING', 
                message: `No barcode found for ${item.itemId || 'Unknown Item'}.` 
              });
            }
          }

          originals = batch.items.map((i: any) => ({
            id: i.itemId,
            originalFilename: i.image,
            barcode: i.barcode
          }));
        } catch (e: any) {
          console.log(`Error parsing manifest: ${e.message}`);
          return res.status(500).json({ 
            success: false, 
            error: 'MANIFEST_PARSE_ERROR', 
            message: 'Failed to parse manifest.json' 
          });
        }
      } else {
        console.log(`No manifest.json found at ${manifestPath}`);
        return res.status(404).json({ 
          success: false, 
          error: 'MANIFEST_MISSING', 
          message: 'manifest.json not found in the category root directory.' 
        });
      }

      // Read generated images
      let generatedFiles = [];
      try {
        generatedFiles = fs.readdirSync(generatedPath).filter(f => f.match(/\.(jpe?g|png)$/i));
      } catch (e: any) {
        console.log(`Error reading generated images: ${e.message}`);
        return res.status(500).json({ 
          success: false, 
          error: 'GENERATED_READ_ERROR', 
          message: 'Failed to read generated images directory.' 
        });
      }

      // Store safely in memory so the frontend can request images without sending absolute paths
      currentMapperSession = { batchPath, generatedPath };

      console.log(`Success: Found ${originals.length} originals and ${generatedFiles.length} generated candidates.`);
      
      return res.json({
        success: true,
        originals,
        generated: generatedFiles,
        sessionId: "local_mapper"
      });

    } catch (err: any) {
      console.error(`Unexpected Server Error in /api/mapper/list:`, err);
      return res.status(500).json({
        success: false,
        error: 'SERVER_ERROR',
        message: 'An unexpected server error occurred during loading.'
      });
    }
  });

  app.get('/api/mapper/image', (req, res) => {
    const { type, filename } = req.query;
    
    if (!filename || typeof filename !== 'string') {
      return res.status(400).send('Filename required');
    }

    // Strictly prevent path traversal
    const safeFilename = path.basename(filename);

    let servePath = '';
    if (type === 'original' && currentMapperSession.batchPath) {
      servePath = path.join(currentMapperSession.batchPath, safeFilename);
    } else if (type === 'generated' && currentMapperSession.generatedPath) {
      servePath = path.join(currentMapperSession.generatedPath, safeFilename);
    } else {
      return res.status(403).send('Invalid type or session not initialized');
    }

    if (fs.existsSync(servePath)) {
      res.sendFile(servePath);
    } else {
      res.status(404).send('File not found');
    }
  });

  app.post('/api/mapper/save', async (req, res) => {
    const { mappings } = req.body;
    // mappings format: [ { originalId, barcode, generatedImages: ['file1.jpg', ...] }, ... ]

    if (!currentMapperSession.batchPath || !currentMapperSession.generatedPath) {
      return res.status(400).json({ error: 'Mapper session not initialized. Please load folders first.' });
    }

    const batchPath = currentMapperSession.batchPath;
    const genPath = currentMapperSession.generatedPath;
    
    // Output directory is <category>/mapped/
    const originalsDir = path.dirname(batchPath); // <category>/originals
    const categoryDir = path.dirname(originalsDir); // <category>
    const mappedDir = path.join(categoryDir, 'mapped');

    try {
      // 1. Verify manifest has barcodes for all mapped items
      const manifestPath = path.join(categoryDir, 'manifest.json');
      const batchId = path.basename(batchPath);
      let manifest, batch;
      if (fs.existsSync(manifestPath)) {
        manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
        batch = manifest.batches?.find((b: any) => b.batchId === batchId);
      }
      
      if (!batch) {
        return res.status(404).json({ error: 'Manifest or batch not found during save.' });
      }

      // Check barcodes
      for (const item of mappings) {
         if (!item.generatedImages || item.generatedImages.length === 0) continue;
         
         const manifestItem = batch.items.find((i: any) => i.itemId === item.originalId);
         if (!manifestItem) {
            return res.status(404).json({ error: `Original item ${item.originalId} not found in manifest.` });
         }
         if (!manifestItem.barcode || manifestItem.barcode.trim() === '') {
            return res.status(400).json({
               success: false,
               error: 'BARCODE_MISSING',
               message: `${item.originalId}\nBarcode missing`
            });
         }
         item.barcode = manifestItem.barcode; // Use absolute source of truth
      }

      if (!fs.existsSync(mappedDir)) {
        fs.mkdirSync(mappedDir, { recursive: true });
      }

      let copiedCount = 0;
      let targetSizeBytes = 150 * 1024; // 150 KB
      
      const savedBarcodes = new Set<string>();

      for (const item of mappings) {
        if (!item.generatedImages || item.generatedImages.length === 0) continue;
        
        // Prevent path traversal on barcode folder name
        const safeBarcode = path.basename(item.barcode);
        const itemMappedDir = path.join(mappedDir, safeBarcode);
        
        if (!fs.existsSync(itemMappedDir)) {
          fs.mkdirSync(itemMappedDir, { recursive: true });
        }

        savedBarcodes.add(safeBarcode);

        for (const genFile of item.generatedImages) {
          const safeGenFile = path.basename(genFile);
          const sourcePath = path.join(genPath, safeGenFile);
          
          const parsedGen = path.parse(safeGenFile);
          const destFile = parsedGen.name + '.jpg';
          const destPath = path.join(itemMappedDir, destFile);
          
          if (fs.existsSync(sourcePath)) {
            // COMPRESSION PIPELINE
            let currentQuality = 85;
            let compressedBuffer = null;
            let isSmallEnough = false;

            while (currentQuality >= 30) {
               compressedBuffer = await sharp(sourcePath)
                  .jpeg({ quality: currentQuality })
                  .toBuffer();
                  
               if (compressedBuffer.length <= targetSizeBytes) {
                  isSmallEnough = true;
                  break;
               }
               currentQuality -= 10;
            }

            if (!isSmallEnough || !compressedBuffer) {
               return res.status(400).json({
                  success: false,
                  error: 'COMPRESSION_FAILED',
                  message: `${item.originalId}\nImage could not be compressed below 150 KB`
               });
            }

            // Write final file (ONLY WRITE, NEVER MOVE/DELETE SOURCE)
            fs.writeFileSync(destPath, compressedBuffer);
            copiedCount++;
          }
        }
      }

      return res.json({ 
        success: true, 
        copiedCount, 
        mappedDir,
        savedBarcodes: Array.from(savedBarcodes)
      });
    } catch (e: any) {
      console.error("Save mapping error:", e);
      return res.status(500).json({ error: 'Failed to save mappings: ' + e.message });
    }
  });

  app.post('/api/mapper/delete-source', (req, res) => {
    const { confirm } = req.body;
    
    if (confirm !== true) {
      return res.status(400).json({ error: 'Explicit confirmation required.' });
    }

    if (!currentMapperSession.generatedPath) {
      return res.status(400).json({ error: 'No active generated path in session.' });
    }

    const genPath = currentMapperSession.generatedPath;

    // Safety checks
    if (genPath.toLowerCase().includes('originals') || genPath === '/') {
      return res.status(403).json({ error: 'Cannot delete protected directory.' });
    }

    try {
      if (fs.existsSync(genPath)) {
        fs.rmSync(genPath, { recursive: true, force: true });
        currentMapperSession.generatedPath = null; // Clear from session
        return res.json({ success: true, message: 'Source folder deleted successfully.' });
      } else {
        return res.status(404).json({ error: 'Directory not found.' });
      }
    } catch (e: any) {
      console.error("Delete source error:", e);
      return res.status(500).json({ error: 'Failed to delete directory: ' + e.message });
    }
  });


  // ==========================================
  // AI PRODUCT STUDIO: Phase 1 Endpoint Shells
  // ==========================================
  
  // 1. Local Multipart Upload (Mobile -> Express temp file)
  app.post('/api/studio/upload', upload.single('image'), (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'No image file uploaded' });
      }
      res.json({ success: true, imageId: req.file.filename, filename: req.file.originalname });
    } catch (err: any) {
      console.error('Upload failed:', err);
      res.status(500).json({ error: 'Failed to process upload' });
    }
  });
  
  // Preview endpoint to serve the uploaded file directly
  app.get('/api/studio/preview/:id', (req, res) => {
    const fileId = req.params.id;
    const safeId = path.basename(fileId); // prevent directory traversal
    const filePath = path.join(process.cwd(), 'uploads', 'temp', safeId);
    
    if (fs.existsSync(filePath)) {
      res.set('Content-Type', 'image/jpeg');
      res.sendFile(filePath);
    } else {
      res.status(404).send('Not found');
    }
  });

  // 3. Init Session (Reserve next batch)
  app.post('/api/studio/init-session', async (req, res) => {
    const { outputDirectory, category, sessionId } = req.body;
    if (!outputDirectory || !category || !sessionId) {
      return res.status(400).json({ error: 'Missing required parameters.' });
    }

    try {
      const categoryDir = path.join(outputDirectory, category);
      const originalsDir = path.join(categoryDir, 'originals');
      
      if (!fs.existsSync(originalsDir)) {
        fs.mkdirSync(originalsDir, { recursive: true });
      }

      const folders = fs.readdirSync(originalsDir, { withFileTypes: true })
        .filter(d => d.isDirectory() && d.name.startsWith('batch_'))
        .map(d => d.name);
      
      let maxBatch = 0;
      for (const folder of folders) {
        const match = folder.match(/^batch_(\d+)$/);
        if (match) {
          const num = parseInt(match[1], 10);
          if (num > maxBatch) maxBatch = num;
        }
      }

      const nextBatchNum = maxBatch + 1;
      const batchId = `batch_${nextBatchNum.toString().padStart(3, '0')}`;
      const batchDir = path.join(originalsDir, batchId);
      
      // Reserve it immediately
      fs.mkdirSync(batchDir, { recursive: true });

      res.json({ batchId, batchNumber: nextBatchNum });
    } catch (err: any) {
      console.error('Init session failed:', err);
      res.status(500).json({ error: err.message || 'Failed to initialize session.' });
    }
  });

  // 4. Save Product (Express -> Local Output Directory)
  app.post('/api/studio/save-product', async (req, res) => {
    const { imageId, outputDirectory, category, batchId, itemId, barcode, sessionId } = req.body;
    
    if (!imageId || !outputDirectory || !category || !batchId || !itemId || !barcode || !sessionId) {
      return res.status(400).json({ error: 'Missing required parameters.' });
    }

    try {
      const safeImageId = path.basename(imageId);
      const tempPath = path.join(process.cwd(), 'uploads', 'temp', safeImageId);
      
      if (!fs.existsSync(tempPath)) {
        return res.status(404).json({ error: 'Captured source image not found on server.' });
      }

      // 1. Create target folder structure
      // <outputDirectory>/<category>/originals/<batchId>/
      const categoryDir = path.join(outputDirectory, category);
      const originalsDir = path.join(categoryDir, 'originals');
      const batchDir = path.join(originalsDir, batchId);
      const generatedDir = path.join(categoryDir, 'generated');
      
      fs.mkdirSync(batchDir, { recursive: true });
      fs.mkdirSync(generatedDir, { recursive: true }); // Make generated parent as requested

      // 2. Move file safely (never overwrite)
      const finalFilename = `${itemId}.jpg`;
      const finalPath = path.join(batchDir, finalFilename);
      
      if (fs.existsSync(finalPath)) {
        return res.status(409).json({ 
          error: 'DESTINATION_EXISTS', 
          message: 'The destination image already exists. Save aborted to protect existing data.' 
        });
      }

      fs.renameSync(tempPath, finalPath);

      // 3. Update/Create Manifest
      const manifestPath = path.join(categoryDir, 'manifest.json');
      let manifest: any = {
        sessionId,
        category,
        createdAt: new Date().toISOString(),
        batches: []
      };

      if (fs.existsSync(manifestPath)) {
        try {
          const raw = fs.readFileSync(manifestPath, 'utf8');
          manifest = JSON.parse(raw);
        } catch (e) {
          console.error("Failed to parse manifest, regenerating...", e);
        }
      }

      // Find or create batch
      let batch = manifest.batches.find((b: any) => b.batchId === batchId);
      if (!batch) {
        batch = {
          batchId,
          status: 'active',
          items: []
        };
        manifest.batches.push(batch);
      }

      // Check duplicate barcode OR itemId in this session/batch to protect manifest
      const existingBarcode = batch.items.find((i: any) => i.barcode === barcode);
      const existingItemId = batch.items.find((i: any) => i.itemId === itemId);
      
      if (existingBarcode || existingItemId) {
        // Rollback the file move to be safe
        try { fs.renameSync(finalPath, tempPath); } catch (e) {}
        return res.status(409).json({ 
          error: 'MANIFEST_COLLISION', 
          message: 'Barcode or ItemID already exists in manifest. Save aborted.' 
        });
      }

      batch.items.push({
        itemId,
        barcode,
        batchId,
        image: finalFilename,
        status: 'saved',
        createdAt: new Date().toISOString()
      });

      fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));

      res.json({ success: true, message: 'Item saved successfully.', item: batch.items[batch.items.length - 1] });

    } catch (err: any) {
      console.error('Save product failed:', err);
      res.status(500).json({ error: err.message || 'Failed to save product.' });
    }
  });


  // Vite integration
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  // Ensure HTTPS exclusively via clean dev certificates
  const certsDir = path.join(process.cwd(), '.certs');
  const keyPath = path.join(certsDir, 'dev.key');
  const certPath = path.join(certsDir, 'dev.cert');

  let keyData = '';
  let certData = '';

  if (fs.existsSync(keyPath) && fs.existsSync(certPath)) {
    keyData = fs.readFileSync(keyPath, 'utf8');
    certData = fs.readFileSync(certPath, 'utf8');
  } else {
    console.log("Generating clean development HTTPS certificates...");
    if (!fs.existsSync(certsDir)) {
      fs.mkdirSync(certsDir, { recursive: true });
    }
    const selfsigned = await import('selfsigned');
    const attrs = [{ name: 'commonName', value: 'localhost' }];
    const pems = selfsigned.default ? await selfsigned.default.generate(attrs, { days: 365, keySize: 2048 } as any) : await (selfsigned as any).generate(attrs, { days: 365, keySize: 2048 } as any);
    keyData = pems.private;
    certData = pems.cert;
    fs.writeFileSync(keyPath, keyData);
    fs.writeFileSync(certPath, certData);
  }

  if (keyData && certData) {
    https.createServer({ key: keyData, cert: certData }, app).listen(PORT, '0.0.0.0', () => {
      console.log(`Server booting... Full-Stack Proxy is active at https://localhost:${PORT} and LAN IPs.`);
    });
  } else {
    console.error("FATAL: Could not generate HTTPS certificates. Refusing to boot HTTP.");
    process.exit(1);
  }
}

startServer();
