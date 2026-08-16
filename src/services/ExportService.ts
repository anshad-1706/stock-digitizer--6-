import JSZip from 'jszip';
import * as XLSX from 'xlsx';
import { CSVRecord, ProcessedItem, CSVColumnMapping } from '../types';

export class ExportService {
  /**
   * Helper to build a uniform array of objects containing the merged data
   */
  public static getEnrichedDataArray(
    originalRecords: CSVRecord[],
    processedItems: ProcessedItem[],
    mapping: CSVColumnMapping,
    allHeaders: string[]
  ): any[] {
    const idKey = mapping.productIdColumn;
    const imageKey = mapping.imageColumnName || 'Image';

    // If no original CSV is loaded, compile a simple inventory containing only custom columns
    if (originalRecords.length === 0) {
      return processedItems
        .filter(item => item.matchStatus === 'Matched' || item.id)
        .map(item => ({
          'ProductID': item.id,
          'OriginalName': item.imageName,
          'Status': item.bgStatus,
          [imageKey]: `${item.id}.webp`
        }));
    }

    const mergedHeaders = [...allHeaders];
    if (!mergedHeaders.includes(imageKey)) {
      mergedHeaders.push(imageKey);
    }

    return originalRecords.map((record) => {
      const originalId = record[idKey];
      
      // Look for a processed image that matches this record
      const match = processedItems.find(
        (item) => item.matchStatus === 'Matched' && 
        (item.id.toUpperCase() === (originalId || '').toUpperCase() || 
         (originalId || '').toUpperCase().includes(item.id.toUpperCase()) ||
         item.id.toUpperCase().includes((originalId || '').toUpperCase()))
      );

      const itemObj: { [key: string]: any } = {};
      mergedHeaders.forEach((header) => {
        if (header === imageKey) {
          itemObj[header] = match ? `${match.id}.webp` : '';
        } else {
          itemObj[header] = record[header] || '';
        }
      });
      return itemObj;
    });
  }

  /**
   * Generates a string content in CSV format for the enriched stock directory
   */
  public static generateCSV(
    originalRecords: CSVRecord[],
    processedItems: ProcessedItem[],
    mapping: CSVColumnMapping,
    allHeaders: string[]
  ): string {
    const idKey = mapping.productIdColumn;
    const imageKey = mapping.imageColumnName || 'Image';

    // If no original records loaded, compile a basic two-column manifest
    if (originalRecords.length === 0) {
      const headers = ['ProductID', imageKey];
      const lines = [headers.join(',')];
      
      processedItems.forEach(item => {
        if (item.matchStatus === 'Matched' || item.id) {
          const row = [
            this.escapeCSVField(item.id),
            this.escapeCSVField(`${item.id}.webp`)
          ];
          lines.push(row.join(','));
        }
      });
      return lines.join('\n');
    }

    // Otherwise, create an enriched version of the original CSV headers
    let headers = [...allHeaders];
    if (!headers.includes(imageKey)) {
      headers.push(imageKey);
    }

    const lines = [headers.join(',')];

    originalRecords.forEach((record) => {
      const originalId = record[idKey];
      
      // Look for a processed image that matches this record
      const match = processedItems.find(
        (item) => item.matchStatus === 'Matched' && 
        (item.id.toUpperCase() === (originalId || '').toUpperCase() || 
         (originalId || '').toUpperCase().includes(item.id.toUpperCase()) ||
         item.id.toUpperCase().includes((originalId || '').toUpperCase()))
      );

      const rowValues = headers.map((header) => {
        if (header === imageKey) {
          return match ? `${match.id}.webp` : '';
        }
        return record[header] || '';
      });

      lines.push(rowValues.map(this.escapeCSVField).join(','));
    });

    return lines.join('\n');
  }

