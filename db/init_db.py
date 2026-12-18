"""Create all tables and the first admin account.

Run from the project root:  python -m db.init_db
Safe to run again: existing tables and users are left alone.
"""

import os
import sys

from sqlalchemy import select

from app.auth import hash_password
from db.models import AppUser, Base
from db.session import DATABASE_URL, SessionLocal, engine


def create_tables() -> None:
    Base.metadata.create_all(engine)
    print(f"Tables ready ({DATABASE_URL.split('://')[0]}).")


def create_first_admin() -> None:
    with SessionLocal() as session:
        if session.scalar(select(AppUser.user_id).limit(1)) is not None:
            print("Users already exist, no admin created.")
            return

        username = os.getenv("ADMIN_USERNAME") or "admin"
        password = os.getenv("ADMIN_PASSWORD")
        if not password:
            sys.exit("Set ADMIN_PASSWORD in .env, then run this again.")

        session.add(
            AppUser(
                username=username,
                password_hash=hash_password(password),
                full_name="Administrator",
                role="admin",
            )
        )
        session.commit()
        print(f"Admin account '{username}' created.")


if __name__ == "__main__":
    create_tables()
    create_first_admin()
