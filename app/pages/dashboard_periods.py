"""R12: compare periods (month vs. previous month)."""

import streamlit as st

from app.auth import require_role
from app.ui import not_built_yet

require_role("manager", "analyst")
st.title("Period comparison")

not_built_yet(
    "R12",
    [
        "Pick a month; compare with the previous month",
        "Each KPI with its change in value and %",
        "Chart: both months side by side",
    ],
)
