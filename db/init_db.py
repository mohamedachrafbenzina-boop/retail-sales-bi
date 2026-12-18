"""Create the database (MySQL), all tables and the first admin account.

Run from the project root:  python -m db.init_db
Safe to run again: existing tables and users are left alone.
"""

import os
import sys

from sqlalchemy import create_engine, make_url, select, text

from app.auth import hash_password
from db.models import AppUser, Base
from db.session import DATABASE_URL, SessionLocal, engine


def create_database_if_missing() -> None:
    url = make_url(DATABASE_URL)
    if url.get_backend_name() != "mysql":
        return
    # Connect to a database that always exists, since ours may not yet.
    server = create_engine(url.set(database="information_schema"))
    with server.begin() as connection:
        connection.execute(
            text(
                f"CREATE DATABASE IF NOT EXISTS `{url.database}` "
                "CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
            )
        )
    server.dispose()
    print(f"Database '{url.database}' ready.")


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
    create_database_if_missing()
    create_tables()
    create_first_admin()
