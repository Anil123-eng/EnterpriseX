# Assessment 03 – ERP Database Design

## Overview

Database schema for financial accounting: chart of accounts, journal entries (double-entry bookkeeping), financial periods, purchase orders, goods receipts, stock movements, sales orders, invoices, payments, and approvals. Includes concurrency control, idempotency, transaction boundaries, and safe retry behavior.

## Schema Tables (`packages/db/schema.sql`)

### Core Financial Tables

| Table | Purpose |
|-------|---------|
| `chart_of_accounts` | Account master data (asset, liability, equity, revenue, expense) |
| `financial_periods` | Open/closed accounting periods with period-locking |
| `journal_entries` | Double-entry journal entry header (draft/posted/reversed) |
| `journal_entry_lines` | Debit/credit lines per journal entry |
| `purchase_orders` / `purchase_order_lines` | Procurement transactions |
| `goods_receipts` / `goods_receipt_lines` | Goods received against POs |
| `stock_ledger` | Inventory movements (receipt, sale, adjustment, return) |
| `sales_orders` / `sales_order_lines` | Sales transactions |
| `invoices` | Sales and purchase invoices |
| `payments` | Payments against invoices |
| `approvals` | Approval workflow for transactions |
| `audit_trail` | Immutable change log for all tables |

### Concurrency & Idempotency

| Table | Purpose |
|-------|---------|
| `idempotency_keys` | Prevents duplicate request processing (24-hour TTL) |
| `journal_entries.version` | Optimistic concurrency control (incremented on each update) |
| `financial_periods.version` | Optimistic concurrency control for period open/close |

## Design Decisions

### 1. Double-Entry Bookkeeping
Journal entries enforce the fundamental accounting equation: total debits must equal total credits. Each line must have either a debit or credit (not both, not neither). Validation happens inside a database transaction to ensure atomicity.

### 2. Optimistic Concurrency Control
`journal_entries.version` and `financial_periods.version` are incremented on every update. Clients must send the `expectedVersion` when posting or closing. A mismatch returns `409 CONFLICT`, preventing lost updates.

### 3. Pessimistic Row Locking
`SELECT ... FOR UPDATE` is used within transactions on journal entries and financial periods to serialize concurrent modifications to the same record.

### 4. Period Locking
`financial_periods.status` (`open`, `closed`, `locked`) prevents posting to closed periods. Only `finance_officer` and `erp_administrator` can open/close periods.

### 5. Idempotency
The `Idempotency-Key` header combined with a hash of the request body prevents duplicate processing on retries. Cached responses are returned for identical requests within a 24-hour window.

### 6. Transaction Boundaries
All multi-table operations (journal entry creation, posting, reversal, period closing) run inside `BEGIN/COMMIT` blocks with `ROLLBACK` on failure. No partial state is ever committed.

### 7. Safe Error Handling
All API errors return structured JSON `{ error, code, requestId }`. No stack traces, credentials, or sensitive data are exposed to clients.

## API Endpoints

### Financial Periods
| Method | Path | Description | Roles |
|--------|------|-------------|-------|
| GET | `/api/v1/financial-periods` | List periods (paginated) | All authenticated |
| GET | `/api/v1/financial-periods/:id` | Get period | All authenticated |
| POST | `/api/v1/financial-periods` | Create period | finance_officer, erp_administrator |
| POST | `/api/v1/financial-periods/:id/close` | Close period (with version check) | finance_officer, erp_administrator |

### Journal Entries
| Method | Path | Description | Roles |
|--------|------|-------------|-------|
| GET | `/api/v1/journal-entries` | List entries (paginated) | All authenticated |
| GET | `/api/v1/journal-entries/:id` | Get entry with lines | All authenticated |
| POST | `/api/v1/journal-entries` | Create draft entry (idempotent) | finance_officer, erp_administrator |
| POST | `/api/v1/journal-entries/:id/post` | Post draft entry (version check) | finance_officer, erp_administrator |
| POST | `/api/v1/journal-entries/:id/reverse` | Reverse posted entry | finance_officer, erp_administrator |

## Setup Instructions

```bash
# 1. Install API dependencies
cd apps/api
npm install

# 2. Configure environment
cp ../../.env.example .env
# Set DATABASE_URL to your PostgreSQL instance

# 3. Run database migrations
npm run migrate:up

# 4. Start the API
npm run dev

# 5. Run tests (requires PostgreSQL)
npm test
```

## Automated Tests

Test file: `apps/api/tests/assessment-03.test.ts`

### Test Coverage

| Scenario | Test | Coverage |
|----------|------|----------|
| Main success path | Create financial period, create journal entry, list entries, close period | ✅ |
| Invalid input | Unbalanced entry, invalid date range, missing description | ✅ |
| Authorization | 401 no token, 403 wrong role | ✅ |
| Boundary case | Empty lines array, duplicate period name | ✅ |
| Concurrency | Stale version conflict on period close | ✅ |
| Idempotency | Duplicate request returns cached response | ✅ |
| Failure path | 404 for non-existent journal entry | ✅ |

### Running Tests

```bash
cd apps/api
npm test
```

Tests require a running PostgreSQL instance. In CI, PostgreSQL is provided via GitHub Actions services.

## Commit History

- `Initial commit: EnterpriseX ERP scaffold` — Project foundation
- `Assessment 01: ERP frontend architecture` — Permission-aware layout, module dashboards
- `Assessment 03: ERP database design` — Journal entries, financial periods, concurrency control, idempotency, tests
