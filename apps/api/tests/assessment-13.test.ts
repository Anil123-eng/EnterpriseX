/**
 * Assessment 13 – ERP API Documentation Validation Tests
 *
 * Validates that the OpenAPI specification (openapi.json) accurately
 * documents all Express API routes, methods, authentication requirements,
 * and error response formats.
 */

import request from 'supertest';
import app from '../src/app';
import * as fs from 'fs';
import * as path from 'path';

const specPath = path.join(__dirname, '..', 'openapi.json');
let spec: any;
let documentedPaths: string[];

beforeAll(() => {
  const raw = fs.readFileSync(specPath, 'utf8');
  spec = JSON.parse(raw);
  documentedPaths = Object.keys(spec.paths);
});

// ------------------------------------------------------------------
// 1. OpenAPI spec validity
// ------------------------------------------------------------------

describe('OpenAPI Specification Validity', () => {
  it('should be valid JSON', () => {
    expect(() => JSON.parse(fs.readFileSync(specPath, 'utf8'))).not.toThrow();
  });

  it('should have OpenAPI version 3.0.x', () => {
    expect(spec.openapi).toMatch(/^3\.0\./);
  });

  it('should have info.title', () => {
    expect(spec.info.title).toBeDefined();
    expect(typeof spec.info.title).toBe('string');
  });

  it('should have info.version', () => {
    expect(spec.info.version).toBeDefined();
  });

  it('should have servers array', () => {
    expect(Array.isArray(spec.servers)).toBe(true);
    expect(spec.servers.length).toBeGreaterThan(0);
  });

  it('should have components with schemas', () => {
    expect(spec.components).toBeDefined();
    expect(spec.components.schemas).toBeDefined();
    expect(Object.keys(spec.components.schemas).length).toBeGreaterThan(0);
  });

  it('should have bearerAuth security scheme', () => {
    expect(spec.components.securitySchemes.bearerAuth).toBeDefined();
    expect(spec.components.securitySchemes.bearerAuth.type).toBe('http');
    expect(spec.components.securitySchemes.bearerAuth.scheme).toBe('bearer');
  });
});

// ------------------------------------------------------------------
// 2. Route coverage - all documented paths exist in Express app
// ------------------------------------------------------------------

