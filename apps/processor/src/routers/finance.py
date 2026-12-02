"""Finance processing API routes.

Exposes journal validation, tax calculation, reconciliation, financial
exports, and deterministic report generation from the Python processor
service.
"""

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field
from typing import Any, Dict, List, Optional
import io

from src.services.journal_validation import validate_journal_entry
from src.services.tax_calculation import TaxCalculator, TaxRule, TaxCalculationError
from src.services.reconciliation import reconcile
from src.services.financial_export import (
    export_journal_entries_csv,
    export_trial_balance_csv,
    export_reconciliation_csv,
)
from src.services.deterministic_report import (
    generate_profit_loss_report,
    generate_balance_sheet_report,
)

router = APIRouter()

# Default tax calculator with common tax rules
tax_calculator = TaxCalculator()
tax_calculator.add_rule("standard", 0.10)       # 10% standard
tax_calculator.add_rule("reduced", 0.05)        # 5% reduced
tax_calculator.add_rule("zero", 0.00)           # 0% zero-rated
tax_calculator.add_rule("exempt", 0.00)         # exempt
tax_calculator.set_default_rate(0.10)


# ---------------------------------------------------------------
# Journal validation
# ---------------------------------------------------------------

class JournalLine(BaseModel):
    account_id: str
    debit_amount: float = Field(default=0, ge=0)
    credit_amount: float = Field(default=0, ge=0)
    description: Optional[str] = None


class JournalEntryRequest(BaseModel):
    entry_number: Optional[str] = None
    entry_date: Optional[str] = None
    description: str
    lines: List[JournalLine]


@router.post("/journal/validate")
def validate_journal(entry: JournalEntryRequest) -> Dict[str, Any]:
    """Validate a double-entry journal entry.

    Returns validation status, balanced totals, and safe error messages.
    """
    entry_dict = {
        "lines": [
            {
                "account_id": l.account_id,
                "debit_amount": l.debit_amount,
                "credit_amount": l.credit_amount,
                "description": l.description,
            }
            for l in entry.lines
        ]
    }
    try:
        result = validate_journal_entry(entry_dict)
        return result
    except Exception as exc:  # pragma: no cover - safety net
        raise HTTPException(status_code=400, detail="Journal validation failed")


# ---------------------------------------------------------------
# Tax calculation
# ---------------------------------------------------------------

class TaxCalcRequest(BaseModel):
    amount: float = Field(ge=0)
    tax_category: str = "standard"
    region: Optional[str] = None
    tax_inclusive: bool = False


class TaxLineItem(BaseModel):
    amount: float = Field(ge=0)
    tax_category: Optional[str] = "standard"
    region: Optional[str] = None
    tax_inclusive: Optional[bool] = False


class TaxBatchRequest(BaseModel):
    items: List[TaxLineItem]
    default_category: Optional[str] = "standard"
    default_region: Optional[str] = None


@router.post("/tax/calculate")
def calculate_tax(req: TaxCalcRequest) -> Dict[str, Any]:
    """Calculate tax for a single amount with configurable rules."""
    try:
        return tax_calculator.calculate(
            req.amount, req.tax_category, req.region, req.tax_inclusive
        )
    except TaxCalculationError as exc:
        raise HTTPException(status_code=400, detail=exc.message)


@router.post("/tax/calculate-batch")
def calculate_tax_batch(req: TaxBatchRequest) -> Dict[str, Any]:
    """Calculate tax for multiple line items with aggregate totals."""
    items = [
        {
            "amount": i.amount,
            "tax_category": i.tax_category or "standard",
            "region": i.region,
            "tax_inclusive": i.tax_inclusive if i.tax_inclusive is not None else False,
        }
        for i in req.items
    ]
    try:
        return tax_calculator.calculate_line_items(
            items, req.default_category or "standard", req.default_region
        )
    except TaxCalculationError as exc:
        raise HTTPException(status_code=400, detail=exc.message)


