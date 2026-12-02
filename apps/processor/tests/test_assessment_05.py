"""Assessment 05 tests - Python finance processing.

Covers: journal validation, tax calculation, reconciliation,
financial exports, deterministic reports.
"""

import time
from fastapi.testclient import TestClient
from main import app

client = TestClient(app)

# ---------------------------------------------------------------
# Journal validation
# ---------------------------------------------------------------

def test_journal_validation_balanced_entry_success():
    """Main success path: balanced journal entry validates OK."""
    payload = {
        "description": "Office supplies purchase",
        "lines": [
            {"account_id": "5000", "debit_amount": 500.00, "credit_amount": 0.00},
            {"account_id": "1000", "debit_amount": 0.00, "credit_amount": 500.00},
        ],
    }
    resp = client.post("/finance/journal/validate", json=payload)
    assert resp.status_code == 200
    data = resp.json()
    assert data["valid"] is True
    assert data["errors"] == []
    assert data["total_debit"] == "500.00"
    assert data["total_credit"] == "500.00"


def test_journal_validation_unbalanced_entry_invalid():
    """Invalid input: unbalanced entry returns errors."""
    payload = {
        "description": "Unbalanced entry",
        "lines": [
            {"account_id": "5000", "debit_amount": 1000.00, "credit_amount": 0.00},
            {"account_id": "1000", "debit_amount": 0.00, "credit_amount": 500.00},
        ],
    }
    resp = client.post("/finance/journal/validate", json=payload)
    assert resp.status_code == 200
    data = resp.json()
    assert data["valid"] is False
    assert any("unbalanced" in e.lower() for e in data["errors"])


def test_journal_validation_empty_lines_boundary():
    """Boundary case: empty lines array returns error."""
    payload = {"description": "Empty", "lines": []}
    resp = client.post("/finance/journal/validate", json=payload)
    assert resp.status_code == 200
    data = resp.json()
    assert data["valid"] is False
    assert any("required" in e.lower() for e in data["errors"])


def test_journal_validation_both_debit_and_credit_invalid():
    """Invalid input: line with both debit and credit."""
    payload = {
        "description": "Both sides",
        "lines": [
            {"account_id": "5000", "debit_amount": 100.00, "credit_amount": 100.00},
            {"account_id": "1000", "debit_amount": 0.00, "credit_amount": 100.00},
        ],
    }
    resp = client.post("/finance/journal/validate", json=payload)
    assert resp.status_code == 200
    data = resp.json()
    assert data["valid"] is False


# ---------------------------------------------------------------
# Tax calculation
# ---------------------------------------------------------------

def test_tax_calculation_standard_rate_success():
    """Main success path: standard 10% tax calculation."""
    payload = {"amount": 100.00, "tax_category": "standard", "tax_inclusive": False}
    resp = client.post("/finance/tax/calculate", json=payload)
    assert resp.status_code == 200
    data = resp.json()
    assert data["tax_amount"] == "10.00"
    assert data["total_amount"] == "110.00"
    assert data["tax_rate"] == "0.1"


def test_tax_calculation_tax_inclusive_success():
    """Main success path: tax-inclusive calculation backs out base."""
    payload = {"amount": 110.00, "tax_category": "standard", "tax_inclusive": True}
    resp = client.post("/finance/tax/calculate", json=payload)
    assert resp.status_code == 200
    data = resp.json()
    assert float(data["base_amount"]) + float(data["tax_amount"]) == 110.00


def test_tax_calculation_zero_rate_boundary():
    """Boundary case: zero-rated tax."""
    payload = {"amount": 100.00, "tax_category": "zero", "tax_inclusive": False}
    resp = client.post("/finance/tax/calculate", json=payload)
    assert resp.status_code == 200
    data = resp.json()
    assert data["tax_amount"] == "0.00"
    assert data["total_amount"] == "100.00"


def test_tax_calculation_negative_amount_invalid():
    """Invalid input: negative amount rejected by Pydantic validation."""
    payload = {"amount": -50.00, "tax_category": "standard"}
    resp = client.post("/finance/tax/calculate", json=payload)
    assert resp.status_code == 422  # Pydantic ge=0 constraint


def test_tax_calculation_batch_success():
    """Main success path: batch tax calculation with aggregate totals."""
    payload = {
        "items": [
            {"amount": 100.00, "tax_category": "standard"},
            {"amount": 200.00, "tax_category": "reduced"},
        ],
        "default_category": "standard",
    }
    resp = client.post("/finance/tax/calculate-batch", json=payload)
    assert resp.status_code == 200
    data = resp.json()
    assert "total_tax_amount" in data
    assert "total_amount" in data
    assert len(data["line_items"]) == 2


# ---------------------------------------------------------------
# Reconciliation
# ---------------------------------------------------------------

def test_reconciliation_matched_success():
    """Main success path: exact reference match."""
    payload = {
        "ledger_entries": [
            {"reference": "REF-001", "amount": 100.00, "date": "2026-01-01"},
            {"reference": "REF-002", "amount": 200.00, "date": "2026-01-02"},
        ],
        "statement_entries": [
            {"reference": "REF-001", "amount": 100.00, "date": "2026-01-01"},
        ],
    }
    resp = client.post("/finance/reconcile", json=payload)
    assert resp.status_code == 200
    data = resp.json()
    assert data["matched_count"] == 1
    assert data["unmatched_ledger_count"] == 1
    assert data["unmatched_statement_count"] == 0


