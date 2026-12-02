"""Assessment 06 tests - FastAPI business reporting.

Covers: consolidated finance, inventory, procurement, and sales analytics
with metrics, query efficiency, and performance benchmarking.

Database-dependent endpoints are tested with a mocked psycopg2 connection
so tests run without a live PostgreSQL instance.
"""

from unittest.mock import MagicMock, patch
from fastapi.testclient import TestClient
from main import app

client = TestClient(app)

# ---------------------------------------------------------------
# Mock database connection
# ---------------------------------------------------------------

class MockCursor:
    """Mock psycopg2 cursor that returns safe default values."""

    def __init__(self, rows=None):
        self._rows = rows or [(0, 0)]
        self._row_index = 0

    def execute(self, query, params=None):
        """Store the query for inspection; no actual execution."""
        self.last_query = query
        self.last_params = params

    def fetchone(self):
        if self._row_index < len(self._rows):
            row = self._rows[self._row_index]
            self._row_index += 1
            return row
        return (0,)

    def fetchall(self):
        rows = self._rows if self._rows else [(0, 0)]
        self._row_index = len(self._rows) if self._rows else 1
        return rows

    def close(self):
        pass


class MockConnection:
    """Mock psycopg2 connection."""

    def __init__(self, rows=None):
        self.rows = rows or []

    def cursor(self):
        return MockCursor(self.rows)

    def commit(self):
        pass

    def close(self):
        pass


def _mock_connect(*args, **kwargs):
    return MockConnection()


# ---------------------------------------------------------------
# Financial metrics
# ---------------------------------------------------------------

def test_financial_metrics_success():
    """Main success path: financial metrics with mocked DB."""
    with patch("src.routers.reporting.psycopg2.connect", _mock_connect):
        resp = client.get("/reports/financial-metrics")
        assert resp.status_code == 200
        data = resp.json()
        assert "total_revenue" in data
        assert "total_expenses" in data
        assert "net_profit" in data
        assert "gross_margin_pct" in data
        assert "total_cogs" in data


