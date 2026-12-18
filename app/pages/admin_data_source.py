"""R3: Admin configures the data source (CSV/Excel folder) and monitors load status."""

import streamlit as st

from app.auth import require_role
from app.ui import not_built_yet

require_role("admin")
st.title("Data source & loads")

not_built_yet(
    "R3",
    [
        "Form to set the source folder and type (table: data_source)",
        "Table of recent loads: file, date, status, rows read / loaded / rejected (table: etl_load_log)",
        "Highlight failed and partial loads",
    ],
)
