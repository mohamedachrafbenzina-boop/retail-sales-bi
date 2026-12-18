"""Login, password hashing and role checks (R1)."""

import bcrypt
import streamlit as st
from sqlalchemy import select

from db.models import AppUser
from db.session import SessionLocal

SESSION_KEY = "user"

# Compared against when the username does not exist, so a wrong username
# takes as long as a wrong password and does not reveal which accounts exist.
_DUMMY_HASH = bcrypt.hashpw(b"not-a-real-password", bcrypt.gensalt()).decode()


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


def verify_password(password: str, password_hash: str) -> bool:
    return bcrypt.checkpw(password.encode(), password_hash.encode())


def authenticate(username: str, password: str) -> dict | None:
    """Return the user as a dict if the credentials are valid and the account is active."""
    with SessionLocal() as session:
        user = session.scalar(select(AppUser).where(AppUser.username == username.strip()))

    if user is None:
        verify_password(password, _DUMMY_HASH)
        return None
    if not user.is_active or not verify_password(password, user.password_hash):
        return None

    return {
        "user_id": user.user_id,
        "username": user.username,
        "full_name": user.full_name,
        "role": user.role,
    }


def current_user() -> dict | None:
    return st.session_state.get(SESSION_KEY)


def log_in(user: dict) -> None:
    st.session_state[SESSION_KEY] = user


def log_out() -> None:
    st.session_state.pop(SESSION_KEY, None)


def require_role(*roles: str) -> dict:
    """Stop the page unless the logged-in user has one of `roles`. Call at the top of every page."""
    user = current_user()
    if user is None or user["role"] not in roles:
        st.error("You don't have access to this page.")
        st.stop()
    return user
