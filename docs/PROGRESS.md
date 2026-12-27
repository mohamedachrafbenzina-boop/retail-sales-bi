# Progress log

What is built, who built it, where the code is, how it was checked, and **what else breaks or
changes if you touch it**. Read this before starting a task. Update it in the same pull request
when you finish one.

Last update: 27 Dec 2026

## Team

| Person | GitHub | Role in the project |
|---|---|---|
| Achraf Benzina | @mohamedachrafbenzina-boop | Repo setup, backend, frontend base, import pipeline (Sprint 1) |
| Syrine Dahmen | @syrinedahmen755-ux | ClickUp planning: user stories and sprints |
| Yossri | _(add when invited)_ | _(Sprint 2 tasks, to split in ClickUp)_ |

## Status at a glance

| Req | What | Status | Done by |
|---|---|---|---|
| R1 | Log in (3 roles) | ✅ | Achraf |
| R2 | Manage users | ✅ create, edit, (de)activate, reset password | Achraf |
| R3 | Data source + load status | 🟡 load monitor ✅ · **source settings open** | Achraf |
| R4 | Import sales files (CSV / Excel) | ✅ | Achraf |
| R5 | Validate, clean, error report, reconciliation | ✅ incl. fixing rejected rows | Achraf |
| R6 | Manage dimensions (stores, products) | 🟡 read-only API · **edit open** | Achraf (API) |
| R7 | Define KPIs | ✅ formulas + `/kpis/summary` · KPI page open | Achraf |
| R8 | Build and publish dashboards | ⬜ open | |
| R9 | Executive dashboard | ✅ KPI strip + monthly trend | Achraf |
| R10, R11 | Store ranking, best/worst products | ✅ | Achraf |
| R12 | Period comparison | ✅ previous period or last year | Achraf |
| R13 | Filters | ✅ date, store, category | Achraf |
| R14 | Export PDF / Excel / CSV | ✅ | Achraf |
| — | Audit log | ✅ not in the brief, added by team decision (21 Dec) | Achraf |

## ClickUp ↔ code (Sprint 1)

| ClickUp task | Status | Subtasks done |
|---|---|---|
| Admin login | ✅ complete | 5/5 |
| Data Analyst login | ✅ complete | 5/5 |
| Sales Manager login | ✅ complete | 5/5 |
| Import sales data from CSV/Excel | ✅ complete | 6/6 |
| Manage users (create, edit, deactivate, reset password) | ✅ code done (mark in ClickUp) | 6/6 |
| Validate and clean data + error report | ✅ code done (mark in ClickUp) | 6/6 |
| View audit logs | ✅ code done (mark in ClickUp) | 5/5 |

Sprint 2: the code for the trend, rankings, period comparison and export (R9–R12, R14) is done.
Still open: R8 publish, the KPI definitions page (R7), source settings (R3), editing dimensions (R6).

---

## What was built, in order

By Achraf Benzina (with Claude Code). Each line is a commit on `main`.

| Commit | What |
|---|---|
| `98b7058` | Project base: star schema, users, ETL tables, first login |
| `7529a16` | Database switched to **MySQL 8** (the team uses MySQL Workbench) |
| `367a001` | `python -m db.init_db` creates the `retail_bi` database itself |
| `8c7d8e9` | Sample data generator: 144 files, 3% bad rows on purpose, `_manifest.json` with the expected totals |
| `36b8208` | Streamlit replaced by **React (Vite) frontend + FastAPI backend**; login, roles, users, KPI API, design system |
| `1602102` | **Import pipeline (R4/R5)**: validate, clean, load, reconcile |
| `9859077` | Add-user form says clearly why it won't submit |
| `49aab91` | Load tables show each file's sales period; statuses in plain words |
| `f6eda94` | This progress log, CODEOWNERS, pull request template |
| 21 Dec | **Sprint 1 closed:** edit user + reset password (R2), fix and load rejected rows (R5), shared `Dialog` component |
| 21 Dec | December 2026 sample sales; team guide (`docs/TEAM_GUIDE.md`) |
| 21 Dec | **Audit log**: `audit_log` table, recording, `/audit` page for the Admin |
| 27 Dec | **New design** with dark and light mode, and the full **executive dashboard**: trend, store and product rankings, period comparison, export |

