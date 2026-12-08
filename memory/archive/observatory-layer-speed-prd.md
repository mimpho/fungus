# PRD — Faster map layers (`epic/observatory-layer-speed`, name to confirm)

> Product Requirements Document. Written before the first feature branch.
> Once all Open questions are resolved and DoD is written, development can start.
> Last updated: 2026-11-30 (Claude in a cloud session from the phone with Marcos; measurements below)
>
> **Status 2026-12-08: closed as a PRD, kept as history.** Items 0–4 are built (items 0–2 through [`stored-answers-prd.md`](stored-answers-prd.md), 3 in #231, 4 by UptimeRobot); the scoring rewrite became level 1 (#229) and, as numpy, task F4 of [`observatory-free-speed-plan.md`](../observatory-free-speed-plan.md). The DoD box «default map ≤ 2 s» is not met (6 s) and moves to F2 there; items 5 and 6 are set aside there (section 4). Speed work continues in that plan.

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

**Local measurements, 2026-12-04 (Claude, cloud session; synthetic climate, not production).** 423 cells on the real cell size, 153 days each, 36 species, Python 3.12, single thread. Production was not reachable (the environment's proxy blocks `fungus-api.onrender.com` and Vercel) and the layer needs a login, so these say nothing about Render's cold start, its 0.1 CPU or Supabase's latency.

| What | Result |
|---|---|
| `excellent_layer`, whole map (server) | 4.6–4.8 s (~11 ms per cell); close to the 5.6 s of 2026-11-30 |
| Same, 1/4 of the cells (117) / 1/16 (35) | 1.3 s / 0.37 s: linear in the cells |
| Subset vs whole map | **Identical score and bands per cell** (checked on both subsets): splitting by area is exact, as item 5 assumes |
| Where the server time goes (profile) | `_series` (4.5 s of 11.6 s profiled), `ClimateDay.from_row` (390,000 calls, 2.6 s), `prepare_climate`/`correct_day`/`dataclasses.replace` (~4 s together): the conversions and objects the PRD already names, so the level 1 refactor has a clear target |
| Client, Condiciones, `paintReliefMany` (36 species, 1100 × 1111 px, **no forest or soil rasters**) | ~440–510 ms in Node |
| Client, rain, `paintRain` | ~150–165 ms in Node |
| Client, `putImageData` + `toDataURL` of the 1100 × 1111 picture (headless Chromium) | ~6–15 ms, ~31 KB PNG on a synthetic picture |

**Reading:** with these numbers the server is the big cost (seconds) and the client's painting is a few hundred ms on a desktop. So item 6 (paint only the visible part) is worth little for the first paint, and item 5 and the `scoring_v2` refactor are what move the time. **Not measured, so not ruled out:** painting on a phone (several times slower than this machine), the real forest and soil rasters (they add work per pixel in `paintReliefMany`), the picture being rebuilt on every day change, and everything on Render. Q8 stays open for the DevTools figures. The picture is a fixed 1100 × ~1100 px grid whatever the zoom, so its cost does not fall when zooming in unless it is cut to the view. Scripts (not in the repo): `bench_server.py`, `client.bench.test.js`, in the session's scratchpad.

**The rule behind the design (agreed with Marcos):**
- Store all raw weather data, because every Open-Meteo call saved is future money.
- Store a computed answer only when it is **expensive, asked often and final**.
- Compute the rest on the fly.

---

## Scope

### In — must ship

| Feature | Notes |
|---|---|
| **0. Today's map precomputed** (superseded by [`stored-answers-prd.md`](stored-answers-prd.md), 2026-12-06) | The default date (last day with data) is what everyone opens first, and it is not final. The nightly job, after `cell_refresh` (and the stored day series), computes the «Condiciones» answer of the excellent edibles for that date and stores it. When the job failed or a species changed, the request computes it as today and stores the result for the next one. |
| **1. Persistent answers for final dates** (superseded by [`stored-answers-prd.md`](stored-answers-prd.md): final = no `forecast` row, not 8 days) | A date older than `today − ARCHIVE_CUTOFF_DAYS` (8) has final data, so its answer never changes while the model and the species stay the same. Store it in a table keyed by layer, species or set, date, model version and species fingerprint, **gzip-compressed**, and serve it with `Content-Encoding: gzip`, `Vary: Accept-Encoding` and a long private `Cache-Control`. It is computed once ever, on the first request or by the backfill. |
| **2. Backfill of the stored answers** (superseded by [`stored-answers-prd.md`](stored-answers-prd.md)) | One run of the excellent-edibles layer over the days the day bar shows (~26 weeks). It is pure CPU with no Open-Meteo calls, so it can run from the Mac against production, in batches, or as a low-priority job. |
| **3. Debounce and single-flight** | Client: ~300 ms of debounce on date changes before asking. Server: one computation per key at a time, so a request that waits gets the other one's answer (as `_species_series_lock` already does for the weeks). |
| **4. Keep the API awake** | A ping to `/health` every ~10 min (an external free cron), or the smallest paid Render instance. Decision in Q4. |

### Out — explicitly excluded

| Feature | Reason / deferred to |
|---|---|
| Storing every species, every day | ~202 species × 365 days × ~15 KB gzip ≈ 1 GB a year, against Supabase free's 500 MB. One species computed when asked stays cached in memory (or later in the table with an expiry; see Q2). |
| Rewriting `scoring_v2` | Its own block. Level 1, a refactor with the same model (convert each day once per cell, shift temperatures without new dataclasses), is estimated at 2–3× faster with low risk. Level 2, vectorising with numpy, could be 10–50× but needs regression tests that prove identical scores (Montseny 49, La Molina 7, Setcases 16, Costabona 20 on 2026-10-06; `scoring.md`). Not measured yet. |
| **Fewer cells by zoom level** (skip neighbours in the overview) | Discarded 2026-12-04 (Marcos, after Claude's opinion). At zoom 7 a cell is ~7 px wide, so dropping 3 of 4 loses the Pyrenees' relief; the same place would change colour with the zoom and stop matching the point card and the weekly band (mean of all 423 cells); it multiplies cache keys (zoom × date × species). The overview is the view everyone opens first and the one the nightly job precomputes, so there it saves nothing. |
| Raster compression | Already its own decision (`decisions.md`, «Raster compression: wait for the real transfer size»). |
| More Open-Meteo data (earlier years, wind history) | Their own blocks in `pending.md`. This epic reads only what is stored. |

### Later — only if items 0–3 and the `scoring_v2` refactor are not enough

| Feature | Notes |
|---|---|
| **5. Answers by area when zoomed in** (Marcos's idea, 2026-12-04) | The layer is asked per **fixed tile** (a block of cells with a stable id), not per free bbox, so each tile's answer can be cached, stored and shared between users; a free bbox would give a new key on every pan. Cells are scored independently (own 100-day window), so splitting by area gives the same figures. The client asks the visible tiles plus a ring around them (the smoothing needs the neighbours' cells, and the ring avoids seams and pre-loads what a pan will need), and paints the visible ones first. Helps what is computed on demand (one species, a date not stored); the overview keeps using the whole-map stored answer. |
| **6. Paint only what is in view (client)** | `gotchas.md` records that working out the conditions picture in the browser takes seconds. Painting only the visible area (plus margin) cuts that without touching the API. **Not measured:** how much of the ~20 s is the request and how much the painting; measure first (Q8). |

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
| 7 | Tiles (item 5): size of a tile (rows of the grid? a fixed number of cells?), and whether the stored answers of item 1 are kept per tile or per whole map. | Claude, at task start | ⬜ Pending (only if item 5 is taken up) |
| 8 | Measure before deciding items 5–6: in DevTools, request time against painting time for Condiciones and for rain, and the time of rain on the server. Rain, temperature and wind do not use `scoring_v2` (sums over stored rows): their slowness, if any, is probably the cold start or the painting. | Marcos (DevTools) / Claude | 🟡 Partly: local figures above (server 4.6 s, painting 0.15–0.5 s on a desktop); the production DevTools figures are still Marcos's |
| 9 | Which services to pay and in what order (cold start, CPU, Open-Meteo quota, Supabase limits). Analysis in the session of 2026-12-04; decision with Q4. | Marcos | ⬜ Pending |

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
