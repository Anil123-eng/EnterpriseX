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

class StockValuation(BaseModel):
    product_sku: str
    product_name: str
    total_quantity: int
    total_value: float

@router.get("/valuation", response_model=List[StockValuation])
def stock_valuation(db=Depends(get_db)):
    cur = db.cursor()
    cur.execute("""
        SELECT product_sku, product_name, SUM(quantity) as total_quantity,
               SUM(quantity * COALESCE(unit_cost, 0)) as total_value
        FROM stock_ledger
        GROUP BY product_sku, product_name
        ORDER BY product_sku
    """)
    rows = cur.fetchall()
    cur.close()
    return [
        StockValuation(
            product_sku=r[0],
            product_name=r[1],
            total_quantity=int(r[2] or 0),
            total_value=float(r[3] or 0),
        )
        for r in rows
    ]

class InventoryMovement(BaseModel):
    product_sku: str
    movement_type: str
    quantity: int
    created_at: str

@router.get("/movements", response_model=List[InventoryMovement])
def inventory_movements(db=Depends(get_db), limit: int = 100):
    cur = db.cursor()
    cur.execute("""
        SELECT product_sku, movement_type, quantity, created_at
        FROM stock_ledger
        ORDER BY created_at DESC
        LIMIT %s
    """, (limit,))
    rows = cur.fetchall()
    cur.close()
    return [
        InventoryMovement(
            product_sku=r[0],
            movement_type=r[1],
            quantity=int(r[2]),
            created_at=str(r[3]),
        )
        for r in rows
    ]
