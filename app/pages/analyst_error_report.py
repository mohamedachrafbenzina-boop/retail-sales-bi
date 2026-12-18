"""R5: error report per load (rejected rows and why)."""

import streamlit as st

from app.auth import require_role
from app.ui import not_built_yet

require_role("analyst")
st.title("Error report")

not_built_yet(
    "R5",
    [
        "Pick a load (table: etl_load_log)",
        "Summary by error type: duplicate, missing_field, invalid_date, negative_quantity...",
        "Table of rejected rows (table: etl_error_row)",
        "Download the report as CSV",
    ],
)
