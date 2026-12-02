/**
 * Accounting Export/Import Service - CSV export and JSON import
 *
 * Supports exporting accounting data to QuickBooks and Xero CSV formats,
 * and importing accounting transactions from JSON with validation,
 * duplicate detection, and multi-currency support.
 */

import fs from 'fs';
import path from 'path';
import z from 'zod';

interface AccountingLine {
  date: string;
  description: string;
  amount: number;
  accountCode: string;
  currency?: string;
  referenceId?: string;
}

interface ExportOptions {
  format: 'quickbooks' | 'xero';
  startDate?: string;
  endDate?: string;
  accountCode?: string;
}

interface ImportResult {
  success: boolean;
  imported: number;
  rejected: number;
  errors: string[];
  duplicates: number;
}

const ImportLineSchema = z.object({
  date: z.string().refine((date) => !isNaN(Date.parse(date)), 'Invalid date'),
  description: z.string().min(1, 'Description is required'),
  amount: z.number().refine((val) => !isNaN(val), 'Invalid amount'),
    accountCode: z.string().regex(/^\d{4}-\d{3}$/, 'Invalid account code format (XXXX-XXX)'),
  currency: z.string().optional().default('USD'),
  referenceId: z.string().optional(),
});

export class AccountingExportImportService {
  private transactions: AccountingLine[] = [];
  private processedHashes: Set<string> = new Set();

  /**
   * Load transactions from an array (simulating database load).
   */
  loadTransactions(transactions: AccountingLine[]): void {
    this.transactions = [...transactions];
  }

  /**
   * Get all loaded transactions.
   */
  getTransactions(): AccountingLine[] {
    return [...this.transactions];
  }

  /**
   * Export transactions to CSV format.
   * Supports QuickBooks and Xero formats with optional filtering.
   */
  export(options: ExportOptions): { success: boolean; csv?: string; error?: string } {
    try {
      let filtered = this.transactions;

      if (options.startDate) {
        filtered = filtered.filter((t) => t.date >= options.startDate!);
      }
      if (options.endDate) {
        filtered = filtered.filter((t) => t.date <= options.endDate!);
      }
      if (options.accountCode) {
        filtered = filtered.filter((t) => t.accountCode === options.accountCode);
      }

      let csv: string;

      if (options.format === 'quickbooks') {
        csv = this.exportQuickBooks(filtered);
      } else if (options.format === 'xero') {
        csv = this.exportXero(filtered);
      } else {
        return { success: false, error: 'Invalid export format' };
      }

      return { success: true, csv };
    } catch (err: any) {
      return { success: false, error: err.message || 'Export failed' };
    }
  }

  /**
   * Export to QuickBooks CSV format:
   * Date,Payee,Memo,Account,Amount,Memo
   */
  private exportQuickBooks(transactions: AccountingLine[]): string {
    const lines = ['Date,Payee,Memo,Account,Amount,Memo'];
    for (const t of transactions) {
      const amount = t.amount >= 0 ? t.amount : -t.amount;
      const type = t.amount >= 0 ? 'Payment' : 'Expense';
      lines.push(
        `${this.escapeCsv(t.date)},${this.escapeCsv(t.description)},${this.escapeCsv(type)},${this.escapeCsv(t.accountCode)},${amount.toFixed(2)},${this.escapeCsv(t.description)}`
      );
    }
    return lines.join('\n');
  }

  /**
   * Export to Xero CSV format:
   * Date,Contact,Account,VAT Rate,Net Amount,Gross Amount
   */
  private exportXero(transactions: AccountingLine[]): string {
    const lines = ['Date,Contact,Account,VAT Rate,Net Amount,Gross Amount'];
    for (const t of transactions) {
      lines.push(
        `${this.escapeCsv(t.date)},${this.escapeCsv(t.description)},${this.escapeCsv(t.accountCode)},0%,${t.amount.toFixed(2)},${t.amount.toFixed(2)}`
      );
    }
    return lines.join('\n');
  }

  /**
   * Escape a value for CSV (wrap in quotes if contains comma, quote, or newline).
   */
  private escapeCsv(value: string): string {
    if (/[,"\n\r]/.test(value)) {
      return `"${value.replace(/"/g, '""')}"`;
    }
    return value;
  }

  /**
   * Import accounting transactions from JSON array.
   * Validates each line, detects duplicates, and supports multi-currency.
   */
  import(jsonData: string): ImportResult {
    const result: ImportResult = {
      success: false,
      imported: 0,
      rejected: 0,
      errors: [],
      duplicates: 0,
    };

    let parsed: any[];
    try {
      parsed = JSON.parse(jsonData);
    } catch {
      result.errors.push('Invalid JSON format');
      return result;
    }

    if (!Array.isArray(parsed)) {
      result.errors.push('Expected a JSON array of transactions');
      return result;
    }

    for (let i = 0; i < parsed.length; i++) {
      const lineIndex = i + 1;
      const rawLine = parsed[i];

      // Validate with Zod schema
      const validation = ImportLineSchema.safeParse(rawLine);
      if (!validation.success) {
        result.rejected++;
        result.errors.push(
          `Line ${lineIndex}: ${validation.error.errors.map((e) => e.message).join(', ')}`
        );
        continue;
      }

      const line = validation.data;

      // Check for duplicates using content hash
      const hash = this.computeLineHash(line);
      if (this.processedHashes.has(hash)) {
        result.duplicates++;
        continue;
      }

      // Check against existing transactions
      const isDuplicate = this.transactions.some(
        (t) =>
          t.date === line.date &&
          t.description === line.description &&
          t.amount === line.amount &&
          t.accountCode === line.accountCode
      );
      if (isDuplicate) {
        result.duplicates++;
        continue;
      }

      // Add transaction
      this.transactions.push({
        date: line.date,
        description: line.description,
        amount: line.amount,
        accountCode: line.accountCode,
        currency: line.currency,
        referenceId: line.referenceId,
      });
      this.processedHashes.add(hash);
      result.imported++;
    }

    result.success = true;
    return result;
  }

  /**
   * Compute a hash for a transaction line to detect duplicates.
   */
  private computeLineHash(line: AccountingLine): string {
    const str = `${line.date}|${line.description}|${line.amount}|${line.accountCode}|${line.currency || 'USD'}`;
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash = hash & hash;
    }
    return hash.toString();
  }

  /**
   * Get summary statistics for loaded transactions.
   */
  getSummary(): {
    total: number;
    totalAmount: number;
    byCurrency: Record<string, { count: number; amount: number }>;
  } {
    const byCurrency: Record<string, { count: number; amount: number }> = {};
    let totalAmount = 0;

    for (const t of this.transactions) {
      const currency = lineCurrency(t) || 'USD';
      if (!byCurrency[currency]) {
        byCurrency[currency] = { count: 0, amount: 0 };
      }
      byCurrency[currency].count++;
      byCurrency[currency].amount += t.amount;
      totalAmount += t.amount;
    }

    return {
      total: this.transactions.length,
      totalAmount,
      byCurrency,
    };
  }
}

/**
 * Get the currency from an accounting line, defaulting to USD.
 */
function lineCurrency(line: AccountingLine): string | undefined {
  return line.currency;
}

/**
 * Create an AccountingExportImportService instance.
 */
export function createAccountingService(): AccountingExportImportService {
  return new AccountingExportImportService();
}
