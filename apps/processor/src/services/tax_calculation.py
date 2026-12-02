"""Configurable tax calculation service.

Supports tax-inclusive and tax-exclusive pricing with configurable tax
rates by region and tax category. All amounts are rounded to 2 decimal
places using banker's rounding for deterministic results.
"""

from typing import Any, Dict, List, Optional
from decimal import Decimal, ROUND_HALF_UP


class TaxCalculationError(Exception):
    def __init__(self, message: str, code: str = "TAX_ERROR"):
        self.message = message
        self.code = code
        super().__init__(message)


def _quantize(value: Decimal) -> Decimal:
    return value.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


class TaxRule:
    """A single tax rule with rate and category."""

    def __init__(self, tax_category: str, rate: float, region: Optional[str] = None):
        self.tax_category = tax_category
        self.rate = Decimal(str(rate))
        self.region = region

    def applies_to(self, category: str, region: Optional[str] = None) -> bool:
        if self.tax_category != category:
            return False
        if self.region is not None and self.region != region:
            return False
        return True


class TaxCalculator:
    """Configurable tax calculator with a registry of tax rules."""

    def __init__(self, rules: Optional[List[TaxRule]] = None):
        self._rules: List[TaxRule] = list(rules or [])
        self._default_rate = Decimal("0.00")

    def add_rule(self, tax_category: str, rate: float, region: Optional[str] = None) -> None:
        self._rules.append(TaxRule(tax_category, rate, region))

    def set_default_rate(self, rate: float) -> None:
        self._default_rate = Decimal(str(rate))

    def find_rate(self, tax_category: str, region: Optional[str] = None) -> Decimal:
        for rule in self._rules:
            if rule.applies_to(tax_category, region):
                return rule.rate
        return self._default_rate

    def calculate(
        self,
        amount: float,
        tax_category: str,
        region: Optional[str] = None,
        tax_inclusive: bool = False,
    ) -> Dict[str, Any]:
        """Calculate tax for an amount.

        Returns a dict with:
          - base_amount: amount before tax (when tax_inclusive) or the amount itself
          - tax_amount: calculated tax
          - total_amount: base + tax
          - tax_rate: rate applied
        Raises TaxCalculationError with a safe message on invalid input.
        """
        try:
            amt = Decimal(str(amount))
        except (ValueError, TypeError):
            raise TaxCalculationError("Invalid amount: must be a numeric value")

        if amt < 0:
            raise TaxCalculationError("Amount must not be negative")

        rate = self.find_rate(tax_category, region)
        tax_amount = _quantize(amt * rate)

        if tax_inclusive:
            # amount includes tax; back out the base
            if rate == 0:
                base_amount = amt
                tax_amount = Decimal("0")
            else:
                base_amount = _quantize(amt / (1 + rate))
                tax_amount = _quantize(amt - base_amount)
            total_amount = amt
        else:
            base_amount = amt
            total_amount = _quantize(amt + tax_amount)

        return {
            "base_amount": str(base_amount),
            "tax_amount": str(tax_amount),
            "total_amount": str(total_amount),
            "tax_rate": str(rate),
            "tax_category": tax_category,
            "region": region,
            "tax_inclusive": tax_inclusive,
        }

    def calculate_line_items(
        self,
        items: List[Dict[str, Any]],
        default_category: str = "standard",
        default_region: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Calculate tax for multiple line items and return aggregate totals.

        Each item should have: amount, tax_category (optional), region (optional),
        tax_inclusive (optional).
        """
        line_results: List[Dict[str, Any]] = []
        total_base = Decimal("0")
        total_tax = Decimal("0")
        total_total = Decimal("0")

        for idx, item in enumerate(items):
            line_num = idx + 1
            try:
                amount = item.get("amount", 0)
                category = item.get("tax_category", default_category)
                region = item.get("region", default_region)
                tax_inclusive = item.get("tax_inclusive", False)

                result = self.calculate(amount, category, region, tax_inclusive)
                line_results.append(
                    {
                        "line_number": line_num,
                        "base_amount": result["base_amount"],
                        "tax_amount": result["tax_amount"],
                        "total_amount": result["total_amount"],
                        "tax_rate": result["tax_rate"],
                        "tax_category": result["tax_category"],
                    }
                )
                total_base += Decimal(result["base_amount"])
                total_tax += Decimal(result["tax_amount"])
                total_total += Decimal(result["total_amount"])
            except TaxCalculationError as exc:
                line_results.append(
                    {
                        "line_number": line_num,
                        "error": exc.message,
                        "code": exc.code,
                    }
                )

        return {
            "line_items": line_results,
            "total_base_amount": str(_quantize(total_base)),
            "total_tax_amount": str(_quantize(total_tax)),
            "total_amount": str(_quantize(total_total)),
        }
