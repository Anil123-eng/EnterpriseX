# Assessment 15 – ERP Incident Simulation

## Overview

EnterpriseX ERP incident detection and simulation covering five data integrity incident types:

1. **Ledger imbalance** – Posted journal entries where debits != credits
2. **Duplicate invoice posting** – Same vendor + amount within 30-day window
3. **Incorrect stock valuation** – Negative stock or missing unit cost on receipts
4. **Partial workflow completion** – Failed or partially_compensated workflow instances
5. **Inconsistent module data** – Cross-module reference mismatches

The domain-specific challenge is addressed: a purchase-to-pay workflow where, if any stage
fails, related inventory and accounting changes either commit consistently or are safely
compensated via the SAGA pattern (workflow engine with compensation steps).

All detection is read-only. Incidents are returned with severity and recommended remediation.
No stack traces, credentials, or sensitive data are exposed to end users.

## Incident Detection Service

**File:** `apps/api/src/services/incident-detection.ts`

**Class:** `IncidentDetectionService`

**Methods:**

| Method | Detects | Severity Levels |
|--------|---------|-----------------|
| `detectLedgerImbalances()` | Journal entries where debits != credits; lines with both/neither debit/credit | critical, high |
| `detectDuplicateInvoices()` | Duplicate purchase invoices (same vendor, amount, 30-day window) | high |
| `detectStockValuationIssues()` | Negative on-hand quantity per SKU; receipt entries missing unit cost | high, medium |
| `detectPartialWorkflows()` | Workflow instances in failed or partially_compensated state | critical, medium |
| `detectInconsistentData()` | Completed PO without GR; paid invoice with insufficient payments; stale submitted POs; approved SO without invoice | high, critical, medium |
| `fullScan()` | Runs all detection types combined | All |

### Incident Interface

```typescript
interface Incident {
  type: 'ledger_imbalance' | 'duplicate_invoice' | 'stock_valuation' | 'partial_workflow' | 'inconsistent_data';
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  entityType: string;
  entityId: string;
  detectedAt: string;
  details: Record<string, unknown>;
  recommendedAction: string;
}
```

### Detection Result Interface

```typescript
interface DetectionResult {
  incidents: Incident[];
  totalScanned: number;
  scanDurationMs: number;
}
```

## API Routes

**File:** `apps/api/src/routes/incidents.ts`

All routes require JWT authentication (`requireAuth` middleware).

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/v1/incidents/scan` | GET | Full scan across all detection types |
| `/api/v1/incidents/ledger` | GET | Ledger imbalance detection only |
| `/api/v1/incidents/duplicates` | GET | Duplicate invoice detection only |
| `/api/v1/incidents/stock` | GET | Stock valuation detection only |
| `/api/v1/incidents/workflows` | GET | Partial workflow detection only |
| `/api/v1/incidents/consistency` | GET | Inconsistent module data detection only |

### Example Response (Full Scan)

```json
{
  "status": "ok",
  "totalScanned": 150,
  "scanDurationMs": 245,
  "incidentCount": 3,
  "incidents": [
    {
      "type": "ledger_imbalance",
      "severity": "critical",
      "description": "Posted journal entry JE-001 is out of balance by 50.00",
      "entityType": "journal_entry",
      "entityId": "je-1",
      "detectedAt": "2026-12-02T09:00:00.000Z",
      "details": {
        "entryNumber": "JE-001",
        "totalDebit": "1000.00",
        "totalCredit": "950.00",
        "difference": "50.00"
      },
      "recommendedAction": "Reverse the journal entry and re-post with balanced debits and credits"
    }
  ]
}
```

## Purchase-to-Pay Workflow with Transaction Safety

**Files:**
- `apps/api/src/services/workflow.engine.ts` – SAGA workflow engine
- `apps/api/src/services/procure-to-pay.steps.ts` – Procure-to-pay step definitions

The purchase-to-pay workflow implements the SAGA pattern with 5 steps:

| Step | Name | Forward Action | Compensation |
|------|------|---------------|--------------|
| 1 | purchase_approval | Approve PO (submitted → approved) | Reject PO (approved → submitted) |
| 2 | goods_receipt | Create GR, update received quantities, post stock | Cancel GR, reverse quantities, reverse stock |
| 3 | invoice_matching | Create purchase invoice (3-way match) | Void invoice |
| 4 | stock_posting | Post final stock movements | Reverse stock postings |
| 5 | journal_posting | Post double-entry journal (dr inventory, cr AP) | Reverse journal entry |

### Transaction Safety

- Each step runs in its own database transaction
- If any step fails, all previously completed steps are compensated in reverse order
- Workflow instance tracks status: `pending → running → completed/failed/compensated/partially_compensated`
- Compensation records track each reversal action with status
- Idempotency keys prevent duplicate workflow execution

## Automated Tests

**File:** `apps/api/tests/assessment-15.test.ts`

**26 tests** covering all five detection types plus incident structure validation and workflow engine SAGA compensation:

| Category | Tests |
|----------|-------|
| Ledger Imbalance Detection | 4 (imbalance detected, all balanced, invalid lines, DB error) |
| Duplicate Invoice Detection | 2 (duplicate found, no duplicates) |
| Stock Valuation Detection | 3 (negative stock, missing cost, healthy stock) |
| Partial Workflow Detection | 3 (failed, partially compensated, all healthy) |
| Inconsistent Module Data | 5 (PO no GR, underpaid invoice, stale PO, SO no invoice, all consistent) |
| Full Scan | 2 (combined results, incidents from all categories) |
| Incident Structure | 4 (required fields, valid severity, valid types, singleton export) |
| Workflow Engine SAGA Compensation | 2 (reverse-order compensation, partially_compensated on compensation failure) |

### Running Tests

```bash
cd apps/api
npm test -- tests/assessment-15.test.ts --no-coverage --forceExit
```

### Test Results

```
Tests:       26 passed, 26 total
Test Suites: 1 passed, 1 total
```

Tests use a mocked pg Pool — no live database required.

## Design Decisions

1. **Read-only detection**: All detection methods are SELECT-only queries. No data is modified during detection. Remediation actions are recommended but not automatically applied.

2. **Mocked pg Pool for tests**: Tests use a mocked `pg.Pool` so no live database is needed. This makes tests fast and deterministic.

3. **Severity grading**: Incidents are graded by business impact:
   - **critical**: Ledger imbalance on posted entries, unpaid invoices marked paid, failed workflows
   - **high**: Duplicate invoices, negative stock, completed PO without GR
   - **medium**: Missing unit cost, partially compensated workflows, stale POs, missing invoices

4. **SAGA pattern for transaction safety**: The procure-to-pay workflow uses compensating transactions. If step N fails, steps N-1 through 1 are compensated in reverse order, ensuring data consistency.

5. **No sensitive data in errors**: Error responses return generic messages with `code` and `requestId` — no stack traces, database connection strings, or credentials.

## Commit History

- `Assessment 15: ERP incident simulation` — Incident detection service (5 types: ledger imbalance,
  duplicate invoices, stock valuation, partial workflows, inconsistent data), purchase-to-pay workflow
  with SAGA compensation for transaction safety, incident detection API routes, 26 automated tests
  (24 incident detection + 2 workflow engine SAGA compensation regression tests), comprehensive documentation
