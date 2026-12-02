"""Financial export service.

Exports financial data (journal entries, trial balance, etc.) to CSV
format with deterministic ordering and safe error handling.
"""

import csv
import io
from typing import Any, Dict, List, Optional
from datetime import date, datetime


def _format_value(value: Any) -> str:
    if value is None:
        return ""
    if isinstance(value, (date, datetime)):
        return value.isoformat()
    return str(value)


def export_journal_entries_csv(entries: List[Dict[str, Any]]) -> str:
    """Export journal entries to CSV.

    Columns: entry_number, entry_date, description, status, total_debit, total_credit
    Rows are sorted deterministically by entry_number.
    """
    output = io.StringIO()
    writer = csv.writer(output)

    writer.writerow(
        [
            "entry_number",
            "entry_date",
            "description",
            "status",
            "total_debit",
            "total_credit",
        ]
    )

    sorted_entries = sorted(entries, key=lambda e: str(e.get("entry_number", "")))
    for entry in sorted_entries:
        writer.writerow(
            [
                _format_value(entry.get("entry_number")),
                _format_value(entry.get("entry_date")),
                _format_value(entry.get("description")),
                _format_value(entry.get("status")),
                _format_value(entry.get("total_debit")),
                _format_value(entry.get("total_credit")),
            ]
        )

    return output.getvalue()


def export_trial_balance_csv(accounts: List[Dict[str, Any]]) -> str:
    """Export trial balance to CSV.

    Columns: account_code, account_name, account_type, debit_balance, credit_balance
    Rows sorted by account_code.
    """
    output = io.StringIO()
    writer = csv.writer(output)

    writer.writerow(
        [
            "account_code",
            "account_name",
            "account_type",
            "debit_balance",
            "credit_balance",
        ]
    )

    sorted_accounts = sorted(accounts, key=lambda a: str(a.get("account_code", "")))
    for acct in sorted_accounts:
        writer.writerow(
            [
                _format_value(acct.get("account_code")),
                _format_value(acct.get("account_name")),
                _format_value(acct.get("account_type")),
                _format_value(acct.get("debit_balance")),
                _format_value(acct.get("credit_balance")),
            ]
        )

    return output.getvalue()


def export_reconciliation_csv(reconciliation_result: Dict[str, Any]) -> str:
    """Export reconciliation results to CSV."""
    output = io.StringIO()
    writer = csv.writer(output)

    writer.writerow(
        [
            "reference",
            "match_type",
            "ledger_amount",
            "statement_amount",
            "difference",
            "within_tolerance",
        ]
    )

    for m in reconciliation_result.get("matched", []):
        writer.writerow(
            [
                _format_value(m.get("reference")),
                _format_value(m.get("match_type")),
                _format_value(m.get("ledger_amount")),
                _format_value(m.get("statement_amount")),
                _format_value(m.get("difference")),
                _format_value(m.get("within_tolerance")),
            ]
        )

    # Summary section
    writer.writerow([])
    writer.writerow(["SUMMARY"])
    writer.writerow(["matched_count", reconciliation_result.get("matched_count")])
    writer.writerow(["unmatched_ledger_count", reconciliation_result.get("unmatched_ledger_count")])
    writer.writerow(["unmatched_statement_count", reconciliation_result.get("unmatched_statement_count")])
    writer.writerow(["total_ledger_amount", reconciliation_result.get("total_ledger_amount")])
    writer.writerow(["total_statement_amount", reconciliation_result.get("total_statement_amount")])
    writer.writerow(["net_difference", reconciliation_result.get("net_difference")])
    writer.writerow(["reconciled", reconciliation_result.get("reconciled")])

    return output.getvalue()
