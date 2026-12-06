# Local Development Setup

This guide covers getting the backend running locally from scratch.

**Prerequisites:** Docker, Python 3.12+, and `pip` or `uv`.

---

## 1. Start the database

```bash
cd backend
docker compose up -d
```

This starts PostgreSQL 16 + PostGIS 3.4 on `localhost:5432`. Data persists in a named Docker volume (`fungus_pgdata`) across restarts.

Verify it's healthy:

```bash
docker compose ps
# fungus-db   running (healthy)
```

To stop without losing data: `docker compose down`
To wipe and start fresh: `docker compose down -v`

---

## 2. Install Python dependencies

```bash
cd backend
pip install -e ".[dev]"
```

---

## 3. Configure environment variables

Copy the example and adjust if needed (defaults work for local docker setup):

```bash
cp .env.example .env
```

The default `DATABASE_URL` in `.env.example` points to the local Docker container — no changes needed for local dev.

---

## 4. Run migrations

```bash
cd backend
alembic upgrade head
```

This creates all tables and enables the PostGIS extension. On a fresh DB it runs migration `001_initial_schema`.

To check the current state:

```bash
alembic current
```

---

## 5. Start the API

```bash
uvicorn app.main:app --reload --port 8000
```

The API is now available at `http://localhost:8000`. Verify with:

```bash
curl http://localhost:8000/api/v1/health
```

Expected response (no zones yet, DB empty):

```json
{
  "status": "ok",
  "version": "4.1.0",
  "environment": "development",
  "last_ingest": null,
  "active_zones": 0,
  "providers": {"open-meteo": true, "aemet": false, "meteocat": false},
  "db_reachable": true
}
```

---

## 6. Seed the catalog

> **Note:** The seed script (`scripts/seed_catalog.py`) is planned for Phase 2 (v4.2). Until then, zones and species live in the frontend mock data (`frontend/src/data/`).

---

## 7. Run a test backfill

Once zones are in the DB (after the Phase 2 seed), load historical climate data:

```bash
# Backfill a single zone for the last 30 days (quick smoke test)
cd backend
python -m scripts.backfill --from 2026-01-31 --to 2026-03-01 --zones zone-001

# Full backfill — all 28 zones, last 2 years (takes a few minutes)
python -m scripts.backfill --from 2024-01-01 --to 2026-03-01
```

After the backfill, hit `/api/v1/zones` — zones will now include OI scores.

---

## 8. Connect the frontend

Add a `.env.local` in the `frontend/` directory:

```bash
# frontend/.env.local
VITE_API_URL=http://localhost:8000
```

> **Note:** The frontend still uses `weatherService.js` calling Open-Meteo directly in v4.1. The `VITE_API_URL` switch is prepared but not yet wired up — that happens at the end of the v4.1 phase.

---

## Useful commands

```bash
# Tail API logs
uvicorn app.main:app --reload --log-level debug

# Connect to DB directly
docker exec -it fungus-db psql -U postgres -d fungus

# Reset DB (drop all tables and re-migrate)
docker compose down -v && docker compose up -d
alembic upgrade head

# Run tests
cd backend
pytest

# Lint
ruff check app/
```


---

## Front end against production or local (no `.env.local` edits)

`npm run dev:prod` serves the front end against the production API (`https://fungus-api.onrender.com/api/v1`); `npm run dev:local` against `http://localhost:8000/api/v1`. A variable set on the command line wins over `.env.local`, so the file can stay without `VITE_API_BASE` (then `npm run dev` uses production, the default of `apiService.js`). With `dev:prod` it is real data: use the dedicated test account (see `scripts/perf/README.md`) and read, never save or upload. Mac and Linux shells only.

---

## Claude Code permissions: shared and personal

- `.claude/settings.json` (in git): only safe rules every environment gets — reading git, `git fetch`, `npm run build`, the perf harness.
- `.claude/settings.local.json` (**not in git**, ignored): your own, broader rules. It is not synced: each place has its own copy — your computer, and every cloud session, which starts without it. Keep a copy of your computer's file (for example `cp .claude/settings.local.json ~/fungus-settings.local.json.bak`) before a `git pull` that removes it from tracking.

Rules used on 2026-12-05/06 for the speed epic (recreate where needed; push and merge rules name the branch, change them per epic):

```json
{
  "permissions": {
    "allow": [
      "Bash(git push origin feat/speed-requests-caches)",
      "Bash(git push -u origin feat/speed-requests-caches)",
      "Bash(git merge --no-edit FETCH_HEAD)"
    ]
  }
}
```

In a cloud session, ask Claude to create it at the start (it is a local file, never committed).