  /**
   * Generates an Excel file (XLSX) Blob from the merged records matching Column Mapping
   */
  public static generateXLSXBlob(
    originalRecords: CSVRecord[],
    processedItems: ProcessedItem[],
    mapping: CSVColumnMapping,
    allHeaders: string[]
  ): Blob {
    const dataArray = this.getEnrichedDataArray(originalRecords, processedItems, mapping, allHeaders);
    const worksheet = XLSX.utils.json_to_sheet(dataArray);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Digitized Inventory");
    const xlsxBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
    return new Blob([xlsxBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  /**
   * Generates a JSON file Blob from the merged records
   */
  public static generateJSONBlob(
    originalRecords: CSVRecord[],
    processedItems: ProcessedItem[],
    mapping: CSVColumnMapping,
    allHeaders: string[]
  ): Blob {
    const dataArray = this.getEnrichedDataArray(originalRecords, processedItems, mapping, allHeaders);
    const content = JSON.stringify(dataArray, null, 2);
    return new Blob([content], { type: 'application/json;charset=utf-8;' });
  }

  /**
   * Generates an XML file Blob from the merged records
   */
  public static generateXMLBlob(
    originalRecords: CSVRecord[],
    processedItems: ProcessedItem[],
    mapping: CSVColumnMapping,
    allHeaders: string[]
  ): Blob {
    const dataArray = this.getEnrichedDataArray(originalRecords, processedItems, mapping, allHeaders);
    let xml = '<?xml version="1.0" encoding="UTF-8"?>\n<inventory>\n';
    
    dataArray.forEach(item => {
      xml += '  <product>\n';
      Object.keys(item).forEach(key => {
        const val = item[key];
        // Convert header name to XML tag safe syntax
        const safeKeyName = key.replace(/[^a-zA-Z0-9_]/g, '_').replace(/^[^a-zA-Z_]/, '_');
        xml += `    <${safeKeyName}>${this.escapeXMLValue(val)}</${safeKeyName}>\n`;
      });
      xml += '  </product>\n';
    });
    
    xml += '</inventory>';
    return new Blob([xml], { type: 'application/xml;charset=utf-8;' });
  }

  /**
   * Generates a styled responsive HTML file Blob of the catalog
   */
  public static generateHTMLBlob(
    originalRecords: CSVRecord[],
    processedItems: ProcessedItem[],
    mapping: CSVColumnMapping,
    allHeaders: string[],
    batchName: string
  ): Blob {
    const dataArray = this.getEnrichedDataArray(originalRecords, processedItems, mapping, allHeaders);
    const keys = dataArray.length > 0 ? Object.keys(dataArray[0]) : [];
    
    let headersHtml = '';
    keys.forEach(k => {
      headersHtml += `              <th class="px-5 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-widest border-b border-gray-150 bg-gray-50">${k}</th>\n`;
    });

    let rowsHtml = '';
    dataArray.forEach(row => {
      rowsHtml += '            <tr class="hover:bg-gray-50/70 border-b border-gray-100 transition-colors">\n';
      keys.forEach(k => {
        const value = row[k] || '';
        const isImage = String(value).endsWith('.png') || String(value).endsWith('.jpg') || String(value).endsWith('.webp');
        rowsHtml += `              <td class="px-5 py-3.5 text-xs text-gray-700 font-semibold ${isImage ? 'text-[#D4AF37]' : ''}">${value}</td>\n`;
      });
      rowsHtml += '            </tr>\n';
    });

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Inventory Ledger Ledger - ${batchName}</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;750&display=swap');
    body { font-family: 'Inter', sans-serif; }
  </style>
</head>
<body class="bg-gray-50 min-h-screen text-gray-800 p-8">
  <div class="max-w-7xl mx-auto space-y-6">
    <div class="flex justify-between items-center bg-white p-6 border border-gray-200 rounded-2xl shadow-sm">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-gray-900 font-sans">Stock Digitizer - Catalog Ledger</h1>
        <p class="text-xs text-gray-500 mt-1">Batch: <span class="font-bold text-[#D4AF37]">${batchName}</span> • Synchronized on ${new Date().toLocaleDateString()}</p>
      </div>
      <button onclick="window.print()" class="bg-[#2C2C2C] hover:bg-black text-white text-xs font-semibold px-4 py-2.5 rounded-xl transition-all shadow-sm">
        Print / PDF Export
      </button>
    </div>
    
    <div class="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse">
          <thead>
            <tr>
              ${headersHtml}
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100">
            ${rowsHtml}
          </tbody>
        </table>
      </div>
    </div>
    
    <div class="text-center text-[10px] text-gray-400 font-medium">
      Created automatically by Stock Digitizer Studio System
    </div>
  </div>
</body>
</html>`;
    return new Blob([html], { type: 'text/html;charset=utf-8;' });
  }

  /**
   * Helper to convert an image URI into a target format 'png' | 'jpeg' | 'webp'
   */
  public static async convertImageFormat(
    base64Data: string,
    format: 'png' | 'jpeg' | 'webp'
  ): Promise<string> {
    if (format === 'png') {
      return base64Data;
    }
    
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth || 800;
          canvas.height = img.naturalHeight || 800;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(base64Data);
            return;
          }
          
          if (format === 'jpeg') {
            // Draw a solid white background for JPEGs to avoid black shadows
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
          }
          
          ctx.drawImage(img, 0, 0);
          
          const mimeType = format === 'jpeg' ? 'image/jpeg' : 'image/webp';
          const quality = format === 'jpeg' ? 0.92 : 0.82;
          resolve(canvas.toDataURL(mimeType, quality));
        } catch (e) {
          console.error('Canvas conversion failed, fallback to original', e);
          resolve(base64Data);
        }
      };
      img.onerror = () => {
        resolve(base64Data);
      };
      img.src = base64Data;
    });
  }

  /**
   * Builds the JSZip containing isolated, transparent PNGs, JPEGs or WebPs
   */
  public static async generateImagesZip(
    processedItems: ProcessedItem[],
    imageFormat: 'png' | 'jpeg' | 'webp' = 'webp'
  ): Promise<Blob> {
    const zip = new JSZip();
    const folder = zip.folder('stock_digitizer_assets');

    // Retrieve active successful items
    const readyItems = processedItems.filter(item => item.bgStatus === 'Success');

    for (const item of readyItems) {
      const base64Data = item.processedImageUrl;
      if (base64Data && base64Data.startsWith('data:image/')) {
        // Convert to selected format in background
        const convertedBase64 = await this.convertImageFormat(base64Data, imageFormat);
        
        // Extract raw binary data from data URI
        const pureBase64 = convertedBase64.split(',')[1];
        if (folder) {
          folder.file(`${item.id}.${imageFormat}`, pureBase64, { base64: true });
        }
      } else {
        // Mock simple pixel data representing luxury item download
        if (folder) {
          folder.file(`${item.id}_raw_image_fallback.txt`, `Image data placeholder for product ${item.id}`);
        }
      }
    }

    // Fallback if no matching assets processed yet
    if (readyItems.length === 0 && folder) {
      folder.file('read_me.txt', 'Please process and digitize matching stock images to generate isolated assets here.');
    }

    return await zip.generateAsync({ type: 'blob' });
  }

  private static escapeCSVField(field: string): string {
    if (field === null || field === undefined) {
      return '';
    }
    const safeStr = String(field);
    if (safeStr.includes(',') || safeStr.includes('"') || safeStr.includes('\n')) {
      return `"${safeStr.replace(/"/g, '""')}"`;
    }
    return safeStr;
  }

  private static escapeXMLValue(val: string): string {
    return String(val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }
}
