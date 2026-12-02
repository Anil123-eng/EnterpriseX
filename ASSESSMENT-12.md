# Assessment 12 – ERP End-to-End Testing

## Overview

End-to-end tests for the EnterpriseX ERP system covering purchase-to-pay,
order-to-cash, inventory valuation, journal balance, duplicate invoice posting
(idempotency), and transaction failure recovery. Tests exercise the Express API
through `supertest` against a live PostgreSQL test database, with role-based
authentication enforced end-to-end.

## Test Coverage (34 tests)

| Category | Test | Coverage |
|----------|------|----------|
| Purchase-to-Pay | Create vendor, create PO, submit, approve, create GR, create purchase invoice, issue, pay, verify paid | ✅ |
| Purchase-to-Pay | Validation error on invalid PO input | ✅ |
| Purchase-to-Pay | Wrong role cannot approve (403) | ✅ |
| Purchase-to-Pay | Verify invoice paid after full payment | ✅ |
| Purchase-to-Pay | Over-payment still succeeds | ✅ |
| Order-to-Cash | Create SO, submit, approve, create sales invoice, issue, pay, verify paid | ✅ |
| Order-to-Cash | Validation error on missing customer name | ✅ |
| Inventory | Stock adjustment, validation on empty reason, validation on missing SKU | ✅ |
| Journal | Balanced entry (main success path), unbalanced entry, empty lines, wrong role | ✅ |
| Idempotency | Duplicate journal entry returns cached response | ✅ |
| Failure Recovery | Invalid vendor FK violation (400), transaction rollback (no partial data) | ✅ |
| Authorization | No auth token (401), insufficient role (403) | ✅ |
| Concurrency | Duplicate PO creation creates distinct records | ✅ |
| Concurrency | Negative quantity rejected | ✅ |

**Total: 34 tests, all passing**

## Module Boundaries

| Module | File | Responsibility |
|--------|------|----------------|
| Purchase orders | `apps/api/src/routes/purchase-orders.ts` | PO CRUD, submit, approve, line validation |
| Sales orders | `apps/api/src/routes/sales-orders.ts` | SO CRUD, submit, approve |
| Invoices | `apps/api/src/routes/invoices.ts` | Invoice create, issue, GET by ID |
| Payments | `apps/api/src/routes/payments.ts` | Payment create, auto-mark invoice paid |
| Goods receipts | `apps/api/src/routes/goods-receipts.ts` | GR create, stock ledger entries, PO completion |
| Stock ledger | `apps/api/src/routes/stock-ledger.ts` | Stock adjustments |
| Journal entries | `apps/api/src/routes/journal-entries.ts` | Balanced entry validation, idempotency, transactions |
| Chart of accounts | `apps/api/src/routes/chart-of-accounts.ts` | Account CRUD |
| Vendors | `apps/api/src/routes/vendors.ts` | Vendor CRUD |
| Financial periods | `apps/api/src/routes/financial-periods.ts` | Period open/close with optimistic locking |
| Auth | `apps/api/src/routes/auth.ts` | Register, login, JWT, roles |
| Middleware | `apps/api/src/middleware/index.ts` | Auth, requireRole, error handling |
| Middleware | `apps/api/src/middleware/idempotency.ts` | Idempotency key checking and response caching |
| DB layer | `apps/api/src/lib/db.ts` | PostgreSQL connection pool |

## Test File

`apps/api/tests/assessment-12.test.ts`

### Test Scenarios

#### 1. Purchase-to-Pay (main success path)
Creates a vendor → creates a purchase order with 2 lines → submits for approval →
department manager approves → warehouse operator creates goods receipt (updates
stock ledger, marks PO complete) → finance officer creates purchase invoice →
issues invoice → pays invoice → verifies invoice status is "paid".

#### 2. Order-to-Cash (main success path)
Creates a sales order → submits → department manager approves → creates sales
invoice → finance officer issues → pays → verifies invoice status is "paid".

#### 3. Inventory Valuation
Creates a stock adjustment entry → verifies movement type is "adjustment" →
rejects empty reason → rejects missing product SKU.

#### 4. Journal Balance
Creates a balanced journal entry (debits = credits) → verifies entry created →
rejects unbalanced entry with `UNBALANCED_ERROR` → rejects empty lines with
`VALIDATION_ERROR` → rejects non-finance role with `FORBIDDEN`.

#### 5. Duplicate Posting / Idempotency
Posts a journal entry with an idempotency key → posts the same entry again with
the same key → verifies the second response returns the cached entry (same ID).

#### 6. Transaction Failure Recovery
Attempts PO creation with a non-existent vendor → verifies `FOREIGN_KEY_VIOLATION`
(400) → verifies no partial PO data was created (transaction rollback) → verifies
PO listing still works.

#### 7. Authorization
Verifies 401 without auth token → verifies 403 for insufficient role (sales user
cannot create PO).

#### 8. Concurrency Safety
Creates two POs with identical data → verifies distinct IDs and PO numbers →
rejects negative quantity.

## Setup Instructions

### Prerequisites

- PostgreSQL running on port 5433 (test database `enterprisex`)
- Database seeded with required tables (see `packages/db/schema.sql`)

### Environment Variables

```bash
export PGUSER=enterprisex
export PGPASSWORD=enterprisex
export PGDATABASE=enterprisex
export PGHOST=localhost
export PGPORT=5433
```

### Running Tests

```bash
cd apps/api
npm ci
PGUSER=enterprisex PGPASSWORD=enterprisex PGDATABASE=enterprisex PGHOST=localhost PGPORT=5433 npx jest tests/assessment-12.test.ts --no-coverage --forceExit
```

### Test Results

```
PASS tests/assessment-12.test.ts
Tests:       34 passed, 34 total
```

## Design Decisions

### 1. Role-Based Access End-to-End
Each flow step uses the appropriate user role:
- `procurement_officer` — creates vendors and purchase orders
- `department_manager` — approves POs and SOs
- `warehouse_operator` — creates goods receipts and stock adjustments
- `finance_officer` — creates/issues invoices, creates payments, journal entries
- `sales_user` — creates sales orders and sales invoices
- `erp_administrator` — can perform all actions

Auth is enforced through JWT tokens obtained via `/api/v1/auth/login`, and
role checks are enforced by `requireRole()` middleware at the route level — not
simulated in the test interface.

### 2. Transaction Boundaries
PO creation, goods receipt, and payment all use database transactions
(`service.transaction()`). If any step fails (e.g., foreign key violation), the
entire transaction rolls back — no partial data persists. This is verified by
the "transaction rollback" test which attempts PO creation with an invalid
vendor and confirms no PO was created.

### 3. Idempotency
Journal entries support idempotency keys via the `Idempotency-Key` header.
Duplicate submissions with the same key return the cached response (same entry
ID), preventing duplicate posting.

### 4. Safe Error Handling
All errors return structured `{ error, code }` responses. No stack traces,
database connection strings, or credentials are exposed to clients. Validation
errors return `VALIDATION_ERROR`, authorization errors return `FORBIDDEN`/`UNAUTHORIZED`,
and database errors return `INTERNAL_ERROR` without exposing raw SQL errors.

### 5. Type-Safe Comparisons
Database numeric fields (e.g., `total_amount`) are returned as strings from
PostgreSQL. Tests use `parseFloat()` for numeric comparisons to avoid type
mismatch issues.

## Commit History

- `Assessment 12: ERP end-to-end testing` — Purchase-to-pay, order-to-cash,
  inventory valuation, journal balance, idempotency, and transaction failure
  recovery tests (34 tests); added GET /api/v1/invoices/:id endpoint
