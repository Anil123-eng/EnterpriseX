# Assessment 06 Sample Input / Output

## 1. Financial Metrics

**Request:**
```http
GET /reports/financial-metrics?period=month&start_date=2026-01-01&end_date=2026-01-31
```

**Response:**
```json
{
  "total_revenue": 125000.00,
  "total_expenses": 85000.00,
  "net_profit": 40000.00,
  "gross_margin_pct": 32.0,
  "total_cogs": 85000.00
}
```

## 2. Inventory Metrics

**Request:**
```http
GET /reports/inventory-metrics
```

**Response:**
```json
{
  "total_items": 150,
  "total_quantity": 5420,
  "total_value": 87500.00,
  "low_stock_items": 12,
  "out_of_stock_items": 3
}
```

## 3. Procurement Metrics

**Request:**
```http
GET /reports/procurement-metrics
```

**Response:**
```json
{
  "total_purchase_orders": 45,
  "pending_approvals": 8,
  "total_po_value": 120000.00,
  "average_po_processing_time": 3.5
}
```

## 4. Sales Metrics

**Request:**
```http
GET /reports/sales-metrics?period=month
```

**Response:**
```json
{
  "total_sales_orders": 120,
  "total_revenue": 125000.00,
  "average_order_value": 1041.67,
  "orders_by_status": {
    "completed": 95,
    "approved": 25
  },
  "growth_pct": 5.5
}
```

## 5. Consolidated Report

**Request:**
```http
POST /reports/consolidated?period=month
```

**Response:**
```json
{
  "financial": {
    "total_revenue": 125000.00,
    "total_expenses": 85000.00,
    "net_profit": 40000.00,
    "gross_margin_pct": 32.0,
    "total_cogs": 85000.00
  },
  "inventory": {
    "total_items": 150,
    "total_quantity": 5420,
    "total_value": 87500.00,
    "low_stock_items": 12,
    "out_of_stock_items": 3
  },
  "procurement": {
    "total_purchase_orders": 45,
    "pending_approvals": 8,
    "total_po_value": 120000.00,
    "average_po_processing_time": 3.5
  },
  "sales": {
    "total_sales_orders": 120,
    "total_revenue": 125000.00,
    "average_order_value": 1041.67,
    "orders_by_status": {},
    "growth_pct": null
  },
  "generation_time_ms": 45.2
}
```

## 6. Performance Benchmark

**Request:**
```http
POST /reports/benchmark
{
  "report_type": "financial-metrics",
  "iterations": 10
}
```

**Response:**
```json
{
  "average_time_ms": 2.34,
  "min_time_ms": 1.12,
  "max_time_ms": 5.67,
  "iterations": 10,
  "successful_iterations": 10,
  "failed_iterations": 0,
  "report_type": "financial-metrics",
  "total_benchmark_time_ms": 23.4
}
```

## 7. Error Responses

**Invalid period (422):**
```http
GET /reports/financial-metrics?period=quarter
```
```json
{
  "detail": [
    {
      "type": "string_pattern_mismatch",
      "loc": ["query", "period"],
      "msg": "String should match pattern '^(day|month|year)$'",
      "input": "quarter"
    }
  ]
}
```

**Unknown benchmark report type (400):**
```http
POST /reports/benchmark
{
  "report_type": "invalid-report",
  "iterations": 3
}
```
```json
{
  "detail": "Unknown report type: invalid-report"
}
```

**Database unavailable (503):**
```json
{
  "detail": "Database connection unavailable"
}
```
