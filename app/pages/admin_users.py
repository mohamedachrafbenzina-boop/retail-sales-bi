"""R2: Admin creates, edits and deactivates users and assigns a role."""

import pandas as pd
import streamlit as st
from sqlalchemy import select

from app.auth import require_role
from app.ui import not_built_yet
from db.models import AppUser
from db.session import SessionLocal

require_role("admin")
st.title("Users")

with SessionLocal() as session:
    users = session.scalars(select(AppUser).order_by(AppUser.username)).all()

st.dataframe(
    pd.DataFrame(
        [
            {
                "Username": u.username,
                "Name": u.full_name,
                "Role": u.role,
                "Active": u.is_active,
                "Created": u.created_at,
            }
            for u in users
        ]
    ),
    hide_index=True,
    width="stretch",
)

not_built_yet(
    "R2",
    [
        "Create a user (username, full name, role, temporary password)",
        "Edit a user's name and role",
        "Deactivate / reactivate a user (an admin can't deactivate themself)",
        "Validate input: unique username, password minimum length",
    ],
)
