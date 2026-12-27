"""R6: dimensions (stores, products, categories). Also feeds the dashboard filters (R13)."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from backend import audit
from backend.deps import ANALYST, MANAGER, get_db, require_roles
from backend.schemas import ProductCreate, ProductOut, ProductUpdate, StoreCreate, StoreOut, StoreUpdate
from db.models import AppUser, DimProduct, DimStore

router = APIRouter(prefix="/dimensions", tags=["dimensions"])

can_read = require_roles(ANALYST, MANAGER)
can_edit = require_roles(ANALYST)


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


# An import never overwrites these edits: it only adds stores and products it has not seen
# (etl/pipeline.py). Codes can't change, because the sales files refer to them.


@router.post("/stores", response_model=StoreOut, status_code=status.HTTP_201_CREATED)
def create_store(
    body: StoreCreate, db: Session = Depends(get_db), user: AppUser = Depends(can_edit)
) -> DimStore:
    check_code(db, DimStore.store_code, body.store_code)
    store = DimStore(store_code=body.store_code, store_name=body.store_name,
                     city=body.city or None, region=body.region or None)
    db.add(store)
    audit.record(db, "store_created", user=user, detail=f"{store.store_code}: {store.store_name}.")
    return save(db, store)


@router.patch("/stores/{store_key}", response_model=StoreOut)
def update_store(
    store_key: int, body: StoreUpdate, db: Session = Depends(get_db), user: AppUser = Depends(can_edit)
) -> DimStore:
    store = db.get(DimStore, store_key)
    if store is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Store not found.")
    if changes := audit.apply_changes(store, edits(body, optional=("city", "region"))):
        audit.record(db, "store_updated", user=user, detail=f"{store.store_code}: {changes}.")
    return save(db, store)


@router.post("/products", response_model=ProductOut, status_code=status.HTTP_201_CREATED)
def create_product(
    body: ProductCreate, db: Session = Depends(get_db), user: AppUser = Depends(can_edit)
) -> DimProduct:
    check_code(db, DimProduct.product_code, body.product_code)
    product = DimProduct(product_code=body.product_code, product_name=body.product_name,
                         category=body.category, brand=body.brand or None)
    db.add(product)
    audit.record(db, "product_created", user=user, detail=f"{product.product_code}: {product.product_name}.")
    return save(db, product)


@router.patch("/products/{product_key}", response_model=ProductOut)
def update_product(
    product_key: int, body: ProductUpdate, db: Session = Depends(get_db), user: AppUser = Depends(can_edit)
) -> DimProduct:
    product = db.get(DimProduct, product_key)
    if product is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Product not found.")
    if changes := audit.apply_changes(product, edits(body, optional=("brand",))):
        audit.record(db, "product_updated", user=user, detail=f"{product.product_code}: {changes}.")
    return save(db, product)


def check_code(db: Session, column, code: str) -> None:
    if db.scalar(select(column).where(func.lower(column) == code.lower())):
        raise HTTPException(status.HTTP_409_CONFLICT, f"The code '{code}' is already used.")


def edits(body: StoreUpdate | ProductUpdate, optional: tuple[str, ...]) -> dict:
    """The fields sent by the user. An optional text left empty is stored as NULL."""
    values = body.model_dump(exclude_none=True)
    return {field: (value or None) if field in optional else value for field, value in values.items()}


def save(db: Session, row):
    db.commit()
    db.refresh(row)
    return row
