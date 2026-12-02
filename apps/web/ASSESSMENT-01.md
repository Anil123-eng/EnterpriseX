# Assessment 01 – ERP Frontend Architecture

## Overview

Modular ERP frontend architecture with shared navigation and permission-aware module access. Built with Next.js App Router, TypeScript, Tailwind CSS, TanStack Query, and Zod form validation.

## Module Boundaries

| Module | Path | Required Roles |
|--------|------|----------------|
| Executive Dashboard | `/dashboard` | All authenticated |
| Vendor Management | `/vendors` | procurement_officer, erp_administrator |
| Purchase Orders | `/purchase-orders` | procurement_officer, erp_administrator |
| Goods Receipts | `/goods-receipts` | warehouse_operator, erp_administrator |
| Stock Ledger | `/stock-ledger` | warehouse_operator, erp_administrator |
| Sales Orders | `/sales-orders` | sales_user, erp_administrator |
| Invoices | `/invoices` | sales_user, finance_officer, erp_administrator |
| Payments | `/payments` | finance_officer, erp_administrator |
| Chart of Accounts | `/chart-of-accounts` | finance_officer, erp_administrator |
| Approvals | `/approvals` | department_manager, erp_administrator |

## Architecture

### Shared Layout (`apps/web/src/components/layout.tsx`)
- `Sidebar` — permission-aware navigation; filters `NAV_ITEMS` by user roles
- `TopBar` — displays current user name and roles
- `RootLayout` (`apps/web/src/app/layout.tsx`) — wraps pages with `QueryClientProvider` and shared layout

### Permission-Aware Access (`apps/web/src/components/require-role.tsx`)
- `RequireRole` component wraps page content and checks user roles
- Renders a 403 Forbidden page if the user lacks required roles
- Sidebar navigation items are hidden for unauthorized modules

### Data Fetching (`apps/web/src/lib/query-client.ts`, `apps/web/src/lib/api-client.ts`)
- TanStack Query `QueryClient` with 2-minute stale time, retry=1
- Centralized `apiFetch` helper with JWT Bearer token from `localStorage`
- Consistent error handling: generic messages, no stack traces leaked to UI

### Form Validation (`apps/web/src/lib/validations.ts`)
- Zod schemas for all module forms: vendors, purchase orders, sales orders, line items
- Server-side validation is enforced by the Express API (not frontend-only)
- Client-side validation provides immediate UX feedback

## Setup Instructions

```bash
# 1. Install dependencies
cd apps/web
npm install

# 2. Configure environment
cp ../../.env.example .env.local
# Set NEXT_PUBLIC_API_URL to your Express API endpoint

# 3. Run development server
npm run dev

# 4. Open http://localhost:3000/login
# Use credentials created via POST /api/v1/auth/register
```

## Design Decisions

1. **Next.js App Router** — Required by the handbook stack; enables server components and route-based code splitting.
2. **TanStack Query** — Handles server state, caching, and revalidation for module data listing.
3. **Zod** — Single source of truth for form validation schemas, shared between client and server concepts.
4. **Permission-aware sidebar** — Navigation items are filtered server-side based on user roles; `RequireRole` provides client-side enforcement as defense in depth.
5. **No sensitive data in UI** — Error handlers catch API errors and display generic messages; stack traces and credentials are never rendered.

## Validation & Error Handling

- All untrusted input validated with Zod schemas before submission
- Invalid input shows field-level error messages (no stack traces)
- API failures display safe generic messages ("Unable to load vendors. Please try again later.")
- Loading states shown during data fetching

## Automated Tests

Test files:
- `apps/web/src/app/vendors/page.test.tsx` — Zod validation: success path, invalid input (empty name, bad email, zero payment terms), boundary cases (empty email, negative quantity, empty lines array)
- `apps/web/src/app/login/page.test.tsx` — Login page rendering

Run tests:
```bash
cd apps/web
npm test
```

Expected output: 9 tests passing across 2 test suites.

## Test Results

```
PASS src/app/login/page.test.tsx
PASS src/app/vendors/page.test.tsx

Test Suites: 2 passed, 2 total
Tests:       9 passed, 9 total
```

## Screenshots / Demo

Run `npm run dev` and navigate to:
- `http://localhost:3000/login` — Sign in
- `http://localhost:3000/dashboard` — Executive dashboard with module cards
- `http://localhost:3000/vendors` — Vendor management with create form and list

API collection: See Postman collection in repository root (to be added in subsequent assessments).

## Commit History

- `Initial commit: EnterpriseX ERP scaffold` — Project foundation
- `Assessment 01: ERP frontend architecture` — Permission-aware layout, module dashboards, validation, tests
