"""Request dependencies: database session, current user, role checks.

Every route that needs a login declares `Depends(require_roles(...))`: the server
refuses the request whatever the frontend shows or hides.
"""

from collections.abc import Callable, Iterator

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from backend.security import decode_access_token
from db.models import AppUser
from db.session import SessionLocal

ADMIN, ANALYST, MANAGER = "admin", "analyst", "manager"

_bearer = HTTPBearer(auto_error=False)


def get_db() -> Iterator[Session]:
    with SessionLocal() as session:
        yield session


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer),
    db: Session = Depends(get_db),
) -> AppUser:
    not_logged_in = HTTPException(
        status.HTTP_401_UNAUTHORIZED,
        "Your session has ended. Please log in again.",
        headers={"WWW-Authenticate": "Bearer"},
    )
    if credentials is None:
        raise not_logged_in
    user_id = decode_access_token(credentials.credentials)
    user = db.get(AppUser, user_id) if user_id is not None else None
    if user is None or not user.is_active:
        raise not_logged_in
    return user


def require_roles(*roles: str) -> Callable[..., AppUser]:
    def check(user: AppUser = Depends(get_current_user)) -> AppUser:
        if user.role not in roles:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "You don't have access to this.")
        return user

    return check
