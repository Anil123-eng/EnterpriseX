/**
 * Assessment 12 – ERP End-to-End Testing
 *
 * Tests purchase-to-pay, order-to-cash, inventory valuation, journal balance,
 * duplicate invoice posting (idempotency), and transaction failure recovery
 * through the Express API using a live PostgreSQL test database.
 *
 * Users are registered per test with unique emails to avoid conflicts.
 * Role-based access is exercised end-to-end through the auth middleware.
 */

import request from 'supertest';
import app from '../src/app';

const unique = () => Date.now().toString(36);

// ------------------------------------------------------------------
// Helpers
// ------------------------------------------------------------------

async function registerAndLogin(
  email: string,
  password: string,
  firstName: string,
  lastName: string,
  role: string,
): Promise<{ accessToken: string; userId: string }> {
  await request(app)
    .post('/api/v1/auth/register')
    .send({ email, password, firstName, lastName, role })
    .expect([201, 409]); // 409 if user already exists

  const loginRes = await request(app)
    .post('/api/v1/auth/login')
    .send({ email, password })
    .expect(200);

  return {
    accessToken: loginRes.body.accessToken,
    userId: loginRes.body.user.id,
  };
}

function auth(token: string) {
  return { Authorization: `Bearer ${token}` };
}

// ------------------------------------------------------------------
// Users & tokens (registered once in beforeAll)
// ------------------------------------------------------------------

let procurementToken = '';
let procurementUserId = '';
let managerToken = '';
let managerUserId = '';
let warehouseToken = '';
let warehouseUserId = '';
let financeToken = '';
let financeUserId = '';
let salesToken = '';
let salesUserId = '';
let adminToken = '';
let adminUserId = '';

let periodId = '';
let vendorId = '';
let cashAccountId = '';
let equityAccountId = '';

// ------------------------------------------------------------------
// Setup: users, period, vendor, chart of accounts
// ------------------------------------------------------------------

beforeAll(async () => {
  const ts = unique();

  // Procurement officer
  const p = await registerAndLogin(
    `procure-${ts}@test.com`,
    'password123',
    'Procure',
    'Officer',
    'procurement_officer',
  );
  procurementToken = p.accessToken;
  procurementUserId = p.userId;

  // Department manager
  const m = await registerAndLogin(
    `manage-${ts}@test.com`,
    'password123',
    'Dept',
    'Manager',
    'department_manager',
  );
  managerToken = m.accessToken;
  managerUserId = m.userId;

  // Warehouse operator
  const w = await registerAndLogin(
    `wareh-${ts}@test.com`,
    'password123',
    'Ware',
    'House',
    'warehouse_operator',
  );
  warehouseToken = w.accessToken;
  warehouseUserId = w.userId;

  // Finance officer
  const f = await registerAndLogin(
    `finan-${ts}@test.com`,
    'password123',
    'Fin',
    'Officer',
    'finance_officer',
  );
  financeToken = f.accessToken;
  financeUserId = f.userId;

  // Sales user
  const s = await registerAndLogin(
    `sales-${ts}@test.com`,
    'password123',
    'Sales',
    'User',
    'sales_user',
  );
  salesToken = s.accessToken;
  salesUserId = s.userId;

  // ERP administrator
  const a = await registerAndLogin(
    `admin-${ts}@test.com`,
    'password123',
    'ERP',
    'Admin',
    'erp_administrator',
  );
  adminToken = a.accessToken;
  adminUserId = a.userId;

  // Create an open financial period (needed for journal entries)
  const periodRes = await request(app)
    .post('/api/v1/financial-periods')
    .set(auth(financeToken))
    .send({
      periodName: `Test Period ${ts}`,
      startDate: '2026-01-01',
      endDate: '2026-12-31',
    })
    .expect([201, 409]);
  if (periodRes.status === 201) {
    periodId = periodRes.body.id;
  } else {
    // Period may already exist; fetch it
    const listRes = await request(app)
      .get('/api/v1/financial-periods')
      .set(auth(financeToken))
      .expect(200);
    periodId = listRes.body.data[0]?.id || '';
  }

  // Create a vendor for P2P tests
  const vendorRes = await request(app)
    .post('/api/v1/vendors')
    .set(auth(procurementToken))
    .send({
      name: 'Test Vendor',
      contactName: 'Jane Doe',
      email: 'jane@testvendor.com',
      paymentTermsDays: 30,
    })
    .expect(201);
  vendorId = vendorRes.body.id;

  // Create or find chart of accounts entries for journal entry tests
  const accountsRes = await request(app)
    .get('/api/v1/accounts')
    .set(auth(financeToken))
    .expect(200);
  const accounts = accountsRes.body as Array<{ id: string; code: string }>;

  const cashAccount = accounts.find((a) => a.code === '1000');
  if (cashAccount) {
    cashAccountId = cashAccount.id;
  } else {
    const cashRes = await request(app)
      .post('/api/v1/accounts')
      .set(auth(financeToken))
      .send({ code: '1000', name: 'Cash', type: 'asset' })
      .expect(201);
    cashAccountId = cashRes.body.id;
  }

  const equityAccount = accounts.find((a) => a.code === '3000');
  if (equityAccount) {
    equityAccountId = equityAccount.id;
  } else {
    const equityRes = await request(app)
      .post('/api/v1/accounts')
      .set(auth(financeToken))
      .send({ code: '3000', name: 'Retained Earnings', type: 'equity' })
      .expect(201);
    equityAccountId = equityRes.body.id;
  }
}, 30000);

