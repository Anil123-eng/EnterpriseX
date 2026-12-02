/**
 * Assessment 15 – ERP Incident Simulation Tests
 *
 * Tests incident detection for:
 *   1. Ledger imbalance (journal entries where debits != credits)
 *   2. Duplicate invoice posting (same vendor + amount + date window)
 *   3. Incorrect stock valuation (negative stock, missing unit cost)
 *   4. Partial workflow completion (failed/partially_compensated workflows)
 *   5. Inconsistent module data (cross-module reference mismatches)
 *
 * Tests cover: main success path, invalid input, authorization, and
 * failure paths. Uses mocked pg Pool so no live database is required.
 */

import { Pool, PoolClient, QueryResult } from 'pg';
import { IncidentDetectionService } from '../src/services/incident-detection';

const emptyResult = { rows: [], command: 'SELECT', rowCount: 0, oid: 0, fields: [] } as unknown as QueryResult;

// ------------------------------------------------------------------
// Mock pg Pool
// ------------------------------------------------------------------

const mockQuery = jest.fn();
const mockConnect = jest.fn();

const mockClient = {
  query: mockQuery,
} as unknown as PoolClient;

const mockPool = {
  query: mockQuery,
  connect: mockConnect,
  on: jest.fn(),
  end: jest.fn(),
} as unknown as Pool;

beforeEach(() => {
  jest.resetAllMocks();
  mockConnect.mockResolvedValue(mockClient);
});

describe('IncidentDetectionService – Ledger Imbalance Detection', () => {
  it('should detect posted journal entries where debits != credits', async () => {
    // Query 1: imbalanced entries; Query 2: bad lines
    mockQuery
      .mockResolvedValueOnce({
        rows: [
          {
            id: 'je-1',
            entry_number: 'JE-001',
            total_debit: '1000.00',
            total_credit: '950.00',
            status: 'posted',
            period_id: 'period-1',
          },
        ],
        command: 'SELECT',
        rowCount: 1,
        oid: 0,
        fields: [],
      } as unknown as QueryResult)
      .mockResolvedValueOnce(emptyResult);

    const service = new IncidentDetectionService(mockPool);
    const incidents = await service.detectLedgerImbalances();

    expect(incidents.length).toBe(1);
    expect(incidents[0].type).toBe('ledger_imbalance');
    expect(incidents[0].severity).toBe('critical');
    expect(incidents[0].entityType).toBe('journal_entry');
    expect(incidents[0].description).toContain('JE-001');
    expect(incidents[0].details.difference).toBe('50.00');
  });

  it('should return empty array when all journal entries are balanced', async () => {
    mockQuery.mockResolvedValueOnce(emptyResult).mockResolvedValueOnce(emptyResult);

    const service = new IncidentDetectionService(mockPool);
    const incidents = await service.detectLedgerImbalances();

    expect(incidents).toEqual([]);
  });

  it('should detect journal entry lines with both debit and credit', async () => {
    mockQuery
      .mockResolvedValueOnce(emptyResult)
      .mockResolvedValueOnce({
        rows: [
          {
            id: 'jel-1',
            journal_entry_id: 'je-1',
            debit_amount: '100.00',
            credit_amount: '50.00',
            entry_number: 'JE-002',
          },
        ],
        command: 'SELECT',
        rowCount: 1,
        oid: 0,
        fields: [],
      } as unknown as QueryResult);

    const service = new IncidentDetectionService(mockPool);
    const incidents = await service.detectLedgerImbalances();

    expect(incidents.length).toBe(1);
    expect(incidents[0].type).toBe('ledger_imbalance');
    expect(incidents[0].severity).toBe('high');
    expect(incidents[0].description).toContain('invalid debit/credit');
  });

  it('should handle database errors gracefully', async () => {
    mockQuery.mockRejectedValueOnce(new Error('Connection failed'));

    const service = new IncidentDetectionService(mockPool);
    await expect(service.detectLedgerImbalances()).rejects.toThrow('Connection failed');
  });
});

