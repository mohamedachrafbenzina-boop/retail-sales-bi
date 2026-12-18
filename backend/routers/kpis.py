"""R7, R9, R13: KPI definitions and the KPI summary used by the executive dashboard.

All KPI numbers come from here, so every page shows the same values.
Formulas: docs/data-model.md.
"""

from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import case, distinct, func, select
from sqlalchemy.orm import Session

from backend.deps import ANALYST, MANAGER, get_db, require_roles
from backend.schemas import KpiDefinition, KpiSummary
from db.models import AppUser, DimDate, DimProduct, DimStore, FactSales

router = APIRouter(prefix="/kpis", tags=["kpis"])

can_read = require_roles(ANALYST, MANAGER)

DEFINITIONS = [
    KpiDefinition(key="revenue", name="Revenue", formula="SUM(sales_amount)"),
    KpiDefinition(key="gross_margin", name="Gross margin", formula="SUM(sales_amount - cost_amount)"),
    KpiDefinition(key="margin_pct", name="Margin %", formula="gross margin / revenue"),
    KpiDefinition(key="quantity", name="Quantity", formula="SUM(quantity)"),
    KpiDefinition(key="transactions", name="Transactions", formula="COUNT(DISTINCT transaction_id)"),
    KpiDefinition(key="average_basket", name="Average basket", formula="revenue / transactions"),
    KpiDefinition(
        key="units_per_transaction", name="Units per transaction", formula="quantity / transactions"
    ),
    KpiDefinition(key="return_rate", name="Return rate", formula="returned quantity / sold quantity"),
]


@router.get("/definitions", response_model=list[KpiDefinition])
def definitions(_: AppUser = Depends(can_read)) -> list[KpiDefinition]:
    return DEFINITIONS


def _ratio(numerator: float, denominator: float) -> float | None:
    return round(numerator / denominator, 4) if denominator else None


@router.get("/summary", response_model=KpiSummary)
def summary(
    date_from: date | None = None,
    date_to: date | None = None,
    store: list[str] = Query(default=[], description="store codes"),
    category: list[str] = Query(default=[]),
    product: list[str] = Query(default=[], description="product codes"),
    db: Session = Depends(get_db),
    _: AppUser = Depends(can_read),
) -> KpiSummary:
    if date_from and date_to and date_from > date_to:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "The start date is after the end date.")

    returned = case((FactSales.is_return.is_(True), -FactSales.quantity), else_=0)
    sold = case((FactSales.is_return.is_(True), 0), else_=FactSales.quantity)
    query = (
        select(
            func.coalesce(func.sum(FactSales.sales_amount), 0),
            func.coalesce(func.sum(FactSales.sales_amount - FactSales.cost_amount), 0),
            func.coalesce(func.sum(FactSales.quantity), 0),
            func.count(distinct(FactSales.transaction_id)),
            func.coalesce(func.sum(returned), 0),
            func.coalesce(func.sum(sold), 0),
        )
        .select_from(FactSales)
        .join(DimDate, FactSales.date_key == DimDate.date_key)
        .join(DimStore, FactSales.store_key == DimStore.store_key)
        .join(DimProduct, FactSales.product_key == DimProduct.product_key)
    )
    if date_from:
        query = query.where(DimDate.full_date >= date_from)
    if date_to:
        query = query.where(DimDate.full_date <= date_to)
    if store:
        query = query.where(DimStore.store_code.in_(store))
    if category:
        query = query.where(DimProduct.category.in_(category))
    if product:
        query = query.where(DimProduct.product_code.in_(product))

    revenue, margin, quantity, transactions, returned_qty, sold_qty = db.execute(query).one()
    revenue, margin = float(revenue), float(margin)
    return KpiSummary(
        revenue=round(revenue, 2),
        gross_margin=round(margin, 2),
        margin_pct=_ratio(margin, revenue),
        quantity=int(quantity),
        transactions=int(transactions),
        average_basket=round(revenue / transactions, 2) if transactions else None,
        units_per_transaction=_ratio(float(quantity), transactions),
        return_rate=_ratio(float(returned_qty), float(sold_qty)),
    )

# TODO(R9-R12): revenue trend by month, store ranking, best/worst products, period comparison.
