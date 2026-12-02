# Assessment 13 – ERP API Documentation

## Overview

Comprehensive API documentation for the EnterpriseX ERP system covering finance, procurement,
inventory, sales, approval, and cross-module contracts including state transitions.

Documentation is provided in two formats:
1. **OpenAPI 3.0 specification** (`apps/api/openapi.json`) — machine-readable, importable into
   Swagger UI, Postman, Insomnia, and other API tools.
2. **Human-readable reference** (this document) — endpoint summaries, request/response examples,
   authentication requirements, error codes, and state transition diagrams.

## OpenAPI Specification

**File:** `apps/api/openapi.json`

- **Format:** OpenAPI 3.0.3
- **Paths:** 56 endpoint paths across 21 route modules
- **Schemas:** 23 reusable data models
- **Security:** BearerAuth (JWT) required on all endpoints except `/health` and public auth routes

### Importing into API Tools

| Tool | Instructions |
|------|-------------|
| **Swagger UI** | Import `openapi.json` at https://editor.swagger.io |
| **Postman** | Import → Paste JSON URL or upload file |
| **Insomnia** | Import → From file → select `openapi.json` |
| **Swagger Editor** | Open file directly in https://editor.swagger.io |

## Base URL

| Environment | URL |
|-------------|-----|
| Local Development | `http://localhost:4000/api/v1` |
| Staging | `https://staging-api.enterprisex.example.com/api/v1` |
| Production | `https://api.enterprisex.example.com/api/v1` |

## Authentication

All API endpoints (except `GET /health`, `POST /auth/register`, `POST /auth/login`,
`POST /auth/refresh`) require a valid JWT access token in the `Authorization` header:

```
Authorization: Bearer <access_token>
```

### Authentication Flow

1. **Register** — `POST /auth/register` — create a new user with email, password, firstName, lastName, role
2. **Login** — `POST /auth/login` — returns `accessToken` (15 min TTL) and `refreshToken` (7 day TTL)
3. **Refresh** — `POST /auth/refresh` — exchange refresh token for new access token
4. **Logout** — `POST /auth/logout` — revokes the current refresh token
5. **Me** — `GET /auth/me` — returns current user profile

### Roles

| Role | Permissions |
|------|-------------|
| `erp_administrator` | Full access to all modules |
| `finance_officer` | Finance, invoices, payments, journal entries, chart of accounts, audit trail, financial periods |
| `procurement_officer` | Vendors, purchase orders, goods receipts, submit for approval |
| `sales_user` | Sales orders, sales invoices, submit for approval |
| `warehouse_operator` | Goods receipts, stock adjustments |
| `department_manager` | Approve/reject purchase orders, sales orders, approvals |

## Domain Documentation

### 1. Finance (Chart of Accounts, Journal Entries, Financial Periods)

#### Chart of Accounts (`/api/v1/accounts`)

| Method | Path | Description | Roles |
|--------|------|-------------|-------|
| GET | `/accounts` | List active accounts | All authenticated |
| GET | `/accounts/{id}` | Get account by ID | All authenticated |
| POST | `/accounts` | Create account | finance_officer, erp_administrator |
| PUT | `/accounts/{id}` | Update account | finance_officer, erp_administrator |

**Account types:** `asset`, `liability`, `equity`, `revenue`, `expense`

#### Journal Entries (`/api/v1/journal-entries`)

| Method | Path | Description | Roles |
|--------|------|-------------|-------|
| GET | `/journal-entries` | List journal entries | All authenticated |
| GET | `/journal-entries/{id}` | Get journal entry with lines | All authenticated |
| POST | `/journal-entries` | Create balanced double-entry journal entry | finance_officer, erp_administrator |

**Journal Entry State Transitions:**

```
draft → posted (via validation: debits must equal credits)
```

**Validation Rules:**
- Debits must equal credits (within 0.001 tolerance)
- Each line must have either debit or credit (not both, not neither)
- At least one line required
- Period must be open for posting
- Idempotency supported via `Idempotency-Key` header

#### Financial Periods (`/api/v1/financial-periods`)

| Method | Path | Description | Roles |
|--------|------|-------------|-------|
| GET | `/financial-periods` | List periods | All authenticated |
| GET | `/financial-periods/{id}` | Get period by ID | All authenticated |
| POST | `/financial-periods` | Create open period | finance_officer, erp_administrator |
| POST | `/financial-periods/{id}/close` | Close period (optimistic locking) | finance_officer, erp_administrator |

**Period State Transitions:**

```
open → closed → locked
```

**Close Validation:**
- Period must be `open` status
- `expectedVersion` must match current version (optimistic locking)
- `version` is incremented on each close attempt

---

### 2. Procurement (Vendors, Purchase Orders, Goods Receipts)

