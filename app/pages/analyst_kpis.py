"""R7: KPI definitions (revenue, margin, average basket). Formulas in docs/data-model.md."""

import streamlit as st

from app.auth import require_role
from app.ui import not_built_yet

require_role("analyst")
st.title("KPI definitions")

not_built_yet(
    "R7",
    [
        "Write the KPI queries in one module (e.g. analytics/kpis.py) so every dashboard uses the same numbers",
        "Show each KPI: name, formula, current value",
        "Check values against a manual calculation on the sample data",
    ],
)
