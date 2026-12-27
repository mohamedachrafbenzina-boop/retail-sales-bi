"""Audit log: record who did what, and when (Admin sees it on /audit).

Call `record()` inside the request, then commit with the change it describes, so an action
and its audit entry are saved together or not at all. Never put a password or token in `detail`.
"""

from sqlalchemy.orm import Session

from db.models import AppUser, AuditLog

# Every action we record. The frontend has a label for each (frontend/src/pages/AuditPage.jsx).
ACTIONS = (
    "login",
    "login_failed",
    "user_created",
    "user_updated",
    "user_deactivated",
    "user_reactivated",
    "password_reset",
    "file_imported",
    "import_failed",
    "row_corrected",
    "dashboard_exported",
    "errors_exported",
)

DETAIL_MAX = 500
USERNAME_MAX = 50


def record(db: Session, action: str, *, user: AppUser | None = None,
           username: str | None = None, detail: str = "") -> None:
    """Add one audit entry to the session. `username` is for when there is no user (unknown login)."""
    if action not in ACTIONS:
        raise ValueError(f"Unknown audit action: {action}")
    name = user.username if user is not None else (username or "").strip() or "(empty)"
    db.add(AuditLog(
        user_id=user.user_id if user is not None else None,
        username=name[:USERNAME_MAX],
        action_type=action,
        detail=detail[:DETAIL_MAX],
    ))
