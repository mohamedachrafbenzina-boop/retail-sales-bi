# Team guide: what is built, and how to start

For Syrine and Yossri, from Achraf. Last update: 27 December 2026.

> **Already cloned before 27 December?** After `git pull`, run `pip install -r requirements.txt` (venv active)
> and `npm install` in `frontend`: there are new packages for the charts and the PDF export.

Read part 1 to know where the project is. Follow part 2 once, the day you get the GitHub invite.
Part 3 is how we work together from then on.

---

## Part 1. Where the project is

**Sprint 1 is finished, and the dashboard of Sprint 2 too.** You can log in, manage users, import
sales files, clean the bad rows, and read and export a full sales dashboard, in dark or light mode. Everything runs on our own laptops: React in the browser,
FastAPI as the server, MySQL as the database.

```
Browser (React)  ──►  FastAPI backend  ──►  MySQL 8 (retail_bi)
localhost:5173        localhost:8000
```

### What works today

| Feature | What you can do | Requirement |
|---|---|---|
| **Login with 3 roles** | One login page. Admin, Data Analyst and Sales Manager each see only their own pages. The server checks the role on every request, so hiding a button is never the only protection. | R1 |
| **User management** (Admin) | Create a user, edit name and role, set a new temporary password, deactivate or reactivate. An admin can't lock themself out. | R2 |
| **Load monitor** (Admin) | Every imported file with its sales month, status (Loaded / Loaded, some rows rejected / Not loaded) and row counts. | R3 (part) |
| **Import sales files** (Analyst) | Drop a `.csv` or `.xlsx` file. It is checked, cleaned and loaded into the database. Re-importing the same file adds nothing. | R4 |
| **Cleaning + error report** (Analyst) | Bad rows are refused with the reason: missing field, invalid date, invalid number, negative quantity, duplicate. You can open each one, **fix it, and load it**. | R5 |
| **Executive dashboard** (Analyst, Manager) | KPIs, monthly trend, store ranking, best and worst products, comparison with the previous period or last year. Filter by dates, store, category. | R7, R9–R13 |
| **Export** (Analyst, Manager) | The dashboard as PDF, Excel or CSV, with your filters. The Analyst can also export the rejected rows as CSV. | R14 |
| **Audit log** (Admin) | Every login (and failed login, with the reason), user change, import, row fix and export: who, what, when. Filter by type, text and dates. | team addition |

### The sample data

We don't have a real shop's data, so a script makes realistic fake sales:
**8 stores in Tunisia, 100 products, 1 June 2025 to 20 December 2026, about 107,000 sale lines.**

It has patterns for the dashboards to show: Tunis Centre is the best store, Gabes Sud the
weakest, Bizerte Port goes down every month, December is the busiest month, weekends are busier.
About 3% of rows are broken on purpose, so the cleaning step has something to catch.

Everyone gets **exactly the same data**: the script uses a fixed seed.
After loading it, your database must hold **106,833 rows and 1,573,603.67 TND**.
If your numbers differ, something is wrong with your setup.

### What is still open (Sprint 2)

| Requirement | What | Notes |
|---|---|---|
| R8 | Build and publish dashboards | |
| R7 | A page that lists the KPI definitions | The API exists: `/kpis/definitions` |
| R6 | Edit stores and products | Read-only today |
| R3 | Data source settings | Load monitor done, settings not |

We split these between us in ClickUp. More detail on every part, and which files it touches, is
in [`docs/PROGRESS.md`](PROGRESS.md).

---

## Part 2. Set up your laptop (once, about 30 minutes)

### 2.1 Install these first

| Tool | Version | Check in PowerShell |
|---|---|---|
| Git | any | `git --version` |
| Python | 3.12 or newer | `py --version` |
| Node.js | 20 or newer | `node --version` |
| MySQL Server 8 + MySQL Workbench | 8.x | MySQL must be running (Workbench can connect) |

Remember your **MySQL root password**, you need it in step 2.4.
If you also have WAMP or XAMPP, stop their MySQL: only one MySQL can run at a time.

### 2.2 Accept the invite and clone

1. Accept the GitHub invite (email, or the bell on github.com).
2. In PowerShell, go where you keep projects and run:

```powershell
git clone https://github.com/mohamedachrafbenzina-boop/retail-sales-bi.git
cd retail-sales-bi
```

### 2.3 Python side

```powershell
py -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

After `Activate.ps1` your prompt starts with `(.venv)`. **Activate it every time you open a
new terminal for the backend.**

If PowerShell says *running scripts is disabled*, run this once, then activate again:

```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

### 2.4 Your own `.env` file

`.env` holds passwords. **It is never on GitHub**, so each of us makes our own:

```powershell
copy .env.example .env
notepad .env
```

Fill in 3 things:

