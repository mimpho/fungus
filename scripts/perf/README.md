# Performance harness (`scripts/perf/`)

Loads the real app against the real API with Playwright and writes a table of what each request cost. First task (T0) of the speed epic (`memory/archive/speed-and-pending-prds-roadmap.md`); the speed work now goes by `memory/observatory-free-speed-plan.md`.

```
node scripts/perf/run.mjs --list
node scripts/perf/run.mjs --profile desktop --scenario health,home
node scripts/perf/run.mjs --profile both --scenario all --idle-wait 20     # a real cold start
```

Needs `playwright` resolvable from Node (preinstalled in the cloud image; on a Mac: `npm i -D playwright` and `npx playwright install chromium`). It adds nothing to the app's bundle.

**Phases:** `cold` (first load, fresh context; `--idle-wait MIN` sleeps first so Render's free instance falls asleep), `warm` (same load, new context: API awake, browser cache empty), `repeat` (same context: browser cache too).
**Profiles:** `desktop` 1440 × 900; `phone` 375 × 812, touch, CPU 4× slower (a stand-in: a real phone stays a manual check). `--net 4g|3g` shapes the network.
**Output:** `scripts/perf/results/<stamp>/results.json` and `report.md` (git-ignored). Per scenario: DOM ready, «settled» (nothing in flight and the map's progress bar gone), and per request the wait (server time), download, size, encoding and cache.

**Account:** the scenarios that open the Observatory need a signed-in session. Set `FUNGUS_PERF_EMAIL` and `FUNGUS_PERF_PASSWORD` (a dedicated account used for nothing else) as environment variables of the environment or of your shell; never in the repo or the chat. Without them only the public scenarios run. The harness is read-only: it logs in and loads; it never saves, uploads or deletes.

**Other targets:** `FUNGUS_PERF_WEB`, `FUNGUS_PERF_API` (for example a local stack).

**Known limits:** measures from the machine that runs it (the cloud container is not Marcos's network); Render's free instance varies by hour; a point in a cell that is not stored would spend Open-Meteo quota (the scenarios use a stored area); the Observatory scenarios are written but were not run until the account exists.

## Backfill of stored answers (`backfill-answers.mjs`)

Fills the table of stored layer answers (`feat/stored-answers`) for the past dates by asking the API for them one by one; the API stores every final answer it computes, the script writes nothing. Needs the same `FUNGUS_PERF_EMAIL` / `FUNGUS_PERF_PASSWORD`, plain Node (no browser).

```
node scripts/perf/backfill-answers.mjs --dry-run                 # how many dates, nothing asked
node scripts/perf/backfill-answers.mjs --popular --only esp-001 --from 2025-08-01   # one listed species, its months only
node scripts/perf/backfill-answers.mjs                           # 2025-01-01 → last day with data, newest first
node scripts/perf/backfill-answers.mjs --from 2026-09-01 --order oldest
```

Prints the status, time and scored cells of each date. Newest first it ends by itself after `--stop-after-empty` (7) dates in a row with no scored cell, i.e. before the data starts (2025 must be loaded first: `python -m scripts.ingest_cells backfill --from 2025-01-01`). `--pause 5` waits 5 s after each date the server had to compute (> 2 s) so the 0.1 CPU instance can answer its health check between two scorings (without it the 2026-12-07 run ended in a 502 and a restart). Logs in again on a 401 (the token lasts about an hour; the 2026-12-08 species run lost 74 requests to it). Stops at the first 5xx and refuses to run between 00:00 and 02:00 UTC (the nightly jobs: ingest 00:05, weather 00:30, cell refresh 01:10; if Open-Meteo's limit stops the cell refresh it is retried at about 02:05 and 03:05, so check the log before a long run). Safe to repeat: a date already stored is a read. Species other than the excellent set are not backfilled: they fill lazily, capped at 60 MB.

`--popular` asks, instead of the excellent set, each species of `backend/app/data/precomputed_species.json` (the sep, the two rovellons, the rossinyol, two cantharelles and the fredolic de pi) only on the dates of its months (at most four), which is what the backend warm-up also keeps up to date. About 9 s of the server's CPU per species and date (≈ 1,500 requests, ~4 h, for 2025 and 2026 in one go): run it in chunks with `--only`, `--from` and `--to`. Those species are outside the table's 60 MB cap.

## Both scoring engines on a real database (`compare_engines.py`)

Scores the excellent layer and a few species with `scoring_v2` (`python`) and `scoring_v2_np` (`numpy`, F4) over the cells of the database in `backend/.env` (the local one) and says whether both answers are equal and how long each took. Each engine reads the cells as the router does for it (rows for `python`, arrays for `numpy`, F4b); the first lines give both reads' time. Last, the curve of the day bar of each species asked, from both engines. Read-only. Run it after any change to either engine:

```bash
cd backend && .venv/bin/python ../scripts/perf/compare_engines.py --species esp-001,esp-035 --days 40,75
```

Exit code 1 if any answer differs. Timings are a laptop's: Render's 0.1 CPU is roughly 10–15 times slower.
