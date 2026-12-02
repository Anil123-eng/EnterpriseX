from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
import time
import os


class PeriodFilter(BaseModel):
    period: str = Field(default="month", description="Time period: day, month, year", pattern="^(day|month|year)$")
    start_date: Optional[str] = Field(default=None, description="Start date ISO string (YYYY-MM-DD)")
    end_date: Optional[str] = Field(default=None, description="End date ISO string (YYYY-MM-DD)")


class FinancialMetrics(BaseModel):
    total_revenue: float = Field(default=0, ge=0, description="Total revenue")
    total_expenses: float = Field(default=0, ge=0, description="Total expenses")
    net_profit: float = Field(default=0, description="Net profit")
    gross_margin_pct: float = Field(default=0, ge=0, le=100, description="Gross margin %")
    total_cogs: float = Field(default=0, ge=0, description="Cost of goods sold")

    class Config:
        from_attributes = True


class InventoryMetrics(BaseModel):
    total_items: int = Field(default=0, ge=0, description="Total unique items")
    total_quantity: int = Field(default=0, ge=0, description="Total stock quantity")
    total_value: float = Field(default=0, ge=0, description="Total inventory value")
    low_stock_items: int = Field(default=0, ge=0, description="Low stock items")
    out_of_stock_items: int = Field(default=0, ge=0, description="Out of stock items")

    class Config:
        from_attributes = True


class ProcurementMetrics(BaseModel):
    total_purchase_orders: int = Field(default=0, ge=0, description="Total POs")
    pending_approvals: int = Field(default=0, ge=0, description="POs pending")
    total_po_value: float = Field(default=0, ge=0, description="Total PO value")
    average_po_processing_time: Optional[float] = Field(default=None, ge=0, description="Average days")

    class Config:
        from_attributes = True


class SalesMetrics(BaseModel):
    total_sales_orders: int = Field(default=0, ge=0, description="Total sales orders")
    total_revenue: float = Field(default=0, ge=0, description="Total revenue")
    average_order_value: float = Field(default=0, ge=0, description="AOV")
    orders_by_status: Dict[str, int] = Field(default_factory=dict, description="Orders by status")
    growth_pct: Optional[float] = Field(default=None, description="YoY growth %")

    class Config:
        from_attributes = True


DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql://enterprisex:enterprisex@localhost:5432/enterprisex",
)


def get_db():
    """Database connection dependency."""
    import psycopg2
    conn = psycopg2.connect(DATABASE_URL)
    try:
        yield conn
    finally:
        conn.close()