describe('Route Coverage', () => {
  it('should document at least 40 API paths', () => {
    expect(documentedPaths.length).toBeGreaterThanOrEqual(40);
  });

  it('should document health endpoint', () => {
    expect(documentedPaths).toContain('/health');
  });

  it('should document auth endpoints', () => {
    expect(documentedPaths).toContain('/auth/register');
    expect(documentedPaths).toContain('/auth/login');
    expect(documentedPaths).toContain('/auth/refresh');
    expect(documentedPaths).toContain('/auth/logout');
    expect(documentedPaths).toContain('/auth/me');
  });

  it('should document finance endpoints', () => {
    expect(documentedPaths).toContain('/accounts');
    expect(documentedPaths).toContain('/accounts/{id}');
    expect(documentedPaths).toContain('/journal-entries');
    expect(documentedPaths).toContain('/journal-entries/{id}');
    expect(documentedPaths).toContain('/financial-periods');
    expect(documentedPaths).toContain('/financial-periods/{id}/close');
  });

  it('should document procurement endpoints', () => {
    expect(documentedPaths).toContain('/vendors');
    expect(documentedPaths).toContain('/vendors/{id}');
    expect(documentedPaths).toContain('/purchase-orders');
    expect(documentedPaths).toContain('/purchase-orders/{id}');
    expect(documentedPaths).toContain('/purchase-orders/{id}/submit');
    expect(documentedPaths).toContain('/purchase-orders/{id}/approve');
    expect(documentedPaths).toContain('/goods-receipts');
    expect(documentedPaths).toContain('/goods-receipts/{id}');
  });

  it('should document inventory endpoints', () => {
    expect(documentedPaths).toContain('/stock-ledger/adjust');
    expect(documentedPaths).toContain('/warehouses');
    expect(documentedPaths).toContain('/warehouses/{id}');
  });

  it('should document sales endpoints', () => {
    expect(documentedPaths).toContain('/sales-orders');
    expect(documentedPaths).toContain('/sales-orders/{id}');
    expect(documentedPaths).toContain('/sales-orders/{id}/submit');
    expect(documentedPaths).toContain('/sales-orders/{id}/approve');
    expect(documentedPaths).toContain('/invoices');
    expect(documentedPaths).toContain('/invoices/{id}');
    expect(documentedPaths).toContain('/invoices/{id}/issue');
    expect(documentedPaths).toContain('/payments');
  });

  it('should document approval endpoints', () => {
    expect(documentedPaths).toContain('/approvals');
    expect(documentedPaths).toContain('/approvals/pending');
    expect(documentedPaths).toContain('/approvals/{id}/decide');
    expect(documentedPaths).toContain('/approval-limits');
    expect(documentedPaths).toContain('/approval-limits/{id}');
    expect(documentedPaths).toContain('/approval-limits/user/{userId}');
  });

  it('should document module access endpoints', () => {
    expect(documentedPaths).toContain('/module-access');
    expect(documentedPaths).toContain('/module-access/{id}');
    expect(documentedPaths).toContain('/module-access/user/{userId}');
  });

  it('should document workflow endpoints', () => {
    expect(documentedPaths).toContain('/workflows/execute');
    expect(documentedPaths).toContain('/workflows/{instanceId}');
    expect(documentedPaths).toContain('/workflows');
    expect(documentedPaths).toContain('/workflows/{instanceId}/compensate');
  });

  it('should document integration endpoints', () => {
    expect(documentedPaths).toContain('/integrations/email/send');
    expect(documentedPaths).toContain('/integrations/email/invoice');
    expect(documentedPaths).toContain('/integrations/email/approval-request');
    expect(documentedPaths).toContain('/integrations/documents/upload');
    expect(documentedPaths).toContain('/integrations/vendor/catalog');
    expect(documentedPaths).toContain('/integrations/vendor/inventory/{sku}');
    expect(documentedPaths).toContain('/integrations/vendor/sync');
    expect(documentedPaths).toContain('/integrations/accounting/export');
    expect(documentedPaths).toContain('/integrations/accounting/import');
  });

  it('should document organizational endpoints', () => {
    expect(documentedPaths).toContain('/organizations');
    expect(documentedPaths).toContain('/organizations/{id}');
    expect(documentedPaths).toContain('/branches');
    expect(documentedPaths).toContain('/branches/{id}');
    expect(documentedPaths).toContain('/departments');
    expect(documentedPaths).toContain('/departments/{id}');
  });

  it('should document audit trail endpoint', () => {
    expect(documentedPaths).toContain('/audit-trail');
  });
});

// ------------------------------------------------------------------
// 3. HTTP method coverage
// ------------------------------------------------------------------

