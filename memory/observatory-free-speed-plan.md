# Plan — Free speed and stability of the Observatory (map first)

> Implementation plan of the spike [`archive/observatory-speed-spike.md`](archive/observatory-speed-spike.md), written 2026-12-08 by Claude after crossing it with the stored answers (#235–#241) and the incidents of 2026-12-07/08. **The only live document for speed:** the earlier PRDs, plans and roadmap are in [`archive/`](archive/README.md), and what they built is in `CHANGELOG.md`. This file keeps only what is to do or in progress; a task that ends moves to the CHANGELOG and its row leaves the table (one line under «Done» at the end).
> **Shape (Marcos, 2026-12-08):** loose tasks, one small branch and one PR into `main` each, measured after its deploy; under `[Unreleased]` until Marcos tags. **Constraint:** free only (the paid Render plan is parked: off season, months for free improvements).

---

## Where we start (production, 2026-12-08)

| What | Figure | Source |
|---|---|---|
| Default map, answer in memory | ~6 s of API, 9 s on Marcos's phone | `pending.md`, 2026-12-08 |
| A stored date | ~1 s | idem |
| A date not stored (Oct/Nov, 36 species in season) | ~30 s (score ~26 s); December half | idem |
| Excellent answer | 454 KB JSON, ~1.4 MB as Python objects; a species ~78 KB JSON | idem |
| Memory | 233 MB after a clean start; OOM at 512 MiB after ~30 h up and 26 layers in a row | `gotchas.md`, Render |
| Restarts | health check (5 s) missed during a scoring: 2026-12-06 00:45 / 00:53, 2026-12-07 09:28 | `gotchas.md`, `decisions.md` |

---

## 1. Tasks

Columns: **Impact** on performance as the user feels it (★ small … ★★★★★ the wait disappears), with the figure it should move: *measured* figures are production's, the rest are estimates until the task's harness run. **Effort** for Claude (XS < 30 min · S 1–2 h · M half a day to a day · L days), **Marcos** (what he does), **Risk** (to production or to the scores). No task changes a score.

| # | Task | Impact on performance | Fixes | Effort | Marcos | Risk |
|---|---|---|---|---|---|---|
| F3 | Memory that does not come back (`MALLOC_ARENA_MAX`, `malloc_trim`) — **only if** the 2026-12-09 `rss_mb` reading shows growth | ★★ indirect: no OOM restart after a day or so up | The OOM after ~30 h | XS | set an environment variable in Render | low |
| F5 | Backfill as a server job with a time budget | ★★★ more dates answer from the table (~1 s measured) instead of computing: 2025, the species' Oct–Dec, popular species kept up to date | The Node script run from a cloud session; 2025 and the third species pass | S–M | deploy | low |
| F6 | Client: remember painted pictures; `toBlob` | ★★ going back to a seen date: the repaint (0.15–0.5 s desktop measured in Node, more on a phone) disappears | Repaints when going back to a seen date | S | deploy (front) | none |
| F7 | Client: paint in a Web Worker | ★★★ on the phone: the ~3 s between the API (6 s) and the phone (9 s) stop freezing the page; ★ on desktop | Main-thread freezes on the phone | M | deploy (front); a phone look if he wants | low |
| F8 | Observed zone: stage log, then read once and cache elevation and land cover; staged start; `/point/forest` asked once | ★★★ opening a point: **6 s desktop / 11–14 s phone measured → ≤ 2 s** desktop (target) | The zone's 6 s (11–14 s phone) | S–M | deploy | low |
| F9 | Request priority: the species filter does not wait behind dates — **only if** F4 does not make it moot | ★★ species chosen while scrubbing: 35 s seen in the queue → the species' own time | `pending.md` (b) | S | deploy | low |
| F10 | Compact format of the excellent answer (fewer bytes and objects) — **optional, after F2 and F6** | ★★ phone: transfer and parse of 454 KB → a fraction (estimate); less memory per answer | Transfer and parse on the phone; memory | M | deploy (front + back together) | medium (shape of the API changes) |

**By impact alone** the order would be F4 → F2 → F1 → F7 → F8. The order below puts F1 and F2 first because they are hours of work and F4 is the long one; F4 is still the biggest single gain.

Order proposed: **~~F1~~ → ~~F2~~ → (F3) → ~~F4~~ → F5 → F6 → F7 → F8**, F9 and F10 only if the figures ask for them. F1–F2 are a day; F4 is the big one (1–2 days with tests).

### F3 — Memory that does not come back (conditional)

- **Gate:** Marcos's 2026-12-09 morning check (`rss_mb` after the 01:10 warm-up against 233 MB of a clean start). If it does not grow, F3 is dropped.
- **Gate read (2026-12-09, Render's log): it grows.** 233 MB after the 23:42 deploy, 463 MB at 01:04 after an hour and a half of use; at 01:13 the instance was restarted (health check over 5 s) during the 01:10 cell refresh. F3 goes ahead, (a) first.
- **Build, in this order:** (a) Marcos sets `MALLOC_ARENA_MAX=2` in Render (no code); (b) if still growing, `malloc_trim(0)` through `ctypes` after each scoring (Linux only, guarded).
- **Done when:** `rss_mb` after 24 h of normal use stays within ~30 MB of a clean start.
- **(a) was not enough (night of 2026-12-10):** out of memory at 01:14:40 UTC, during the cell refresh.
- **As built (`fix/nightly-memory`, 2026-12-10).** The cause turned out to be the Open-Meteo connector, not the scoring: a new `httpx.AsyncClient` per request on Python 3.14.3 (`gotchas.md`). A whole refresh (424 cells, real connector, local HTTPS server, Linux, Python 3.14.3): 42 → 251 MB on `main`, 41 → 71 MB on the branch.
  1. One shared HTTP client per timeout (`open_meteo._client`), closed on shutdown.
  2. (b) `memory.release()` (`malloc_trim(0)`, Linux with glibc only, in a worker thread) after each nightly job, each scored layer (`layer_cache.compute_once`) and each species' curve computed when asked.
  3. `memory.job(name)` logs one `Job memory: <job> before -> after MB, … once released` line for the ingest, the weather refresh, the cell refresh (also at start-up), the day series and the warm-up.
  4. Safety net: in production, above `cell_refresh_restart_above_mb` (400) right before the night's cell refresh, the process stops itself (SIGTERM) and the start-up recovery runs the refresh. To be removed once a night shows it is not needed.

### F4 — numpy engine (the keystone)

- **Why:** the score stage is ~26 s on Render; the spike's port gives the same scores 21× faster on a laptop (101,736 compared, 0 different). It is also the free fix for the health check (a 1–2 s scoring cannot starve it) and for the memory peak (arrays instead of ~65,000 ORM rows and hundreds of thousands of `ClimateDay` objects).
- **Build:**
  1. `numpy` in `pyproject.toml`; `scoring_v2_np.py` with the climate part (buckets, activation, the windowed means, heat, frost, shock, season) for every (cell, band) at once, and the species part as a few vector operations per species. Order of operations kept as in `scoring_v2.py`, so the floats are equal.
  2. Rows read straight into arrays (Core `select` of the needed columns, no ORM objects) for the layers.
  3. `excellent_layer` and `species_layer` pick the engine from the setting `SCORING_ENGINE` (`python` default in the first deploy, then `numpy`).
  4. Tests: the golden fixtures (Montseny 49, La Molina 7, Setcases 16, Costabona 20) through both engines; a whole layer of the local database (real data, ~426 cells) **byte-equal** between engines, excellent and two species; edge cases (gaps filled, a cell with less history, out of season, a species outside the altitude range).
  5. The day series job and the warm-up use the same engine (B3 of the spike).
- **Marcos:** deploy; set `SCORING_ENGINE=numpy` in Render when Claude says the first harness run is clean; set it back to `python` if anything looks wrong (no deploy needed).
- **Measure:** harness `map-old-date` and `map-scrub` on dates not stored, before and after the flip; the `layer ... computed` line (`score`, `peak_mb`).
- **Done when:** a date not stored answers in ≤ 5 s on Render (target, not promised: T4 showed Render does not always follow the laptop), with the same bytes as the Python engine.
- **As built — F4a (2026-12-09, #246, `6957075`): items 1, 3 and 4.**
  - `services/scoring_v2_np.py`: `score_matrix(places, species, ref)`, one row per (cell, elevation), one column per day, the species as a loop of vector operations. Every float in `scoring_v2`'s order: sums from the left, the elevation shift before the gaps are filled (as `correct_days` then `fill_gaps`), no humidity clamp at the cell's own elevation (as `correct_day` with a 0 shift), the two exponentials through `math.exp` one by one (`numpy.exp` may differ in the last bit between machines). Only the score of the last day: no factors, pending rains or `estimated`.
  - `excellent_layer` / `species_layer` take `engine=` (`ENGINES`); `_raw_scores` scores every place of the layer in one call and `_fitted` applies the altitude factor as `_score_at` does. Setting `SCORING_ENGINE` (`python` by default); the router passes it and the `computed` line says `engine=`. `numpy>=2.0` in `pyproject.toml`.
  - **Equal:** `test_scoring_v2_np.py` (random places with gaps, short history and shifted elevations; the four golden zones every 5 days of a season; frost, heat and shock; humidity out of range; the generic model; whole answers of both layers over stored days and over the forecast). Local database (426 cells): every answer equal, `scripts/perf/compare_engines.py`.
  - **Laptop:** excellent 1.0–1.8 s → 0.36 s; a species 0.7 s → 0.34 s. What is left is mostly not the model: `prepare_climate` (66,000 `ClimateDay` built from the rows) is ~0.24 s of it, even out of season. Estimate for Render (×10–15): score stage 23–26 s → ~4–5 s for the excellent set, ~10 s → ~4 s for a species, plus `load` (~3 s).
  - **After the deploy:** Marcos sets `SCORING_ENGINE=numpy` in Render (Environment; saving redeploys); Claude reads the `computed` lines (`engine=numpy`, `score=`, `peak_mb=`) and runs the harness on dates not stored. Back to `python` the same way if anything looks wrong.
- **As built — F4b (2026-12-09, #247, `22873c3`): item 2.**
  - With `SCORING_ENGINE=numpy` the router reads the layers' cells with `SqlCellStore.loaded_cells_climate_arrays`: one row per cell, each column an `array_agg(… ORDER BY date)` (`climate_arrays_statement`; the numeric columns cast to float8, the same floats as `float(Decimal)`). No ORM row, no `ClimateDay`. With `python` nothing changes.
  - `services/layer_arrays.py`: `CellArrays` (a cell's rows as arrays, NaN where a value is missing) and `prepare_arrays`, the rules of `prepare_climate` over them (complete days before today; then, with yesterday observed, the fresh, complete, continuous forecast up to the limit) giving `CellDays`, whose `window` is a slice. `scoring_v2_np` reads `CellDays` straight. The layers convert rows to `CellArrays` when they are given rows with the numpy engine (tests, other callers).
  - **Equal:** `test_layer_arrays.py` (300 random cells with holes, incomplete and stale forecast days against `prepare_climate`; both layers fed with arrays against Python fed with rows; the statement's SQL). Local database: every answer of `compare_engines.py` equal; it now reads as each engine does.
  - **Laptop (426 cells):** the excellent layer 0.36 s (F4a) → **0.11–0.17 s** (Python 1.0–1.9 s); a species 0.34 s → **0.10 s** (0.02 s out of season); the read 0.28 s → 0.18 s with the query (Python's CPU part of it ~0.19 s → ~0.06 s, measured before). Expected on Render: most of `load` and the 0.24 s floor ×10–15 gone.
  - **Render (2026-12-08 23:42–23:46 UTC, `SCORING_ENGINE=numpy` set by Marcos at 23:27):** the excellent layer on a date not stored **3.2 s in all** (load 0.53 s, score 2.19 s; 23–26 s of score before F4); a species 1.6–3.4 s (load 0.65–0.84 s; F4a alone: load 2–3.6 s, total 4–8.5 s); peak 228–312 MB; no `unhealthy`. **Done when met** (≤ 5 s). One species took 19.4 s: it shared the 0.1 CPU with the curve of the day bar of that species (`/layer/weeks?species=esp-057`, not precomputed, ~26 s with `scoring_v2`), which is what item 5 removes.
- **As built — item 5 (2026-12-09, `feat/day-series-numpy`).**
  - `scoring_v2_np`: the model scores any day index of a group (`_Climate` keeps the buckets and the activation of every day; `_Season` works out the season factor once per altitude band and day). New `score_series(places, species, output_from)`: `compute_v2_series` for many places at once, every day from `output_from`, places grouped by (first day, number of days). The shock never reads past the day it scores (`SHOCK_MIN_LAG` 7 ≥ 3), so a day of a long series is the same sum as a window ending on it.
  - `day_series.species_daily(..., engine=)`: with numpy every cell is read at once as arrays and scored in one `score_series` pass (`_add_species_days_np`); the router passes the setting. `update_day_series(..., engine=)` (the nightly job and the start-up run, from `main.py`): arrays read per chunk, the climate prepared once per chunk (`layer_probability.prepared_climate`), each day scored with `mean_scores_np` (the mean-elevation part of the excellent layer).
  - **Equal:** `test_day_series.py` (a species' curve for four species, and the job's stored figures, both engines, with a forecast, a cell stopping before yesterday and a short history); `score_series` against `compute_v2_series` on 560 random series; `compare_engines.py` now also compares the curve.
  - **Laptop (426 cells):** a species' curve 1.9–2.0 s → **0.37–0.43 s** (the read included); the job, 7 days × 36 species, 2.2 s → **0.21 s**. Expected on Render: the curve of a species not precomputed ~26 s → ~5 s.
  - **Left (not needed for F4's target):** `_fitted` (the altitude factor per cell and species) is still a Python loop; the point endpoints keep `scoring_v2`.

### F5 — Backfill as a server job

- **Why:** today's backfill is a Node script driven from a cloud session (it dies if the session pauses) and each date costs ~20–30 s of the same CPU the users need. With F4 a date costs ~1–2 s.
- **Build:** after the nightly warm-up, a job that fills the missing **final** dates of the excellent set and the popular species (`precomputed_species.json`), oldest missing first, with a time budget (e.g. 10 min) and a pause between dates; logs what it stored and what is left. 2025 enters by itself once Marcos has loaded its climate. The Node script stays for one-off runs.
- **Done when:** after two nights the table has no final gap in the day bar for the excellent set and the popular species in season, with no restart in Render's events.

### F6 — Client: remember painted pictures

- Small LRU (~20) of painted overlays keyed by layer, date, species and base map; `canvas.toBlob` + object URL (revoked when evicted) instead of `toDataURL`. Check whether `alphaScale` can be the overlay's opacity (no repaint on a base-map change).
- **Done when:** going back to a seen date in the day bar paints with no work in the Performance panel; `npm run build` passes.

### F7 — Client: paint in a Web Worker

- `reliefLayer`, `rainLayer`, `temperatureLayer`, `windLayer` and `habitatLayer` are pure functions: move the RGBA work to a worker (rasters sent once, transferable buffers back), `OffscreenCanvas` where available, the current path as fallback.
- **Done when:** while a layer is painted the day bar and the map keep responding (Performance panel, CPU 4×); harness phone profile before and after.

### F8 — Observed zone

- Stage log of the six point endpoints (cell and rows, elevation, land cover, scoring); then, by what it shows: the cell's rows read once per request and shared for a short time between the six; elevation and land cover cached per ~500 m bucket in the table or memory; `/point/forest` asked once (`PointPanel` and `ObservedZone` both ask it); the requests that draw the first screen go first and `forecast`, `calendar`, `forest` after (roadmap item 11; `usePointData` already has `enabled`).
- **Done when:** opening a stored point answers in ≤ 2 s on desktop (harness `zone-open`).

### F9 — Request priority (conditional)

- Only if, after F4, a species chosen while the day bar moves still waits more than ~3 s. Then: the single-flight queue serves the newest request of the same client first, or the species requests jump the date ones.

### F10 — Compact excellent answer (optional)

- Today each cell carries `bands: [[elevation, [36 scores]], …]` and the cell's fields as JSON objects: 454 KB. A columnar shape (cells as parallel arrays, scores as one flat array with a null marker) would be a fraction of it and much cheaper to parse on a phone. Front and back change together; the stored answers need `ANSWER_VERSION` raised (they are recomputed lazily, or by F5).

---

## 2. What the archived documents left open

Only the open items; what they built is in `CHANGELOG.md` and their full mapping in [`archive/`](archive/README.md).

| Open item | From | Task here |
|---|---|---|
| Default map ≤ 2 s (6 s measured from memory), also right after a restart | DoD of the layer-speed and stored-answers PRDs | **F2** (F7 on the phone) |
| Backfill: species (running), their Oct–Dec, and 2025 once its climate is loaded | Stored-answers PRD (DoD, Q2) | **F5** |
| Observed zone: shared reads, staged start, stored answers | Roadmap items 10–11; `pending.md` idea | **F8** |
| `scoring_v2` level 2 (numpy) | Layer-speed PRD («Out»); roadmap 18 | **F4** |
| Health-check restarts; OOM after ~30 h; species filter queued behind dates; out-of-season dates never stored | `pending.md`, 2026-12-08 (c), OOM, (b), (d) | **F1** (+F4), **F3**, **F9**, measured in F4 |

**Rules that still hold:** what is stored and when it is final (`decisions.md`, 2026-12-06); one scoring layer at a time; `ANSWER_VERSION` raised when an answer's shape changes (F10); no Open-Meteo calls added.

## 3. Not in this plan (and why)

| Item | Why not now |
|---|---|
| Answers by tile when zoomed in (layer-speed PRD «Later 5», roadmap 19) | With stored answers and F4 the whole map is cheap; tiles multiply keys and do not help the overview |
| Paint only the visible part (PRD «Later 6», roadmap 15) | The picture is a fixed 1100 × 1100 grid; F6/F7 remove the repaint and the freeze first. Reconsider if the phone is still slow after F7 |
| Elevation from our own raster in the observed zone (roadmap 12) | Moves scores slightly; F8 caches Open-Meteo's answer instead |
| One bundled point endpoint (roadmap 16) | Only if F8 is not enough |
| Scoring in a separate process | ~100 MB more on a 512 MiB instance that has just run out of memory; F1 + F4 cover the health check |
| GitHub Actions precompute (spike D1) | Plan B if F4 does not hold on Render |
| Species scored in the browser (spike D2) | Bigger change; worth it only if instant species changes become a product goal; needs F4's climate part |
| Scoring v3 | Only with field data (calibration); needs F4 and F5 first, because a new `MODEL_VERSION` makes every stored answer stale |
| Paid Render plan | Parked by Marcos (2026-12-08) |

## 4. Measurement rule

Every task deployed is followed by the harness (`scripts/perf/run.mjs`) on the scenarios it touches and a read of the `layer ... computed` / hit log lines; the figures go into this plan's task and into `pending.md`. No measurement asked of Marcos beyond the Render settings above.

## Done

Tasks of this plan that are merged leave the table above and get one line here (detail in `CHANGELOG.md`); what is still to see after the deploy stays in `pending.md`.

- **F1 — liveness endpoint** (#242, `cbd9f21`, 2026-12-08): `GET`/`HEAD /api/v1/live`, no database, `async` (on the event loop, not in the thread pool the scorings use). Render's Health Check Path set to `/api/v1/live` (Marcos, 2026-12-08). Still to see: no `unhealthy` event during an uncomputed date (`pending.md`). Not solved by it: an event loop with no turn for 5 s (F4).
- **F2 — lighter hit path** (#243, `5266911`, live 2026-12-08 18:47 UTC): `data_signature` and the excellent species remembered 60 s (the signature forgotten by this process's writes); loaded cells, rows' fingerprint and (`fix/layer-window-key`) the last day with data remembered under the signature in `layer_cache.keys`; the layers answer `JSONResponse` without `jsonable_encoder`; hits log `layer … served`. **Measured on Render's log:** a species from memory 0.13–0.14 s; the excellent default cold 1.6–3.1 s, almost all `key=` (the 30 days' read for the last day with data, pushed out of the 64-answer cache by the backfill: what the fix keeps apart). **F2b, not built:** answers kept as JSON bytes (~0.45 MB instead of ~1.4 MB for the excellent one), a memory gain that goes with F3. Still to measure: the harness `map-default` end to end.
- **F4 — numpy engine** (F4a #246 `6957075`, F4b #247 `22873c3`, item 5 `feat/day-series-numpy`; `SCORING_ENGINE=numpy` in Render since 2026-12-08 23:27 UTC): the map's scoring layers, the curve of the day bar and the nightly day series scored over arrays, the same integers as `scoring_v2`. **Measured on Render:** a date not stored 3.2 s for the excellent layer (23–26 s of score before), 1.6–3.4 s for a species. Still to read after item 5's deploy: a species' curve not precomputed (`/layer/weeks?species=…`).
