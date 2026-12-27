"""R8: the Data Analyst publishes a filtered dashboard; the Sales Manager opens it from a list.

Only the choice of filters is saved. The numbers are always read live from routers/kpis.py.
"""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import Select, func, select
from sqlalchemy.orm import Session

from backend import audit
from backend.deps import ANALYST, MANAGER, get_db, require_roles
from backend.schemas import DashboardOut, DashboardPublish
from db.models import AppUser, DimProduct, DimStore, PublishedDashboard

router = APIRouter(prefix="/dashboards", tags=["published dashboards"])

can_read = require_roles(ANALYST, MANAGER)


@router.get("", response_model=list[DashboardOut])
def list_dashboards(db: Session = Depends(get_db), _: AppUser = Depends(can_read)) -> list[DashboardOut]:
    """Newest first."""
    query = published().order_by(PublishedDashboard.published_at.desc(), PublishedDashboard.dashboard_id.desc())
    return [to_out(*row) for row in db.execute(query)]


@router.get("/{dashboard_id}", response_model=DashboardOut)
def get_dashboard(
    dashboard_id: int, db: Session = Depends(get_db), _: AppUser = Depends(can_read)
) -> DashboardOut:
    row = db.execute(published().where(PublishedDashboard.dashboard_id == dashboard_id)).first()
    if row is None:
        raise not_published()
    return to_out(*row)


@router.post("", response_model=DashboardOut, status_code=status.HTTP_201_CREATED)
def publish_dashboard(
    body: DashboardPublish, db: Session = Depends(get_db), analyst: AppUser = Depends(require_roles(ANALYST))
) -> DashboardOut:
    if body.date_from and body.date_to and body.date_from > body.date_to:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "The start date is after the end date.")
    if body.store and db.scalar(select(DimStore.store_key).where(DimStore.store_code == body.store)) is None:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, f"There is no store '{body.store}'.")
    if body.category and db.scalar(
        select(DimProduct.product_key).where(DimProduct.category == body.category).limit(1)
    ) is None:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, f"There is no category '{body.category}'.")
    if db.scalar(select(PublishedDashboard.dashboard_id)
                 .where(func.lower(PublishedDashboard.name) == body.name.lower())) is not None:
        raise HTTPException(status.HTTP_409_CONFLICT, f"A dashboard named '{body.name}' is already published.")

    dashboard = PublishedDashboard(
        name=body.name, date_from=body.date_from, date_to=body.date_to, store_code=body.store,
        category=body.category, compare_with=body.compare_with, published_by=analyst.user_id,
    )
    db.add(dashboard)
    audit.record(db, "dashboard_published", user=analyst, detail=f"Published '{body.name}'.")
    db.commit()
    return get_dashboard(dashboard.dashboard_id, db, analyst)


@router.delete("/{dashboard_id}", status_code=status.HTTP_204_NO_CONTENT)
def unpublish_dashboard(
    dashboard_id: int, db: Session = Depends(get_db), analyst: AppUser = Depends(require_roles(ANALYST))
) -> None:
    dashboard = db.get(PublishedDashboard, dashboard_id)
    if dashboard is None:
        raise not_published()
    db.delete(dashboard)
    audit.record(db, "dashboard_unpublished", user=analyst, detail=f"Unpublished '{dashboard.name}'.")
    db.commit()


def not_published() -> HTTPException:
    return HTTPException(status.HTTP_404_NOT_FOUND, "This dashboard is no longer published.")


def published() -> Select:
    # Outer join: a view stays readable even if its store is removed one day.
    return (
        select(PublishedDashboard, DimStore.store_name, AppUser.full_name)
        .join(AppUser, AppUser.user_id == PublishedDashboard.published_by)
        .outerjoin(DimStore, DimStore.store_code == PublishedDashboard.store_code)
    )


def to_out(dashboard: PublishedDashboard, store_name: str | None, full_name: str) -> DashboardOut:
    return DashboardOut(
        dashboard_id=dashboard.dashboard_id, name=dashboard.name,
        date_from=dashboard.date_from, date_to=dashboard.date_to,
        store=dashboard.store_code, store_name=store_name or dashboard.store_code,
        category=dashboard.category, compare_with=dashboard.compare_with,
        published_by=full_name, published_at=dashboard.published_at,
    )