def test_reconciliation_amount_tolerance_match():
    """Main success path: match by amount within tolerance."""
    payload = {
        "ledger_entries": [
            {"reference": "REF-001", "amount": 100.005, "date": "2026-01-01"},
        ],
        "statement_entries": [
            {"reference": "REF-002", "amount": 100.00, "date": "2026-01-01"},
        ],
    }
    resp = client.post("/finance/reconcile", json=payload)
    assert resp.status_code == 200
    data = resp.json()
    assert data["matched_count"] == 1
    assert data["matched"][0]["match_type"] == "amount"


def test_reconciliation_discrepancy_failure_path():
    """Failure path: completely unmatched entries produce discrepancy."""
    payload = {
        "ledger_entries": [{"reference": "REF-001", "amount": 100.00}],
        "statement_entries": [{"reference": "REF-002", "amount": 500.00}],
    }
    resp = client.post("/finance/reconcile", json=payload)
    assert resp.status_code == 200
    data = resp.json()
    assert data["matched_count"] == 0
    assert data["reconciled"] is False
    assert float(data["net_difference"]) != 0


# ---------------------------------------------------------------
# Financial exports
# ---------------------------------------------------------------

def test_export_journal_entries_csv_success():
    """Main success path: CSV export of journal entries."""
    payload = {
        "entries": [
            {
                "entry_number": "JE-001",
                "entry_date": "2026-01-15",
                "description": "Office supplies",
                "status": "posted",
                "total_debit": 500.00,
                "total_credit": 500.00,
            }
        ]
    }
    resp = client.post("/finance/export/journal-entries", json=payload)
    assert resp.status_code == 200
    assert "text/csv" in resp.headers["content-type"]
    content = resp.text
    assert "JE-001" in content
    assert "Office supplies" in content


def test_export_trial_balance_csv_success():
    """Main success path: CSV export of trial balance."""
    payload = {
        "accounts": [
            {
                "account_code": "1000",
                "account_name": "Cash",
                "account_type": "asset",
                "debit_balance": 5000.00,
                "credit_balance": 0.00,
            }
        ]
    }
    resp = client.post("/finance/export/trial-balance", json=payload)
    assert resp.status_code == 200
    content = resp.text
    assert "1000" in content
    assert "Cash" in content


# ---------------------------------------------------------------
# Deterministic reports
# ---------------------------------------------------------------

def test_profit_loss_report_success():
    """Main success path: P&L report with net profit."""
    payload = {
        "revenue_accounts": [
            {"account_code": "4000", "account_name": "Sales Revenue", "balance": 10000.00}
        ],
        "expense_accounts": [
            {"account_code": "5000", "account_name": "COGS", "balance": 4000.00},
            {"account_code": "6000", "account_name": "OpEx", "balance": 2000.00},
        ],
        "period": "2026-Q1",
    }
    resp = client.post("/finance/report/profit-loss", json=payload)
    assert resp.status_code == 200
    data = resp.json()
    assert data["report_type"] == "profit_loss"
    assert float(data["total_revenue"]) == 10000.00
    assert float(data["total_expense"]) == 6000.00
    assert float(data["net_profit"]) == 4000.00


def test_balance_sheet_report_success():
    """Main success path: balance sheet balances."""
    payload = {
        "asset_accounts": [
            {"account_code": "1000", "account_name": "Cash", "balance": 10000.00}
        ],
        "liability_accounts": [
            {"account_code": "2000", "account_name": "AP", "balance": 4000.00}
        ],
        "equity_accounts": [
            {"account_code": "3000", "account_name": "Retained Earnings", "balance": 6000.00}
        ],
        "as_of_date": "2026-12-31",
    }
    resp = client.post("/finance/report/balance-sheet", json=payload)
    assert resp.status_code == 200
    data = resp.json()
    assert data["report_type"] == "balance_sheet"
    assert data["balanced"] is True


def test_deterministic_report_seed_stability():
    """Determinism: same seed produces identical output."""
    payload = {
        "revenue_accounts": [
            {"account_code": "4000", "account_name": "Sales", "balance": 1000.00}
        ],
        "expense_accounts": [
            {"account_code": "5000", "account_name": "Cost", "balance": 300.00}
        ],
        "period": "2026-Q1",
        "seed": 42,
    }
    r1 = client.post("/finance/report/profit-loss", json=payload)
    r2 = client.post("/finance/report/profit-loss", json=payload)
    assert r1.json() == r2.json()


# ---------------------------------------------------------------
# Performance benchmark
# ---------------------------------------------------------------

def test_journal_validation_performance_benchmark():
    """Benchmark: validate 1000 entries completes quickly."""
    payload = {
        "description": "Bench entry",
        "lines": [
            {"account_id": "5000", "debit_amount": 100.00, "credit_amount": 0.00},
            {"account_id": "1000", "debit_amount": 0.00, "credit_amount": 100.00},
        ],
    }
    start = time.perf_counter()
    for _ in range(1000):
        client.post("/finance/journal/validate", json=payload)
    elapsed = time.perf_counter() - start
    # Should complete 1000 validations well under 10 seconds
    assert elapsed < 10.0, f"Too slow: {elapsed:.2f}s for 1000 validations"