---

## Details per feature

### 1. Database (star schema)
- **What:** `fact_sales` (one row per product line of a receipt) + `dim_date`, `dim_store`, `dim_product`;
  `app_user`; `etl_load_log` (one row per imported file); `etl_error_row` (each rejected row and why); `data_source` (R3, not used yet).
- **Code:** `db/models.py`, connection in `db/session.py`, setup in `db/init_db.py`. Formulas in `docs/data-model.md`.
- **⚠️ Affects everyone.** Changing a table changes the import, every API and every dashboard.
  **Ask the team first.** Avoid MySQL reserved words as column names (we hit `row_number`).

### 2. Login and roles (R1) — ClickUp: Admin / Analyst / Manager login
- **What:** one login page for all 3 roles. Each role lands on its own page and only sees its own menu:
  Admin → Users & loads · Data Analyst → Import & errors + Executive dashboard · Sales Manager → Executive dashboard.
- **How:** passwords hashed with bcrypt; login returns a JWT token (8 h); **every API route checks the role on the server**.
- **Code:** `backend/routers/auth.py`, `backend/security.py`, `backend/deps.py` (`require_roles`),
  `frontend/src/pages/LoginPage.jsx`, `frontend/src/auth/`, `frontend/src/config/navigation.js`.
- **Tested:** 55 API checks (wrong password, unknown user, deactivated user, missing/fake token, every role × every endpoint) + browser.
- **⚠️ If you add a page:** add it to `config/navigation.js` with its roles, and wrap it in `RequireRole`.
  **If you add an API route:** protect it with `Depends(require_roles(...))`. Never rely on hiding a button.

### 3. User management (R2) — ClickUp: Manage users
- **Done:** add-user form + users table on `/admin`; `POST /users`, `PATCH /users/{id}` (name, role, activate/deactivate),
  `POST /users/{id}/password` (admin sets a new temporary password; the old one stops working at once).
  **Edit** button on each user opens a dialog: full name, role, optional new password.
  Rules: username 3–50 characters, no spaces (`letters numbers . - _`), full name required, password ≥ 8, role one of 3.
  An admin can't deactivate or demote themself. Duplicate username → "username is taken".
- **Code:** `frontend/src/pages/AdminPage.jsx`, `backend/routers/users.py`, `backend/schemas.py` (`UserCreate`, `UserUpdate`).
- **Tested:** 13 API checks (edit, blank name refused, own role locked, 403 for non-admins, 404, short password,
  old password stops working, new one works) + browser.
- **Not built (not in the brief):** users changing their own password; ending sessions already open after a reset (tokens last 8 h).
- **⚠️ The validation rules live in two places**: `validateUser()` in `AdminPage.jsx` and `UserCreate` in `backend/schemas.py`. Change both together.

### 4. Import (R4) — ClickUp: Import sales data
- **What:** on `/analyst` a Data Analyst drops a `.csv` or `.xlsx` file (≤ 50 MB). It is saved to `data/uploads/`
  (not in git) and loaded by the pipeline. A toast says how many rows were loaded and rejected.
- **Code:** `backend/routers/etl.py` (`POST /etl/import`), `etl/pipeline.py` (`run_load`), `frontend/src/pages/AnalystPage.jsx`.
- **Load everything at once:** `python -m etl.pipeline data/generated` (about 1 minute).
- **⚠️ The file columns are a contract** in `etl/source_format.py`, shared by the generator and the import. Change it in that one place, and re-run both.

