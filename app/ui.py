"""Small UI helpers shared by pages."""

import streamlit as st


def not_built_yet(requirement: str, todo: list[str]) -> None:
    """Placeholder shown on pages nobody has built yet. Delete the call when you build the page."""
    st.info(f"Not built yet ({requirement}).", icon=":material/construction:")
    st.markdown("\n".join(f"- [ ] {item}" for item in todo))
