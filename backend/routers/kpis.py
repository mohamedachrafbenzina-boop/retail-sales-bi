"""R7, R9-R14: every number on the executive dashboard, and its export.

All KPI numbers come from here, so every page shows the same values.
Formulas: docs/data-model.md.
"""

import calendar
from dataclasses import dataclass, replace
from datetime import date, timedelta
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import Select, case, distinct, func, select
from sqlalchemy.orm import Session

from backend import audit
from backend.deps import ANALYST, MANAGER, get_db, require_roles
from backend.export import EXPORTERS, Report
from backend.schemas import (
    KpiComparison,
    KpiDefinition,
    KpiSummary,
    ProductRanking,
    ProductSales,
    StoreSales,
    TrendDay,
    TrendMonth,
)
from db.models import AppUser, DimDate, DimProduct, DimStore, FactSales

router = APIRouter(prefix="/kpis", tags=["kpis"])

can_read = require_roles(ANALYST, MANAGER)

DEFINITIONS = [
    KpiDefinition(
        key="revenue", name="Revenue", unit="TND", formula="SUM(sales_amount)",
        description="Money from sales after discounts, minus what was paid back for returns.",
    ),
    KpiDefinition(
        key="gross_margin", name="Gross margin", unit="TND", formula="SUM(sales_amount - cost_amount)",
        description="What is left of the revenue after paying for the products sold.",
    ),
    KpiDefinition(
        key="margin_pct", name="Margin %", unit="%", formula="gross margin / revenue",
        description="The part of each dinar sold that is kept as gross margin.",
    ),
    KpiDefinition(
        key="quantity", name="Quantity", unit="units", formula="SUM(quantity)",
        description="Units sold, minus units returned.",
    ),
    KpiDefinition(
        key="transactions", name="Transactions", unit="receipts", formula="COUNT(DISTINCT transaction_id)",
        description="Number of receipts, whatever the number of products on each. Return receipts count too.",
    ),
    KpiDefinition(
        key="average_basket", name="Average basket", unit="TND", formula="revenue / transactions",
        description="How much a customer spends per receipt.",
    ),
    KpiDefinition(
        key="units_per_transaction", name="Units per transaction", unit="units", formula="quantity / transactions",
        description="How many units a customer buys per receipt.",
    ),
    KpiDefinition(
        key="return_rate", name="Return rate", unit="%", formula="returned quantity / sold quantity",
        description="The share of the units sold that customers brought back. Lower is better.",
    ),
]


@router.get("/definitions", response_model=list[KpiDefinition])
def definitions(_: AppUser = Depends(can_read)) -> list[KpiDefinition]:
    return DEFINITIONS


# ---------------------------------------------------------------- filters (R13)


@dataclass(frozen=True)
class Filters:
    """The dashboard filters, shared by every endpoint below."""

    date_from: date | None
    date_to: date | None
    store: tuple[str, ...]
    category: tuple[str, ...]
    product: tuple[str, ...]


def filters(
    date_from: date | None = None,
    date_to: date | None = None,
    store: list[str] = Query(default=[], description="store codes"),
    category: list[str] = Query(default=[]),
    product: list[str] = Query(default=[], description="product codes"),
) -> Filters:
    if date_from and date_to and date_from > date_to:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "The start date is after the end date.")
    return Filters(date_from, date_to, tuple(store), tuple(category), tuple(product))


def _sales(f: Filters, *columns) -> Select:
    """SELECT columns FROM the star schema, with the filters applied."""
    query = (
        select(*columns)
        .select_from(FactSales)
        .join(DimDate, FactSales.date_key == DimDate.date_key)
        .join(DimStore, FactSales.store_key == DimStore.store_key)
        .join(DimProduct, FactSales.product_key == DimProduct.product_key)
    )
    if f.date_from:
        query = query.where(DimDate.full_date >= f.date_from)
    if f.date_to:
        query = query.where(DimDate.full_date <= f.date_to)
    if f.store:
        query = query.where(DimStore.store_code.in_(f.store))
    if f.category:
        query = query.where(DimProduct.category.in_(f.category))
    if f.product:
        query = query.where(DimProduct.product_code.in_(f.product))
    return query


# --------------------------------------------------------------- measures (R7)

REVENUE = func.coalesce(func.sum(FactSales.sales_amount), 0)
MARGIN = func.coalesce(func.sum(FactSales.sales_amount - FactSales.cost_amount), 0)
QUANTITY = func.coalesce(func.sum(FactSales.quantity), 0)
TRANSACTIONS = func.count(distinct(FactSales.transaction_id))
RETURNED = func.coalesce(func.sum(case((FactSales.is_return.is_(True), -FactSales.quantity), else_=0)), 0)
SOLD = func.coalesce(func.sum(case((FactSales.is_return.is_(True), 0), else_=FactSales.quantity)), 0)


def _money(value) -> float:
    return round(float(value), 2)


def _ratio(numerator: float, denominator: float) -> float | None:
    return round(numerator / denominator, 4) if denominator else None


