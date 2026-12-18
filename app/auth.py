"""Kept only so db/init_db.py keeps working unchanged. The real code is backend/security.py."""

from backend.security import hash_password

__all__ = ["hash_password"]
