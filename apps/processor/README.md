# EnterpriseX Processor - Business Reporting

FastAPI-based business reporting service for EnterpriseX ERP.

## Overview

The reporting module provides consolidated analytics across all business domains:
- Finance (revenue, expenses, profit margins)
- Inventory (stock valuation, movement tracking)
- Procurement (purchase orders, approval metrics)
- Sales (orders, revenue, growth analysis)

## API Endpoints

All endpoints are under `/reporting/v1/`:

### Financial Metrics
- `GET /reporting/financial-metrics` - Revenue, expenses, net profit, gross margin
- Query param: `period` (day/month/year, default: month)

### Inventory Metrics
- `GET /reporting/inventory-metrics` - Item count, valuation, stock status

### Procurement Metrics
- `GET /reporting/procurement-metrics` - PO counts, values, pending approvals

### Sales Metrics
- `GET /reporting/sales-metrics` - Orders, revenue, AOV, status breakdown
- Query param: `period` (day/month/year, default: month)

### Consolidated Report
- `POST /reporting/consolidated` - Full report combining all metrics
- Query param: `period` (day/month/year, default: month)

### Performance Benchmark
- `POST /reporting/benchmark` - Run performance benchmark on any report type
- Body: `{ "report_type": "<type>", "iterations": N }`

### Health Check
- `GET /reporting/health` - Internal service health check

## Setup

```bash
# Install dependencies
cd apps/processor
pip install -r requirements.txt

# Start the service
uvicorn src.main:app --reload

# Test
python -m pytest tests/reporting_test.py
```

## Error Handling

All endpoints validate inputs and return safe error messages:
- Invalid period: 400 with detail "Invalid period"
- Invalid report type: 422 validation error
- Database errors: 500 with generic "Failed to generate..." message
- No stack traces or sensitive data exposed to end users

## Design Decisions

- **Pydantic models** for all request/response validation ensures data integrity
- **Parameterized SQL queries** prevent SQL injection attacks
- **Aggregated queries** minimize database round-trips for consolidated reports
- **Optional period filtering** provides flexibility without over-engineering
- **Benchmark endpoint** enables performance monitoring and optimization
- **Internal health check** (`include_in_schema=False`) for operational monitoring without bloating API spec