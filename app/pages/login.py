"""R1: log in with username and password."""

import streamlit as st

from app.auth import authenticate, log_in

st.title("Retail Sales BI")
st.caption("Log in to continue.")

with st.form("login"):
    username = st.text_input("Username")
    password = st.text_input("Password", type="password")
    submitted = st.form_submit_button("Log in", type="primary")

if submitted:
    user = authenticate(username, password)
    if user is None:
        st.error("Wrong username or password.")
    else:
        log_in(user)
        st.rerun()