| Line | Put |
|---|---|
| `DATABASE_URL` | Replace `YOUR_PASSWORD` with **your** MySQL root password |
| `JWT_SECRET` | A long random text. Make one with the command just below, then paste it |
| `ADMIN_PASSWORD` | The password you will use to log in as `admin` (8+ characters) |

```powershell
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

Never send your `.env` to anyone, never commit it, never paste it in the group chat.

### 2.5 Create the database and load the data

Still in the project folder, with `(.venv)` active:

```powershell
python -m db.init_db
```
Creates the `retail_bi` database, all the tables and the `admin` account.

```powershell
python -m scripts.generate_sample_data
```
Writes 152 sales files into `data/generated/` (not on GitHub, every laptop makes its own).

```powershell
python -m etl.pipeline data/generated
```
Loads them all into MySQL. Takes about a minute. The last lines must say
**106,833 rows loaded** and **sales 1,573,603.67**.

### 2.6 Frontend

```powershell
cd frontend
npm install
cd ..
```

### 2.7 Run the app (every day)

You need **two terminals**, both left open.

**Terminal 1, backend** (project folder, `(.venv)` active):

```powershell
uvicorn backend.main:app --reload
```

**Terminal 2, frontend:**

```powershell
cd frontend
npm run dev
```

Open **http://localhost:5173** and log in as `admin` with your `ADMIN_PASSWORD`.
The API and its test page are at http://localhost:8000/docs.

### 2.8 Make test users

As admin, on **Users & loads**, add one **Data Analyst** and one **Sales Manager**.
Log in as each one to see what that role sees. These users exist only in your own database.

### 2.9 If something goes wrong

| Problem | Fix |
|---|---|
| `Access denied for user 'root'` | Wrong MySQL password in `DATABASE_URL` in `.env` |
| `Can't connect to MySQL server` | MySQL isn't running. Start it from Workbench, or `net start MySQL80` in an admin terminal |
| `Set ADMIN_PASSWORD in .env` | You left `ADMIN_PASSWORD` empty |
| `uvicorn` or `python` not found | You forgot `.venv\Scripts\Activate.ps1` |
| Login says *Can't reach the server… Is the backend running?* | Terminal 1 (backend) isn't running |
| Logged out every time the backend restarts | `JWT_SECRET` is empty in `.env` |
| Port already in use | That server is already running in another terminal. Use it, or close it first |

Still stuck: send Achraf the **exact error message** (copy the text, not a photo), never your `.env`.

---

## Part 3. How we work together

### One task = one branch = one pull request

Nobody pushes straight to `main`. For each ClickUp task:

```powershell
git checkout main
git pull
git checkout -b r7-kpi-definitions
```
Use a short branch name with the requirement number.

Work, then save and send:

```powershell
git add .
git commit -m "Add the KPI definitions page (R7)"
git push -u origin r7-kpi-definitions
```

Then on GitHub click **Compare & pull request**. The template asks what you did, how to test
it, and whether it touches someone else's work: fill it in. Achraf reviews it, and when it's
approved it is merged into `main`.

Start every day with `git checkout main` and `git pull`, so you work on the latest code.
If a pull request changes the sample data generator, run
`python -m scripts.generate_sample_data` again, then import **only the new files**
(on the Import page as an analyst). Importing a file you already have adds 0 rows,
but it leaves a "Not loaded" line in the load history.

### Before you open a pull request

```powershell
cd frontend
npm run lint
npm run build
cd ..
```
Both must pass. Then check in the browser that your page works, **also at phone width, and in dark and light mode**.

And update `docs/PROGRESS.md`: what you built, which files, how you tested it.

### Rules that keep the app working for everyone

- **Every new API route** checks the role: `Depends(require_roles(...))` in `backend/deps.py`.
- **Every new page** goes into `frontend/src/config/navigation.js` with the roles that can see it.
- **KPI formulas** live only in `backend/routers/kpis.py`. Charts, rankings and exports call the
  API, they never compute revenue or margin themselves. Otherwise two pages show two numbers.
- **Use the shared components** in `frontend/src/components/` (Button, Card, KpiStrip, DataTable,
  Status, EmptyState, Skeleton…) and the color names (`bg-surface`, `text-muted`, `bg-primary`), not raw colors.
- **Every data view** has a loading state, an empty state and a readable error.
- **Ask the team first** before changing `db/models.py` (the tables): it changes the import, every
  API and every dashboard.
- **A new dashboard section** gets its own file in `frontend/src/components/dashboard/`.

The full "if you change this, tell that person" table is at the end of
[`docs/PROGRESS.md`](PROGRESS.md).

### Where things are

```
backend/routers/      API: auth, users, etl, dimensions, kpis
frontend/src/pages/   one file per page
frontend/src/components/   shared UI pieces
db/models.py          the tables
etl/pipeline.py       import and cleaning
docs/PROGRESS.md      what's built, by whom, what it affects
docs/data-model.md    tables and KPI formulas
```