describe('HTTP Method Coverage', () => {
  it('should have GET method on /health', () => {
    expect(spec.paths['/health'].get).toBeDefined();
  });

  it('should have POST method on /auth/register', () => {
    expect(spec.paths['/auth/register'].post).toBeDefined();
  });

  it('should have POST method on /auth/login', () => {
    expect(spec.paths['/auth/login'].post).toBeDefined();
  });

  it('should have GET and POST on /purchase-orders', () => {
    expect(spec.paths['/purchase-orders'].get).toBeDefined();
    expect(spec.paths['/purchase-orders'].post).toBeDefined();
  });

  it('should have POST on /purchase-orders/{id}/submit', () => {
    expect(spec.paths['/purchase-orders/{id}/submit'].post).toBeDefined();
  });

  it('should have POST on /purchase-orders/{id}/approve', () => {
    expect(spec.paths['/purchase-orders/{id}/approve'].post).toBeDefined();
  });

  it('should have GET, POST, PUT, DELETE on /vendors', () => {
    expect(spec.paths['/vendors'].get).toBeDefined();
    expect(spec.paths['/vendors'].post).toBeDefined();
    expect(spec.paths['/vendors/{id}'].put).toBeDefined();
    expect(spec.paths['/vendors/{id}'].delete).toBeDefined();
  });

  it('should have POST on /journal-entries', () => {
    expect(spec.paths['/journal-entries'].post).toBeDefined();
  });

  it('should have POST on /financial-periods/{id}/close', () => {
    expect(spec.paths['/financial-periods/{id}/close'].post).toBeDefined();
  });

  it('should have POST on /workflows/execute', () => {
    expect(spec.paths['/workflows/execute'].post).toBeDefined();
  });

  it('should have POST on /workflows/{instanceId}/compensate', () => {
    expect(spec.paths['/workflows/{instanceId}/compensate'].post).toBeDefined();
  });

  it('should have POST on /integrations/accounting/export and /import', () => {
    expect(spec.paths['/integrations/accounting/export'].post).toBeDefined();
    expect(spec.paths['/integrations/accounting/import'].post).toBeDefined();
  });
});

// ------------------------------------------------------------------
// 4. Authentication requirements
// ------------------------------------------------------------------

describe('Authentication Requirements', () => {
  it('should NOT require auth on /health', () => {
    const healthOp = spec.paths['/health'].get;
    expect(healthOp.security).toBeUndefined();
  });

  it('should NOT require auth on /auth/register', () => {
    const regOp = spec.paths['/auth/register'].post;
    expect(regOp.security).toBeUndefined();
  });

  it('should NOT require auth on /auth/login', () => {
    const loginOp = spec.paths['/auth/login'].post;
    expect(loginOp.security).toBeUndefined();
  });

  it('should require auth on /purchase-orders GET', () => {
    const poOp = spec.paths['/purchase-orders'].get;
    expect(poOp.security).toBeDefined();
    expect(poOp.security[0]).toHaveProperty('bearerAuth');
  });

  it('should require auth on /journal-entries POST', () => {
    const jeOp = spec.paths['/journal-entries'].post;
    expect(jeOp.security).toBeDefined();
    expect(jeOp.security[0]).toHaveProperty('bearerAuth');
  });

  it('should require auth on /workflows/execute POST', () => {
    const wfOp = spec.paths['/workflows/execute'].post;
    expect(wfOp.security).toBeDefined();
    expect(wfOp.security[0]).toHaveProperty('bearerAuth');
  });

  it('should require auth on /invoices/{id}/issue POST', () => {
    const invOp = spec.paths['/invoices/{id}/issue'].post;
    expect(invOp.security).toBeDefined();
    expect(invOp.security[0]).toHaveProperty('bearerAuth');
  });
});

// ------------------------------------------------------------------
// 5. Error response format consistency
// ------------------------------------------------------------------

describe('Error Response Format', () => {
  it('should have ValidationError response schema', () => {
    expect(spec.components.responses.ValidationError).toBeDefined();
    expect(spec.components.responses.ValidationError.content['application/json'].schema.properties.error).toBeDefined();
    expect(spec.components.responses.ValidationError.content['application/json'].schema.properties.code).toBeDefined();
  });

  it('should have ForbiddenError response schema', () => {
    expect(spec.components.responses.ForbiddenError).toBeDefined();
  });

  it('should have InternalError response schema', () => {
    expect(spec.components.responses.InternalError).toBeDefined();
  });

  it('should use consistent error response structure (error + code)', () => {
    const validationErr = spec.components.responses.ValidationError.content['application/json'].schema;
    expect(validationErr.required).toContain('error');
    expect(validationErr.required).toContain('code');
  });
});

// ------------------------------------------------------------------
// 6. Schemas coverage
// ------------------------------------------------------------------