### 5. Validation, cleaning, error report, reconciliation (R5) — ClickUp: Validate and clean data
- **What:** each row is checked; the first problem rejects it into the error report:

  | Type | Rejected when |
  |---|---|
  | `missing_field` | a required column is empty |
  | `invalid_date` | not a real YYYY-MM-DD date, or a bad HH:MM:SS time |
  | `invalid_number` | text where a number belongs, negative price/cost/discount, quantity 0, bad `is_return` |
  | `negative_quantity` | quantity below zero on a sale (returns must be negative) |
  | `duplicate` | same transaction + product twice in the file, or already loaded before |
  | `file_error` | whole file: missing columns, unreadable, no rows, failed reconciliation |

- **Reconciliation:** after inserting, the database totals for that load must equal the file's good rows, or **nothing is kept**.
  Re-importing a file loads 0 rows (all duplicates), so totals never double.
- **Error report:** `/analyst` shows, per load, the count of each error type and every rejected row (line, reason, original text).
  `/admin` shows the load monitor with each file's sales period and status
  (**Loaded** / **Loaded, some rows rejected** / **Not loaded**).
- **Tested:** loading all 152 sample files (1 Jun 2025 to 20 Dec 2026) into an empty database gives exactly `_manifest.json`:
  **106,833 rows, quantity 152,197, sales 1,573,603.67 TND**, and the exact count of each error type
  (duplicate 1,188 · missing_field 618 · invalid_date 509 · negative_quantity 457 · invalid_number 475).
  December 2026 was added on 21 Dec so the dashboard has current-month sales; the 144 older files did not change.
- **Correct invalid data:** in the error report each rejected row has a **Fix** button. The dialog shows the original
  values and highlights the bad one; the analyst edits them and clicks *Load corrected row*
  (`POST /etl/errors/{id}/correct`, `correct_row()` in `etl/pipeline.py`). The row goes through **the same
  `validate()` and duplicate check** as an import; if it passes it is added to `fact_sales` **in its original load**,
  the load's loaded/rejected counts and status are updated, and the error row stays as history with type `corrected`
  ("Corrected by … on …, the problem was …"). Whole-file errors can't be fixed row by row: fix the file and import again.
  Nothing is fixed automatically, so the import still matches `_manifest.json`.
- **Tested:** 15 API checks (still-invalid row refused and nothing changes, valid fix adds exactly one row with the right
  amount, counts +1/−1, second fix refused, real duplicate refused, 403 for managers) + the full import check again + browser and phone width.
- **⚠️ Dashboards read only `fact_sales`.** Any change to what gets loaded changes every KPI.

### 6. KPIs and executive dashboard (R7, R9–R14)
- **Done:** `GET /kpis/summary` (revenue, gross margin, margin %, quantity, transactions, average basket,
  units per transaction, return rate) with filters date from/to, store, category, product; `GET /kpis/definitions`.
  The same filters work on all the routes below.

  | Route | Section on `/dashboard` |
  |---|---|
  | `/kpis/summary` | KPI strip |
  | `/kpis/trend` | Monthly trend: revenue and gross margin; says which months are not full |
  | `/kpis/stores` | Store comparison and ranking. Click a store to filter, click again to clear. Always lists all stores |
  | `/kpis/products` | 10 best and 10 worst products by revenue |
  | `/kpis/comparison?versus=previous` or `year` | Period comparison. With no dates chosen it compares the last 30 days of sales |
  | `/kpis/export?format=csv`, `xlsx` or `pdf` | Export buttons. Same numbers and filters as the screen; written to the audit log |

- **Code:** `backend/routers/kpis.py`, `backend/export.py`, `frontend/src/pages/DashboardPage.jsx` (loads the data)
  and one file per section in `frontend/src/components/dashboard/`.
- **Tested:** 58 API checks (every number against separate SQL, roles, the 3 export files, audit entries, empty periods) + browser.
- **Open:** publish (R8), a page listing the KPI definitions (R7).
- **⚠️ KPI formulas live only in `backend/routers/kpis.py`** (and `docs/data-model.md`). Charts and exports must call the API, never recompute.
  A new section gets its own file in `components/dashboard/`.

### 7. Audit log — ClickUp: View audit logs
- **What:** the Admin's **Audit log** page (`/audit`) lists who did what, and when, newest first, 50 per page.
  Filters: type (logins, failed logins only, user changes, imports, row fixes, exports), text search (user, file name…), dates.
