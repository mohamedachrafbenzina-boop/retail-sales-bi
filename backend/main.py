"""FastAPI app.  Run from the project root:  uvicorn backend.main:app --reload

Interactive API docs: http://localhost:8000/docs
"""

import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text

from backend.routers import audit, auth, dashboards, dimensions, etl, kpis, sources, users
from db.session import engine

app = FastAPI(
    title="Retail Sales BI API",
    description="Backend for the Retail Sales BI web app. Log in with POST /auth/login.",
    version="0.1.0",
)

FRONTEND_ORIGINS = os.getenv("FRONTEND_ORIGINS", "http://localhost:5173").split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in FRONTEND_ORIGINS],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["Authorization", "Content-Type"],
)

for router in (auth.router, users.router, etl.router, sources.router, dimensions.router, kpis.router,
               dashboards.router, audit.router):
    app.include_router(router)


@app.get("/health", tags=["health"])
def health() -> JSONResponse:
    """Is the API up, and can it reach the database?"""
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
    except Exception:  # noqa: BLE001  (any database failure means "not healthy")
        return JSONResponse({"status": "error", "database": "unreachable"}, status_code=503)
    return JSONResponse({"status": "ok", "database": engine.dialect.name})