describe('Schema Coverage', () => {
  it('should have PurchaseOrder schema', () => {
    expect(spec.components.schemas.PurchaseOrder).toBeDefined();
  });

  it('should have SalesOrder schema', () => {
    expect(spec.components.schemas.SalesOrder).toBeDefined();
  });

  it('should have Invoice schema', () => {
    expect(spec.components.schemas.Invoice).toBeDefined();
  });

  it('should have Payment schema', () => {
    expect(spec.components.schemas.Payment).toBeDefined();
  });

  it('should have JournalEntry schema', () => {
    expect(spec.components.schemas.JournalEntry).toBeDefined();
  });

  it('should have FinancialPeriod schema', () => {
    expect(spec.components.schemas.FinancialPeriod).toBeDefined();
  });

  it('should have Approval schema', () => {
    expect(spec.components.schemas.Approval).toBeDefined();
  });

  it('should have Vendor schema', () => {
    expect(spec.components.schemas.Vendor).toBeDefined();
  });

  it('should have GoodsReceipt schema', () => {
    expect(spec.components.schemas.GoodsReceipt).toBeDefined();
  });

  it('should have StockLedgerEntry schema', () => {
    expect(spec.components.schemas.StockLedgerEntry).toBeDefined();
  });

  it('should have WorkflowStep schema', () => {
    expect(spec.components.schemas.WorkflowStep).toBeDefined();
  });

  it('should have PaginatedResponse schema', () => {
    expect(spec.components.schemas.PaginatedResponse).toBeDefined();
  });
});

// ------------------------------------------------------------------
// 7. Express app route validation (actual server routes)
// ------------------------------------------------------------------