- **Recorded:** login · failed login with the real reason (unknown username / wrong password / deactivated: the person
  still only sees "Wrong username or password") · user created, edited, deactivated, reactivated, password reset
  (with what changed, e.g. `role analyst -> manager`) · file imported (rows loaded/rejected) · import failed (wrong type,
  broken file, or nothing loaded, e.g. already imported) · rejected row fixed · dashboard or error report exported. Refused actions (a fix that still fails,
  an edit that changes nothing) are not recorded. Command-line imports (`python -m etl.pipeline`) are not recorded:
  no one is logged in.
- **Never** a password or token in the log (checked by the tests).
- **Code:** table `audit_log` in `db/models.py`; `backend/audit.py` (`record()`, list of actions);
  calls in `routers/auth.py`, `users.py`, `etl.py`; `GET /audit` in `routers/audit.py` (Admin only);
  `frontend/src/pages/AuditPage.jsx`.
- **Tested:** 36 API checks (each action, reasons, no-change edits not logged, no passwords stored, 401/403 for
  non-admins, filters, search, dates, paging) + the 55 login/role checks and 28 edit/fix checks again + browser and phone width.
- **Existing database:** run `python -m db.init_db` once: it adds the new table and leaves everything else alone.
- **⚠️ When you add an action** (settings R3, dimension edits R6): call `audit.record(db, "...", user=...)`
  before `db.commit()`, add the name to `ACTIONS` in `backend/audit.py` and a label in `AuditPage.jsx`.

### 8. Design system (UI/UX rules)
- **What:** shared components (`Button`, `Field`, `Card`, `KpiStrip`, `DataTable`, `Status`, `EmptyState`, `Skeleton`, `Toast`…) and design tokens.
- **Code:** `frontend/src/components/`, tokens in `frontend/src/index.css`, dark/light mode in `frontend/src/theme/`.
- **⚠️ Changing a shared component changes every page.** Use the tokens (`bg-surface`, `text-muted`, `border-line`, `bg-primary`…), never raw Tailwind colors.
- **Look (27 Dec 2026):** a financial-terminal style. Near-black or off-white background, thin lines instead of shadows, no decorative color:
  green, amber and red only mean good, check, bad. Two fonts from Google Fonts (they need internet, otherwise a system font shows):
  Instrument Sans for text, JetBrains Mono (`num` class) for every number, date and ID. Five text sizes, `text-xs` to `text-xl`.
- **Dark and light:** the switch is in the sidebar and on the login page; the choice is remembered in the browser. Each token has a value
  per theme in `index.css`, so a page that uses tokens works in both. Never write a color in a component, and look at both themes.
- **Tested:** all 5 pages in both themes at 375 px and 1280 px: no sideways scroll, every text at least 4.5:1 contrast.

---

## Who to tell before you change something

| If you change… | It affects… | Tell |
|---|---|---|
| `db/models.py` | import, every API, every dashboard | whole team |
| `etl/source_format.py` | generator **and** import | Achraf |
| `etl/pipeline.py` | every number on every dashboard | Achraf |
| `backend/deps.py`, `backend/security.py`, `routers/auth.py` | login and permissions for everyone | Achraf |
| `backend/routers/kpis.py` | dashboard, charts, rankings, export | Achraf + whoever owns charts/export |
| `backend/audit.py` | what the audit log records | Achraf |
| `frontend/src/components/*`, `index.css` | every page | whole team |
| `frontend/src/config/navigation.js` | who sees which page | Achraf |
| `DashboardPage.jsx`, `components/dashboard/*` | charts, rankings, periods, export buttons | Achraf |

GitHub enforces part of this: `.github/CODEOWNERS` asks the owner to review any pull request that touches their files.

## Checks to run before a pull request
```powershell
cd frontend; npm run lint; npm run build; cd ..
python -m etl.pipeline data/generated   # on a fresh database: totals must equal _manifest.json
```
