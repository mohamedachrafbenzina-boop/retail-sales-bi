"""Database connection shared by the app, the ETL and the scripts."""

import os
from pathlib import Path

from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = PROJECT_ROOT / "data"

load_dotenv(PROJECT_ROOT / ".env")

_sqlite_fallback_url = f"sqlite:///{(DATA_DIR / 'retail_bi.db').as_posix()}"
DATABASE_URL = os.getenv("DATABASE_URL") or _sqlite_fallback_url

if DATABASE_URL.startswith("sqlite"):
    DATA_DIR.mkdir(exist_ok=True)

# pool_pre_ping: MySQL closes idle connections; check before reusing one.
engine = create_engine(DATABASE_URL, pool_pre_ping=True)
SessionLocal = sessionmaker(bind=engine, expire_on_commit=False)