#### Vendors (`/api/v1/vendors`)

| Method | Path | Description | Roles |
|--------|------|-------------|-------|
| GET | `/vendors` | List vendors | All authenticated |
| GET | `/vendors/{id}` | Get vendor by ID | All authenticated |
| POST | `/vendors` | Create vendor | procurement_officer, erp_administrator |
| PUT | `/vendors/{id}` | Update vendor | procurement_officer, erp_administrator |
| DELETE | `/vendors/{id}` | Delete vendor | erp_administrator |

#### Purchase Orders (`/api/v1/purchase-orders`)

| Method | Path | Description | Roles |
|--------|------|-------------|-------|
| GET | `/purchase-orders` | List POs | All authenticated |
| GET | `/purchase-orders/{id}` | Get PO with lines | All authenticated |
| POST | `/purchase-orders` | Create PO (draft) | procurement_officer, erp_administrator |
| POST | `/purchase-orders/{id}/submit` | Submit for approval | procurement_officer, erp_administrator |
| POST | `/purchase-orders/{id}/approve` | Approve PO | department_manager, erp_administrator |
| POST | `/purchase-orders/{id}/validate-lines` | Validate line items | All authenticated |

**PO State Transitions:**

```
draft → submitted → approved → completed
```

- `draft` → `submitted`: via `/submit` (procurement_officer)
- `submitted` → `approved`: via `/approve` (department_manager)
- `approved` → `completed`: automatically when all goods receipt lines are received

#### Goods Receipts (`/api/v1/goods-receipts`)

| Method | Path | Description | Roles |
|--------|------|-------------|-------|
| GET | `/goods-receipts` | List goods receipts | All authenticated |
| GET | `/goods-receipts/{id}` | Get receipt with lines | All authenticated |
| POST | `/goods-receipts` | Create goods receipt | warehouse_operator, erp_administrator |

**Goods Receipt Effects:**
- Creates stock ledger entries (`movement_type: 'receipt'`)
- Updates purchase order line `received_quantity`
- Auto-marks PO as `completed` when all lines fully received

---

### 3. Inventory (Stock Ledger, Warehouses)

#### Stock Ledger (`/api/v1/stock-ledger`)

| Method | Path | Description | Roles |
|--------|------|-------------|-------|
| POST | `/stock-ledger/adjust` | Create stock adjustment | warehouse_operator, erp_administrator |

**Stock Adjustment Effects:**
- Creates stock ledger entry (`movement_type: 'adjustment'`)
- Positive quantity = stock in, negative = stock out
- Requires productSku, productName, quantity, reason

#### Warehouses (`/api/v1/warehouses`)

| Method | Path | Description | Roles |
|--------|------|-------------|-------|
| GET | `/warehouses` | List warehouses | All authenticated |
| GET | `/warehouses/{id}` | Get warehouse by ID | All authenticated |
| POST | `/warehouses` | Create warehouse | erp_administrator |
| PUT | `/warehouses/{id}` | Update warehouse | erp_administrator |

---

### 4. Sales (Sales Orders, Invoices, Payments)

#### Sales Orders (`/api/v1/sales-orders`)

| Method | Path | Description | Roles |
|--------|------|-------------|-------|
| GET | `/sales-orders` | List SOs | All authenticated |
| GET | `/sales-orders/{id}` | Get SO with lines | All authenticated |
| POST | `/sales-orders` | Create SO (draft) | sales_user, erp_administrator |
| POST | `/sales-orders/{id}/submit` | Submit for approval | sales_user, erp_administrator |
| POST | `/sales-orders/{id}/approve` | Approve SO | department_manager, erp_administrator |

**SO State Transitions:**

```
draft → submitted → approved
```

- `draft` → `submitted`: via `/submit` (sales_user)
- `submitted` → `approved`: via `/approve` (department_manager)

#### Invoices (`/api/v1/invoices`)

| Method | Path | Description | Roles |
|--------|------|-------------|-------|
| GET | `/invoices` | List invoices | All authenticated |
| GET | `/invoices/{id}` | Get invoice by ID | All authenticated |
| POST | `/invoices` | Create invoice (draft) | sales_user, finance_officer, erp_administrator |
| POST | `/invoices/{id}/issue` | Issue invoice (draft → sent) | finance_officer, erp_administrator |

**Invoice State Transitions:**

```
draft → sent → paid
```

- `draft` → `sent`: via `/issue` (finance_officer)
- `sent` → `paid`: automatically when total payments >= invoice total

**Invoice types:** `sales` (linked to sales order), `purchase` (linked to vendor)

#### Payments (`/api/v1/payments`)

| Method | Path | Description | Roles |
|--------|------|-------------|-------|
| POST | `/payments` | Create payment | finance_officer, erp_administrator |