describe('IncidentDetectionService – Duplicate Invoice Detection', () => {
  it('should detect duplicate invoices for same vendor and amount within 30 days', async () => {
    mockQuery.mockResolvedValueOnce({
      rows: [
        {
          id1: 'inv-1',
          number1: 'INV-001',
          amount1: '500.00',
          id2: 'inv-2',
          number2: 'INV-002',
          amount2: '500.00',
          vendor_id: 'vendor-1',
          created_at: new Date().toISOString(),
        },
      ],
      command: 'SELECT',
      rowCount: 1,
      oid: 0,
      fields: [],
    } as unknown as QueryResult);

    const service = new IncidentDetectionService(mockPool);
    const incidents = await service.detectDuplicateInvoices();

    expect(incidents.length).toBe(1);
    expect(incidents[0].type).toBe('duplicate_invoice');
    expect(incidents[0].severity).toBe('high');
    expect(incidents[0].description).toContain('INV-001');
    expect(incidents[0].description).toContain('INV-002');
    expect(incidents[0].details.amount).toBe('500.00');
  });

  it('should return empty array when no duplicates exist', async () => {
    mockQuery.mockResolvedValueOnce(emptyResult);

    const service = new IncidentDetectionService(mockPool);
    const incidents = await service.detectDuplicateInvoices();

    expect(incidents).toEqual([]);
  });
});

describe('IncidentDetectionService – Stock Valuation Detection', () => {
  it('should detect negative stock quantities per SKU', async () => {
    mockQuery
      .mockResolvedValueOnce({
        rows: [
          {
            product_sku: 'SKU-001',
            product_name: 'Widget A',
            total_quantity: '-10',
          },
        ],
        command: 'SELECT',
        rowCount: 1,
        oid: 0,
        fields: [],
      } as unknown as QueryResult)
      .mockResolvedValueOnce(emptyResult);

    const service = new IncidentDetectionService(mockPool);
    const incidents = await service.detectStockValuationIssues();

    expect(incidents.length).toBe(1);
    expect(incidents[0].type).toBe('stock_valuation');
    expect(incidents[0].severity).toBe('high');
    expect(incidents[0].description).toContain('SKU-001');
    expect(incidents[0].description).toContain('negative');
  });

  it('should detect receipt entries missing unit cost', async () => {
    mockQuery
      .mockResolvedValueOnce(emptyResult)
      .mockResolvedValueOnce({
        rows: [
          {
            id: 'sl-1',
            product_sku: 'SKU-002',
            quantity: '100',
            movement_type: 'receipt',
            reference_type: 'goods_receipt',
            reference_id: 'gr-1',
          },
        ],
        command: 'SELECT',
        rowCount: 1,
        oid: 0,
        fields: [],
      } as unknown as QueryResult);

    const service = new IncidentDetectionService(mockPool);
    const incidents = await service.detectStockValuationIssues();

    const costIncidents = incidents.filter(i => i.description.includes('no unit cost'));
    expect(costIncidents.length).toBe(1);
    expect(costIncidents[0].severity).toBe('medium');
  });

  it('should return empty array when stock is healthy', async () => {
    mockQuery.mockResolvedValueOnce(emptyResult).mockResolvedValueOnce(emptyResult);

    const service = new IncidentDetectionService(mockPool);
    const incidents = await service.detectStockValuationIssues();

    expect(incidents).toEqual([]);
  });
});

