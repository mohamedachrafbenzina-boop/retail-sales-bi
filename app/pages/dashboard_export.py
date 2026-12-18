"""R14: export reports to PDF and Excel/CSV."""

import streamlit as st

from app.auth import require_role
from app.ui import not_built_yet

require_role("manager", "analyst")
st.title("Export")

not_built_yet(
    "R14",
    [
        "Export the filtered data to Excel and CSV (st.download_button)",
        "Export a KPI summary report to PDF",
    ],
)
