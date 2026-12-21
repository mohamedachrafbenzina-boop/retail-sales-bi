"""R2: Admin creates, edits and deactivates users and assigns a role."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend import audit
from backend.deps import ADMIN, get_db, require_roles
from backend.schemas import PasswordReset, UserCreate, UserOut, UserUpdate
from backend.security import hash_password
from db.models import AppUser

router = APIRouter(prefix="/users", tags=["users"])


@router.get("", response_model=list[UserOut])
def list_users(
    db: Session = Depends(get_db), _: AppUser = Depends(require_roles(ADMIN))
) -> list[AppUser]:
    return list(db.scalars(select(AppUser).order_by(AppUser.username)))


@router.post("", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def create_user(
    body: UserCreate,
    db: Session = Depends(get_db),
    admin: AppUser = Depends(require_roles(ADMIN)),
) -> AppUser:
    if db.scalar(select(AppUser.user_id).where(AppUser.username == body.username)):
        raise HTTPException(status.HTTP_409_CONFLICT, f"The username '{body.username}' is taken.")
    user = AppUser(
        username=body.username,
        full_name=body.full_name,
        role=body.role,
        password_hash=hash_password(body.password),
    )
    db.add(user)
    audit.record(db, "user_created", user=admin,
                 detail=f"Created {body.role} account '{body.username}' ({body.full_name}).")
    db.commit()
    db.refresh(user)
    return user


@router.patch("/{user_id}", response_model=UserOut)
def update_user(
    user_id: int,
    body: UserUpdate,
    db: Session = Depends(get_db),
    admin: AppUser = Depends(require_roles(ADMIN)),
) -> AppUser:
    user = db.get(AppUser, user_id)
    if user is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "User not found.")
    if user.user_id == admin.user_id and (body.is_active is False or body.role not in (None, ADMIN)):
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            "You can't deactivate your own account or remove your own admin role.",
        )
    changes = describe_changes(user, body)
    for field, value in body.model_dump(exclude_none=True).items():
        setattr(user, field, value)
    if changes:
        action = ("user_deactivated" if body.is_active is False and changes.get("is_active")
                  else "user_reactivated" if body.is_active and changes.get("is_active")
                  else "user_updated")
        audit.record(db, action, user=admin,
                     detail=f"'{user.username}': " + "; ".join(changes.values()) + ".")
    db.commit()
    db.refresh(user)
    return user


@router.post("/{user_id}/password", status_code=status.HTTP_204_NO_CONTENT)
def reset_password(
    user_id: int,
    body: PasswordReset,
    db: Session = Depends(get_db),
    admin: AppUser = Depends(require_roles(ADMIN)),
) -> None:
    """The admin sets a new temporary password (the old one stops working at once)."""
    user = db.get(AppUser, user_id)
    if user is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "User not found.")
    user.password_hash = hash_password(body.password)
    audit.record(db, "password_reset", user=admin,
                 detail=f"Set a new temporary password for '{user.username}'.")
    db.commit()


def describe_changes(user: AppUser, body: UserUpdate) -> dict[str, str]:
    """What this edit really changes, in words, for the audit log. Empty if nothing changes."""
    changes = {}
    if body.full_name is not None and body.full_name != user.full_name:
        changes["full_name"] = f"name '{user.full_name}' -> '{body.full_name}'"
    if body.role is not None and body.role != user.role:
        changes["role"] = f"role {user.role} -> {body.role}"
    if body.is_active is not None and body.is_active != user.is_active:
        changes["is_active"] = "reactivated" if body.is_active else "deactivated"
    return changes
