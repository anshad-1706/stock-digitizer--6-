import { CSVRecord, ProcessedItem, CSVColumnMapping } from '../types';

export class MatchingService {
  /**
   * Matches an extracted Product ID with ERP CSV Records.
   * If matched, attaches associated metadata to the ProcessedItem object.
   */
  public static matchProduct(
    productId: string,
    csvRecords: CSVRecord[],
    mapping: CSVColumnMapping
  ): {
    matched: boolean;
    record?: CSVRecord;
    details?: { name?: string; category?: string; metalType?: string; carat?: string };
  } {
    if (!productId || csvRecords.length === 0) {
      return { matched: false };
    }

    const cleanedSearchId = productId.toUpperCase().replace('#', '').trim();
    const idKey = mapping.productIdColumn;

    if (!idKey) {
      return { matched: false };
    }

    // Strict direct matching to prevent false positives
    const matchedRecord = csvRecords.find((record) => {
      const csvVal = (record[idKey] || '').toString().toUpperCase().replace('#', '').trim();
      return csvVal === cleanedSearchId;
    });

    if (matchedRecord) {
      // Find metadata based on detected headers or mapping fields
      const nameKey = mapping.nameColumn || this.findKey(matchedRecord, ['NAME', 'TITLE', 'PRODUCT', 'DESCRIPTION']);
      const categoryKey = mapping.categoryColumn || this.findKey(matchedRecord, ['CATEGORY', 'TYPE', 'CLASS']);
      const metalTypeKey = mapping.metalTypeColumn || this.findKey(matchedRecord, ['METAL', 'METAL TYPE', 'Purity', 'MATERIAL']);
      const caratKey = mapping.caratColumn || this.findKey(matchedRecord, ['CARAT', 'WEIGHT', 'CT', 'SIZE']);

      return {
        matched: true,
        record: matchedRecord,
        details: {
          name: nameKey ? matchedRecord[nameKey] : undefined,
          category: categoryKey ? matchedRecord[categoryKey] : undefined,
          metalType: metalTypeKey ? matchedRecord[metalTypeKey] : undefined,
          carat: caratKey ? matchedRecord[caratKey] : undefined,
        },
      };
    }

    return { matched: false };
  }

  private static findKey(record: CSVRecord, synonyms: string[]): string {
    const keys = Object.keys(record);
    for (const syn of synonyms) {
      const found = keys.find(k => k.toUpperCase() === syn.toUpperCase() || k.toUpperCase().includes(syn.toUpperCase()));
      if (found) return found;
    }
    return '';
  }
}
