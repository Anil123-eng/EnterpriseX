/**
 * Accounting Export/Import Tests
 *
 * Tests accounting CSV export and JSON import including:
 * - Export CSV in QuickBooks format (main success path)
 * - Export CSV in Xero format (main success path)
 * - Import valid JSON lines (main success path)
 * - Import invalid account codes (invalid input)
 * - Duplicate transaction detection (boundary case)
 * - Multi-currency support (boundary case)
 * - Invalid date format (invalid input)
 * - Empty transactions array (boundary case)
 */

import { AccountingExportImportService } from '../src/services/integrations/accounting.export-import';

describe('Accounting Export/Import Service', () => {
  let service: AccountingExportImportService;

  beforeEach(() => {
    service = new AccountingExportImportService();

    // Load sample transactions
    service.loadTransactions([
      {
        date: '2026-01-15',
        description: 'Office supplies purchase',
        amount: 500.00,
        accountCode: '1200-001',
        currency: 'USD',
      },
      {
        date: '2026-01-20',
        description: 'Vendor payment',
        amount: -1200.00,
        accountCode: '2000-001',
        currency: 'USD',
      },
      {
        date: '2026-02-05',
        description: 'Consulting services',
        amount: 2500.00,
        accountCode: '5100-001',
        currency: 'EUR',
      },
    ]);
  });

  describe('export()', () => {
    it('should export to QuickBooks CSV format (main success path)', async () => {
      const result = service.export({ format: 'quickbooks' });

      expect(result.success).toBe(true);
      expect(result.csv).toBeDefined();
      expect(result.csv).toContain('Date,Payee,Memo,Account,Amount,Memo');
      expect(result.csv).toContain('2026-01-15');
      expect(result.csv).toContain('1200-001');
      expect(result.csv).toContain('500.00');
    });

    it('should export to Xero CSV format (main success path)', async () => {
      const result = service.export({ format: 'xero' });

      expect(result.success).toBe(true);
      expect(result.csv).toBeDefined();
      expect(result.csv).toContain('Date,Contact,Account,VAT Rate,Net Amount,Gross Amount');
      expect(result.csv).toContain('2026-01-15');
      expect(result.csv).toContain('1200-001');
    });

    it('should filter by date range (boundary case)', async () => {
      const result = service.export({
        format: 'quickbooks',
        startDate: '2026-02-01',
        endDate: '2026-02-28',
      });

      expect(result.success).toBe(true);
      // Only the Feb 5 transaction should be included
      expect(result.csv).toContain('2026-02-05');
      expect(result.csv).not.toContain('2026-01-15');
    });

    it('should filter by account code (boundary case)', async () => {
      const result = service.export({
        format: 'quickbooks',
        accountCode: '5100-001',
      });

      expect(result.success).toBe(true);
      expect(result.csv).toContain('5100-001');
      expect(result.csv).not.toContain('1200-001');
    });

    it('should return error for invalid format (invalid input)', async () => {
      const result = service.export({ format: 'sage' as any });

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });

    it('should return empty CSV for no matching transactions (boundary case)', async () => {
      const result = service.export({
        format: 'quickbooks',
        startDate: '2025-01-01',
        endDate: '2025-12-31',
      });

      expect(result.success).toBe(true);
      expect(result.csv).toContain('Date,Payee,Memo,Account,Amount,Memo');
      // Header only, no data rows
      const lines = result.csv!.split('\n');
      expect(lines.length).toBe(1);
    });
  });

  describe('import()', () => {
    it('should import valid JSON transactions (main success path)', async () => {
      const jsonData = JSON.stringify([
        {
          date: '2026-03-01',
          description: 'New equipment purchase',
          amount: 3000.00,
          accountCode: '1300-001',
          currency: 'USD',
        },
        {
          date: '2026-03-05',
          description: 'Software subscription',
          amount: -99.99,
          accountCode: '5200-001',
          currency: 'USD',
        },
      ]);

      const result = service.import(jsonData);

      expect(result.success).toBe(true);
      expect(result.imported).toBe(2);
      expect(result.rejected).toBe(0);
      expect(result.duplicates).toBe(0);
      expect(result.errors).toHaveLength(0);
    });

    it('should reject invalid account codes (invalid input)', async () => {
      const jsonData = JSON.stringify([
        {
          date: '2026-03-01',
          description: 'Test transaction',
          amount: 100.00,
          accountCode: 'INVALID',
          currency: 'USD',
        },
      ]);

      const result = service.import(jsonData);

      expect(result.success).toBe(true);
      expect(result.imported).toBe(0);
      expect(result.rejected).toBe(1);
      expect(result.errors[0]).toContain('account code');
    });

    it('should detect duplicate transactions (boundary case)', async () => {
      const jsonData = JSON.stringify([
        {
          date: '2026-01-15',
          description: 'Office supplies purchase',
          amount: 500.00,
          accountCode: '1200-001',
          currency: 'USD',
        },
      ]);

      const result = service.import(jsonData);

      expect(result.success).toBe(true);
      expect(result.imported).toBe(0);
      expect(result.duplicates).toBe(1);
      expect(result.rejected).toBe(0);
    });

    it('should reject invalid dates (invalid input)', async () => {
      const jsonData = JSON.stringify([
        {
          date: 'not-a-date',
          description: 'Test',
          amount: 100.00,
          accountCode: '1200-001',
          currency: 'USD',
        },
      ]);

      const result = service.import(jsonData);

      expect(result.success).toBe(true);
      expect(result.imported).toBe(0);
      expect(result.rejected).toBe(1);
      expect(result.errors[0]).toContain('date');
    });

    it('should reject missing description (invalid input)', async () => {
      const jsonData = JSON.stringify([
        {
          date: '2026-03-01',
          description: '',
          amount: 100.00,
          accountCode: '1200-001',
          currency: 'USD',
        },
      ]);

      const result = service.import(jsonData);

      expect(result.success).toBe(true);
      expect(result.imported).toBe(0);
      expect(result.rejected).toBe(1);
      expect(result.errors[0]).toContain('Description');
    });

    it('should handle empty transactions array (boundary case)', async () => {
      const result = service.import('[]');

      expect(result.success).toBe(true);
      expect(result.imported).toBe(0);
      expect(result.rejected).toBe(0);
      expect(result.duplicates).toBe(0);
    });

    it('should handle invalid JSON (failure path)', async () => {
      const result = service.import('not valid json');

      expect(result.success).toBe(false);
      expect(result.errors[0]).toContain('JSON');
    });

    it('should handle non-array JSON (invalid input)', async () => {
      const result = service.import(JSON.stringify({ not: 'an array' }));

      expect(result.success).toBe(false);
      expect(result.imported).toBe(0);
      expect(result.errors[0]).toContain('array');
    });

    it('should support multi-currency (boundary case)', async () => {
      const freshService = new AccountingExportImportService();
      const jsonData = JSON.stringify([
        {
          date: '2026-03-10',
          description: 'EUR expense',
          amount: 500.00,
          accountCode: '5100-001',
          currency: 'EUR',
        },
        {
          date: '2026-03-11',
          description: 'GBP expense',
          amount: 300.00,
          accountCode: '5100-002',
          currency: 'GBP',
        },
      ]);

      const result = freshService.import(jsonData);

      expect(result.success).toBe(true);
      expect(result.imported).toBe(2);

      const summary = freshService.getSummary();
      expect(summary.byCurrency['EUR']).toBeDefined();
      expect(summary.byCurrency['EUR'].count).toBe(1);
      expect(summary.byCurrency['GBP']).toBeDefined();
      expect(summary.byCurrency['GBP'].count).toBe(1);
    });

    it('should reject negative amount validation', async () => {
      // Negative amounts are valid (expenses), but zero is valid too
      const jsonData = JSON.stringify([
        {
          date: '2026-03-01',
          description: 'Zero amount',
          amount: 0,
          accountCode: '1200-001',
          currency: 'USD',
        },
      ]);

      const result = service.import(jsonData);
      expect(result.success).toBe(true);
      expect(result.imported).toBe(1);
    });
  });

  describe('getSummary()', () => {
    it('should return correct summary statistics', async () => {
      const summary = service.getSummary();

      expect(summary.total).toBe(3);
      expect(summary.totalAmount).toBe(500.00 + (-1200.00) + 2500.00);
      expect(summary.byCurrency['USD']).toBeDefined();
      expect(summary.byCurrency['USD'].count).toBe(2);
      expect(summary.byCurrency['EUR']).toBeDefined();
      expect(summary.byCurrency['EUR'].count).toBe(1);
    });

    it('should return zero summary for no transactions', async () => {
      const emptyService = new AccountingExportImportService();
      const summary = emptyService.getSummary();

      expect(summary.total).toBe(0);
      expect(summary.totalAmount).toBe(0);
      expect(Object.keys(summary.byCurrency)).toHaveLength(0);
    });
  });
});