@router.post("/tax/rules")
def add_tax_rule(
    tax_category: str = Query(..., description="Tax category"),
    rate: float = Query(..., ge=0, description="Tax rate"),
    region: Optional[str] = Query(None, description="Region"),
) -> Dict[str, Any]:
    """Add or override a tax rule."""
    tax_calculator.add_rule(tax_category, rate, region)
    return {
        "tax_category": tax_category,
        "rate": rate,
        "region": region,
        "message": "Tax rule added",
    }


# ---------------------------------------------------------------
# Reconciliation
# ---------------------------------------------------------------

class ReconcileRequest(BaseModel):
    ledger_entries: List[Dict[str, Any]]
    statement_entries: List[Dict[str, Any]]
    amount_field: Optional[str] = "amount"
    reference_field: Optional[str] = "reference"
    date_field: Optional[str] = "date"
    tolerance: Optional[float] = 0.01


@router.post("/reconcile")
def reconcile_entries(req: ReconcileRequest) -> Dict[str, Any]:
    """Reconcile ledger entries against statement entries."""
    try:
        return reconcile(
            req.ledger_entries,
            req.statement_entries,
            req.amount_field,
            req.reference_field,
            req.date_field,
            req.tolerance,
        )
    except Exception as exc:  # pragma: no cover - safety net
        raise HTTPException(status_code=400, detail="Reconciliation failed")


# ---------------------------------------------------------------
# Financial exports
# ---------------------------------------------------------------

from fastapi.responses import StreamingResponse


class ExportJournalEntriesRequest(BaseModel):
    entries: List[Dict[str, Any]]


@router.post("/export/journal-entries")
def export_journal_entries(req: ExportJournalEntriesRequest):
    """Export journal entries to CSV."""
    csv_content = export_journal_entries_csv(req.entries)
    return StreamingResponse(
        io.StringIO(csv_content),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="journal_entries.csv"'},
    )


class ExportTrialBalanceRequest(BaseModel):
    accounts: List[Dict[str, Any]]


@router.post("/export/trial-balance")
def export_trial_balance(req: ExportTrialBalanceRequest):
    """Export trial balance to CSV."""
    csv_content = export_trial_balance_csv(req.accounts)
    return StreamingResponse(
        io.StringIO(csv_content),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="trial_balance.csv"'},
    )


class ExportReconciliationRequest(BaseModel):
    reconciliation_result: Dict[str, Any]


@router.post("/export/reconciliation")
def export_reconciliation(req: ExportReconciliationRequest):
    """Export reconciliation results to CSV."""
    csv_content = export_reconciliation_csv(req.reconciliation_result)
    return StreamingResponse(
        io.StringIO(csv_content),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="reconciliation.csv"'},
    )


# ---------------------------------------------------------------
# Deterministic reports
# ---------------------------------------------------------------

class PnLAccount(BaseModel):
    account_code: str
    account_name: str
    balance: float = Field(default=0)


class ProfitLossRequest(BaseModel):
    revenue_accounts: List[PnLAccount]
    expense_accounts: List[PnLAccount]
    period: str
    seed: Optional[int] = None


@router.post("/report/profit-loss")
def profit_loss_report(req: ProfitLossRequest) -> Dict[str, Any]:
    """Generate a deterministic profit & loss report."""
    revenue = [a.model_dump() for a in req.revenue_accounts]
    expense = [a.model_dump() for a in req.expense_accounts]
    return generate_profit_loss_report(revenue, expense, req.period, req.seed)


class BalanceSheetAccount(BaseModel):
    account_code: str
    account_name: str
    balance: float = Field(default=0)


class BalanceSheetRequest(BaseModel):
    asset_accounts: List[BalanceSheetAccount]
    liability_accounts: List[BalanceSheetAccount]
    equity_accounts: List[BalanceSheetAccount]
    as_of_date: str
    seed: Optional[int] = None


@router.post("/report/balance-sheet")
def balance_sheet_report(req: BalanceSheetRequest) -> Dict[str, Any]:
    """Generate a deterministic balance sheet report."""
    assets = [a.model_dump() for a in req.asset_accounts]
    liabilities = [a.model_dump() for a in req.liability_accounts]
    equity = [a.model_dump() for a in req.equity_accounts]
    return generate_balance_sheet_report(assets, liabilities, equity, req.as_of_date, req.seed)