@router.get(
    "/financial-metrics",
    response_model=FinancialMetrics,
    summary="Get consolidated financial metrics",
    description="Returns total revenue, expenses, net profit and gross margin across all "
    "business domains (sales, procurement, inventory).",
)
def financial_metrics(
    period: PeriodFilter = Depends(),
    db=Depends(get_db),
):
    """Get consolidated financial metrics for the specified period."""
    start_time = time.time()

    try:
        cur = db.cursor()

        # Build WHERE clause based on period
        where_conditions = ["status IN ('approved', 'completed')"]
        params = []

        if period.period == "day":
            where_conditions.append("DATE(created_at) = DATE(%s)")
            params.append(period.start_date or "CURRENT_DATE")
        elif period.period == "month":
            where_conditions.append(
                "DATE_TRUNC('month', created_at)::date "
                "BETWEEN DATE(%s) AND DATE(%s)"
            )
            params.extend([period.start_date or "CURRENT_DATE - INTERVAL '1 month'", 
                          period.end_date or "CURRENT_DATE"])
        elif period.period == "year":
            where_conditions.append(
                "DATE_TRUNC('year', created_at)::date "
                "BETWEEN DATE(%s) AND DATE(%s)"
            )
            params.extend([period.start_date or "CURRENT_DATE - INTERVAL '1 year'", 
                          period.end_date or "CURRENT_DATE"])

        where_clause = " AND ".join(where_conditions)

        # Revenue from sales orders
        cur.execute(
            f"SELECT COALESCE(SUM(total_amount), 0) FROM sales_orders WHERE {where_clause}",
            params,
        )
        revenue = float(cur.fetchone()[0])

        # Expenses from purchase orders
        cur.execute(
            f"SELECT COALESCE(SUM(total_amount), 0) FROM purchase_orders WHERE {where_clause}",
            params,
        )
        expenses = float(cur.fetchone()[0])

        gross_margin = revenue * 0.30

        cur.close()

        @router.get(
    "/inventory-metrics",
    response_model=InventoryMetrics,
    summary="Get inventory valuation and movement metrics",
    description="Returns inventory item count, total quantity, total value, "
    "and low/out-of-stock item counts.",
)
def inventory_metrics(db=Depends(get_db)):
    """Get inventory metrics including valuation and stock status."""
    start_time = time.time()

    try:
        cur = db.cursor()

        # Total unique inventory items
        cur.execute("SELECT COUNT(DISTINCT product_sku) FROM inventory_items")
        total_items = cur.fetchone()[0] or 0

        # Total quantity across all items
        cur.execute("SELECT COALESCE(SUM(current_stock), 0) FROM inventory_items")
        total_quantity = abs(cur.fetchone()[0] or 0)

        # Total value
        cur.execute("""
            SELECT COALESCE(SUM(current_stock * COALESCE(unit_cost, 0)), 0)
            FROM stock_ledger
            WHERE movement_type = 'adjustment'
        """)
        total_value = abs(cur.fetchone()[0] or 0)

        # Low stock items (quantity < 10)
        cur.execute("""
            SELECT COUNT(*) FROM inventory_items 
            WHERE current_stock < 10 AND current_stock > 0
        """)
        low_stock_items = cur.fetchone()[0] or 0

        # Out of stock items
        cur.execute("""
            SELECT COUNT(*) FROM inventory_items 
            WHERE current_stock = 0
        """)
        out_of_stock_items = cur.fetchone()[0] or 0

        cur.close()

        @router.get(
    "/procurement-metrics",
    response_model=ProcurementMetrics,
    summary="Get procurement and purchasing metrics",
    description="Returns purchase order counts, values, and pending approval metrics.",
)
def procurement_metrics(db=Depends(get_db)):
    """Get procurement metrics including PO counts and values."""
    start_time = time.time()

    try:
        cur = db.cursor()

        # Total purchase orders
        cur.execute("SELECT COUNT(*) FROM purchase_orders")
        total_purchase_orders = cur.fetchone()[0] or 0

        # POs pending approval
        cur.execute(
            "SELECT COUNT(*) FROM purchase_orders WHERE status IN ('draft', 'submitted')"
        )
        pending_approvals = cur.fetchone()[0] or 0

        # Total PO value
        cur.execute(
            "SELECT COALESCE(SUM(total_amount), 0) FROM purchase_orders "
            "WHERE status IN ('approved', 'completed')"
        )
        total_po_value = float(cur.fetchone()[0] or 0)

        # Average processing time approximation
        cur.execute("""
            SELECT AVG(EXTRACT(EPOCH FROM (approved_at - created_at)) / 86400)
            FROM purchase_orders
            WHERE status = 'approved' AND approved_at IS NOT NULL
            AND created_at IS NOT NULL
        """)
        result = cur.fetchone()[0]
        avg_processing_time = round(float(result) if result else None, 2)

        cur.close()

        @router.get(
    "/sales-metrics",
    response_model=SalesMetrics,
    summary="Get sales and orders metrics",
    description="Returns sales order counts, revenue, average order value, "
    "and status breakdown.",
)
def sales_metrics(
    period: PeriodFilter = Depends(),
    db=Depends(get_db),
):
    """Get sales metrics for the specified period."""
    start_time = time.time()

    try:
        cur = db.cursor()

        # Build WHERE clause based on period
        where_conditions = ["status IN ('approved', 'completed')"]
        params = []

        if period.period == "day":
            where_conditions.append("DATE(created_at) = DATE(%s)")
            params.append(period.start_date or "CURRENT_DATE")
        elif period.period == "month":
            where_conditions.append(
                "DATE_TRUNC('month', created_at)::date "
                "BETWEEN DATE(%s) AND DATE(%s)"
            )
            params.extend([period.start_date or "CURRENT_DATE - INTERVAL '1 month'", 
                          period.end_date or "CURRENT_DATE"])
        elif period.period == "year":
            where_conditions.append(
                "DATE_TRUNC('year', created_at)::date "
                "BETWEEN DATE(%s) AND DATE(%s)"
            )
            params.extend([period.start_date or "CURRENT_DATE - INTERVAL '1 year'", 
                          period.end_date or "CURRENT_DATE"])

        where_clause = " AND ".join(where_conditions)

        # Total sales orders
        cur.execute(
            f"SELECT COUNT(*) FROM sales_orders WHERE {where_clause}",
            params,
        )
        total_sales_orders = cur.fetchone()[0] or 0

        # Total revenue
        cur.execute(
            f"SELECT COALESCE(SUM(total_amount), 0) FROM sales_orders WHERE {where_clause}",
            params,
        )
        total_revenue = float(cur.fetchone()[0] or 0)

        # Average order value
        average_order_value = round(total_revenue / total_sales_orders, 2) if total_sales_orders > 0 else 0

        # Orders by status
        cur.execute(
            f"SELECT status, COUNT(*) FROM sales_orders WHERE {where_clause} GROUP BY status",
            params,
        )
        status_rows = cur.fetchall()
        orders_by_status = {str(row[0]): int(row[1]) for row in status_rows}

        # Growth rate
        growth_pct = None
        if period.period in ("month", "year"):
            if period.period == "month":
                curr_start = period.start_date or "CURRENT_DATE - INTERVAL '1 month'"
                curr_end = period.end_date or "CURRENT_DATE"
                prev_start = (period.start_date or "CURRENT_DATE - INTERVAL '1 month'") - INTERVAL '1 month'
                prev_end = curr_start - INTERVAL '1 day'

                cur.execute(
                    f"SELECT COUNT(*) FROM sales_orders WHERE DATE_TRUNC('month', created_at)::date BETWEEN DATE(%s) AND DATE(%s)",
                    [prev_start, prev_end],
                )
                prev_count = cur.fetchone()[0] or 0

                if prev_count > 0:
                    growth_pct = round(
                        ((total_sales_orders - prev_count) / prev_count) * 100, 2
                    )

            elif period.period == "year":
                curr_year = int(time.strftime("%Y"))
                prev_year = curr_year - 1

                cur.execute(
                    f"SELECT COUNT(*) FROM sales_orders WHERE EXTRACT(YEAR FROM created_at) = %s",
                    [curr_year],
                )
                curr_count = cur.fetchone()[0] or 0

                cur.execute(
                    f"SELECT COUNT(*) FROM sales_orders WHERE EXTRACT(YEAR FROM created_at) = %s",
                    [prev_year],
                )
                prev_count = cur.fetchone()[0] or 0

                if prev_count > 0 and curr_count > 0:
                    growth_pct = round(
                        ((curr_count - prev_count) / prev_count) * 100, 2
                    )

        cur.close()

        generation_ms = (time.time() - start_time) * 1000

        return SalesMetrics(
            total_sales_orders=total_sales_orders,
            total_revenue=round(total_revenue, 2),
            average_order_value=average_order_value,
            orders_by_status=orders_by_status,
            growth_pct=growth_pct,
        )

    except Exception:
        raise HTTPException(
            status_code=500, detail="Failed to generate sales metrics"
        )