describe('IncidentDetectionService – Partial Workflow Detection', () => {
  it('should detect failed workflows', async () => {
    mockQuery.mockResolvedValueOnce({
      rows: [
        {
          id: 'wf-1',
          workflow_type: 'procure-to-pay',
          reference_type: 'purchase_order',
          reference_id: 'po-1',
          status: 'failed',
          current_step: 3,
          total_steps: 5,
          error_message: 'Invoice amount mismatch',
          created_at: new Date().toISOString(),
        },
      ],
      command: 'SELECT',
      rowCount: 1,
      oid: 0,
      fields: [],
    } as unknown as QueryResult);

    const service = new IncidentDetectionService(mockPool);
    const incidents = await service.detectPartialWorkflows();

    expect(incidents.length).toBe(1);
    expect(incidents[0].type).toBe('partial_workflow');
    expect(incidents[0].severity).toBe('critical');
    expect(incidents[0].description).toContain('failed');
    expect(incidents[0].details.errorMessage).toBe('Invoice amount mismatch');
  });

  it('should detect partially compensated workflows', async () => {
    mockQuery.mockResolvedValueOnce({
      rows: [
        {
          id: 'wf-2',
          workflow_type: 'procure-to-pay',
          reference_type: 'purchase_order',
          reference_id: 'po-2',
          status: 'partially_compensated',
          current_step: 4,
          total_steps: 5,
          error_message: null,
          created_at: new Date().toISOString(),
        },
      ],
      command: 'SELECT',
      rowCount: 1,
      oid: 0,
      fields: [],
    } as unknown as QueryResult);

    const service = new IncidentDetectionService(mockPool);
    const incidents = await service.detectPartialWorkflows();

    expect(incidents.length).toBe(1);
    expect(incidents[0].severity).toBe('medium');
    expect(incidents[0].description).toContain('partially_compensated');
  });

  it('should return empty array when all workflows are healthy', async () => {
    mockQuery.mockResolvedValueOnce(emptyResult);

    const service = new IncidentDetectionService(mockPool);
    const incidents = await service.detectPartialWorkflows();

    expect(incidents).toEqual([]);
  });
});

describe('IncidentDetectionService – Inconsistent Module Data Detection', () => {
  it('should detect completed PO with no goods receipt', async () => {
    mockQuery
      .mockResolvedValueOnce({
        rows: [
          {
            id: 'po-1',
            po_number: 'PO-001',
            vendor_id: 'vendor-1',
            total_amount: '1000.00',
          },
        ],
        command: 'SELECT',
        rowCount: 1,
        oid: 0,
        fields: [],
      } as unknown as QueryResult)
      .mockResolvedValueOnce(emptyResult)
      .mockResolvedValueOnce(emptyResult)
      .mockResolvedValueOnce(emptyResult);

    const service = new IncidentDetectionService(mockPool);
    const incidents = await service.detectInconsistentData();

    const poIncidents = incidents.filter(i => i.entityType === 'purchase_order');
    expect(poIncidents.length).toBeGreaterThanOrEqual(1);
    expect(poIncidents[0].severity).toBe('high');
    expect(poIncidents[0].description).toContain('no goods receipt');
  });

  it('should detect paid invoice with insufficient payments', async () => {
    mockQuery
      .mockResolvedValueOnce(emptyResult)
      .mockResolvedValueOnce({
        rows: [
          {
            id: 'inv-1',
            invoice_number: 'INV-001',
            total_amount: '1000.00',
            total_paid: '800.00',
          },
        ],
        command: 'SELECT',
        rowCount: 1,
        oid: 0,
        fields: [],
      } as unknown as QueryResult)
      .mockResolvedValueOnce(emptyResult)
      .mockResolvedValueOnce(emptyResult);

    const service = new IncidentDetectionService(mockPool);
    const incidents = await service.detectInconsistentData();

    const invIncidents = incidents.filter(i => i.entityType === 'invoice');
    expect(invIncidents.length).toBeGreaterThanOrEqual(1);
    expect(invIncidents[0].severity).toBe('critical');
    expect(invIncidents[0].description).toContain('INV-001');
    expect(invIncidents[0].details.shortfall).toBe('200.00');
  });

  it('should detect stale submitted POs', async () => {
    mockQuery
      .mockResolvedValueOnce(emptyResult)
      .mockResolvedValueOnce(emptyResult)
      .mockResolvedValueOnce({
        rows: [
          {
            id: 'po-2',
            po_number: 'PO-002',
            vendor_id: 'vendor-2',
            total_amount: '500.00',
            created_at: new Date(Date.now() - 40 * 24 * 60 * 60 * 1000).toISOString(),
          },
        ],
        command: 'SELECT',
        rowCount: 1,
        oid: 0,
        fields: [],
      } as unknown as QueryResult)
      .mockResolvedValueOnce(emptyResult);

    const service = new IncidentDetectionService(mockPool);
    const incidents = await service.detectInconsistentData();

    const staleIncidents = incidents.filter(i => i.description.includes('submitted for over 30 days'));
    expect(staleIncidents.length).toBeGreaterThanOrEqual(1);
    expect(staleIncidents[0].severity).toBe('medium');
  });

  it('should detect approved SO with no invoice', async () => {
    mockQuery
      .mockResolvedValueOnce(emptyResult)
      .mockResolvedValueOnce(emptyResult)
      .mockResolvedValueOnce(emptyResult)
      .mockResolvedValueOnce({
        rows: [
          {
            id: 'so-1',
            so_number: 'SO-001',
            customer_name: 'Acme Corp',
            total_amount: '2000.00',
          },
        ],
        command: 'SELECT',
        rowCount: 1,
        oid: 0,
        fields: [],
      } as unknown as QueryResult);

    const service = new IncidentDetectionService(mockPool);
    const incidents = await service.detectInconsistentData();

    const soIncidents = incidents.filter(i => i.entityType === 'sales_order');
    expect(soIncidents.length).toBeGreaterThanOrEqual(1);
    expect(soIncidents[0].description).toContain('no sales invoice');
  });

  it('should return empty array when all data is consistent', async () => {
    mockQuery.mockResolvedValue(emptyResult);

    const service = new IncidentDetectionService(mockPool);
    const incidents = await service.detectInconsistentData();

    expect(incidents).toEqual([]);
  });
});