def _average_basket(revenue: float, transactions: int) -> float | None:
    return round(revenue / transactions, 2) if transactions else None


def _summary(db: Session, f: Filters) -> KpiSummary:
    revenue, margin, quantity, transactions, returned, sold = db.execute(
        _sales(f, REVENUE, MARGIN, QUANTITY, TRANSACTIONS, RETURNED, SOLD)
    ).one()
    revenue, margin = float(revenue), float(margin)
    return KpiSummary(
        revenue=_money(revenue),
        gross_margin=_money(margin),
        margin_pct=_ratio(margin, revenue),
        quantity=int(quantity),
        transactions=int(transactions),
        average_basket=_average_basket(revenue, transactions),
        units_per_transaction=_ratio(float(quantity), transactions),
        return_rate=_ratio(float(returned), float(sold)),
    )


def _sales_period(db: Session) -> tuple[date, date] | None:
    """First and last day that has sales, whatever the filters. None when nothing is loaded."""
    keys = select(func.min(FactSales.date_key), func.max(FactSales.date_key))
    first, last = db.execute(keys).one()
    return (_from_key(first), _from_key(last)) if first else None


def _from_key(date_key: int) -> date:
    return date(date_key // 10000, date_key // 100 % 100, date_key % 100)


# --------------------------------------------------------------------- queries


def _trend(db: Session, f: Filters) -> list[TrendMonth]:
    period = _sales_period(db)
    if period is None:
        return []
    start = max(f.date_from or period[0], period[0])
    end = min(f.date_to or period[1], period[1])
    rows = db.execute(
        _sales(f, DimDate.year, DimDate.month, REVENUE, MARGIN, TRANSACTIONS)
        .group_by(DimDate.year, DimDate.month)
        .order_by(DimDate.year, DimDate.month)
    )
    months = []
    for year, month, revenue, margin, transactions in rows:
        first, last = date(year, month, 1), date(year, month, calendar.monthrange(year, month)[1])
        months.append(TrendMonth(
            month=first, revenue=_money(revenue), gross_margin=_money(margin), transactions=transactions,
            partial=start > first or end < last,
        ))
    return months


# Two months at most: a longer period always covers three months or more, enough for a monthly line.
DAILY_MAX_DAYS = 62


def _daily_trend(db: Session, f: Filters) -> list[TrendDay]:
    first, last = db.execute(_sales(f, func.min(DimDate.full_date), func.max(DimDate.full_date))).one()
    if first is None or (last - first).days >= DAILY_MAX_DAYS:
        return []
    rows = db.execute(
        _sales(f, DimDate.full_date, REVENUE, MARGIN, TRANSACTIONS).group_by(DimDate.full_date)
    )
    by_day = {day: values for day, *values in rows}
    days = []
    for offset in range((last - first).days + 1):
        day = first + timedelta(days=offset)
        revenue, margin, transactions = by_day.get(day, (0, 0, 0))  # a day without sales is a real zero
        days.append(TrendDay(
            day=day, revenue=_money(revenue), gross_margin=_money(margin), transactions=transactions,
        ))
    return days


def _stores(db: Session, f: Filters) -> list[StoreSales]:
    rows = db.execute(
        _sales(f, DimStore.store_code, DimStore.store_name, DimStore.city, REVENUE, MARGIN, TRANSACTIONS)
        .group_by(DimStore.store_code, DimStore.store_name, DimStore.city)
        .order_by(REVENUE.desc(), DimStore.store_code)
    )
    return [
        StoreSales(
            store_code=code, store_name=name, city=city, revenue=_money(revenue), gross_margin=_money(margin),
            margin_pct=_ratio(float(margin), float(revenue)), transactions=transactions,
            average_basket=_average_basket(float(revenue), transactions),
        )
        for code, name, city, revenue, margin, transactions in rows
    ]


def _products(db: Session, f: Filters, limit: int) -> ProductRanking:
    rows = db.execute(
        _sales(f, DimProduct.product_code, DimProduct.product_name, DimProduct.category, REVENUE, MARGIN, QUANTITY)
        .group_by(DimProduct.product_code, DimProduct.product_name, DimProduct.category)
        .order_by(REVENUE.desc(), DimProduct.product_code)
    )
    products = [
        ProductSales(
            product_code=code, product_name=name, category=category, revenue=_money(revenue),
            margin_pct=_ratio(float(margin), float(revenue)), quantity=int(quantity),
        )
        for code, name, category, revenue, margin, quantity in rows
    ]
    # With few products, split them in two so none is both "best" and "worst".
    best = products[: min(limit, (len(products) + 1) // 2)]
    return ProductRanking(best=best, worst=products[len(best):][-limit:][::-1])


Versus = Literal["previous", "year"]
DEFAULT_DAYS = 30


def _same_day_last_year(day: date) -> date:
    return day.replace(year=day.year - 1, day=28) if (day.month, day.day) == (2, 29) else day.replace(year=day.year - 1)


def _change(key: str, value: float | None, before: float | None) -> float | None:
    """0.12 = +12%. For KPIs that are already a percentage: the difference, 0.012 = +1.2 points."""
    if value is None or before is None:
        return None
    if key in ("margin_pct", "return_rate"):
        return round(value - before, 4)
    return _ratio(value - before, abs(before))


def _comparison(db: Session, f: Filters, versus: Versus) -> KpiComparison | None:
    """R12. Days without data at the end of the range are cut off, so an unfinished month is
    compared with as many days, not with a full month. No dates chosen: the last 30 days of sales."""
    period = _sales_period(db)
    if period is None:
        return None
    end = min(f.date_to or period[1], period[1])
    start = max(f.date_from, period[0]) if f.date_from else (
        period[0] if f.date_to else max(end - timedelta(days=DEFAULT_DAYS - 1), period[0])
    )
    if start > end:
        return None
    if versus == "year":
        before_start, before_end = _same_day_last_year(start), _same_day_last_year(end)
    else:
        before_end = start - timedelta(days=1)
        before_start = before_end - (end - start)

    current = _summary(db, replace(f, date_from=start, date_to=end))
    previous = _summary(db, replace(f, date_from=before_start, date_to=before_end))
    comparable = before_start >= period[0]  # else sales are missing from the earlier period
    return KpiComparison(
        date_from=start, date_to=end, previous_from=before_start, previous_to=before_end,
        current=current, previous=previous, comparable=comparable,
        change={key: _change(key, value, getattr(previous, key)) if comparable else None
                for key, value in current.model_dump().items()},
    )


# ------------------------------------------------------------------- endpoints


@router.get("/summary", response_model=KpiSummary)
def summary(
    f: Filters = Depends(filters), db: Session = Depends(get_db), _: AppUser = Depends(can_read)
) -> KpiSummary:
    return _summary(db, f)


@router.get("/trend", response_model=list[TrendMonth])
def trend(
    f: Filters = Depends(filters), db: Session = Depends(get_db), _: AppUser = Depends(can_read)
) -> list[TrendMonth]:
    """R9: revenue and margin per month."""
    return _trend(db, f)


@router.get("/trend/daily", response_model=list[TrendDay])
def daily_trend(
    f: Filters = Depends(filters), db: Session = Depends(get_db), _: AppUser = Depends(can_read)
) -> list[TrendDay]:
    """R9 for a short period: revenue and margin per day, from the first to the last day with sales.
    Empty when that is more than 62 days: use the monthly trend."""
    return _daily_trend(db, f)


@router.get("/stores", response_model=list[StoreSales])
def stores(
    f: Filters = Depends(filters), db: Session = Depends(get_db), _: AppUser = Depends(can_read)
) -> list[StoreSales]:
    """R10: stores by revenue, best first."""
    return _stores(db, f)


@router.get("/products", response_model=ProductRanking)
def products(
    limit: int = Query(default=10, ge=1, le=50),
    f: Filters = Depends(filters),
    db: Session = Depends(get_db),
    _: AppUser = Depends(can_read),
) -> ProductRanking:
    """R11: best and worst products by revenue."""
    return _products(db, f, limit)


@router.get("/comparison", response_model=KpiComparison | None)
def comparison(
    versus: Versus = "previous",
    f: Filters = Depends(filters),
    db: Session = Depends(get_db),
    _: AppUser = Depends(can_read),
) -> KpiComparison | None:
    """R12: the period against the one just before it, or the same dates last year."""
    return _comparison(db, f, versus)


@router.get("/export")
def export(
    file_format: Literal["csv", "xlsx", "pdf"] = Query(alias="format"),
    f: Filters = Depends(filters),
    db: Session = Depends(get_db),
    user: AppUser = Depends(can_read),
) -> Response:
    """R14: the dashboard, with its filters, as a file. Recorded in the audit log."""
    period = _sales_period(db)
    start, end = f.date_from or (period and period[0]), f.date_to or (period and period[1])
    names = db.scalars(select(DimStore.store_name).where(DimStore.store_code.in_(f.store))).all() if f.store else []
    scope = {
        "Period": f"{start} to {end}" if period else "No sales loaded",
        "Stores": ", ".join(names or f.store) or "All stores",
        "Categories": ", ".join(f.category) or "All categories",
    }
    if f.product:
        scope["Products"] = ", ".join(f.product)
    report = Report(scope, _summary(db, f), _trend(db, f), _stores(db, f), _products(db, f, 10))
    build, media_type = EXPORTERS[file_format]
    content = build(report)
    audit.record(db, "dashboard_exported", user=user,
                 detail=f"{file_format.upper()}: " + "; ".join(scope.values()))
    db.commit()
    name = f"retail-sales_{date.today():%Y-%m-%d}.{file_format}"
    return Response(content, media_type=media_type,
                    headers={"Content-Disposition": f'attachment; filename="{name}"'})
