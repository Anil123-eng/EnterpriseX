# EnterpriseX ERP

Integrated Finance, Procurement, Inventory & Sales ERP system.

## Architecture

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js App Router, TypeScript, Tailwind CSS, TanStack Query |
| Core API | Node.js, Express.js, REST |
| Processing Service | Python FastAPI, Pydantic |
| Database | PostgreSQL |
| Cache & Jobs | Redis, BullMQ |
| Auth | JWT, refresh tokens, RBAC |
| Testing | Jest, React Testing Library, Supertest, pytest, HTTPX, Playwright |
| DevOps | Docker, Docker Compose, GitHub Actions |

## Services

- `apps/web` - Next.js frontend
- `apps/api` - Express core API
- `apps/processor` - FastAPI processing/analytics service
- `packages/db` - PostgreSQL schema & migrations

## Getting Started

```bash
# Copy environment config
cp .env.example .env

# Start all services
docker compose up --build

# Run tests
docker compose exec api npm test
docker compose exec web npm test
docker compose exec processor pytest
```


## Domain-Separated APIs (v1)

The API is organized into domain-specific modules under `/api/v1/`:

### Procurement Module
- `GET /api/v1/purchase-orders` - List purchase orders
- `GET /api/v1/purchase-orders/:id` - Get purchase order with lines
- `POST /api/v1/purchase-orders` - Create purchase order
- `POST /api/v1/purchase-orders/:id/submit` - Submit for approval
- `POST /api/v1/purchase-orders/:id/approve` - Approve purchase order
- `POST /api/v1/purchase-orders/:id/reject` - Reject purchase order
- `POST /api/v1/purchase-orders/:id/validate-lines` - Validate line items

### Inventory Module
- `GET /api/v1/inventory` - List inventory items
- `GET /api/v1/inventory/sku/:sku` - Get inventory item by SKU
- `POST /api/v1/inventory/adjust` - Adjust stock
- `POST /api/v1/inventory/transfer` - Transfer stock between items
- `GET /api/v1/inventory/valuation` - Get stock valuation

### Sales Module
- `GET /api/v1/sales-orders` - List sales orders
- `GET /api/v1/sales-orders/:id` - Get sales order with lines
- `POST /api/v1/sales-orders` - Create sales order
- `POST /api/v1/sales-orders/:id/submit` - Submit for approval
- `POST /api/v1/sales-orders/:id/approve` - Approve sales order
- `POST /api/v1/sales-orders/:id/reject` - Reject sales order
- `POST /api/v1/sales-orders/:id/validate-lines` - Validate line items

### Invoicing Module
- `POST /api/v1/invoicing` - Create invoice
- `POST /api/v1/invoicing/:id/issue` - Issue invoice (send)
- `POST /api/v1/invoicing/:id/pay` - Record payment
- `GET /api/v1/invoicing` - List invoices

### Finance Module
- `GET /api/v1/finance` - List chart of accounts
- `GET /api/v1/finance/code/:code` - Get account by code
- `POST /api/v1/finance` - Create account
- `GET /api/v1/finance/cash-flow` - Get cash flow summary
- `GET /api/v1/finance/payments` - List payments

### Approvals Module
- `POST /api/v1/approvals/submit` - Submit item for approval
- `GET /api/v1/approvals/pending` - List pending approvals
- `POST /api/v1/approvals/:id/approve` - Approve item
- `POST /api/v1/approvals/:id/reject` - Reject item

### Reporting Module
- Additional reporting endpoints available

