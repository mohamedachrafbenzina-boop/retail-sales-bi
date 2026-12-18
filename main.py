"""App entry point.  Run:  streamlit run main.py

Shows the login page, then only the pages the user's role is allowed to see.
To add a page: create the file in app/pages/ and add it to PAGES_BY_ROLE below.
"""

import streamlit as st

from app.auth import current_user, log_out

st.set_page_config(page_title="Retail Sales BI", page_icon=":material/bar_chart:", layout="wide")


def page(file: str, title: str, icon: str) -> st.Page:
    return st.Page(f"app/pages/{file}", title=title, icon=f":material/{icon}:")


# Admin
users = page("admin_users.py", "Users", "group")
data_source = page("admin_data_source.py", "Data source & loads", "database")
# Data Analyst
import_data = page("analyst_import.py", "Import sales", "upload_file")
error_report = page("analyst_error_report.py", "Error report", "report")
dimensions = page("analyst_dimensions.py", "Dimensions", "category")
kpis = page("analyst_kpis.py", "KPI definitions", "functions")
# Dashboards (Sales Manager + Data Analyst)
executive = page("dashboard_executive.py", "Executive dashboard", "dashboard")
stores_products = page("dashboard_stores_products.py", "Stores & products", "storefront")
periods = page("dashboard_periods.py", "Period comparison", "compare_arrows")
export = page("dashboard_export.py", "Export", "download")

dashboards = [executive, stores_products, periods, export]

PAGES_BY_ROLE = {
    # TODO: open client question 2, does the Admin also need dashboards?
    "admin": {"Administration": [users, data_source]},
    "analyst": {"Data": [import_data, error_report, dimensions, kpis], "Dashboards": dashboards},
    "manager": {"Dashboards": dashboards},
}

user = current_user()

if user is None:
    navigation = st.navigation([page("login.py", "Log in", "login")])
else:
    with st.sidebar:
        st.write(f"**{user['full_name']}**")
        st.caption(user["role"].capitalize())
        if st.button("Log out", icon=":material/logout:"):
            log_out()
            st.rerun()
    navigation = st.navigation(PAGES_BY_ROLE[user["role"]])

navigation.run()
