"""R6: Data Analyst manages dimensions (products, categories, stores)."""

import streamlit as st

from app.auth import require_role
from app.ui import not_built_yet

require_role("analyst")
st.title("Dimensions")

not_built_yet(
    "R6",
    [
        "Stores tab: list, add, edit, deactivate (table: dim_store)",
        "Products tab: list, add, edit, change category, deactivate (table: dim_product)",
        "Categories: list distinct categories, rename a category",
    ],
)
