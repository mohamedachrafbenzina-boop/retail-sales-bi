"""R10 + R11: store ranking, best and worst products."""

import streamlit as st

from app.auth import require_role
from app.ui import not_built_yet

require_role("manager", "analyst")
st.title("Stores & products")

not_built_yet(
    "R10, R11",
    [
        "Store ranking by revenue and margin (bar chart + table)",
        "Top 10 and bottom 10 products, switchable between revenue / quantity / margin",
        "Same filters as the executive dashboard",
    ],
)
