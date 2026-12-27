# CLAUDE.md

Retail Sales BI: school project, team of 3. React (Vite) frontend + FastAPI backend + MySQL 8.
Scope is the 14 MVP requirements (R1–R14) in README.md, plus the audit log (team decision, 21 Dec 2026).
Ask before adding anything else outside them (forecasting, stock, promotions and alerts are out of scope).
Audit log: call `audit.record()` from `backend/audit.py` for any new important action (export, settings change...),
and add the action's label in `frontend/src/pages/AuditPage.jsx`. Never put a password or token in an entry.

## Run
- Backend (project root, venv active): `uvicorn backend.main:app --reload` → http://localhost:8000 (docs at /docs)
- Frontend: `cd frontend; npm run dev` → http://localhost:5173
- Create DB, tables, first admin: `python -m db.init_db`
- Sample data: `python -m scripts.generate_sample_data` (→ `data/generated/`, plus `_manifest.json` with expected clean totals)
- Frontend checks: `cd frontend; npm run lint; npm run build`

## Layout
- `backend/` FastAPI. Routers in `backend/routers/`. Every protected route uses
  `Depends(require_roles(...))` from `backend/deps.py`; never rely on the frontend to hide things.
  Errors are `HTTPException(status, "plain sentence for the user")`.
- `frontend/src/` React. Pages in `pages/`, shared UI in `components/`, all HTTP calls through
  `lib/api.js` (`apiFetch`), data loading through `lib/useApiData.js`, role → pages in
  `config/navigation.js`. Dashboard sections in `components/dashboard/`, dark/light mode in `theme/ThemeContext.jsx`.
- `backend/export.py` writes the dashboard as CSV, Excel or PDF from the data `routers/kpis.py` returns.
- `db/models.py` star schema + users + ETL tables. `db/session.py` connection (reads `.env`).
- `etl/source_format.py` sales file columns (shared by generator and ETL). `etl/pipeline.py` `run_load()` validates, cleans, loads and reconciles one file (R4/R5);
  `python -m etl.pipeline data/generated` loads every sample file. After any change to it, load the
  sample folder into a fresh DB and check the totals still equal `_manifest.json`.

## Do not change without asking
- The MySQL schema (`db/models.py`), `db/init_db.py`, `.env`, the data generator and its manifest.
- `app/auth.py` is a shim that keeps `db/init_db.py` working; the real code is `backend/security.py`.

## Conventions
- Database is MySQL 8: avoid reserved words as column names; SQL must also run on SQLite (used for quick tests).
- KPI formulas live only in `backend/routers/kpis.py` (and `docs/data-model.md`); dashboards never recompute them.
- UI: KPI strip top, charts middle, tables bottom. Use design tokens from `frontend/src/index.css`
  (`bg-surface`, `text-muted`, `border-line`, `bg-primary`...), not raw Tailwind colors.
  No shadows, gradients or icon boxes; radius at most 6px, spacing in multiples of 4px. Numbers, dates and IDs use `num`;
  statuses use `Status`. Text sizes only `text-xs/sm/base/lg/xl`. Check pages in dark and light mode. Every data view
  has a skeleton loading state, an empty state, and readable errors. Check pages at phone width.
- Secrets only in `.env` (gitignored). Never print or commit passwords.