**Payment Effects:**
- Creates payment record linked to invoice
- Auto-marks invoice as `paid` when cumulative payments >= invoice total
- Over-payment is allowed (invoice remains `paid`)

---

### 5. Approvals (`/api/v1/approvals`)

| Method | Path | Description | Roles |
|--------|------|-------------|-------|
| GET | `/approvals` | List approvals | All authenticated |
| GET | `/approvals/pending` | Get pending approvals for current user | All authenticated |
| POST | `/approvals` | Submit entity for approval | procurement_officer, sales_user, warehouse_operator, erp_administrator |
| POST | `/approvals/{id}/decide` | Approve or reject | department_manager, erp_administrator |

**Approval State Transitions:**

```
pending → approved
pending → rejected
```

**Submitable entity types:** `purchase-order`, `sales-order`, `invoice`, `stock-adjustment`

#### Approval Limits (`/api/v1/approval-limits`)

| Method | Path | Description | Roles |
|--------|------|-------------|-------|
| GET | `/approval-limits` | List limits | All authenticated |
| GET | `/approval-limits/user/{userId}` | Get limits for user | All authenticated |
| POST | `/approval-limits` | Set limit | erp_administrator |
| PUT | `/approval-limits/{id}` | Update limit | erp_administrator |
| DELETE | `/approval-limits/{id}` | Delete limit | erp_administrator |

#### Module Access (`/api/v1/module-access`)

| Method | Path | Description | Roles |
|--------|------|-------------|-------|
| GET | `/module-access` | List access grants | All authenticated |
| GET | `/module-access/user/{userId}` | Get access for user | All authenticated |
| POST | `/module-access` | Grant access | erp_administrator |
| PUT | `/module-access/{id}` | Update access | erp_administrator |
| DELETE | `/module-access/{id}` | Revoke access | erp_administrator |

**Permissions:** `canView`, `canCreate`, `canEdit`, `canDelete`, `canApprove`

---

### 6. Cross-Module Workflows (`/api/v1/workflows`)

| Method | Path | Description | Roles |
|--------|------|-------------|-------|
| POST | `/workflows/execute` | Execute procure-to-pay workflow | procurement_officer, erp_administrator |
| GET | `/workflows/{instanceId}` | Get workflow instance | All authenticated |
| GET | `/workflows` | List workflow instances | All authenticated |
| POST | `/workflows/{instanceId}/compensate` | Request compensation | erp_administrator |

**Procure-to-Pay Workflow Steps:**

```
1. create_purchase_order → 2. create_goods_receipt → 3. create_invoice → 4. create_payment
```

**Workflow Instance States:**

```
pending → running → completed
pending → running → failed
pending → running → partially_compensated
```

**Compensation:** Manually triggered via `/compensate` for failed or partially completed workflows.
Only `erp_administrator` can request compensation.

---

### 7. Integrations (`/api/v1/integrations`)

| Method | Path | Description | Roles |
|--------|------|-------------|-------|
| POST | `/integrations/email/send` | Send email via SMTP | All authenticated |
| POST | `/integrations/email/invoice` | Send invoice email (template) | All authenticated |
| POST | `/integrations/email/approval-request` | Send approval request email | All authenticated |
| POST | `/integrations/documents/upload` | Upload document (base64, max 10MB) | All authenticated |
| GET | `/integrations/vendor/catalog` | Get vendor catalog (idempotent) | All authenticated |
| GET | `/integrations/vendor/inventory/{sku}` | Get vendor inventory (idempotent) | All authenticated |
| POST | `/integrations/vendor/sync` | Sync vendor data (retry + circuit breaker) | All authenticated |
| POST | `/integrations/accounting/export` | Export to QuickBooks/Xero CSV | All authenticated |
| POST | `/integrations/accounting/import` | Import accounting transactions (JSON) | All authenticated |

**Document Upload:** Base64-encoded content in JSON body. Filename is sanitized to prevent path traversal.
**Vendor Mock:** Includes retry with exponential backoff and circuit breaker pattern.
**Accounting Export/Import:** CSV export for QuickBooks/Xero; JSON import with validation (`XXXX-XXX` account code format).

---

### 8. Organizations, Branches, Departments

These are multi-tenant organizational entities managed by `erp_administrator`:

| Module | Path Prefix | Key Fields |
|--------|-------------|------------|
| Organizations | `/api/v1/organizations` | name, code, address, phone, email, taxId |
| Branches | `/api/v1/branches` | organizationId, name, code, address |
| Departments | `/api/v1/departments` | organizationId, branchId, name, code, headUserId |

All support full CRUD with pagination.

---

### 9. Audit Trail (`/api/v1/audit-trail`)