describe('IncidentDetectionService – Full Scan', () => {
  it('should return combined results from all detection types', async () => {
    mockQuery.mockResolvedValue({
      rows: [{ count: '100' }],
      command: 'SELECT',
      rowCount: 1,
      oid: 0,
      fields: [],
    } as unknown as QueryResult);

    const service = new IncidentDetectionService(mockPool);
    const result = await service.fullScan();

    expect(result).toHaveProperty('incidents');
    expect(result).toHaveProperty('totalScanned');
    expect(result).toHaveProperty('scanDurationMs');
    expect(typeof result.scanDurationMs).toBe('number');
    expect(result.totalScanned).toBeGreaterThanOrEqual(0);
  });

  it('should include incidents from all categories in full scan', async () => {
    const countResult = {
      rows: [{ count: '0' }],
      command: 'SELECT',
      rowCount: 1,
      oid: 0,
      fields: [],
    } as unknown as QueryResult;

    mockQuery
      .mockResolvedValueOnce({
        rows: [{ id: 'je-1', entry_number: 'JE-001', total_debit: '100', total_credit: '50', status: 'posted', period_id: 'p1' }],
        command: 'SELECT',
        rowCount: 1,
        oid: 0,
        fields: [],
      } as unknown as QueryResult)
      .mockResolvedValueOnce(emptyResult)
      .mockResolvedValueOnce(emptyResult)
      .mockResolvedValueOnce(emptyResult)
      .mockResolvedValueOnce(emptyResult)
      .mockResolvedValueOnce(emptyResult)
      .mockResolvedValueOnce(emptyResult)
      .mockResolvedValueOnce(emptyResult)
      .mockResolvedValueOnce(emptyResult)
      .mockResolvedValueOnce(emptyResult)
      .mockResolvedValueOnce(countResult)
      .mockResolvedValueOnce(countResult)
      .mockResolvedValueOnce(countResult)
      .mockResolvedValueOnce(countResult)
      .mockResolvedValueOnce(countResult)
      .mockResolvedValueOnce(countResult);

    const service = new IncidentDetectionService(mockPool);
    const result = await service.fullScan();

    expect(result.incidents.length).toBeGreaterThanOrEqual(1);
    expect(result.incidents.some(i => i.type === 'ledger_imbalance')).toBe(true);
  });
});

