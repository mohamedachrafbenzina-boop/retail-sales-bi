"""R6: dimensions (stores, products, categories). Also feeds the dashboard filters (R13)."""

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.deps import ANALYST, MANAGER, get_db, require_roles
from backend.schemas import ProductOut, StoreOut
from db.models import AppUser, DimProduct, DimStore

router = APIRouter(prefix="/dimensions", tags=["dimensions"])

can_read = require_roles(ANALYST, MANAGER)


@router.get("/stores", response_model=list[StoreOut])
def list_stores(db: Session = Depends(get_db), _: AppUser = Depends(can_read)) -> list[DimStore]:
    return list(db.scalars(select(DimStore).order_by(DimStore.store_code)))


@router.get("/products", response_model=list[ProductOut])
def list_products(
    category: str | None = None,
    db: Session = Depends(get_db),
    _: AppUser = Depends(can_read),
) -> list[DimProduct]:
    query = select(DimProduct).order_by(DimProduct.product_code)
    if category:
        query = query.where(DimProduct.category == category)
    return list(db.scalars(query))


@router.get("/categories", response_model=list[str])
def list_categories(db: Session = Depends(get_db), _: AppUser = Depends(can_read)) -> list[str]:
    return list(db.scalars(select(DimProduct.category).distinct().order_by(DimProduct.category)))

# TODO(R6): create / edit / deactivate stores and products (Data Analyst only).
