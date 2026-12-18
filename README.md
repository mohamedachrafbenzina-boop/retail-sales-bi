# Retail Sales BI

A Business Intelligence web app for a multi-store retail chain. Sales files (CSV/Excel) are
imported, cleaned and stored in a star-schema database, then shown as KPI dashboards.

**Stack:** Python · Streamlit · SQLAlchemy · MySQL 8 (managed with MySQL Workbench)

## Roles
| Role | Can do |
|---|---|
| Admin | Manage users, configure the data source, watch loads |
| Data Analyst | Import and clean data, manage dimensions, define KPIs, use dashboards |
| Sales Manager | Use dashboards, filters, comparisons, exports (read-only) |

## Setup (Windows, PowerShell)

**1. Database.** Start your MySQL server (MySQL Workbench, or `net start MySQL80` in an
admin terminal). If you also have WAMP, run only one MySQL at a time: both use port 3306.
The `retail_bi` database is created for you in step 3.

**2. Project.**
```powershell
git clone <repo-url>
cd retail-sales-bi
py -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
```

Open `.env`: put your MySQL password in `DATABASE_URL` and choose an `ADMIN_PASSWORD`.

**3. Create the tables and run.**
```powershell
python -m db.init_db
streamlit run main.py
```

The app opens at http://localhost:8501. Log in with the admin account from `.env`.
The tables are now visible in MySQL Workbench under `retail_bi`.

**4. Generate the sample sales files.**
```powershell
python -m scripts.generate_sample_data
```
This writes 144 files (8 stores × 18 months, about 104k lines) to `data/generated/`.
Everyone gets the same files (fixed seed). About 3% of rows are broken on purpose
for the cleaning step to catch; `data/generated/_manifest.json` says how many of
each kind, and the exact totals `fact_sales` should have after a correct load.
Use `--scale 0.1` for a small, fast set while developing.

Each teammate has their own local database, so data is not shared. Everyone can
rebuild the same data from `scripts/generate_sample_data.py`.

## Project structure
```
main.py                 App entry point: login + which pages each role sees
app/
  auth.py               Login, password hashing, require_role()
  ui.py                 Shared UI helpers
  pages/                One file per page (admin_*, analyst_*, dashboard_*)
db/
  models.py             All tables (star schema, users, ETL logs)
  session.py            Database connection
  init_db.py            Creates tables + first admin
etl/
  source_format.py      Columns of a sales file (shared contract)
  pipeline.py           Import, validate, clean, load
scripts/
  generate_sample_data.py   Fake sales files for development and demo
docs/
  data-model.md         Tables and KPI formulas
```

## Requirements → code
| ID | Requirement | Where |
|---|---|---|
| R1 | Log in | `app/auth.py`, `app/pages/login.py` ✅ |
| R2 | Manage users | `app/pages/admin_users.py` |
| R3 | Data source + load status | `app/pages/admin_data_source.py` |
| R4 | Import sales files | `app/pages/analyst_import.py`, `etl/pipeline.py` |
| R5 | Validate, clean, error report | `etl/pipeline.py`, `app/pages/analyst_error_report.py` |
| R6 | Manage dimensions | `app/pages/analyst_dimensions.py` |
| R7 | Define KPIs | `app/pages/analyst_kpis.py`, `docs/data-model.md` |
| R8 | Build and publish dashboards | `app/pages/dashboard_*.py` |
| R9 | Executive dashboard | `app/pages/dashboard_executive.py` |
| R10, R11 | Store ranking, best/worst products | `app/pages/dashboard_stores_products.py` |
| R12 | Period comparison | `app/pages/dashboard_periods.py` |
| R13 | Filters | all `dashboard_*` pages |
| R14 | Export PDF / Excel / CSV | `app/pages/dashboard_export.py` |

Each unbuilt page shows a checklist of what it needs. Pick one, build it, delete the
`not_built_yet(...)` call.

## How we work
1. Take a task in ClickUp and set yourself as assignee.
2. Create a branch from `main`: `feature/r4-import`, `feature/r9-executive-dashboard`...
3. Commit often with clear messages.
4. Open a pull request and paste the ClickUp task link. Someone else reviews it.
5. Merge into `main` only through a pull request. Never push directly to `main`.

Rules:
- Every page starts with `require_role(...)`.
- All KPI numbers come from one shared place, so dashboards never disagree.
- Never commit `.env`, passwords or generated data files.
