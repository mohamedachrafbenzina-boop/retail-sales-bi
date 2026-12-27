# Retail Sales BI

A Business Intelligence web app for a multi-store retail chain. Sales files (CSV/Excel) are
imported, cleaned and stored in a star-schema database, then shown as KPI dashboards.

```
React frontend (Vite)  ──HTTP/JSON──►  FastAPI backend  ──►  MySQL 8
 frontend/  :5173                      backend/  :8000        retail_bi
```

**Stack:** React · Vite · Tailwind CSS · React Router · Recharts — FastAPI · SQLAlchemy · JWT — MySQL 8

## Roles
| Role | Can do | Pages |
|---|---|---|
| Admin | Manage users, watch data loads, read the audit log | `/admin`, `/audit` |
| Data Analyst | Import and clean data, see error reports, use dashboards | `/analyst`, `/dashboard` |
| Sales Manager | Use dashboards, filters, comparisons, exports (read-only) | `/dashboard` |

Roles are enforced **on the server**: every API route checks the role in the login token.
The frontend only hides what a role can't use.

## Setup (Windows, PowerShell)

You need Python 3.12+, Node.js 20+, and MySQL 8 running (MySQL Workbench, or
`net start MySQL80` in an admin terminal). If you also have WAMP, run only one MySQL at a time.

**1. Backend**
```powershell
git clone <repo-url>
cd retail-sales-bi
py -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
```
Open `.env`: put your MySQL password in `DATABASE_URL`, set `JWT_SECRET` and `ADMIN_PASSWORD`.

```powershell
python -m db.init_db                    # creates the retail_bi database, tables and admin account
python -m scripts.generate_sample_data  # sample sales files in data/generated/
python -m etl.pipeline data/generated    # load them all into MySQL (about 1 minute)
```

**2. Frontend**
```powershell
cd frontend
npm install
```

## Run (two terminals)

**Terminal 1, backend** (from the project root, venv activated):
```powershell
uvicorn backend.main:app --reload
```
API on http://localhost:8000. Interactive API docs: http://localhost:8000/docs

**Terminal 2, frontend:**
```powershell
cd frontend
npm run dev
```
App on http://localhost:5173. Log in as `admin` with the password from `.env`.

## Project structure
```
backend/
  main.py               FastAPI app, CORS, /health
  security.py           Password hashing (bcrypt), login tokens (JWT)
  deps.py               DB session, current user, require_roles()
  schemas.py            Request/response shapes
  audit.py              record() an action in the audit log
  export.py             Writes the dashboard as CSV, Excel or PDF
  routers/              auth, users, etl, dimensions, kpis, audit
frontend/
  src/pages/            LoginPage, AdminPage, AuditPage, AnalystPage, DashboardPage
  src/components/       Design system: Button, Field, Card, KpiStrip, DataTable, Status...
  src/components/dashboard/  Filters, charts, rankings, comparison, export buttons
  src/theme/            Dark and light mode (ThemeProvider, useTheme)
  src/config/navigation.js   Which role sees which page
  src/lib/api.js        All calls to the backend
  src/index.css         Design tokens (colors for both themes, fonts, text sizes)
db/
  models.py             All tables (star schema, users, ETL logs)
  session.py            Database connection
  init_db.py            Creates database, tables and first admin
etl/
  source_format.py      Columns of a sales file (shared contract)
  pipeline.py           Import, validate, clean, load, reconcile (R4, R5)
scripts/
  generate_sample_data.py   152 sample files, ~110k lines, 3% dirty on purpose
docs/
  data-model.md         Tables and KPI formulas
```

## Sample data
`python -m scripts.generate_sample_data` writes 152 files (8 stores × 19 months, ~110k lines)
to `data/generated/`. Sales run from 1 June 2025 to 20 December 2026; December stops early, like a
live system that only has sales up to yesterday. Same seed, same files on every laptop. About 3% of rows are broken on
purpose for the cleaning to catch; `data/generated/_manifest.json` lists how many of each and
the exact totals `fact_sales` should have after a correct load. Use `--scale 0.1` for a small set.

## Import rules (R4, R5)
Each row is checked in this order; the first problem found rejects it into the error report:

