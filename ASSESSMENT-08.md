# Assessment 08 – ERP Integrations

## Overview

External system integrations for the EnterpriseX ERP monorepo. Provides email sending, document storage, vendor API mock with retry/circuit breaker, and accounting export/import. All integration endpoints require authentication and follow consistent error handling patterns.

## Services

### Email Service (`apps/api/src/services/integrations/email.service.ts`)

SMTP-based email sending with template support and optional attachments.

| Feature | Description |
|---------|-------------|
| SMTP transport | Configurable host, port, auth, secure flag |
| Template rendering | `{{key}}` placeholder replacement |
| Template-based emails | `sendTemplate()` for invoices, approval requests |
| Invoice emails | `sendInvoice()` with optional PDF attachment |
| Approval emails | `sendApprovalRequest()` for workflow approvals |
| Connection verify | `verifyConnection()` for health checks |
| Safe errors | All failures caught, safe messages returned |

**Environment Variables:**
| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `SMTP_HOST` | Yes | – | SMTP server hostname |
| `SMTP_PORT` | No | 587 | SMTP server port |
| `SMTP_USER` | No | – | SMTP username |
| `SMTP_PASSWORD` | No | – | SMTP password |
| `SMTP_FROM` | Yes | – | From email address |
| `SMTP_SECURE` | No | false | Use TLS/SSL |

### Document Storage Service (`apps/api/src/services/integrations/document.storage.ts`)

Secure file storage with hashed filenames, size limits, type validation, and metadata tracking.

| Feature | Description |
|---------|-------------|
| File upload | Buffer-based with original name preservation |
| Size validation | Configurable max file size (default 10 MB) |
| Type validation | PDF, PNG, JPG, CSV, DOC, DOCX allowed |
| Hashed filenames | SHA-256-based names prevent collisions |
| Path traversal protection | Filename sanitization and resolved path checks |
| Deduplication | Content-hash based duplicate detection |
| Metadata sidecar | `.meta.json` files track upload metadata |
| List/Download/Delete | Full CRUD for stored documents |

**Environment Variables:**
| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `DOCUMENT_STORAGE_PATH` | No | `./data/documents` | Storage directory |
| `MAX_FILE_SIZE` | No | 10485760 | Max upload size in bytes |

### Vendor API Mock (`apps/api/src/services/integrations/vendor.api.mock.ts`)

Simulates an external vendor system with retry logic, circuit breaker, and idempotency.

| Feature | Description |
|---------|-------------|
| Product catalog | Paginated product listing |
| Inventory status | Per-SKU stock availability |
| Data sync | Full vendor data synchronization |
| Retry logic | Exponential backoff on transient failures |
| Circuit breaker | Opens after 5 failures, half-open after 60s |
| Idempotency | 24-hour cache for safe retries |

**Mock Products:**
| SKU | Name | Category | Price | Stock |
|-----|------|----------|-------|-------|
| SKU-001 | Office Chair - Ergonomic | Furniture | $299.99 | 45 |
| SKU-002 | Laser Printer - Multi-function | Electronics | $449.50 | 12 |
| SKU-003 | Standing Desk Converter | Furniture | $199.00 | 0 |
| SKU-004 | Wireless Keyboard | Electronics | $79.99 | 150 |
| SKU-005 | 27-inch 4K Monitor | Electronics | $599.00 | 8 |
| SKU-006 | Desk Lamp - LED | Furniture | $45.99 | 200 |

### Accounting Export/Import (`apps/api/src/services/integrations/accounting.export-import.ts`)

CSV export and JSON import for accounting data with validation and duplicate detection.

| Feature | Description |
|---------|-------------|
| QuickBooks CSV | Date,Payee,Memo,Account,Amount,Memo format |
| Xero CSV | Date,Contact,Account,VAT Rate,Net Amount,Gross Amount format |
| Date filtering | Export by start/end date range |
| Account filtering | Export by account code |
| JSON import | Validated transaction lines |
| Duplicate detection | Content hash + exact match |
| Multi-currency | Per-transaction currency support |
| Summary stats | Total count, amount, by currency |

**Import Line Schema:**
| Field | Type | Required | Validation |
|-------|------|----------|------------|
| `date` | string | Yes | Valid ISO date |
| `description` | string | Yes | Min 1 char |
| `amount` | number | Yes | Valid number |
| `accountCode` | string | Yes | Format `XX-XXX` |
| `currency` | string | No | Default `USD` |
| `referenceId` | string | No | Optional UUID |

## API Endpoints

All endpoints under `/api/v1/integrations` require authentication (`requireAuth`).

### Email

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/v1/integrations/email/send` | Send email with text/html |
| POST | `/api/v1/integrations/email/invoice` | Send invoice email |
| POST | `/api/v1/integrations/email/approval-request` | Send approval request |
| POST | `/api/v1/integrations/email/verify` | Verify SMTP connection |

### Documents

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/v1/integrations/documents/upload` | Upload document (multipart) |
| GET | `/api/v1/integrations/documents/:filename` | Download document |
| DELETE | `/api/v1/integrations/documents/:filename` | Delete document |
| GET | `/api/v1/integrations/documents` | List all documents |

