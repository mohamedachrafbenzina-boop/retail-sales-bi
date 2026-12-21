"""Audit log: the Admin sees who did what, and when (logins, user changes, imports, fixes)."""

from datetime import date, datetime, time, timedelta

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from backend.audit import ACTIONS
from backend.deps import ADMIN, get_db, require_roles
from backend.schemas import AuditPage
from db.models import AppUser, AuditLog

router = APIRouter(prefix="/audit", tags=["audit"])


@router.get("", response_model=AuditPage)
def list_audit(
    action: list[str] = Query(default=[], description="action types, e.g. login_failed"),
    username: str = "",
    date_from: date | None = None,
    date_to: date | None = None,
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    _: AppUser = Depends(require_roles(ADMIN)),
) -> AuditPage:
    """Newest first. `total` is the count for these filters, for paging."""
    if date_from and date_to and date_from > date_to:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "The start date is after the end date.")
    unknown = [a for a in action if a not in ACTIONS]
    if unknown:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, f"Unknown action: {', '.join(unknown)}.")

    filters = []
    if action:
        filters.append(AuditLog.action_type.in_(action))
    if username.strip():
        pattern = f"%{username.strip().lower()}%"
        filters.append(or_(func.lower(AuditLog.username).like(pattern),
                           func.lower(AuditLog.detail).like(pattern)))
    if date_from:
        filters.append(AuditLog.occurred_at >= datetime.combine(date_from, time.min))
    if date_to:
        filters.append(AuditLog.occurred_at < datetime.combine(date_to + timedelta(days=1), time.min))

    total = db.scalar(select(func.count()).select_from(AuditLog).where(*filters))
    entries = db.scalars(
        select(AuditLog).where(*filters).order_by(AuditLog.audit_id.desc()).limit(limit).offset(offset)
    )
    return AuditPage(total=total, items=list(entries))
