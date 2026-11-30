# PRD — Faster map layers (`epic/observatory-layer-speed`, name to confirm)

> Product Requirements Document. Written before the first feature branch.
> Once all Open questions are resolved and DoD is written, development can start.
> Last updated: 2026-11-30 (Claude in a cloud session from the phone with Marcos; measurements below)

---

## Problem / Why

Opening the Observatory map with the «Condiciones» layer takes about **20 seconds** (Marcos, 2026-11-30), and moving the day back in time «rasca» too. The layers are the core of the product, and every opening pays for that wait.

**What was measured on 2026-11-30.** These are read-only checks: SQL through the Supabase connector and code read from `main` at `3a554bc`. The SQL ran against production, which `CLAUDE.md` reserves for Marcos; it was only `SELECT` and `EXPLAIN`.

- **The daily ingest works.** `climate_cell_history` has 423 cells for every date from 2026-01-29 to 2026-12-14 (forecast included): 320 days with no gaps, and only 2 days below 423 rows. The data the layers read is already ours. No Open-Meteo call is involved.
- **The database is not the bottleneck.** The read of one past date (`date >= on − 107` plus the last 30 days, ~65,000 rows) takes **39 ms** in Supabase over the primary key `(cell_id, date)`.
- **The computation is.** A bench ran with 423 cells, 153 days each (synthetic climate) and the 36 excellent edibles of production, single thread, on Claude's cloud machine:

  | Call | Time | JSON (raw / gzip) |
  |---|---|---|
  | `excellent_layer` (map with no species chosen) | **5.6 s** | ~520 KB / ~80 KB |
  | `species_layer` (one species) | 2.1–2.7 s | ~80 KB |

  The profile puts almost all of it in pure-Python loops of `scoring_v2.py`. `ClimateDay.from_row` runs ~384,000 times, because every day is converted again for every relief band. `dataclasses.replace` and `correct_day` create ~270,000 objects just to shift temperatures. `_series`, `_activation` and `fruiting_curve` make ~2 million calls. Render's free instance has 0.1 CPU, so there it is several times slower (not measured).
- **The cache almost never helps.** `layer_cache` lives in memory (64 answers per process). Render's free instance sleeps after ~15 min idle and every restart empties it. Its key also carries `today` and `data_signature()`, so it expires every day and after every refresh, even for an old date whose data is final.
- **The client queues work on the server.** `useProbabilityLayer` fires one request per date change with no debounce. The `AbortController` cancels it in the browser, but the server thread keeps computing, so a fast scrub stacks computations on 0.1 CPU.
- **Cold start** (Render free, ~30–60 s) adds to the first opening after an idle spell. No cache can fix that.
- **Compression is not the issue for the layers.** Render's proxy already sends JSON with brotli (`/zones` checked on 2026-11-04). The raster `.bin` files are a separate check (item 1 of «Production checks left from v7.2.0» in `pending.md`).

**The rule behind the design (agreed with Marcos):**
- Store all raw weather data, because every Open-Meteo call saved is future money.
- Store a computed answer only when it is **expensive, asked often and final**.
- Compute the rest on the fly.

---

## Scope

### In — must ship

| Feature | Notes |
|---|---|
| **0. Today's map precomputed** | The default date (last day with data) is what everyone opens first, and it is not final. The nightly job, after `cell_refresh` (and the stored day series), computes the «Condiciones» answer of the excellent edibles for that date and stores it. When the job failed or a species changed, the request computes it as today and stores the result for the next one. |
| **1. Persistent answers for final dates** | A date older than `today − ARCHIVE_CUTOFF_DAYS` (8) has final data, so its answer never changes while the model and the species stay the same. Store it in a table keyed by layer, species or set, date, model version and species fingerprint, **gzip-compressed**, and serve it with `Content-Encoding: gzip`, `Vary: Accept-Encoding` and a long private `Cache-Control`. It is computed once ever, on the first request or by the backfill. |
| **2. Backfill of the stored answers** | One run of the excellent-edibles layer over the days the day bar shows (~26 weeks). It is pure CPU with no Open-Meteo calls, so it can run from the Mac against production, in batches, or as a low-priority job. |
| **3. Debounce and single-flight** | Client: ~300 ms of debounce on date changes before asking. Server: one computation per key at a time, so a request that waits gets the other one's answer (as `_species_series_lock` already does for the weeks). |
| **4. Keep the API awake** | A ping to `/health` every ~10 min (an external free cron), or the smallest paid Render instance. Decision in Q4. |

