# Assessment 05 – Python Finance Processing

## Overview

Python FastAPI processing service for finance operations: journal validation,
configurable tax calculations, reconciliation, financial exports (CSV), and
deterministic report generation (profit & loss, balance sheet).

This service is the bounded processing/analytics responsibility described in
the project handbook. It is separate from the Node.js/Express core API and owns
no authoritative business data — it computes derived results from data passed
in requests.

## Module Boundaries

| Module | File | Responsibility |
|--------|------|----------------|
| Journal validation | `src/services/journal_validation.py` | Double-entry validation (debits = credits, valid lines) |
| Tax calculation | `src/services/tax_calculation.py` | Configurable tax rules, inclusive/exclusive, batch |
| Reconciliation | `src/services/reconciliation.py` | Match ledger vs statement by reference/amount |
| Financial export | `src/services/financial_export.py` | CSV export for journal entries, trial balance, reconciliation |
| Deterministic reports | `src/services/deterministic_report.py` | P&L and balance sheet with seed-based deterministic output |
| API routes | `src/routers/finance.py` | FastAPI routes exposing all services |

## Design Decisions

### 1. Journal Validation (Double-Entry)
Validates that total debits equal total credits, each line has either debit
or credit (not both, not neither), amounts are non-negative, and accounts are
present. Returns structured `{valid, errors, totals}` — never exposes stack
traces. Validation runs inside the service layer, not simulated in the UI.

### 2. Configurable Tax Rules
`TaxCalculator` holds a registry of `TaxRule` objects (category, rate, region).
Supports tax-inclusive (back out base) and tax-exclusive calculations. Rules
can be added at runtime via `POST /finance/tax/rules`. Default rate applies
when no rule matches.

### 3. Reconciliation
Two-pass matching: first by exact reference, then by amount within tolerance
(deterministic sorting for stable results). Produces matched pairs, unmatched
entries, and net difference. Tolerance is configurable (default 0.01).

### 4. Deterministic Reports
Reports sort accounts by `account_code` and accept an optional `seed` for
stable tie-breaking. `generated_at` is intentionally `null` so output is fully
reproducible — the same input + seed always yields the same output.

### 5. Safe Error Handling
All service functions catch exceptions and return safe messages. Pydantic
handles input validation (422 on invalid types). No credentials or stack traces
are exposed to clients.

## API Endpoints (prefix `/finance`)

| Method | Path | Description |
|--------|------|-------------|
| POST | `/journal/validate` | Validate double-entry journal entry |
| POST | `/tax/calculate` | Calculate tax for a single amount |
| POST | `/tax/calculate-batch` | Calculate tax for multiple line items |
| POST | `/tax/rules` | Add/override a tax rule |
| POST | `/reconcile` | Reconcile ledger vs statement entries |
| POST | `/export/journal-entries` | Export journal entries to CSV |
| POST | `/export/trial-balance` | Export trial balance to CSV |
| POST | `/export/reconciliation` | Export reconciliation to CSV |
| POST | `/report/profit-loss` | Generate deterministic P&L report |
| POST | `/report/balance-sheet` | Generate deterministic balance sheet |

## Setup Instructions

```bash
# 1. Install Python dependencies
cd apps/processor
pip install -r requirements.txt

# 2. Configure environment (optional)
cp .env.example .env  # if .env.example exists

# 3. Run the processor service
uvicorn main:app --host 0.0.0.0 --port 8000

# 4. Or via Docker
docker compose up processor

# 5. Run tests
pytest
```

Service available at `http://localhost:8000`. API docs at `http://localhost:8000/docs`.

## Sample Input / Output

See `ASSESSMENT-05-SAMPLES.md` for complete request/response examples for all
endpoints.

## Automated Tests

Test file: `tests/test_assessment_05.py`

### Test Coverage (18 tests)

| Scenario | Test |
|----------|------|
| Main success path | Balanced journal entry, standard tax, matched reconciliation, CSV export, P&L report, balance sheet |
| Invalid input | Unbalanced entry, both debit+credit, negative amount |
| Boundary case | Empty lines array, zero-rated tax |
| Failure path | Completely unmatched reconciliation (reconciled=false) |
| Determinism | Same seed produces identical report output |
| Performance | 1000 journal validations complete under 10s |

### Running Tests

```bash
cd apps/processor
pytest tests/test_assessment_05.py -v
```

### Test Results

```
21 passed (18 assessment-05 + 3 core health/root tests)
```

## Performance Benchmark

`test_journal_validation_performance_benchmark` validates 1000 journal entries
through the HTTP endpoint and asserts completion under 10 seconds.

## Commit History

- `Initial commit: EnterpriseX ERP scaffold` — Project foundation
- `Assessment 01: ERP frontend architecture` — Permission-aware layout, module dashboards
- `Assessment 03: ERP database design` — Journal entries, financial periods, concurrency control
- `Assessment 04: ERP authorization` — Organizations, branches, departments, warehouses, module access, approval limits
- `Assessment 05: Python finance processing` — Journal validation, tax calculation, reconciliation, exports, deterministic reports
