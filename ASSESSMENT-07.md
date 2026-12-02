# Assessment 07 – Cross-Module Workflow Engine

## Overview

Cross-module workflow orchestration using the SAGA pattern. Supports multi-step transactions that span multiple modules (procurement, inventory, accounting) with automatic compensation on failure. Implements procure-to-pay workflow: PO approval → goods receipt → invoice matching → stock posting → journal posting.

## Schema Tables (`packages/db/schema.sql`)

### Workflow Orchestration

| Table | Purpose |
|-------|---------|
| `workflow_instances` | Tracks multi-step workflow execution (SAGA) with status, current step, context, and idempotency |
| `workflow_steps` | Individual steps within a workflow instance with input/output/compensation data |
| `compensation_records` | Tracks rollback/compensation actions for safe retry behavior |

### Supported Workflow Types

- `procure-to-pay`: Purchase approval → Goods receipt → Invoice matching → Stock posting → Journal posting

## Design Decisions

### 1. SAGA Pattern

Each workflow consists of ordered steps. Every step has a forward action and a compensation action. If any step fails, all previously completed steps are compensated in reverse order to maintain consistency across modules.

### 2. Step-Level Transactions

Each step executes in its own database transaction. The workflow instance and step records are created in an initial transaction, then steps execute independently. If a step fails, compensation runs in separate transactions.

### 3. Idempotency

Workflows support an optional `idempotency_key`. Duplicate requests with the same key return the existing workflow instance instead of creating a new one, preventing duplicate processing on retries.

### 4. Compensation Records

Every compensation action is recorded in `compensation_records` with status (`pending`, `running`, `completed`, `failed`), providing an audit trail of all rollback activity.

### 5. Workflow States

- `pending`: Created but not started
- `running`: Currently executing
- `completed`: All steps finished successfully
- `failed`: Step failed, no compensation attempted
- `compensated`: Step failed, all prior steps successfully compensated
- `partially_compensated`: Step failed, some compensations failed

## API Endpoints

### Workflow Execution

| Method | Path | Description | Roles |
|--------|------|-------------|-------|
| POST | `/api/v1/workflows/execute` | Execute a cross-module workflow | procurement_officer, erp_administrator |
| GET | `/api/v1/workflows/:instanceId` | Get workflow instance with steps and compensation | All authenticated |
| GET | `/api/v1/workflows` | List workflow instances (paginated, filterable) | All authenticated |
| POST | `/api/v1/workflows/:instanceId/compensate` | Request manual compensation | erp_administrator |

### Execute Workflow Request Body

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `workflowType` | string | No | Workflow type (default: `procure-to-pay`) |
| `referenceType` | string | No | Reference entity type (default: `purchase_order`) |
| `referenceId` | UUID | Yes | Reference entity ID |
| `idempotencyKey` | string | No | Idempotency key for duplicate prevention |
| `context` | object | Yes | Workflow context data (poId, userId, receiptLines, invoiceData, etc.) |

## Services

### `WorkflowEngine` (`apps/api/src/services/workflow.engine.ts`)

Core orchestration engine:
- `executeWorkflow()`: Runs a workflow with SAGA compensation
- `registerSteps()`: Registers step definitions for a workflow type
- `getWorkflowInstance()`: Fetches instance with steps and compensation records
- `listWorkflows()`: Paginated listing with optional filtering

### `Procure-to-Pay Steps` (`apps/api/src/services/procure-to-pay.steps.ts`)

Five step definitions:
1. **purchase_approval**: Approves a submitted PO; compensation rejects it
2. **goods_receipt**: Records goods receipt and stock movements; compensation reverses them
3. **invoice_matching**: 3-way match invoice to PO; compensation voids the invoice
4. **stock_posting**: Posts final stock movements; compensation reverses stock
5. **journal_posting**: Posts double-entry journal entries; compensation reverses the entry

## Setup Instructions

```bash
# 1. Install API dependencies
cd apps/api
npm install

# 2. Configure environment
cp ../../.env.example .env
# Set DATABASE_URL to your PostgreSQL instance

# 3. Run database migrations (workflow tables included in schema)
npm run migrate:up

# 4. Start the API
npm run dev

# 5. Run tests (requires PostgreSQL)
npm test
```

## Automated Tests

Test file: `apps/api/tests/assessment-07.test.ts`

### Test Coverage

| Scenario | Test | Coverage |
|----------|------|----------|
| Main success path | Execute procure-to-pay workflow | ✅ |
| Invalid input | Missing reference ID, unknown workflow type | ✅ |
| Authorization | 401 no token, 403 wrong role | ✅ |
| Boundary case | Idempotent duplicate execution, step status recording | ✅ |
| Failure path | 404 for non-existent workflow instance | ✅ |
| SAGA compensation | Failed PO triggers compensation, workflow marked compensated | ✅ |

### Running Tests

```bash
cd apps/api
npm test
```

Tests require a running PostgreSQL instance with the workflow tables applied. In CI, PostgreSQL is provided via GitHub Actions services.

## Commit History

- `Initial commit: EnterpriseX ERP scaffold` — Project foundation
- `Assessment 01: ERP frontend architecture` — Permission-aware layout, module dashboards
- `Assessment 03: ERP database design` — Journal entries, financial periods, concurrency control, idempotency, tests
- `Assessment 04: ERP authorization` — Organizations, branches, departments, warehouses, module access, approval limits
- `Assessment 07: Cross-module workflow engine` — SAGA pattern, procure-to-pay workflow, compensation, tests