def test_financial_metrics_with_period():
    """Financial metrics with month period filter."""
    with patch("src.routers.reporting.psycopg2.connect", _mock_connect):
        resp = client.get(
            "/reports/financial-metrics",
            params={"period": "month", "start_date": "2026-01-01", "end_date": "2026-01-31"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["total_revenue"] == 0.0


def test_financial_metrics_invalid_period():
    """Invalid input: invalid period returns 422."""
    with patch("src.routers.reporting.psycopg2.connect", _mock_connect):
        resp = client.get(
            "/reports/financial-metrics",
            params={"period": "quarter"},
        )
        assert resp.status_code == 422  # Pydantic pattern constraint


# ---------------------------------------------------------------
# Inventory metrics
# ---------------------------------------------------------------

def test_inventory_metrics_success():
    """Main success path: inventory metrics with mocked DB."""
    with patch("src.routers.reporting.psycopg2.connect", _mock_connect):
        resp = client.get("/reports/inventory-metrics")
        assert resp.status_code == 200
        data = resp.json()
        assert "total_items" in data
        assert "total_quantity" in data
        assert "total_value" in data
        assert "low_stock_items" in data
        assert "out_of_stock_items" in data


# ---------------------------------------------------------------
# Procurement metrics
# ---------------------------------------------------------------

def test_procurement_metrics_success():
    """Main success path: procurement metrics with mocked DB."""
    with patch("src.routers.reporting.psycopg2.connect", _mock_connect):
        resp = client.get("/reports/procurement-metrics")
        assert resp.status_code == 200
        data = resp.json()
        assert "total_purchase_orders" in data
        assert "pending_approvals" in data
        assert "total_po_value" in data


# ---------------------------------------------------------------
# Sales metrics
# ---------------------------------------------------------------

def test_sales_metrics_success():
    """Main success path: sales metrics with mocked DB."""
    with patch("src.routers.reporting.psycopg2.connect", _mock_connect):
        resp = client.get("/reports/sales-metrics")
        assert resp.status_code == 200
        data = resp.json()
        assert "total_sales_orders" in data
        assert "total_revenue" in data
        assert "average_order_value" in data
        assert "orders_by_status" in data


def test_sales_metrics_with_period():
    """Sales metrics with year period filter."""
    with patch("src.routers.reporting.psycopg2.connect", _mock_connect):
        resp = client.get(
            "/reports/sales-metrics",
            params={"period": "year", "start_date": "2026-01-01", "end_date": "2026-12-31"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert "growth_pct" in data


# ---------------------------------------------------------------
# Consolidated report
# ---------------------------------------------------------------

def test_consolidated_report_success():
    """Main success path: consolidated report with mocked DB."""
    with patch("src.routers.reporting.psycopg2.connect", _mock_connect):
        resp = client.post(
            "/reports/consolidated",
            params={"period": "month"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert "financial" in data
        assert "inventory" in data
        assert "procurement" in data
        assert "sales" in data
        assert "generation_time_ms" in data
        assert data["generation_time_ms"] >= 0


def test_consolidated_report_invalid_period():
    """Invalid input: invalid period on consolidated report returns 422."""
    with patch("src.routers.reporting.psycopg2.connect", _mock_connect):
        resp = client.post(
            "/reports/consolidated",
            params={"period": "decade"},
        )
        assert resp.status_code == 422


# ---------------------------------------------------------------
# Benchmark
# ---------------------------------------------------------------

def test_benchmark_financial_metrics():
    """Main success path: benchmark financial-metrics report."""
    with patch("src.routers.reporting.psycopg2.connect", _mock_connect):
        payload = {"report_type": "financial-metrics", "iterations": 5}
        resp = client.post("/reports/benchmark", json=payload)
        assert resp.status_code == 200
        data = resp.json()
        assert "average_time_ms" in data
        assert "min_time_ms" in data
        assert "max_time_ms" in data
        assert "iterations" in data
        assert data["iterations"] == 5
        assert data["report_type"] == "financial-metrics"
        assert data["successful_iterations"] == 5
        assert data["failed_iterations"] == 0


def test_benchmark_inventory_metrics():
    """Benchmark inventory-metrics report."""
    with patch("src.routers.reporting.psycopg2.connect", _mock_connect):
        payload = {"report_type": "inventory-metrics", "iterations": 3}
        resp = client.post("/reports/benchmark", json=payload)
        assert resp.status_code == 200
        data = resp.json()
        assert data["report_type"] == "inventory-metrics"


def test_benchmark_procurement_metrics():
    """Benchmark procurement-metrics report."""
    with patch("src.routers.reporting.psycopg2.connect", _mock_connect):
        payload = {"report_type": "procurement-metrics", "iterations": 3}
        resp = client.post("/reports/benchmark", json=payload)
        assert resp.status_code == 200
        data = resp.json()
        assert data["report_type"] == "procurement-metrics"


def test_benchmark_sales_metrics():
    """Benchmark sales-metrics report."""
    with patch("src.routers.reporting.psycopg2.connect", _mock_connect):
        payload = {"report_type": "sales-metrics", "iterations": 3}
        resp = client.post("/reports/benchmark", json=payload)
        assert resp.status_code == 200
        data = resp.json()
        assert data["report_type"] == "sales-metrics"


def test_benchmark_consolidated():
    """Benchmark consolidated report."""
    with patch("src.routers.reporting.psycopg2.connect", _mock_connect):
        payload = {"report_type": "consolidated", "iterations": 3}
        resp = client.post("/reports/benchmark", json=payload)
        assert resp.status_code == 200
        data = resp.json()
        assert data["report_type"] == "consolidated"


def test_benchmark_invalid_report_type():
    """Invalid input: unknown report type returns 400."""
    with patch("src.routers.reporting.psycopg2.connect", _mock_connect):
        payload = {"report_type": "invalid-report", "iterations": 3}
        resp = client.post("/reports/benchmark", json=payload)
        assert resp.status_code == 400


def test_benchmark_iterations_boundary():
    """Boundary case: iterations=1 (minimum)."""
    with patch("src.routers.reporting.psycopg2.connect", _mock_connect):
        payload = {"report_type": "financial-metrics", "iterations": 1}
        resp = client.post("/reports/benchmark", json=payload)
        assert resp.status_code == 200
        data = resp.json()
        assert data["iterations"] == 1


def test_benchmark_iterations_invalid():
    """Invalid input: iterations=0 rejected by Pydantic ge=1."""
    with patch("src.routers.reporting.psycopg2.connect", _mock_connect):
        payload = {"report_type": "financial-metrics", "iterations": 0}
        resp = client.post("/reports/benchmark", json=payload)
        assert resp.status_code == 422


def test_benchmark_iterations_too_many():
    """Invalid input: iterations=101 rejected by Pydantic le=100."""
    with patch("src.routers.reporting.psycopg2.connect", _mock_connect):
        payload = {"report_type": "financial-metrics", "iterations": 101}
        resp = client.post("/reports/benchmark", json=payload)
        assert resp.status_code == 422


# ---------------------------------------------------------------
# Safe error handling (no stack traces exposed)
# ---------------------------------------------------------------

def test_endpoint_no_stack_trace_on_db_error():
    """Failure path: DB connection error returns safe message, no stack trace."""
    import psycopg2

    def failing_connect(*args, **kwargs):
        raise psycopg2.OperationalError("Connection refused")

    with patch("src.routers.reporting.psycopg2.connect", failing_connect):
        resp = client.get("/reports/financial-metrics")
        # Should return 503 with safe detail, not expose stack trace
        assert resp.status_code == 503
        data = resp.json()
        assert "detail" in data
        assert "Traceback" not in data.get("detail", "")
        assert "Database connection unavailable" in data["detail"]


# ---------------------------------------------------------------
# Route registration (endpoints exist)
# ---------------------------------------------------------------

def test_reporting_routes_registered():
    """All reporting endpoints are registered in the app."""
    routes = [r.path for r in app.routes if hasattr(r, "path")]
    expected = [
        "/reports/financial-metrics",
        "/reports/inventory-metrics",
        "/reports/procurement-metrics",
        "/reports/sales-metrics",
        "/reports/consolidated",
        "/reports/benchmark",
    ]
    for path in expected:
        assert path in routes, f"Route {path} not registered"


# ---------------------------------------------------------------
# Performance benchmark (correctness)
# ---------------------------------------------------------------

def test_benchmark_performance_under_threshold():
    """Benchmark: 10 iterations of financial-metrics completes quickly."""
    with patch("src.routers.reporting.psycopg2.connect", _mock_connect):
        import time as _time
        start = _time.perf_counter()
        payload = {"report_type": "financial-metrics", "iterations": 10}
        resp = client.post("/reports/benchmark", json=payload)
        elapsed = _time.perf_counter() - start
        assert resp.status_code == 200
        assert elapsed < 5.0, f"Benchmark too slow: {elapsed:.2f}s for 10 iterations"
        data = resp.json()
        assert data["successful_iterations"] == 10
