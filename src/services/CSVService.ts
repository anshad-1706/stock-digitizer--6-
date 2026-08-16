import * as XLSX from 'xlsx';
import { CSVRecord, CSVColumnMapping, CSVFileInfo } from '../types';

export class CSVService {
  /**
   * Parses Excel file (XLSX, XLS) using SheetJS
   */
  public static parseExcel(arrayBuffer: ArrayBuffer): { headers: string[]; records: CSVRecord[] } {
    try {
      const workbook = XLSX.read(arrayBuffer, { type: 'array' });
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];
      
      // Parse as raw 2D array of rows
      const rawRows = XLSX.utils.sheet_to_json<any[]>(worksheet, { header: 1, defval: '' });
      return this.extractCleanHeadersAndRecords(rawRows);
    } catch (err) {
      console.error('Excel parse failure:', err);
      throw new Error('Excel parse failure: Could not decode sheets. Ensure file is not corrupt.');
    }
  }

  /**
   * Parses JSON file securely
   */
  public static parseJSON(jsonText: string): { headers: string[]; records: CSVRecord[] } {
    try {
      const parsed = JSON.parse(jsonText);
      let recordsArray: any[] = [];
      
      if (Array.isArray(parsed)) {
        recordsArray = parsed;
      } else if (parsed && typeof parsed === 'object') {
        if (Array.isArray(parsed.records)) {
          recordsArray = parsed.records;
        } else if (Array.isArray(parsed.data)) {
          recordsArray = parsed.data;
        } else {
          recordsArray = [parsed];
        }
      }
      
      if (recordsArray.length === 0) {
        return { headers: [], records: [] };
      }
      
      const headersSet = new Set<string>();
      recordsArray.forEach(row => {
        if (row && typeof row === 'object') {
          Object.keys(row).forEach(key => headersSet.add(key));
        }
      });
      const headers = Array.from(headersSet);
      
      const records = recordsArray.map(row => {
        const record: CSVRecord = {};
        headers.forEach(header => {
          record[header] = row[header] !== undefined && row[header] !== null ? String(row[header]) : '';
        });
        return record;
      });
      
      return { headers, records };
    } catch (err) {
      console.error('JSON parse failure:', err);
      throw new Error('JSON parse failure: Invalid JSON representation.');
    }
  }

  /**
   * Parses plain text file with auto-detected delimiter (tab, semicolon, pipe)
   */
  public static autoDetectAndParse(text: string): { headers: string[]; records: CSVRecord[] } {
    if (!text || text.trim() === '') {
      return { headers: [], records: [] };
    }
    
    const firstLine = text.split('\n')[0] || '';
    let delimiter = ',';
    if (firstLine.includes('\t')) {
      delimiter = '\t';
    } else if (firstLine.includes(';')) {
      delimiter = ';';
    } else if (firstLine.includes('|')) {
      delimiter = '|';
    }
    
    return this.parseDelimiterText(text, delimiter);
  }

  private static parseDelimiterText(text: string, delimiter: string): { headers: string[]; records: CSVRecord[] } {
    const lines: string[] = [];
    let currentLine = '';
    let inQuotes = false;

    // Split lines safely respecting quoted newlines
    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      if (char === '"') {
        inQuotes = !inQuotes;
        currentLine += char;
      } else if (char === '\n' && !inQuotes) {
        lines.push(currentLine);
        currentLine = '';
      } else if (char === '\r' && !inQuotes) {
        // Skip carriage return
      } else {
        currentLine += char;
      }
    }
    if (currentLine) {
      lines.push(currentLine);
    }

    if (lines.length === 0) {
      return { headers: [], records: [] };
    }

    const rawRows = lines.map(line => this.parseLineWithDelimiter(line, delimiter));
    return this.extractCleanHeadersAndRecords(rawRows);
  }

  private static parseLineWithDelimiter(line: string, delimiter: string): string[] {
    const values: string[] = [];
    let currentValue = '';
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"') {
        inQuotes = !inQuotes;
        currentValue += char;
      } else if (char === delimiter && !inQuotes) {
        values.push(currentValue);
        currentValue = '';
      } else {
        currentValue += char;
      }
    }
    values.push(currentValue);
    return values;
  }

  /**
   * Safe CSV parser that handles quotes and commas correctly
   */
  public static parse(csvText: string): { headers: string[]; records: CSVRecord[] } {
    if (!csvText || csvText.trim() === '') {
      return { headers: [], records: [] };
    }

    const lines: string[] = [];
    let currentLine = '';
    let inQuotes = false;

    // Split lines safely respecting quoted newlines
    for (let i = 0; i < csvText.length; i++) {
      const char = csvText[i];
      if (char === '"') {
        inQuotes = !inQuotes;
        currentLine += char;
      } else if (char === '\n' && !inQuotes) {
        lines.push(currentLine);
        currentLine = '';
      } else if (char === '\r' && !inQuotes) {
        // Skip carriage return
      } else {
        currentLine += char;
      }
    }
    if (currentLine) {
      lines.push(currentLine);
    }

    if (lines.length === 0) {
      return { headers: [], records: [] };
    }

    const rawRows = lines.map(line => this.parseCSVLine(line));
    return this.extractCleanHeadersAndRecords(rawRows);
  }

  private static parseCSVLine(line: string): string[] {
    const values: string[] = [];
    let currentValue = '';
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"') {
        inQuotes = !inQuotes;
        currentValue += char;
      } else if (char === ',' && !inQuotes) {
        values.push(currentValue);
        currentValue = '';
      } else {
        currentValue += char;
      }
    }
    values.push(currentValue);
    return values;
  }

  /**
   * Heuristically samples rows to locate the actual header row (removing business metadata block headers).
   * Generates reliable unique indexes and returns a unified schema dataset.
   */
  public static extractCleanHeadersAndRecords(rawRows: any[][]): { headers: string[]; records: CSVRecord[] } {
    if (!rawRows || rawRows.length === 0) {
      return { headers: [], records: [] };
    }

    // Filter out completely empty rows and stringify entries
    const cleanedRows = rawRows.map(row => {
      return Array.isArray(row) 
        ? row.map(cell => cell !== undefined && cell !== null ? String(cell).trim() : '') 
        : [];
    });

    let bestHeaderIndex = 0;
    let maxScore = -1;

    const keywords = [
      'id', 'sku', 'product', 'code', 'item', 'name', 'title', 'desc', 'description', 
      'category', 'metal', 'gold', 'carat', 'price', 'stock', 'qty', 'quantity', 
      'weight', 'rate', 's_no', 'slno', 'barcode', 'serial'
    ];

    const maxTestRows = Math.min(25, cleanedRows.length);
    for (let r = 0; r < maxTestRows; r++) {
      const row = cleanedRows[r];
      // Count cells with actual printable values
      const nonAdjacentEmpty = row.filter(val => val !== '').length;
      
      if (nonAdjacentEmpty < 2) {
        continue; // Headers require adjacent parameters
      }

      let score = 0;
      let emptyPlaceholderCount = 0;
      let extremelyLongCellCount = 0;

      row.forEach(cell => {
        if (!cell) return;
        
        const lowerCell = cell.toLowerCase();
        
        // Check for common platform empty labels or autogenerated columns
        if (lowerCell.includes('__empty') || /^column\s*\d+/i.test(lowerCell)) {
          emptyPlaceholderCount++;
          return;
        }

        // Catch long address blocks / company names (not a column heading label)
        if (cell.length > 55) {
          extremelyLongCellCount++;
          return;
        }

        score += 2; // general validation points

        // Check against typical stock catalog schema signatures
        keywords.forEach(kw => {
          if (lowerCell === kw) {
            score += 15; // premium exact match
          } else if (lowerCell.includes(kw)) {
            score += 6; // partial synonym match
          }
        });
      });

      // Strongly penalize metadata headers and empty labels
      score -= emptyPlaceholderCount * 6;
      score -= extremelyLongCellCount * 18;

      if (score > maxScore) {
        maxScore = score;
        bestHeaderIndex = r;
      }
    }

    // Default to top line if no clear structural row isolated
    if (maxScore < 2) {
      bestHeaderIndex = 0;
    }

    const rawHeaders = cleanedRows[bestHeaderIndex] || [];
    const headers: string[] = [];
    const seenHeaders = new Set<string>();

    rawHeaders.forEach((h, idx) => {
      let head = h.trim();
      head = head.replace(/^["'\s]+|["'\s]+$/g, '');
      
      if (!head || head.startsWith('__EMPTY') || /^column\s*\d+/i.test(head)) {
        head = `Column_${idx + 1}`;
      }
      
      let uniqueHead = head;
      let count = 1;
      while (seenHeaders.has(uniqueHead.toUpperCase())) {
        uniqueHead = `${head}_${count}`;
        count++;
      }
      
      seenHeaders.add(uniqueHead.toUpperCase());
      headers.push(uniqueHead);
    });

    // Populate stock list record indices
    const records: CSVRecord[] = [];
    for (let r = bestHeaderIndex + 1; r < cleanedRows.length; r++) {
      const row = cleanedRows[r];
      const hasAnyValue = row.some(val => val !== '');
      if (!hasAnyValue) continue;

      const record: CSVRecord = {};
      headers.forEach((header, colIdx) => {
        const val = row[colIdx] !== undefined ? row[colIdx] : '';
        record[header] = val;
      });
      records.push(record);
    }

    return { headers, records };
  }

  /**
   * Helper to download sample template
   */
  public static getSampleCSV(): string {
    return `PRODUCT ID,NAME,CATEGORY,METAL TYPE,CARAT,PRICE,STOCK
NKJ458792,Solitaire Diamond Ring,Rings,18K Yellow Gold,1.25,4800,12
NKJ458793,Classic Tennis Bracelet,Bracelets,Platinum,4.50,12500,5
NKJ458794,Emerald Drop Earrings,Earrings,14K Rose Gold,2.10,3600,18
NKJ458795,Sapphire Halo Pendant,Necklaces,18K White Gold,0.85,5200,8
NKJ458796,Gold Band Wedding Ring,Rings,22K Yellow Gold,0.00,1200,24
NKJ458797,Classic Cushion Halo Ring,Rings,18K White Gold,1.50,5800,15
NKJ458798,Baguette Diamond Cuff,Bracelets,Platinum,3.20,15000,3
NKJ458799,Lotus Ruby Pendant,Necklaces,18K Yellow Gold,1.10,4300,9
`;
  }
}
