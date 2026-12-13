// Interfaces for the text parsers. Today they use rules and regexes; they can later be
// swapped for versions that call an AI model (chapter 12) without changing the rest of the app.

export type Confidence = 'high' | 'low';

export type ParsedField<T> = { value: T; confidence: Confidence };

export type ParsedLine = {
  name: string;
  price: number;
  confidence: Confidence;
  /** The original line(s) from the OCR text. */
  raw: string;
};

export type ParsedReceipt = {
  storeName: ParsedField<string | null>;
  storeOrgNumber: ParsedField<string | null>;
  /** ISO date. */
  purchaseDate: ParsedField<string | null>;
  orderNumber: ParsedField<string | null>;
  total: ParsedField<number | null>;
  /**
   * Signs that the buyer is a business (a second org number, "Fakturamottaker" …). The law only
   * covers consumers (R11), so the app warns. `reason` is shown to the user.
   */
  businessBuyer: { detected: boolean; reason: string | null };
  /** Candidate item lines. The user picks which ones are items. */
  items: ParsedLine[];
  rawText: string;
};

export interface ReceiptParser {
  parse(text: string, today?: Date): ParsedReceipt;
}