| error_type | Rejected when |
|---|---|
| `missing_field` | A required column is empty |
| `invalid_date` | `sale_date` isn't a real YYYY-MM-DD date, or `sale_time` isn't HH:MM:SS |
| `invalid_number` | Text where a number belongs, a negative price/cost/discount, quantity 0, `is_return` not 0/1, a return with positive quantity |
| `negative_quantity` | Quantity below zero on a sale (returns, `is_return = 1`, must be negative) |
| `duplicate` | Same `transaction_id` + `product_code` earlier in the file, or already loaded by an earlier import |
| `file_error` | The whole file: missing columns, unreadable, no rows, or the reconciliation check failed |

A file loads in one transaction: after inserting, the rows and `SUM(sales_amount)` in `fact_sales` for that load must equal the good rows of the file, or nothing is kept. Re-importing a file is safe: every row is rejected as a duplicate. Loading all of `data/generated/` must give exactly the totals in `_manifest.json`.

A Data Analyst can **fix a rejected row** from the error report: the corrected row goes through the same checks, is loaded into its original load, and the error row is kept with type `corrected`.

## Requirements → code
| ID | Requirement | Backend | Frontend | Status |
|---|---|---|---|---|
| R1 | Log in | `routers/auth.py` | `LoginPage` | ✅ |
| R2 | Manage users | `routers/users.py` | `AdminPage` | ✅ create, edit, (de)activate, reset password |
| R3 | Data source + load status | `routers/etl.py` `/etl/loads` | `AdminPage` load monitor | 🟡 monitor done, source config to do |
| R4 | Import sales files | `routers/etl.py` `/etl/import`, `etl/pipeline.py` | `AnalystPage` | ✅ |
| R5 | Validate, clean, error report, fix rejected rows | `etl/pipeline.py`, `/etl/loads/{id}/errors`, `/etl/errors/{id}/correct` | `AnalystPage` | ✅ matches the manifest exactly |
| R6 | Manage dimensions | `routers/dimensions.py` | — | 🟡 read-only API |
| R7 | Define KPIs | `routers/kpis.py` | — | ✅ formulas and API, 🟡 no page listing them yet |
| R8 | Build and publish dashboards | — | `DashboardPage` | 🟡 |
| R9 | Executive dashboard | `/kpis/summary`, `/kpis/trend` | `DashboardPage`, `dashboard/TrendChart` | ✅ |
| R10, R11 | Store ranking, best/worst products | `/kpis/stores`, `/kpis/products` | `dashboard/StoreChart`, `dashboard/Rankings` | ✅ click a store to filter |
| R12 | Period comparison | `/kpis/comparison` | `dashboard/PeriodComparison` | ✅ previous period or last year |
| R13 | Filters | params of every `/kpis` route | `DashboardPage` | ✅ date, store, category |
| R14 | Export PDF / Excel / CSV | `/kpis/export`, `backend/export.py` | `dashboard/ExportButtons` | ✅ follows the filters |
| — | Audit log (team addition) | `backend/audit.py`, `routers/audit.py` `/audit` | `AuditPage` | ✅ logins, user changes, imports, row fixes, exports |

## UI/UX rules (apply to every page)
1. **Visual hierarchy:** KPI strip at the top, charts in the middle, tables at the bottom.
2. **One design system:** use the components in `src/components/` and the tokens in
   `src/index.css` (`bg-surface`, `text-muted`, `border-line`, `bg-primary`...). No Bootstrap, no one-off colors,
   shadows or gradients. Numbers, dates and IDs use the `num` class. Check dark **and** light mode.
3. **Role-based navigation:** add pages to `src/config/navigation.js` with their roles.
4. **Loading and empty states:** skeletons while loading (`loading` prop), an `EmptyState`
   that says why it's empty and what to do.
5. **Feedback:** inline field errors, toasts after actions, readable error messages
   (the backend returns `{"detail": "plain sentence"}`).
6. **Responsive:** check every page at phone width; filters stay usable, nothing scrolls sideways.

## How we work
**Start by reading [`docs/PROGRESS.md`](docs/PROGRESS.md)**: what is done, by whom, where the code is,
and who to tell before you change something that other work depends on.

1. Take a task in ClickUp and set yourself as assignee.
2. Create a branch from `main`: `feature/r4-import`, `feature/r10-store-ranking`...
3. Commit often with clear messages.
4. Open a pull request and paste the ClickUp task link. Someone else reviews it.
5. Merge into `main` only through a pull request. GitHub asks the owner of any file you touched
   to review (`.github/CODEOWNERS`).
6. In the same pull request, add what you built to `docs/PROGRESS.md`.

Never commit `.env`, passwords or generated data files.
