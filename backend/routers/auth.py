"""R1: log in with username and password."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend import audit
from backend.deps import get_current_user, get_db
from backend.schemas import LoginRequest, LoginResponse, UserOut
from backend.security import create_access_token, verify_password
from db.models import AppUser

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/login", response_model=LoginResponse)
def login(body: LoginRequest, db: Session = Depends(get_db)) -> LoginResponse:
    user = db.scalar(select(AppUser).where(AppUser.username == body.username.strip()))
    password_ok = verify_password(body.password, user.password_hash if user else None)
    if user is None or not password_ok or not user.is_active:
        # The person only learns "wrong username or password"; the admin sees the real reason.
        reason = ("No account with this username." if user is None
                  else "Wrong password." if not password_ok
                  else "The account is deactivated.")
        audit.record(db, "login_failed", user=user, username=body.username, detail=reason)
        db.commit()
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Wrong username or password.")
    audit.record(db, "login", user=user, detail=f"Logged in as {user.role}.")
    db.commit()
    return LoginResponse(
        access_token=create_access_token(user.user_id, user.role),
        user=UserOut.model_validate(user),
    )


@router.get("/me", response_model=UserOut)
def me(user: AppUser = Depends(get_current_user)) -> AppUser:
    return user
