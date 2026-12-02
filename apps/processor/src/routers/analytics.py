from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from typing import List, Optional
import psycopg2
import os

router = APIRouter()

DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://enterprisex:enterprisex@localhost:5432/enterprisex")

def get_db():
    conn = psycopg2.connect(DATABASE_URL)
    try:
        yield conn
    finally:
        conn.close()

class SalesSummary(BaseModel):
    period: str
    total_sales: float
    order_count: int

@router.get("/sales", response_model=List[SalesSummary])
def sales_summary(db=Depends(get_db), period: str = "month"):
    cur = db.cursor()
    if period == "day":
        group_expr = "DATE(created_at)"
    elif period == "month":
        group_expr = "DATE_TRUNC('month', created_at)::date"
    elif period == "year":
        group_expr = "DATE_TRUNC('year', created_at)::date"
    else:
        raise HTTPException(status_code=400, detail="Invalid period")

    cur.execute(f"""
        SELECT {group_expr} as period,
               COALESCE(SUM(total_amount), 0) as total_sales,
               COUNT(*) as order_count
        FROM sales_orders
        WHERE status IN ('approved', 'completed')
        GROUP BY period
        ORDER BY period DESC
        LIMIT 12
    """)
    rows = cur.fetchall()
    cur.close()
    return [
        SalesSummary(period=str(r[0]), total_sales=float(r[1]), order_count=int(r[2]))
        for r in rows
    ]

class FinancialSummary(BaseModel):
    total_revenue: float
    total_expenses: float
    net_profit: float

@router.get("/financial", response_model=FinancialSummary)
def financial_summary(db=Depends(get_db)):
    cur = db.cursor()
    cur.execute("SELECT COALESCE(SUM(total_amount), 0) FROM sales_orders WHERE status IN ('approved', 'completed')")
    total_revenue = float(cur.fetchone()[0] or 0)
    cur.execute("SELECT COALESCE(SUM(total_amount), 0) FROM purchase_orders WHERE status IN ('approved', 'completed')")
    total_expenses = float(cur.fetchone()[0] or 0)
    cur.close()
    return FinancialSummary(
        total_revenue=total_revenue,
        total_expenses=total_expenses,
        net_profit=total_revenue - total_expenses,
    )
