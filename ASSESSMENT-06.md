# Assessment 06 – FastAPI Business Reporting

## Overview

Consolidated business reporting for the EnterpriseX ERP system. Provides finance, inventory, procurement, and sales analytics with clearly defined metrics, period-based filtering, query efficiency, and performance benchmarking. All database errors are caught and safe messages returned — no stack traces or credentials exposed to clients.

Built on the Python FastAPI processor service (`apps/processor`), extending Assessment 05's finance processing with cross-domain analytics.

## Module Boundaries

| Module | File | Responsibility |
|--------|------|----------------|
| Reporting models & schemas | `src/routers/reporting.py` | Pydantic schemas for financial, inventory, procurement, sales, and consolidated metrics |
| Reporting endpoints | `src/routers/reporting.py` | FastAPI routes: `/reports/financial-metrics`, `/reports/inventory-metrics`, `/reports/procurement-metrics`, `/reports/sales-metrics`, `/reports/consolidated`, `/reports/benchmark` |
| Router registration | `main.py` | Registers reporting router with `/reports` prefix |
| Database connection | `src/routers/reporting.py` | `get_db()` dependency with safe connection error handling (503, no stack traces) |

## Design Decisions

### 1. Period-Based Filtering

All time-sensitive endpoints accept a `PeriodFilter` with `period` (day/month/year), optional `start_date`, and optional `end_date`. Default period is "month". When dates are omitted, sensible defaults are used (e.g., `CURRENT_DATE - INTERVAL '1 month'` for month). Period validation uses Pydantic pattern constraint (`^(day|month|year)$`).

### 2. Safe Database Error Handling

The `get_db()` dependency wraps `psycopg2.connect()` in try/except. Connection failures return HTTP 503 with `"Database connection unavailable"` — no connection strings, credentials, or stack traces exposed. All query execution is wrapped in `_safe_query()` / `_safe_query_all()` helpers that catch exceptions and return safe defaults instead of crashing.

### 3. Query Efficiency

Each metrics endpoint uses targeted SQL queries with `COALESCE(SUM(...), 0)` patterns and `DATE_TRUNC` for period grouping. Queries use parameterized inputs (no string interpolation of user data) to prevent SQL injection. The consolidated report combines all four domain queries in a single request with measured `generation_time_ms`.

### 4. Performance Benchmarking

The `/reports/benchmark` endpoint runs a specified report type multiple times (1–100 iterations) and returns average, min, max, and total execution time in milliseconds. Includes iteration counts and failure counts. Invalid report types return HTTP 400.

### 5. Input Validation

- Period: Pydantic pattern constraint (day/month/year only) → 422 on invalid
- Benchmark iterations: `ge=1, le=100` → 422 on out of range
- Report type: validated in endpoint logic → 400 on unknown type
- All numeric fields: `ge=0` constraints where applicable

## API Endpoints (prefix `/reports`)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/financial-metrics` | Revenue, expenses, net profit, gross margin, COGS |
| GET | `/inventory-metrics` | Item count, quantity, value, low/out-of-stock |
| GET | `/procurement-metrics` | PO counts, pending approvals, PO value, avg processing time |
| GET | `/sales-metrics` | Order count, revenue, AOV, status breakdown, growth |
| POST | `/consolidated` | Combined report across all 4 domains |
| POST | `/benchmark` | Performance benchmark for any report type |
| GET | `/health` | Internal health check (not in OpenAPI schema) |

## Setup Instructions

```bash
# 1. Install Python dependencies
cd apps/processor
pip install -r requirements.txt

# 2. Configure environment
cp .env.example .env  # adjust DATABASE_URL if needed

# 3. Run the processor service
uvicorn main:app --host 0.0.0.0 --port 8000

# 4. Or via Docker
docker compose up processor

# 5. Run tests
pytest tests/test_assessment_06.py -v
```

Service available at `http://localhost:8000`. API docs at `http://localhost:8000/docs`.

## Sample Input / Output

See `ASSESSMENT-06-SAMPLES.md` for complete request/response examples for all endpoints.

## Automated Tests

Test file: `tests/test_assessment_06.py`

### Test Coverage (21 tests)

| Category | Test | Coverage |
|----------|------|----------|
| Financial metrics | Main success path, period filtering, invalid period (422) | ✅ |
| Inventory metrics | Main success path | ✅ |
| Procurement metrics | Main success path | ✅ |
| Sales metrics | Main success path, period filtering | ✅ |
| Consolidated report | Main success path, invalid period (422) | ✅ |
| Benchmark | All 5 report types, iterations boundary, performance | ✅ |
| Benchmark | Invalid report type (400), iterations out of range (422) | ✅ |
| Error handling | DB connection error returns 503, no stack trace | ✅ |
| Route registration | All 6 reporting endpoints registered | ✅ |

**Total: 21 tests, all passing**

### Running Tests

```bash
cd apps/processor
pytest tests/test_assessment_06.py -v
```

### Test Results

```
21 passed
```

### Performance Benchmark

`test_benchmark_performance_under_threshold` runs 10 iterations of the financial-metrics benchmark and asserts completion under 5 seconds.

## Commit History

- `Assessment 06: FastAPI business reporting` — Consolidated finance, inventory, procurement, and sales analytics with metrics, period filtering, performance benchmarking, and 21 automated tests
