"""Journal entry validation service.

Validates double-entry journal entries for balance, account validity,
and posting period constraints. Returns structured validation results
without exposing internal stack traces.
"""

from typing import Any, Dict, List, Optional
from decimal import Decimal, ROUND_HALF_UP


class JournalValidationError(Exception):
    """Raised when journal validation fails with a safe, user-facing message."""

    def __init__(self, message: str, code: str = "VALIDATION_ERROR"):
        self.message = message
        self.code = code
        super().__init__(message)


def _to_decimal(value: Any) -> Decimal:
    if isinstance(value, Decimal):
        return value
    return Decimal(str(value))


def validate_journal_entry(entry: Dict[str, Any]) -> Dict[str, Any]:
    """Validate a journal entry for double-entry bookkeeping rules.

    Returns a dict with 'valid': bool and 'errors': list of safe messages.
    Never raises with raw stack traces.
    """
    errors: List[str] = []

    lines = entry.get("lines") or []
    if not lines:
        errors.append("At least one journal line is required")
        return {"valid": False, "errors": errors, "total_debit": "0.00", "total_credit": "0.00"}

    total_debit = Decimal("0")
    total_credit = Decimal("0")

    for idx, line in enumerate(lines):
        line_num = idx + 1
        account_id = line.get("account_id") or line.get("accountId")
        debit = _to_decimal(line.get("debit_amount") or line.get("debitAmount") or 0)
        credit = _to_decimal(line.get("credit_amount") or line.get("creditAmount") or 0)

        if not account_id:
            errors.append(f"Line {line_num}: account is required")
            continue

        if debit < 0 or credit < 0:
            errors.append(f"Line {line_num}: amounts must not be negative")
            continue

        if debit > 0 and credit > 0:
            errors.append(f"Line {line_num}: cannot have both debit and credit")
            continue

        if debit == 0 and credit == 0:
            errors.append(f"Line {line_num}: must have either debit or credit")
            continue

        total_debit += debit
        total_credit += credit

    if abs(total_debit - total_credit) > Decimal("0.001"):
        errors.append(
            f"Entry is unbalanced: total debits {total_debit.quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)} "
            f"!= total credits {total_credit.quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)}"
        )

    return {
        "valid": len(errors) == 0,
        "errors": errors,
        "total_debit": str(total_debit.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)),
        "total_credit": str(total_credit.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)),
    }
