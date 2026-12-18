"""R4: Data Analyst imports sales files (CSV/Excel). Cleaning logic lives in etl/."""

import streamlit as st

from app.auth import require_role
from app.ui import not_built_yet

require_role("analyst")
st.title("Import sales")

not_built_yet(
    "R4",
    [
        "Upload a CSV or Excel file (st.file_uploader)",
        "Preview the first rows",
        "Run the ETL: etl/pipeline.py -> run_load()",
        "Show the result: rows loaded / rejected, link to the error report",
    ],
)