| Method | Path | Description | Roles |
|--------|------|-------------|-------|
| GET | `/audit-trail` | List audit entries | erp_administrator, finance_officer |

Immutable log of database changes with optional `tableName` filter.

---

### 10. Health (`/api/v1/health` or `/health`)

| Method | Path | Description | Auth |
|--------|------|-------------|------|
| GET | `/health` | Service health check | None |

Returns `{ status: "ok", service: "api", version: "v1" }`.

---

## Error Response Format

All errors return a consistent JSON structure:

```json
{
  "error": "Human-readable error message",
  "code": "ERROR_CODE",
  "requestId": "uuid"
}
```

### Common Error Codes

| Code | HTTP Status | Meaning |
|------|-------------|---------|
| `VALIDATION_ERROR` | 400 | Request body failed schema validation |
| `FOREIGN_KEY_VIOLATION` | 400 | Referenced entity does not exist |
| `UNBALANCED_ENTRY` | 400 | Journal entry debits != credits |
| `PERIOD_NOT_FOUND` | 400 | Financial period not found |
| `PERIOD_NOT_OPEN` | 400 | Period is not open for posting |
| `INVALID_LINE` | 400 | Journal line has both/neither debit and credit |
| `INVALID_STATUS` | 400/404 | Entity not in expected status for transition |
| `INVALID_DATE_RANGE` | 400 | Start date after end date |
| `CONFLICT` | 409 | Optimistic lock conflict (version mismatch) |
| `DUPLICATE_EMAIL` | 409 | Email already registered |
| `DUPLICATE_ORGANIZATION` | 409 | Organization code already exists |
| `DUPLICATE_BRANCH` | 409 | Branch code already exists |
| `DUPLICATE_DEPARTMENT` | 409 | Department code already exists |
| `DUPLICATE_WAREHOUSE` | 409 | Warehouse code already exists |
| `DUPLICATE_PERIOD` | 409 | Period name already exists |
| `UNAUTHORIZED` | 401 | Missing or invalid authentication |
| `FORBIDDEN` | 403 | Insufficient role for operation |
| `NOT_FOUND` | 404 | Resource not found |
| `INTERNAL_ERROR` | 500 | Unexpected server error |

**Security:** No stack traces, database connection strings, or credentials are exposed in error responses.

---

## State Transition Summary

### Purchase-to-Pay

```
Vendor → PO(draft) → PO(submitted) → PO(approved) → GR(receipt) → PO(completed) → Invoice(draft) → Invoice(sent) → Invoice(paid) → Payment
```

### Order-to-Cash

```
SO(draft) → SO(submitted) → SO(approved) → Invoice(draft) → Invoice(sent) → Invoice(paid) → Payment
```

### Journal Entry

```
draft → posted (validated: debits = credits)
```

### Financial Period

```
open → closed → locked
```

### Invoice

```
draft → sent → paid
```

### Approval

```
pending → approved
pending → rejected
```

### Workflow Instance

```
pending → running → completed
pending → running → failed
pending → running → partially_compensated
```

## Security Considerations

1. **JWT Authentication** — Access tokens expire after 15 minutes; refresh tokens after 7 days
2. **Role-Based Access Control** — Each endpoint enforces required roles via `requireRole()` middleware
3. **Module-Level Permissions** — Fine-grained view/create/edit/delete/approve permissions per module
4. **Approval Limits** — Configurable max amount per user and module
5. **No Secret Exposure** — Error responses never include stack traces, credentials, or connection strings
6. **Idempotency** — Journal entries and vendor API calls support idempotency keys for safe retries
7. **Filename Sanitization** — Document upload filenames are sanitized to prevent path traversal
8. **SQL Injection Prevention** — All queries use parameterized statements

## Setup Instructions

### Prerequisites

- Node.js 20+
- PostgreSQL 15+ (test database on port 5433)

### Environment Variables

```bash
cp .env.example .env
# Edit .env with local values (DATABASE_URL, JWT_SECRET, etc.)
```

### Running the API

```bash
cd apps/api
npm ci
npm run dev          # Start development server
npm run lint         # Run ESLint
npx tsc --noEmit     # TypeScript type-check
npm test             # Run all tests
```

### Running API Documentation Tests

```bash
cd apps/api
PGUSER=enterprisex PGPASSWORD=enterprisex PGDATABASE=enterprisex PGHOST=localhost PGPORT=5433 \
  npx jest tests/assessment-13.test.ts --no-coverage --forceExit
```

### Test Results

```
PASS tests/assessment-13.test.ts
Tests:       24 passed, 24 total
```

## Commit History

- `Assessment 13: ERP API documentation` — OpenAPI 3.0 specification (56 paths, 23 schemas),
  comprehensive markdown documentation covering all domains, state transitions, error codes,
  and security considerations; 24 automated API documentation validation tests