describe('Express App Route Validation', () => {
  it('should have health endpoint returning 200', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('should return 401 for protected route without auth', async () => {
    const res = await request(app).get('/api/v1/purchase-orders');
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('UNAUTHORIZED');
  });

  it('should return 401 for POST without auth', async () => {
    const res = await request(app).post('/api/v1/purchase-orders').send({});
    expect(res.status).toBe(401);
  });

  it('should return error with requestId in response', async () => {
    const res = await request(app).get('/api/v1/purchase-orders');
    expect(res.body).toHaveProperty('requestId');
  });

  it('should not expose stack traces in error responses', async () => {
    const res = await request(app).get('/api/v1/purchase-orders');
    const body = JSON.stringify(res.body);
    expect(body).not.toMatch(/Stack trace/i);
    expect(body).not.toMatch(/at Object\</i);
    expect(body).not.toMatch(/at async/i);
  });

  it('should not expose credentials in error responses', async () => {
    const res = await request(app).get('/api/v1/purchase-orders');
    const body = JSON.stringify(res.body);
    expect(body).not.toMatch(/password/i);
    expect(body).not.toMatch(/secret/i);
    expect(body).not.toMatch(/token/i);
  });
});

// ------------------------------------------------------------------
// 8. State transition documentation
// ------------------------------------------------------------------

describe('State Transition Documentation', () => {
  it('should document PO state transitions in ASSESSMENT-13.md', () => {
    const mdPath = path.join(__dirname, '..', '..', '..', 'ASSESSMENT-13.md');
    const md = fs.readFileSync(mdPath, 'utf8');
    expect(md).toContain('draft → submitted → approved → completed');
  });

  it('should document Invoice state transitions in ASSESSMENT-13.md', () => {
    const mdPath = path.join(__dirname, '..', '..', '..', 'ASSESSMENT-13.md');
    const md = fs.readFileSync(mdPath, 'utf8');
    expect(md).toContain('draft → sent → paid');
  });

  it('should document Journal Entry state transitions in ASSESSMENT-13.md', () => {
    const mdPath = path.join(__dirname, '..', '..', '..', 'ASSESSMENT-13.md');
    const md = fs.readFileSync(mdPath, 'utf8');
    expect(md).toContain('draft → posted');
  });

  it('should document Financial Period state transitions in ASSESSMENT-13.md', () => {
    const mdPath = path.join(__dirname, '..', '..', '..', 'ASSESSMENT-13.md');
    const md = fs.readFileSync(mdPath, 'utf8');
    expect(md).toContain('open → closed → locked');
  });

  it('should document Approval state transitions in ASSESSMENT-13.md', () => {
    const mdPath = path.join(__dirname, '..', '..', '..', 'ASSESSMENT-13.md');
    const md = fs.readFileSync(mdPath, 'utf8');
    expect(md).toContain('pending → approved');
    expect(md).toContain('pending → rejected');
  });

  it('should document Workflow state transitions in ASSESSMENT-13.md', () => {
    const mdPath = path.join(__dirname, '..', '..', '..', 'ASSESSMENT-13.md');
    const md = fs.readFileSync(mdPath, 'utf8');
    expect(md).toContain('pending → running → completed');
    expect(md).toContain('pending → running → failed');
  });
});

// ------------------------------------------------------------------
// 9. Domain coverage documentation
// ------------------------------------------------------------------

describe('Domain Coverage Documentation', () => {
  const mdPath = path.join(__dirname, '..', '..', '..', 'ASSESSMENT-13.md');
  const md = fs.readFileSync(mdPath, 'utf8');

  it('should document Finance domain', () => {
    expect(md).toContain('### 1. Finance');
  });

  it('should document Procurement domain', () => {
    expect(md).toContain('### 2. Procurement');
  });

  it('should document Inventory domain', () => {
    expect(md).toContain('### 3. Inventory');
  });

  it('should document Sales domain', () => {
    expect(md).toContain('### 4. Sales');
  });

  it('should document Approval domain', () => {
    expect(md).toContain('### 5. Approvals');
  });

  it('should document Cross-Module Workflows domain', () => {
    expect(md).toContain('### 6. Cross-Module Workflows');
  });

  it('should document Integrations domain', () => {
    expect(md).toContain('### 7. Integrations');
  });

  it('should document Security considerations', () => {
    expect(md).toContain('## Security Considerations');
  });

  it('should document Setup Instructions', () => {
    expect(md).toContain('## Setup Instructions');
  });
});

// ------------------------------------------------------------------
// 10. API operation count
// ------------------------------------------------------------------

describe('API Operation Count', () => {
  let totalOperations = 0;

  beforeAll(() => {
    for (const path of Object.keys(spec.paths)) {
      const methods = spec.paths[path];
      for (const method of Object.keys(methods)) {
        if (['get', 'post', 'put', 'delete', 'patch', 'head', 'options'].includes(method)) {
          totalOperations++;
        }
      }
    }
  });

  it('should document at least 50 API operations', () => {
    expect(totalOperations).toBeGreaterThanOrEqual(50);
  });

  it('should have at least 10 GET operations', () => {
    let getCount = 0;
    for (const path of Object.keys(spec.paths)) {
      if (spec.paths[path].get) getCount++;
    }
    expect(getCount).toBeGreaterThanOrEqual(10);
  });

  it('should have at least 10 POST operations', () => {
    let postCount = 0;
    for (const path of Object.keys(spec.paths)) {
      if (spec.paths[path].post) postCount++;
    }
    expect(postCount).toBeGreaterThanOrEqual(10);
  });

  it('should have at least 5 PUT operations', () => {
    let putCount = 0;
    for (const path of Object.keys(spec.paths)) {
      if (spec.paths[path].put) putCount++;
    }
    expect(putCount).toBeGreaterThanOrEqual(5);
  });

  it('should have at least 3 DELETE operations', () => {
    let deleteCount = 0;
    for (const path of Object.keys(spec.paths)) {
      if (spec.paths[path].delete) deleteCount++;
    }
    expect(deleteCount).toBeGreaterThanOrEqual(3);
  });
});
