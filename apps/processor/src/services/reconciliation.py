"""Reconciliation service.

Matches external statement transactions (e.g., bank statements) against
internal ledger entries. Produces matched, unmatched, and discrepancy
results deterministically.
"""

from typing import Any, Dict, List, Optional
from decimal import Decimal


def _to_decimal(value: Any) -> Decimal:
    if isinstance(value, Decimal):
        return value
    return Decimal(str(value))


def reconcile(
    ledger_entries: List[Dict[str, Any]],
    statement_entries: List[Dict[str, Any]],
    amount_field: str = "amount",
    reference_field: str = "reference",
    date_field: str = "date",
    tolerance: float = 0.01,
) -> Dict[str, Any]:
    """Reconcile two sets of transactions.

    Matches entries by reference first, then by amount within tolerance.
    Returns matched pairs, unmatched ledger entries, unmatched statement
    entries, and discrepancies. All matching is deterministic.
    """
    tol = Decimal(str(tolerance))

    # Index ledger entries by reference
    ledger_by_ref: Dict[str, Dict[str, Any]] = {}
    ledger_unmatched_indices: List[int] = []
    for i, entry in enumerate(ledger_entries):
        ref = entry.get(reference_field)
        if ref and ref not in ledger_by_ref:
            ledger_by_ref[ref] = entry
        else:
            ledger_unmatched_indices.append(i)

    statement_by_ref: Dict[str, Dict[str, Any]] = {}
    statement_unmatched_indices: List[int] = []
    for i, entry in enumerate(statement_entries):
        ref = entry.get(reference_field)
        if ref and ref not in statement_by_ref:
            statement_by_ref[ref] = entry
        else:
            statement_unmatched_indices.append(i)

    matched: List[Dict[str, Any]] = []
    matched_ledger: set = set()
    matched_statement: set = set()

    # Pass 1: match by exact reference
    for ref in list(ledger_by_ref.keys()):
        if ref in statement_by_ref:
            led_entry = ledger_by_ref[ref]
            stmt_entry = statement_by_ref[ref]
            led_amt = _to_decimal(led_entry.get(amount_field, 0))
            stmt_amt = _to_decimal(stmt_entry.get(amount_field, 0))
            diff = abs(led_amt - stmt_amt)

            matched.append(
                {
                    "reference": ref,
                    "ledger_entry": led_entry,
                    "statement_entry": stmt_entry,
                    "ledger_amount": str(led_amt),
                    "statement_amount": str(stmt_amt),
                    "difference": str(diff),
                    "match_type": "reference",
                    "within_tolerance": diff <= tol,
                }
            )
            matched_ledger.add(id(led_entry))
            matched_statement.add(id(stmt_entry))

    # Pass 2: match unmatched by amount within tolerance (deterministic order)
    ledger_pool = [
        e for i, e in enumerate(ledger_entries) if id(e) not in matched_ledger
    ]
    statement_pool = [
        e for i, e in enumerate(statement_entries) if id(e) not in matched_statement
    ]

    # Sort pools deterministically by amount then reference
    ledger_pool.sort(key=lambda e: (str(_to_decimal(e.get(amount_field, 0))), str(e.get(reference_field, ""))))
    statement_pool.sort(key=lambda e: (str(_to_decimal(e.get(amount_field, 0))), str(e.get(reference_field, ""))))

    used_statement: set = set()
    for led in ledger_pool:
        led_amt = _to_decimal(led.get(amount_field, 0))
        best_idx: Optional[int] = None
        best_diff: Optional[Decimal] = None
        for j, stmt in enumerate(statement_pool):
            if j in used_statement:
                continue
            stmt_amt = _to_decimal(stmt.get(amount_field, 0))
            diff = abs(led_amt - stmt_amt)
            if diff <= tol and (best_diff is None or diff < best_diff):
                best_diff = diff
                best_idx = j

        if best_idx is not None:
            stmt = statement_pool[best_idx]
            used_statement.add(best_idx)
            matched.append(
                {
                    "reference": led.get(reference_field) or stmt.get(reference_field),
                    "ledger_entry": led,
                    "statement_entry": stmt,
                    "ledger_amount": str(led_amt),
                    "statement_amount": str(_to_decimal(stmt.get(amount_field, 0))),
                    "difference": str(best_diff),
                    "match_type": "amount",
                    "within_tolerance": best_diff <= tol,
                }
            )
            matched_ledger.add(id(led))

    # Build unmatched lists
    unmatched_ledger = [
        e for i, e in enumerate(ledger_entries) if id(e) not in matched_ledger
    ]
    unmatched_statement = [
        e for i, e in enumerate(statement_entries) if id(e) not in matched_statement
    ]

    total_ledger = sum((_to_decimal(e.get(amount_field, 0)) for e in ledger_entries), Decimal("0"))
    total_statement = sum((_to_decimal(e.get(amount_field, 0)) for e in statement_entries), Decimal("0"))

    return {
        "matched_count": len(matched),
        "matched": matched,
        "unmatched_ledger_count": len(unmatched_ledger),
        "unmatched_ledger": unmatched_ledger,
        "unmatched_statement_count": len(unmatched_statement),
        "unmatched_statement": unmatched_statement,
        "total_ledger_amount": str(total_ledger),
        "total_statement_amount": str(total_statement),
        "net_difference": str(total_ledger - total_statement),
        "reconciled": len(unmatched_ledger) == 0 and len(unmatched_statement) == 0,
    }