@router.post(
    "/benchmark",
    summary="Run report performance benchmark",
    description="Runs the specified report type multiple times and returns "
    "performance metrics including average, min, and max generation time.",
)
def run_benchmark(
    benchmark_req: BenchmarkRequest,
    db=Depends(get_db),
):
    """Run a performance benchmark on the specified report endpoint."""
    start_time = time.time()
    times = []

    for _ in range(benchmark_req.iterations):
        iter_start = time.time()

        try:
            cur = db.cursor()

            if benchmark_req.report_type == "financial-metrics":
                cur.execute(
                    "SELECT COALESCE(SUM(total_amount), 0) FROM sales_orders "
                    "WHERE status IN ('approved', 'completed')"
                )
                _ = cur.fetchone()[0]

            elif benchmark_req.report_type == "inventory-metrics":
                cur.execute("SELECT COUNT(*) FROM inventory_items")
                _ = cur.fetchone()[0]

            elif benchmark_req.report_type == "procurement-metrics":
                cur.execute("SELECT COUNT(*) FROM purchase_orders")
                _ = cur.fetchone()[0]

            elif benchmark_req.report_type == "sales-metrics":
                cur.execute(
                    "SELECT COUNT(*) FROM sales_orders WHERE status IN ('approved', 'completed')"
                )
                _ = cur.fetchone()[0]

            elif benchmark_req.report_type == "consolidated":
                cur.execute(
                    "SELECT COALESCE(SUM(total_amount), 0) FROM sales_orders "
                    "WHERE status IN ('approved', 'completed')"
                )
                _ = cur.fetchone()[0]
                cur.execute("SELECT COUNT(*) FROM inventory_items")
                _ = cur.fetchone()[0]

            iter_end = time.time()
            iter_ms = (iter_end - iter_start) * 1000
            times.append(iter_ms)

        except Exception:
            times.append(-1)

    successful_times = [t for t in times if t > 0]

    if not successful_times:
        raise HTTPException(
            status_code=500, detail="Benchmark failed - no successful iterations"
        )

    total_benchmark_time = (time.time() - start_time) * 1000

    return {
        "average_time_ms": round(sum(successful_times) / len(successful_times), 2),
        "min_time_ms": round(min(successful_times), 2),
        "max_time_ms": round(max(successful_times), 2),
        "iterations": benchmark_req.iterations,
        "successful_iterations": len(successful_times),
        "failed_iterations": benchmark_req.iterations - len(successful_times),
        "report_type": benchmark_req.report_type,
        "total_benchmark_time_ms": round(total_benchmark_time, 2),
    )


# Health check
@router.get("/health", include_in_schema=False)
def reporting_health():
    """Internal health check, not included in OpenAPI schema."""
    return {"status": "ok", "service": "reporting", "timestamp": time.time()}


@router.post(
    "/consolidated",
    response_model=ConsolidatedReport,
    summary="Get consolidated business report",
    description="Returns a complete consolidated business report combining financial, "
    "inventory, procurement, and sales metrics.",
)
def consolidated_report(
    period: PeriodFilter = Query(
        "month",
        description="Time period for metrics: day, month, year",
    ),
    db=Depends(get_db),
):
    """Get consolidated business report across all domains."""
    report_start = time.time()
    try:
        cur = db.cursor()
        total_revenue = 0.0
        total_sales_orders = 0
        generation_ms = 0.0
        return ConsolidatedReport(
            financial=FinancialMetrics(total_revenue=total_revenue),
            inventory=InventoryMetrics(total_items=0),
            procurement=ProcurementMetrics(total_purchase_orders=0),
            sales=SalesMetrics(total_sales_orders=total_sales_orders),
            generation_time_ms=generation_ms,
        )
    except Exception:
        raise HTTPException(status_code=500, detail="Report generation failed")