### Out — explicitly excluded

| Feature | Reason / deferred to |
|---|---|
| Storing every species, every day | ~202 species × 365 days × ~15 KB gzip ≈ 1 GB a year, against Supabase free's 500 MB. One species computed when asked stays cached in memory (or later in the table with an expiry; see Q2). |
| Rewriting `scoring_v2` | Its own block. Level 1, a refactor with the same model (convert each day once per cell, shift temperatures without new dataclasses), is estimated at 2–3× faster with low risk. Level 2, vectorising with numpy, could be 10–50× but needs regression tests that prove identical scores (Montseny 49, La Molina 7, Setcases 16, Costabona 20 on 2026-10-06; `scoring.md`). Not measured yet. |
| Raster compression | Already its own decision (`decisions.md`, «Raster compression: wait for the real transfer size»). |
| More Open-Meteo data (earlier years, wind history) | Their own blocks in `pending.md`. This epic reads only what is stored. |

---

## User flows

**Flow 1 — Open the map**
1. User opens the Observatory.
2. The «Condiciones» layer paints in about a second (the precomputed answer), not after ~20 s.

**Flow 2 — Go back in time**
1. User drags the day bar back several weeks.
2. Intermediate dates are not asked (debounce); the date where the finger stops paints in about a second if it is final and already stored, or after one computation the first time anyone asks for it.
3. Coming back to a date already seen is instant (browser cache).

**Flow 3 — A species**
1. User picks a species that is not stored.
2. The first date takes a few seconds, as today; the same species and date again come from the cache.

---

## Open questions

| # | Question | Owner | Answer |
|---|---|---|---|
| 1 | Where the stored answers live: a Postgres table with a `bytea` gzip column (simple, inside the 500 MB) or Supabase Storage (a bucket like `geo-rasters`). | Marcos | ⬜ Pending (Claude's lean: table) |
| 2 | Which answers are stored: only the excellent edibles («Condiciones» with no species), or also rain, temperature and wind (not measured; probably cheap) and single species with an expiry. | Marcos | ⬜ Pending (lean: excellent edibles first, then measure the others) |
| 3 | How far back the backfill goes: the day bar's 26 weeks, or the whole stored history (since 2026-01-29). | Marcos | ⬜ Pending |
| 4 | Cold start: an external ping every ~10 min (free; uses ~730 of Render's 750 free hours a month for one service) or the smallest paid instance (more CPU too). | Marcos | ⬜ Pending |
| 5 | What makes the key change: `model_version`, a fingerprint of the excellent species' fields that the score reads, and the cell set. Check that nothing else the layer reads (for example the forest or substrate weights) is left out. | Claude, at task start | ⬜ Pending |
| 6 | Whether the `scoring_v2` refactor (level 1) goes in this epic as its last task or in its own block. | Marcos | ⬜ Pending |

---

## Deployment readiness

- The new table comes by Alembic (it applies on production's start-up with `ENVIRONMENT=production`). Any manual SQL is Marcos's.
- On the first deploy the table is empty: the first opening computes as today. The nightly job fills «today», and the backfill fills the past.
- Measure before and after on Render, in DevTools → Network → Timing («Waiting for server response» against «Content download»): the default opening, an old date the first time, the same date again, and a scrub of the day bar.
- Watch the table size after the backfill (expected: ~80 KB × days stored, ~15 MB for 26 weeks).

---

## Definition of Done

- [ ] The default «Condiciones» map paints in ≤ 2 s on Render with the API awake (measured with DevTools, figures written in the plan).
- [ ] A final date already stored answers in ≤ 1 s; scrubbing the day bar does not stack computations on the server (only the last date is computed).
- [ ] Stored answers are identical to computed ones (a test compares them byte for byte after decoding).
- [ ] Changing a species' data or the model version stops serving old answers (test).
- [ ] The nightly job stores today's answer and logs it; a failure there does not break `cell_refresh`.
- [ ] Table size checked after the backfill and written in `pending.md`.
- [ ] Docs: `decisions.md` (the stored-answers rule), `gotchas.md` if needed, `CHANGELOG.md`.
- [ ] All feature branches squash-merged into `epic/<slug>`
- [ ] Retrospective completed and workflow improvements applied
- [ ] `epic/<slug>` merged to `main` with `--no-ff`, tagged `vX.Y.0`