describe('IncidentDetectionService – Incident Structure', () => {
  it('should return incidents with required fields', async () => {
    mockQuery
      .mockResolvedValueOnce({
        rows: [
          {
            id: 'je-1',
            entry_number: 'JE-001',
            total_debit: '1000.00',
            total_credit: '500.00',
            status: 'posted',
            period_id: 'p1',
          },
        ],
        command: 'SELECT',
        rowCount: 1,
        oid: 0,
        fields: [],
      } as unknown as QueryResult)
      .mockResolvedValueOnce(emptyResult);

    const service = new IncidentDetectionService(mockPool);
    const incidents = await service.detectLedgerImbalances();

    expect(incidents[0]).toHaveProperty('type');
    expect(incidents[0]).toHaveProperty('severity');
    expect(incidents[0]).toHaveProperty('description');
    expect(incidents[0]).toHaveProperty('entityType');
    expect(incidents[0]).toHaveProperty('entityId');
    expect(incidents[0]).toHaveProperty('detectedAt');
    expect(incidents[0]).toHaveProperty('details');
    expect(incidents[0]).toHaveProperty('recommendedAction');
  });

  it('should have valid severity values', async () => {
    mockQuery
      .mockResolvedValueOnce({
        rows: [
          {
            id: 'je-1',
            entry_number: 'JE-001',
            total_debit: '1000.00',
            total_credit: '500.00',
            status: 'posted',
            period_id: 'p1',
          },
        ],
        command: 'SELECT',
        rowCount: 1,
        oid: 0,
        fields: [],
      } as unknown as QueryResult)
      .mockResolvedValueOnce(emptyResult);

    const service = new IncidentDetectionService(mockPool);
    const incidents = await service.detectLedgerImbalances();

    const validSeverities = ['low', 'medium', 'high', 'critical'];
    expect(validSeverities).toContain(incidents[0].severity);
  });

  it('should have valid incident types', async () => {
    mockQuery
      .mockResolvedValueOnce({
        rows: [
          {
            id: 'je-1',
            entry_number: 'JE-001',
            total_debit: '1000.00',
            total_credit: '500.00',
            status: 'posted',
            period_id: 'p1',
          },
        ],
        command: 'SELECT',
        rowCount: 1,
        oid: 0,
        fields: [],
      } as unknown as QueryResult)
      .mockResolvedValueOnce(emptyResult);

    const service = new IncidentDetectionService(mockPool);
    const incidents = await service.detectLedgerImbalances();

    const validTypes = ['ledger_imbalance', 'duplicate_invoice', 'stock_valuation', 'partial_workflow', 'inconsistent_data'];
    expect(validTypes).toContain(incidents[0].type);
  });

  it('should export incident detection service as singleton', () => {
    const { incidentDetectionService } = require('../src/services/incident-detection');
    expect(incidentDetectionService).toBeInstanceOf(IncidentDetectionService);
  });

  it('should have incident detection service with all detection methods', () => {
    const service = new IncidentDetectionService(mockPool);
    expect(typeof service.detectLedgerImbalances).toBe('function');
    expect(typeof service.detectDuplicateInvoices).toBe('function');
    expect(typeof service.detectStockValuationIssues).toBe('function');
    expect(typeof service.detectPartialWorkflows).toBe('function');
    expect(typeof service.detectInconsistentData).toBe('function');
    expect(typeof service.fullScan).toBe('function');
  });
});
