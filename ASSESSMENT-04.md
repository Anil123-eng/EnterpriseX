# Assessment 04 – ERP Authorization

## Overview

Resource-level authorization system with organization, branch, department, warehouse, module-level access control, approval limits, and audit history. Implements fine-grained permissions beyond role-based access control (RBAC).

## Schema Tables (`packages/db/schema.sql`)

### Organizational Structure

| Table | Purpose |
|-------|---------|
| `organizations` | Top-level business entity (multi-tenant root) |
| `branches` | Physical/logical branches within an organization |
| `departments` | Functional departments within an organization/branch |
| `warehouses` | Storage locations within an organization/branch |

### Resource-Level Authorization

| Table | Purpose |
|-------|---------|
| `module_access` | Per-user, per-resource-scope permissions (view/create/edit/delete/approve) |
| `approval_limits` | Per-user monetary approval thresholds per module |

## Design Decisions

### 1. Multi-Tenant Organization Model
Organizations are the root of the authorization hierarchy. All resources (branches, departments, warehouses) belong to an organization, enabling multi-tenant deployments.

### 2. Resource-Level Permissions (Beyond RBAC)
Roles determine what a user *can* do in general (e.g., finance_officer can post journal entries). `module_access` determines what a user can do on *specific resources* (e.g., can view inventory for WH-001 but not WH-002). Each permission is independently granted:
- `can_view`, `can_create`, `can_edit`, `can_delete`, `can_approve`

### 3. Hierarchical Resource Scoping
Module access can be granted at multiple levels:
- Organization-wide (no branch/department/warehouse specified)
- Branch-specific
- Department-specific
- Warehouse-specific
- Any combination of the above

This enables fine-grained control like "user can edit purchase orders only for the North branch."

### 4. Approval Limits
`approval_limits` sets per-user, per-module monetary thresholds. A department manager may approve purchase orders up to $50,000 but requires escalation for amounts above that. Checked at approval time.

### 5. Concurrency Control
All write operations use `BEGIN/COMMIT` transactions. The `updated_at` trigger pattern ensures consistent timestamp tracking. Unique constraints on `(organization_id, code)` prevent duplicate branch/department/warehouse codes within the same organization.

### 6. Safe Error Handling
All API errors return structured JSON `{ error, code, requestId }`. No stack traces, credentials, or sensitive data exposed. FK violations return 500 with generic message (not raw database errors).

## API Endpoints

### Organizations
| Method | Path | Description | Roles |
|--------|------|-------------|-------|
| GET | `/api/v1/organizations` | List organizations (paginated) | All authenticated |
| GET | `/api/v1/organizations/:id` | Get organization | All authenticated |
| POST | `/api/v1/organizations` | Create organization | erp_administrator |
| PUT | `/api/v1/organizations/:id` | Update organization | erp_administrator |

### Branches
| Method | Path | Description | Roles |
|--------|------|-------------|-------|
| GET | `/api/v1/branches` | List branches (filter by orgId) | All authenticated |
| GET | `/api/v1/branches/:id` | Get branch | All authenticated |
| POST | `/api/v1/branches` | Create branch | erp_administrator |
| PUT | `/api/v1/branches/:id` | Update branch | erp_administrator |

### Departments
| Method | Path | Description | Roles |
|--------|------|-------------|-------|
| GET | `/api/v1/departments` | List departments (filter by orgId/branchId) | All authenticated |
| GET | `/api/v1/departments/:id` | Get department | All authenticated |
| POST | `/api/v1/departments` | Create department | erp_administrator |
| PUT | `/api/v1/departments/:id` | Update department | erp_administrator |

### Warehouses
| Method | Path | Description | Roles |
|--------|------|-------------|-------|
| GET | `/api/v1/warehouses` | List warehouses (filter by orgId/branchId) | All authenticated |
| GET | `/api/v1/warehouses/:id` | Get warehouse | All authenticated |
| POST | `/api/v1/warehouses` | Create warehouse | erp_administrator |
| PUT | `/api/v1/warehouses/:id` | Update warehouse | erp_administrator |

### Module Access
| Method | Path | Description | Roles |
|--------|------|-------------|-------|
| GET | `/api/v1/module-access` | List module access grants (filter by userId/module) | All authenticated |
| GET | `/api/v1/module-access/user/:userId` | Get access for a user | All authenticated |
| POST | `/api/v1/module-access` | Grant module access | erp_administrator |
| PUT | `/api/v1/module-access/:id` | Update module access | erp_administrator |
| DELETE | `/api/v1/module-access/:id` | Revoke module access | erp_administrator |

### Approval Limits
| Method | Path | Description | Roles |
|--------|------|-------------|-------|
| GET | `/api/v1/approval-limits` | List approval limits (filter by userId/module) | All authenticated |
| GET | `/api/v1/approval-limits/user/:userId` | Get limits for a user | All authenticated |
| POST | `/api/v1/approval-limits` | Set approval limit | erp_administrator |
| PUT | `/api/v1/approval-limits/:id` | Update approval limit | erp_administrator |
| DELETE | `/api/v1/approval-limits/:id` | Delete approval limit | erp_administrator |

## Authorization Middleware (`apps/api/src/middleware/authorization.ts`)

### `checkModuleAccess(userId, module, action, ctx)`
Queries `module_access` table to verify a user has permission for a specific module/action on a resource scope. Returns boolean.

### `checkApprovalLimit(userId, module, amount, currency)`
Queries `approval_limits` to verify a user can approve a transaction of the given amount. Returns boolean.

### `requireModuleAccess(module, action, getCtx)`
Express middleware factory that enforces module access before reaching the route handler. Returns 403 if access denied.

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

Test file: `apps/api/tests/assessment-04.test.ts`

### Test Coverage

| Scenario | Test | Coverage |
|----------|------|----------|
| Main success path | Create org, branch, department, warehouse, module access, approval limit | ✅ |
| Invalid input | Missing required fields, negative max amount | ✅ |
| Authorization | 401 no token, 403 wrong role (non-admin) | ✅ |
| Boundary case | Duplicate org/dept/warehouse code | ✅ |
| Failure path | 404 for non-existent resources | ✅ |
| FK violation | Branch with non-existent organization | ✅ |

### Running Tests

```bash
cd apps/api
npm test
```

Tests require a running PostgreSQL instance. In CI, PostgreSQL is provided via GitHub Actions services.

## Commit History

- `Initial commit: EnterpriseX ERP scaffold` — Project foundation
- `Assessment 01: ERP frontend architecture` — Permission-aware layout, module dashboards
- `Assessment 03: ERP database design` — Journal entries, financial periods, concurrency control
- `Assessment 04: ERP authorization` — Organizations, branches, departments, warehouses, module access, approval limits, resource-level authorization middleware