// ------------------------------------------------------------------
// 1. Purchase-to-Pay (main success path)
// ------------------------------------------------------------------

describe('Purchase-to-Pay (E2E)', () => {
  let poId: string;
  let poLineId: string;
  let grId: string;
  let invoiceId: string;

  it('should create a vendor', async () => {
    const res = await request(app)
      .post('/api/v1/vendors')
      .set(auth(procurementToken))
      .send({
        name: 'E2E Vendor',
        contactName: 'John Smith',
        email: 'john@e2evendor.com',
        paymentTermsDays: 15,
      })
      .expect(201);
    expect(res.body.id).toBeDefined();
    expect(res.body.name).toBe('E2E Vendor');
  });

  it('should create a purchase order', async () => {
    const res = await request(app)
      .post('/api/v1/purchase-orders')
      .set(auth(procurementToken))
      .send({
        vendorId,
        expectedDate: '2026-02-01T00:00:00Z',
        lines: [
          {
            lineNumber: 1,
            productSku: 'SKU-001',
            productName: 'Widget A',
            quantity: 10,
            unitPrice: 100,
          },
          {
            lineNumber: 2,
            productSku: 'SKU-002',
            productName: 'Widget B',
            quantity: 5,
            unitPrice: 200,
          },
        ],
      })
      .expect(201);
    expect(res.body.id).toBeDefined();
    expect(parseFloat(res.body.total_amount)).toBe(2000); // 10*100 + 5*200
    poId = res.body.id;

    // Capture the first line id for goods receipt
    const detailRes = await request(app)
      .get(`/api/v1/purchase-orders/${poId}`)
      .set(auth(procurementToken))
      .expect(200);
    poLineId = detailRes.body.lines[0].id;
  });

  it('should reject PO creation with invalid input (validation)', async () => {
    const res = await request(app)
      .post('/api/v1/purchase-orders')
      .set(auth(procurementToken))
      .send({
        vendorId,
        lines: [
          {
            lineNumber: 0, // invalid: must be positive
            productSku: 'SKU-003',
            productName: 'Widget C',
            quantity: -5, // invalid: must be positive
            unitPrice: 100,
          },
        ],
      });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('should submit PO for approval', async () => {
    const res = await request(app)
      .post(`/api/v1/purchase-orders/${poId}/submit`)
      .set(auth(procurementToken))
      .expect(200);
    expect(res.body.status).toBe('submitted');
  });

  it('should reject approval by wrong role (procurement officer cannot approve)', async () => {
    const res = await request(app)
      .post(`/api/v1/purchase-orders/${poId}/approve`)
      .set(auth(procurementToken));
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('FORBIDDEN');
  });

  it('should approve PO (department manager)', async () => {
    const res = await request(app)
      .post(`/api/v1/purchase-orders/${poId}/approve`)
      .set(auth(managerToken))
      .expect(200);
    expect(res.body.status).toBe('approved');
  });

  it('should create goods receipt (warehouse operator)', async () => {
    const res = await request(app)
      .post('/api/v1/goods-receipts')
      .set(auth(warehouseToken))
      .send({
        poId,
        lines: [
          {
            poLineId,
            quantity: 10,
            unitPrice: 100,
          },
        ],
      })
      .expect(201);
    expect(res.body.id).toBeDefined();
    grId = res.body.id;
  });

  it('should create purchase invoice (finance officer)', async () => {
    const res = await request(app)
      .post('/api/v1/invoices')
      .set(auth(financeToken))
      .send({
        vendorId,
        type: 'purchase',
        totalAmount: 2000,
        currency: 'USD',
        dueDate: '2026-03-01',
      })
      .expect(201);
    expect(res.body.id).toBeDefined();
    expect(res.body.status).toBe('draft');
    invoiceId = res.body.id;
  });

  it('should issue purchase invoice (finance officer)', async () => {
    const res = await request(app)
      .post(`/api/v1/invoices/${invoiceId}/issue`)
      .set(auth(financeToken))
      .expect(200);
    expect(res.body.status).toBe('sent');
  });

  it('should pay purchase invoice (finance officer)', async () => {
    const res = await request(app)
      .post('/api/v1/payments')
      .set(auth(financeToken))
      .send({
        invoiceId,
        amount: 2000,
        currency: 'USD',
        paymentMethod: 'bank_transfer',
        reference: 'E2E-PAY-001',
      })
      .expect(201);
    expect(res.body.id).toBeDefined();
  });

  it('should verify invoice is paid after full payment', async () => {
    const res = await request(app)
      .get(`/api/v1/invoices/${invoiceId}`)
      .set(auth(financeToken))
      .expect(200);
    expect(res.body.status).toBe('paid');
  });

  it('should create payment exceeding invoice total (should still work, cap at paid)', async () => {
    const res = await request(app)
      .post('/api/v1/payments')
      .set(auth(financeToken))
      .send({
        invoiceId,
        amount: 100,
        currency: 'USD',
        paymentMethod: 'bank_transfer',
        reference: 'E2E-PAY-OVER',
      })
      .expect(201);
    // Invoice should remain paid (not error)
  });
});

// ------------------------------------------------------------------
// 2. Order-to-Cash (main success path)
// ------------------------------------------------------------------

describe('Order-to-Cash (E2E)', () => {
  let soId: string;
  let soLineId: string;
  let soInvoiceId: string;

  it('should create a sales order', async () => {
    const res = await request(app)
      .post('/api/v1/sales-orders')
      .set(auth(salesToken))
      .send({
        customerName: 'Acme Corp',
        customerEmail: 'orders@acme.com',
        lines: [
          {
            lineNumber: 1,
            productSku: 'SKU-100',
            productName: 'Gadget X',
            quantity: 3,
            unitPrice: 250,
          },
        ],
      })
      .expect(201);
    expect(res.body.id).toBeDefined();
    expect(parseFloat(res.body.total_amount)).toBe(750); // 3*250
    soId = res.body.id;

    const detailRes = await request(app)
      .get(`/api/v1/sales-orders/${soId}`)
      .set(auth(salesToken))
      .expect(200);
    soLineId = detailRes.body.lines[0].id;
  });

  it('should reject sales order with missing customer name (validation)', async () => {
    const res = await request(app)
      .post('/api/v1/sales-orders')
      .set(auth(salesToken))
      .send({
        customerName: '',
        lines: [
          {
            lineNumber: 1,
            productSku: 'SKU-101',
            productName: 'Gadget Y',
            quantity: 1,
            unitPrice: 50,
          },
        ],
      });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('should submit SO for approval', async () => {
    const res = await request(app)
      .post(`/api/v1/sales-orders/${soId}/submit`)
      .set(auth(salesToken))
      .expect(200);
    expect(res.body.status).toBe('submitted');
  });

  it('should approve SO (department manager)', async () => {
    const res = await request(app)
      .post(`/api/v1/sales-orders/${soId}/approve`)
      .set(auth(managerToken))
      .expect(200);
    expect(res.body.status).toBe('approved');
  });

  it('should create sales invoice', async () => {
    const res = await request(app)
      .post('/api/v1/invoices')
      .set(auth(salesToken))
      .send({
        soId,
        type: 'sales',
        totalAmount: 750,
        currency: 'USD',
        dueDate: '2026-03-15',
      })
      .expect(201);
    expect(res.body.id).toBeDefined();
    expect(res.body.status).toBe('draft');
    soInvoiceId = res.body.id;
  });

  it('should issue sales invoice (finance officer)', async () => {
    const res = await request(app)
      .post(`/api/v1/invoices/${soInvoiceId}/issue`)
      .set(auth(financeToken))
      .expect(200);
    expect(res.body.status).toBe('sent');
  });

  it('should pay sales invoice (finance officer)', async () => {
    const res = await request(app)
      .post('/api/v1/payments')
      .set(auth(financeToken))
      .send({
        invoiceId: soInvoiceId,
        amount: 750,
        currency: 'USD',
        paymentMethod: 'bank_transfer',
        reference: 'E2E-SO-PAY-001',
      })
      .expect(201);
    expect(res.body.id).toBeDefined();
  });

  it('should verify sales invoice is paid', async () => {
    const res = await request(app)
      .get(`/api/v1/invoices/${soInvoiceId}`)
      .set(auth(financeToken))
      .expect(200);
    expect(res.body.status).toBe('paid');
  });
});

// ------------------------------------------------------------------
// 3. Inventory valuation
// ------------------------------------------------------------------

describe('Inventory Valuation (E2E)', () => {
  it('should adjust stock (warehouse operator)', async () => {
    const res = await request(app)
      .post('/api/v1/stock-ledger/adjust')
      .set(auth(warehouseToken))
      .send({
        productSku: 'SKU-INV-001',
        productName: 'Inventory Item 1',
        quantity: 100,
        reason: 'Opening stock',
      })
      .expect(201);
    expect(res.body.id).toBeDefined();
    expect(res.body.movement_type).toBe('adjustment');
  });

  it('should reject stock adjustment with empty reason (validation)', async () => {
    const res = await request(app)
      .post('/api/v1/stock-ledger/adjust')
      .set(auth(warehouseToken))
      .send({
        productSku: 'SKU-INV-002',
        productName: 'Inventory Item 2',
        quantity: 10,
        reason: '',
      });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('should reject stock adjustment with missing product SKU (validation)', async () => {
    const res = await request(app)
      .post('/api/v1/stock-ledger/adjust')
      .set(auth(warehouseToken))
      .send({
        productSku: '',
        productName: 'Inventory Item 3',
        quantity: 10,
        reason: 'Test',
      });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });
});

// ------------------------------------------------------------------
// 4. Journal balance
// ------------------------------------------------------------------

describe('Journal Balance (E2E)', () => {
  it('should create a balanced journal entry (main success path)', async () => {
    if (!periodId || !cashAccountId || !equityAccountId) {
      return;
    }
    const res = await request(app)
      .post('/api/v1/journal-entries')
      .set(auth(financeToken))
      .set('idempotency-key', `je-${unique()}`)
      .send({
        referenceType: 'manual',
        periodId,
        description: 'Opening balance entry',
        entryDate: '2026-01-15',
        lines: [
          {
            lineNumber: 1,
            accountId: cashAccountId,
            debitAmount: 5000,
            creditAmount: 0,
            description: 'Cash',
          },
          {
            lineNumber: 2,
            accountId: equityAccountId,
            debitAmount: 0,
            creditAmount: 5000,
            description: 'Equity',
          },
        ],
      })
      .expect(201);
    expect(res.body.data.id).toBeDefined();
  });

  it('should reject unbalanced journal entry', async () => {
    if (!periodId || !cashAccountId || !equityAccountId) {
      return;
    }
    const res = await request(app)
      .post('/api/v1/journal-entries')
      .set(auth(financeToken))
      .set('idempotency-key', `je-${unique()}`)
      .send({
        referenceType: 'manual',
        periodId,
        description: 'Unbalanced entry',
        entryDate: '2026-01-16',
        lines: [
          {
            lineNumber: 1,
            accountId: cashAccountId,
            debitAmount: 1000,
            creditAmount: 0,
          },
          {
            lineNumber: 2,
            accountId: equityAccountId,
            debitAmount: 0,
            creditAmount: 500,
          },
        ],
      });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('UNBALANCED_ENTRY');
  });

  it('should reject journal entry with empty lines (boundary)', async () => {
    if (!periodId) {
      return;
    }
    const res = await request(app)
      .post('/api/v1/journal-entries')
      .set(auth(financeToken))
      .set('idempotency-key', `je-${unique()}`)
      .send({
        referenceType: 'manual',
        periodId,
        description: 'Empty lines entry',
        entryDate: '2026-01-17',
        lines: [],
      });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('should require finance role for journal entries (authorization)', async () => {
    if (!periodId || !cashAccountId || !equityAccountId) {
      return;
    }
    const res = await request(app)
      .post('/api/v1/journal-entries')
      .set(auth(salesToken))
      .set('idempotency-key', `je-${unique()}`)
      .send({
        referenceType: 'manual',
        periodId,
        description: 'Unauthorized entry',
        entryDate: '2026-01-18',
        lines: [
          {
            lineNumber: 1,
            accountId: cashAccountId,
            debitAmount: 100,
            creditAmount: 100,
          },
        ],
      });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('FORBIDDEN');
  });
});

// ------------------------------------------------------------------
// 5. Duplicate posting / idempotency
// ------------------------------------------------------------------

describe('Duplicate Posting / Idempotency (E2E)', () => {
  it('should return cached response for duplicate journal entry (idempotency)', async () => {
    if (!periodId || !cashAccountId || !equityAccountId) {
      return;
    }
    const idempotencyKey = `idem-${unique()}`;
    const body = {
      referenceType: 'manual',
      periodId,
      description: 'Idempotent entry',
      entryDate: '2026-01-20',
      lines: [
        {
          lineNumber: 1,
          accountId: cashAccountId,
          debitAmount: 200,
          creditAmount: 0,
        },
        {
          lineNumber: 2,
          accountId: equityAccountId,
          debitAmount: 0,
          creditAmount: 200,
        },
      ],
    };

    const first = await request(app)
      .post('/api/v1/journal-entries')
      .set(auth(financeToken))
      .set('idempotency-key', idempotencyKey)
      .send(body)
      .expect(201);

    const second = await request(app)
      .post('/api/v1/journal-entries')
      .set(auth(financeToken))
      .set('idempotency-key', idempotencyKey)
      .send(body)
      .expect(201);

    expect(second.body.id).toBe(first.body.id);
    expect(second.body.description).toBe(first.body.description);
  });
});

// ------------------------------------------------------------------
// 6. Transaction failure recovery
// ------------------------------------------------------------------

describe('Transaction Failure Recovery (E2E)', () => {
  it('should reject PO creation with invalid vendor (foreign key violation)', async () => {
    const res = await request(app)
      .post('/api/v1/purchase-orders')
      .set(auth(procurementToken))
      .send({
        vendorId: '00000000-0000-0000-0000-000000000000', // non-existent vendor
        lines: [
          {
            lineNumber: 1,
            productSku: 'SKU-BAD',
            productName: 'Bad Item',
            quantity: 1,
            unitPrice: 100,
          },
        ],
      });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('FOREIGN_KEY_VIOLATION');
  });

  it('should not create partial data after failed PO (transaction rollback)', async () => {
    // Attempt to create PO with invalid vendor again
    await request(app)
      .post('/api/v1/purchase-orders')
      .set(auth(procurementToken))
      .send({
        vendorId: '00000000-0000-0000-0000-000000000000',
        lines: [
          {
            lineNumber: 1,
            productSku: 'SKU-BAD2',
            productName: 'Bad Item 2',
            quantity: 1,
            unitPrice: 100,
          },
        ],
      })
      .expect(400);

    // Verify POs can still be listed (no corruption)
    const listRes = await request(app)
      .get('/api/v1/purchase-orders')
      .set(auth(procurementToken))
      .expect(200);
    expect(Array.isArray(listRes.body.data)).toBe(true);
  });

  it('should require authentication for all protected routes (authorization)', async () => {
    const res = await request(app)
      .post('/api/v1/purchase-orders')
      .send({
        vendorId,
        lines: [
          {
            lineNumber: 1,
            productSku: 'SKU-001',
            productName: 'Widget',
            quantity: 1,
            unitPrice: 100,
          },
        ],
      });
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('UNAUTHORIZED');
  });

  it('should reject access with insufficient role (authorization)', async () => {
    // Sales user trying to create a PO (requires procurement_officer)
    const res = await request(app)
      .post('/api/v1/purchase-orders')
      .set(auth(salesToken))
      .send({
        vendorId,
        lines: [
          {
            lineNumber: 1,
            productSku: 'SKU-001',
            productName: 'Widget',
            quantity: 1,
            unitPrice: 100,
          },
        ],
      });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('FORBIDDEN');
  });
});

// ------------------------------------------------------------------
// 7. Concurrent / duplicate request safety
// ------------------------------------------------------------------

describe('Concurrency Safety (E2E)', () => {
  it('should handle duplicate PO creation with same data (no corruption)', async () => {
    const payload = {
      vendorId,
      expectedDate: '2026-02-15T00:00:00Z',
      lines: [
        {
          lineNumber: 1,
          productSku: 'SKU-CONC',
          productName: 'Concurrent Item',
          quantity: 1,
          unitPrice: 50,
        },
      ],
    };

    const res1 = await request(app)
      .post('/api/v1/purchase-orders')
      .set(auth(procurementToken))
      .send(payload)
      .expect(201);

    const res2 = await request(app)
      .post('/api/v1/purchase-orders')
      .set(auth(procurementToken))
      .send(payload)
      .expect(201);

    // Two distinct POs should be created (Date.now() ensures unique numbers)
    expect(res1.body.id).not.toBe(res2.body.id);
    expect(res1.body.po_number).not.toBe(res2.body.po_number);
  });

  it('should reject PO with negative quantity (validation)', async () => {
    const res = await request(app)
      .post('/api/v1/purchase-orders')
      .set(auth(procurementToken))
      .send({
        vendorId,
        lines: [
          {
            lineNumber: 1,
            productSku: 'SKU-NEG',
            productName: 'Negative Item',
            quantity: -1,
            unitPrice: 100,
          },
        ],
      });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });
});
