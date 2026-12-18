"""R9 (+ R13 filters): executive dashboard."""

import streamlit as st

from app.auth import require_role
from app.ui import not_built_yet

require_role("manager", "analyst")
st.title("Executive dashboard")

not_built_yet(
    "R9, R13",
    [
        "KPI cards: revenue, margin, margin %, quantity, transactions, average basket",
        "Revenue trend chart by month",
        "Filters: date range, store, category, product (shared with the other dashboards)",
        "Loads in under 5 seconds",
    ],
)
