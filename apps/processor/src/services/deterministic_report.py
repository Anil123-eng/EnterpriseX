"""Deterministic report generation service.

Generates reproducible financial reports with a seed for deterministic
ordering and formatting. Supports profit & loss and balance sheet style
reports.
"""

from typing import Any, Dict, List, Optional
from decimal import Decimal, ROUND_HALF_UP


def _q(value: Any) -> Decimal:
    if isinstance(value, Decimal):
        return value
    return Decimal(str(value)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def generate_profit_loss_report(
    revenue_accounts: List[Dict[str, Any]],
    expense_accounts: List[Dict[str, Any]],
    period: str,
    seed: Optional[int] = None,
) -> Dict[str, Any]:
    """Generate a deterministic profit & loss report.

    Accounts are sorted deterministically (by account_code). An optional
    seed produces a stable ordering hash for tie-breaking.
    """
    total_revenue = Decimal("0")
    total_expense = Decimal("0")

    revenue_lines = []
    for acct in revenue_accounts:
        amt = _q(acct.get("balance", 0))
        total_revenue += amt
        revenue_lines.append(
            {
                "account_code": acct.get("account_code", ""),
                "account_name": acct.get("account_name", ""),
                "amount": str(amt),
            }
        )

    expense_lines = []
    for acct in expense_accounts:
        amt = _q(acct.get("balance", 0))
        total_expense += amt
        expense_lines.append(
            {
                "account_code": acct.get("account_code", ""),
                "account_name": acct.get("account_name", ""),
                "amount": str(amt),
            }
        )

    net_profit = total_revenue - total_expense

    # Deterministic sort: by account_code, with optional seed-based tiebreak
    revenue_lines.sort(key=lambda l: (str(l["account_code"]), str(seed or 0)))
    expense_lines.sort(key=lambda l: (str(l["account_code"]), str(seed or 0)))

    return {
        "report_type": "profit_loss",
        "period": period,
        "seed": seed,
        "revenue_accounts": revenue_lines,
        "total_revenue": str(total_revenue),
        "expense_accounts": expense_lines,
        "total_expense": str(total_expense),
        "net_profit": str(net_profit),
        "generated_at": None,  # kept None for determinism; caller can stamp
    }


def generate_balance_sheet_report(
    asset_accounts: List[Dict[str, Any]],
    liability_accounts: List[Dict[str, Any]],
    equity_accounts: List[Dict[str, Any]],
    as_of_date: str,
    seed: Optional[int] = None,
) -> Dict[str, Any]:
    """Generate a deterministic balance sheet report."""

    def _lines(accounts):
        total = Decimal("0")
        lines = []
        for acct in accounts:
            amt = _q(acct.get("balance", 0))
            total += amt
            lines.append(
                {
                    "account_code": acct.get("account_code", ""),
                    "account_name": acct.get("account_name", ""),
                    "amount": str(amt),
                }
            )
        lines.sort(key=lambda l: (str(l["account_code"]), str(seed or 0)))
        return lines, str(total)

    assets, total_assets = _lines(asset_accounts)
    liabilities, total_liabilities = _lines(liability_accounts)
    equity, total_equity = _lines(equity_accounts)

    total_liab_eq = Decimal(str(total_liabilities)) + Decimal(str(total_equity))
    out_of_balance = Decimal(str(total_assets)) - total_liab_eq

    return {
        "report_type": "balance_sheet",
        "as_of_date": as_of_date,
        "seed": seed,
        "assets": assets,
        "total_assets": str(total_assets),
        "liabilities": liabilities,
        "total_liabilities": str(total_liabilities),
        "equity": equity,
        "total_equity": str(total_equity),
        "total_liabilities_and_equity": str(total_liab_eq),
        "out_of_balance": str(out_of_balance),
        "balanced": abs(out_of_balance) < Decimal("0.01"),
    }