### Vendor API

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/v1/integrations/vendor/catalog` | Product catalog (paginated) |
| GET | `/api/v1/integrations/vendor/status/:sku` | Inventory status |
| POST | `/api/v1/integrations/vendor/sync` | Sync vendor data |
| GET | `/api/v1/integrations/vendor/circuit-breaker` | Circuit breaker status |

### Accounting

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/v1/integrations/accounting/export` | Export CSV (QuickBooks/Xero) |
| POST | `/api/v1/integrations/accounting/import` | Import JSON transactions |
| GET | `/api/v1/integrations/accounting/summary` | Transaction summary |

## Automated Tests

Test files:
- `apps/api/tests/email.test.ts` – Email service
- `apps/api/tests/document.test.ts` – Document storage
- `apps/api/tests/vendor-mock.test.ts` – Vendor API mock
- `apps/api/tests/accounting.test.ts` – Accounting export/import

### Test Coverage

| Category | Test | Coverage |
|----------|------|----------|
| Email | Send valid email | ✅ |
| Email | Invalid email format | ✅ |
| Email | Missing subject | ✅ |
| Email | Missing transporter (failure) | ✅ |
| Email | Template rendering | ✅ |
| Email | Missing template | ✅ |
| Email | Invoice with attachment | ✅ |
| Email | Approval request | ✅ |
| Email | SMTP verify success/failure | ✅ |
| Document | Upload valid PDF | ✅ |
| Document | Empty file rejection | ✅ |
| Document | Oversized file rejection | ✅ |
| Document | Invalid file type rejection | ✅ |
| Document | Invalid reference ID | ✅ |
| Document | Dangerous filename sanitization | ✅ |
| Document | Content deduplication | ✅ |
| Document | Download existing file | ✅ |
| Document | Download non-existent file | ✅ |
| Document | Path traversal prevention | ✅ |
| Document | Delete existing file | ✅ |
| Document | Delete non-existent file | ✅ |
| Document | List documents | ✅ |
| Document | Empty list | ✅ |
| Vendor | Catalog with pagination | ✅ |
| Vendor | Catalog all products | ✅ |
| Vendor | Catalog beyond range | ✅ |
| Vendor | Idempotency key | ✅ |
| Vendor | Inventory status | ✅ |
| Vendor | Non-existent SKU | ✅ |
| Vendor | Out-of-stock status | ✅ |
| Vendor | Sync vendor data | ✅ |
| Vendor | Sync idempotency | ✅ |
| Vendor | Circuit breaker status | ✅ |
| Vendor | Circuit breaker reset | ✅ |
| Vendor | Clear idempotency store | ✅ |
| Accounting | QuickBooks CSV export | ✅ |
| Accounting | Xero CSV export | ✅ |
| Accounting | Date range filter | ✅ |
| Accounting | Account code filter | ✅ |
| Accounting | Invalid format | ✅ |
| Accounting | Empty result | ✅ |
| Accounting | Valid JSON import | ✅ |
| Accounting | Invalid account code | ✅ |
| Accounting | Duplicate detection | ✅ |
| Accounting | Invalid date | ✅ |
| Accounting | Missing description | ✅ |
| Accounting | Empty array | ✅ |
| Accounting | Invalid JSON | ✅ |
| Accounting | Non-array JSON | ✅ |
| Accounting | Multi-currency | ✅ |
| Accounting | Zero amount | ✅ |
| Accounting | Summary statistics | ✅ |

### Running Tests

```bash
cd apps/api
npm test
```

Tests require a running PostgreSQL instance for auth middleware. Integration service tests (email, document, vendor mock, accounting) can run standalone.

## Security Considerations

- **No secrets in error messages**: SMTP credentials are never exposed in API responses
- **Filename sanitization**: Dangerous characters replaced, path traversal blocked
- **File type validation**: Only safe MIME types accepted for upload
- **File size limits**: Configurable max size prevents DoS via large uploads
- **Input validation**: Zod schemas validate all request bodies
- **No stack traces**: Internal errors logged, safe messages returned to callers
- **Authentication**: All integration endpoints require `requireAuth` middleware

## Setup Instructions

```bash
# 1. Install API dependencies
cd apps/api
npm install

# 2. Configure environment
cp ../../.env.example .env
# Set SMTP_HOST, SMTP_FROM, and optionally SMTP_USER/SMTP_PASSWORD

# 3. Create document storage directory
mkdir -p data/documents

# 4. Run database migrations
npm run migrate:up

# 5. Start the API
npm run dev

# 6. Run tests
npm test
```

## Commit History

- `Assessment 08: ERP integrations` — Email service, document storage, vendor API mock, accounting export/import, routes, tests, documentation
