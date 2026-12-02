# Assessment 05 Sample Input / Output

## 1. Journal Validation

**Request** (balanced entry):
```json
POST /finance/journal/validate
{
  "description": "Office supplies purchase",
  "lines": [
    {"account_id": "5000", "debit_amount": 500.00, "credit_amount": 0.00},
    {"account_id": "1000", "debit_amount": 0.00, "credit_amount": 500.00}
  ]
}
```

**Response:**
```json
{
  "valid": true,
  "errors": [],
  "total_debit": "500.00",
  "total_credit": "500.00"
}
```

**Request** (unbalanced entry):
```json
{
  "description": "Bad entry",
  "lines": [
    {"account_id": "5000", "debit_amount": 1000.00, "credit_amount": 0.00},
    {"account_id": "1000", "debit_amount": 0.00, "credit_amount": 500.00}
  ]
}
```

**Response:**
```json
{
  "valid": false,
  "errors": ["Entry is unbalanced: total debits 1000.00 != total credits 500.00"],
  "total_debit": "1000.00",
  "total_credit": "500.00"
}
```

## 2. Tax Calculation

**Request** (tax-exclusive, 10% standard):
```json
POST /finance/tax/calculate
{"amount": 100.00, "tax_category": "standard", "tax_inclusive": false}
```

**Response:**
```json
{
  "base_amount": "100.00",
  "tax_amount": "10.00",
  "total_amount": "110.00",
  "tax_rate": "0.1",
  "tax_category": "standard",
  "region": null,
  "tax_inclusive": false
}
```

**Request** (tax-inclusive):
```json
{"amount": 110.00, "tax_category": "standard", "tax_inclusive": true}
```

**Response:**
```json
{
  "base_amount": "100.00",
  "tax_amount": "10.00",
  "total_amount": "110.00",
  "tax_rate": "0.1",
  ...
}
```

## 3. Reconciliation

**Request:**
```json
POST /finance/reconcile
{
  "ledger_entries": [
    {"reference": "REF-001", "amount": 100.00, "date": "2026-01-01"},
    {"reference": "REF-002", "amount": 200.00, "date": "2026-01-02"}
  ],
  "statement_entries": [
    {"reference": "REF-001", "amount": 100.00, "date": "2026-01-01"}
  ]
}
```

**Response:**
```json
{
  "matched_count": 1,
  "matched": [...],
  "unmatched_ledger_count": 1,
  "unmatched_statement_count": 0,
  "reconciled": false,
  "net_difference": "200.00"
}
```

## 4. Profit & Loss Report (deterministic)

**Request:**
```json
POST /finance/report/profit-loss
{
  "revenue_accounts": [{"account_code": "4000", "account_name": "Sales", "balance": 10000.00}],
  "expense_accounts": [{"account_code": "5000", "account_name": "COGS", "balance": 4000.00}],
  "period": "2026-Q1",
  "seed": 42
}
```

**Response:**
```json
{
  "report_type": "profit_loss",
  "period": "2026-Q1",
  "seed": 42,
  "total_revenue": "10000.00",
  "total_expense": "4000.00",
  "net_profit": "6000.00",
  "balanced": true
}
```

## 5. CSV Export (Journal Entries)

**Request:**
```json
POST /finance/export/journal-entries
{"entries": [{"entry_number": "JE-001", "entry_date": "2026-01-15", "description": "Supplies", "status": "posted", "total_debit": 500.00, "total_credit": 500.00}]}
```

**Response:** `text/csv` file `journal_entries.csv`:
```
entry_number,entry_date,description,status,total_debit,total_credit
JE-001,2026-01-15,Supplies,posted,500.00,500.00
```
