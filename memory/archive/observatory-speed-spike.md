# Spike — what is left to make the Observatory fast (map first, then the observed zone)

> Written 2026-12-08 by Claude at Marcos's request, on `docs/observatory-speed-spike`. **Nothing here is decided.** It builds on [`speed-and-pending-prds-roadmap.md`](speed-and-pending-prds-roadmap.md) (items, baseline, T2–T4 as built) and adds one measurement: a numpy port of the scoring (section 3). Ordered from least to most effort, weighed by impact. Constraint: **no paid plan** (Render free, Open-Meteo free, Supabase free).
>
> **Turned into tasks in [`observatory-free-speed-plan.md`](../observatory-free-speed-plan.md)** (same day, after crossing it with the stored answers and the incidents of 2026-12-07/08). Section 0 says what changed.

## 0. Crossed with what was merged on 2026-12-08 (#235–#241)

| Spike item | State | What changes |
|---|---|---|
| C1 stored answers | ✅ **done** (`layer_answers`, excellent set backfilled 2026-01-29 → 2026-12-07, 7 popular species precomputed, species backfill running) | Out of the ladder. Its weak spot is the backfill itself: ~20–30 s a date on Render, run by a Node script from a cloud session |
| A1 `data_signature` in memory | Not done, **more urgent**: the default map from memory still takes ~6 s of API (9 s on Marcos's phone). The slot path calls `data_signature` on every request and the final path `rows_fingerprint` | Measure the stages of a **hit** first (today only computations log stages) |
| A4 / D3 client painting | Not done | The 3 s between the API's 6 s and the phone's 9 s are the painting and the parse of a 454 KB answer |
| B numpy engine | Not done; **now also the free fix for both incidents**: a 1–2 s scoring cannot starve the 5 s health check, and arrays instead of ORM rows and `ClimateDay` objects lower the memory peak | It also makes the 2025 backfill, the third species pass and a future v3 recompute minutes instead of hours |
| D1 GitHub Actions | Still plan B | — |
| D2 species in the browser, v3 | Unchanged | v3 changes `MODEL_VERSION`, which is in the stored answers' key: every stored answer would be recomputed. Another reason to have numpy first |

**New, not in the spike:**
- **Render's health check path is `/api/v1/health`, which runs five or more database queries** (zones, scores cache, stale zones, outdated weather). Under a scoring thread on 0.1 CPU that is what misses the 5 s. A liveness endpoint with no database (Render's health check only) is the cheapest fix for the 2026-12-07 restart and the nightly ones of 2026-12-06.
- **Cached answers are kept as Python objects** (~1.4 MB per excellent answer, 64 entries) and re-encoded to JSON on every hit. Keeping the JSON bytes (~0.45 MB) cuts the cache's memory by ~3× and the encoding of each hit.
- **Memory that grows between restarts** (the OOM after ~30 h): the scoring runs in threads (`asyncio.to_thread`), and glibc's per-thread arenas are a known cause of an RSS that never goes down. `MALLOC_ARENA_MAX=2` (an environment variable) or `malloc_trim(0)` after each computation are free to try, once the `rss_mb` readings confirm the growth.
- **Scoring in a separate process** (one of the two fixes noted in `pending.md`) costs a second Python process (~100 MB) on a 512 MiB instance that has just run out of memory: set aside in favour of the liveness endpoint + numpy.

## 1. Where the time goes today (production, 2026-12-05/06)

| What | Time on Render | Source |
|---|---|---|
| A scoring layer (Condiciones) computed alone | **~29 s**: `species` 0.5 · `signature` **2.0** · `load` **3.5** · `score` **23.2** | roadmap §9 (stage log #230) |
| The same layer already in the server's memory | 1–2.4 s (it still pays `signature` and `species`) | roadmap §9 |
| Rain / temperature / wind | 2–4 s cold, 1.5–2 s warm | roadmap §7 |
| Observed zone, open a point | 6 s desktop, 11–14 s phone (CPU 4×); four endpoints of 2.5–3.7 s each; the scoring in them is ~50 ms | roadmap §7, `decisions.md` 2026-12-05 |
| Painting the Condiciones picture | 0.15–0.5 s desktop (Node); phone not measured; runs on the main thread | layer-speed PRD |

**Reading:** the map is slow because `scoring_v2` runs in pure Python on 0.1 CPU. Caches (T2, T3) hide it for the dates already computed, but every new date, species or restart pays ~25–30 s. T4 (level 1) gave ~10 % on Render. More tuning of pure Python will not reach seconds; a different engine will (section 3).

## 2. The limits we work within

| Service (free) | Limit that matters here | Effect on the options |
|---|---|---|
| Render | 0.1 CPU, 512 MB RAM, disk lost on restart; kept awake by UptimeRobot | CPU-bound work is ~10× slower than a laptop; memory caches die with each deploy |
| Open-Meteo | ~10,000 weighted calls a day, shared egress IP, non-commercial | None of the items below adds calls; Z5 removes some |
| Supabase | 500 MB database, 1 GB storage, ~5 GB egress a month | Storing every species × every day does not fit (~440 MB/year); one file per date does |
| Vercel (hobby) | Static hosting with CDN | Could serve static files, but the layers need a login |
| GitHub Actions | The repo is **public**: standard runners (4 vCPU) are free with no minute limit | Free compute ~40× Render's, if ever needed (D1). Its logs are public |

*Limits written from memory: check each pricing page before building on one.*

## 3. The measurement of this spike: numpy gives the same scores, 21× faster

`scripts/perf/spike/numpy_scoring_bench.py` scores one date of the excellent layer two ways: today's path (`correct_days` + `compute_v2_multi` per cell and relief band) and a numpy port of the same model where every (cell, band) is a row, the days are columns and the species are a loop of a few vector operations. Synthetic climate; 423 cells → 2,826 cell-bands × 36 species × 101 days; MacBook M4 Pro, one thread.

| Path | Time | Scores |
|---|---|---|
| Today (pure Python, after T4) | 2.42 s | reference |
| numpy, including turning the `ClimateDay` objects into arrays | **0.12 s** (21×) | **101,736 compared, 0 different** |
| numpy, the maths alone | 0.04 s (60×) | — |

- **Identical**, not «close»: the activation sums the lags in the same order as the Python loop, so the floats are the same. Real data must still prove it (byte-equal layer test, section 5).
- Two thirds of numpy's time is building arrays from Python objects: reading the database rows **straight into arrays** (no ORM objects, no `ClimateDay`) is part of the gain, and also cuts the `load` stage.
- **Not proven on Render.** T4's 1.9× became 10 % there, unexplained. If the 21× held, `score` would go from 23 s to ~1–2 s. That is why B1 ships behind a setting that switches engines without a deploy, and is measured with the harness first.
- The species part of the model is ~25 lines once the climate part is shared: it is what a browser would need for D2.

## 4. The ladder

Columns as in the roadmap: **Gain** (★ to ★★★★★), **Effort** for Claude (XS < 30 min · S 1–2 h · M half a day to a day · L days), **Marcos** (supervision), **Scores** (do numbers change).

### Level A — quick wins (no score change, no migration)

| # | Item | Gain | Effort | Marcos | Scores |
|---|---|---|---|---|---|
| A1 | **Remember `data_signature` in the process** and forget it when this process writes (cell refresh, a cell loaded, a species edited), with a short TTL (~60 s) as a safety net. Today every layer request runs three aggregate queries, one of them `max(fetched_at)` over the whole history table (no index): 2 s on Render, **also on a cache hit**. | ★★★ cached answers 1–2.4 s → ~0.3 s; −2 s on every layer and week request | XS–S | deploy | no |
| A2 | Remember the excellent species list the same way (0.5 s per request). | ★ | XS | with A1 | no |
| A3 | `/point/forest` is asked twice when a point opens (`PointPanel` and `ObservedZone`). | ★ zone | XS | with A1 | no |
| A4 | **Client: remember painted pictures** (small LRU by layer, date, species, base map), so going back to a seen date skips the repaint too, not only the request. Use `canvas.toBlob` + object URL instead of `toDataURL` (no long base64 string on the main thread). Check whether the base-map `alphaScale` can be the overlay's opacity instead of a repaint. | ★★ scrubbing back, phone | S | deploy (front) | no |

### Level B — a faster engine, same model (the keystone)

| # | Item | Gain | Effort | Marcos | Scores |
|---|---|---|---|---|---|
| B1 | **numpy engine for the map layers** (excellent and one species), the port of section 3. `numpy` enters `pyproject.toml` (~25 MB of RAM). The pure-Python model stays as the reference: tests run both on the golden fixtures and on a layer of real local data and demand byte-equal answers. Setting `SCORING_ENGINE=numpy|python` to compare on Render and roll back without a deploy. | ★★★★★ if Render follows: a new date or species ~29 s → **~3–5 s** (estimate: score 1–2, load 1–2, signature ~0 with A1) | M (1–2 days with tests) | deploy + harness run | **no** (proven on synthetic data) |
| B2 | **Read the rows straight into arrays** (Core `select` of the needed columns, no ORM objects), for B1 and the meteo layers. | ★★ `load` 3.5 s → ~1 s (estimate) | S | with B1 | no |
| B3 | Use the engine in the nightly day series and in the warm-up (`layer_warmup.py`): the night's CPU drops and the server is free sooner. | ★ | S | with B1 | no |

**Why B before anything else:** it is the only item that makes *every* first request fast (any date, any species, after any restart), with no migration and no change of numbers. It also makes C and D cheaper or unnecessary.

### Level C — keep what is computed (migration)

| # | Item | Gain | Effort | Marcos | Scores |
|---|---|---|---|---|---|
| C1 | ✅ **Built and deployed 2026-12-06/08 (section 0).** **Stored answers for final dates** (item 13; rules already decided on 2026-12-06: final by `source`, key by model version and row fingerprint). With B the backfill of the whole day bar runs on Render at night (~180 dates × 1–2 s for the excellent layer), not from the Mac. Store the excellent layer for every date (~27 KB × 365 ≈ 10 MB a year); species stay on demand (fast with B) and are stored only if the harness says it is worth it. | ★★★★ restarts and deploys stop costing anything; old dates ~0.3 s | M | **migration** + table size check | no |
| C2 | **Prefetch the neighbours** of the date in view (client, when idle, D±1–3), only once B makes a computation cheap; today it would queue 30-second jobs. | ★★ scrubbing feels instant | S | deploy (front) | no |

### Level D — move the work off Render (free, bigger changes)

| # | Item | Gain | Effort | Marcos | Scores |
|---|---|---|---|---|---|
| D1 | **Nightly precompute on GitHub Actions** (public repo, 4 vCPU, free): a workflow after the 00:40 UTC refresh runs the engine against Supabase (pooler connection string as a secret) and fills C1's table; Render only serves bytes. **Only if B is not enough on Render**, or if v3 makes the model heavier. Care: public logs (print nothing private), scheduled runs can be late at busy hours, and they stop after 60 days without repo activity. | ★★★ (on top of B+C) | M | secrets once, a look at the first runs | no |
| D2 | **Species scored in the browser.** The server (or D1) stores, per date, what the model computes from the climate alone for each cell and band (activation, moisture, 20-day air and 7-day soil means, heat, frost, shock, humidity, the last 5 days' humidity and wind: ~18 numbers; ~50–80 KB per date compressed, estimate). A Web Worker computes any species, or the 36 excellent ones, in tens of ms. Changing species becomes instant and costs the server nothing; one file per date serves all ~200 species (~30 MB a year against ~440 MB for answers per species). It is also a step towards one scoring engine shared with the app (`chore/v8-1-shared-scoring`). | ★★★★ species changes and scrubbing, phone | L | deploy; decision on keeping a JS copy of the species part | no in principle (same formula; float rounding to verify with shared fixtures run by pytest and vitest) |
| D3 | **Paint in a Web Worker** (`OffscreenCanvas`, or the RGBA built in the worker and transferred): the main thread stops freezing while a layer is drawn. Goes well with D2 (same worker). | ★★★ on a phone (unmeasured), ★ desktop | M | deploy (front); a real phone if Marcos wants | no |

### The observed zone (its own short ladder)

Its scoring is not the cost (~50 ms); the wait is before it.

| # | Item | Gain | Effort | Marcos | Scores |
|---|---|---|---|---|---|
| Z1 | A3 above (forest asked twice) | ★ | XS | — | no |
| Z2 | **`Server-Timing` per stage** (cell and rows, elevation, land cover, scoring) on the six endpoints, read with the harness. Without it Z3–Z5 are guesses. | decides | S | deploy | no |
| Z3 | Shared short cache of «cell rows + prepared climate» per cell and signature: the six requests stop reading the same rows six times (roadmap item 10). B2 helps here too. | ★★★ if Z2 shows the reads | S–M | deploy | no |
| Z4 | Staged start: the requests that draw the first screen go first; `forecast`, `calendar`, `forest` wait (roadmap item 11). | ★★ perceived | S | deploy (front) | no |
| Z5 | **Elevation from our own raster** instead of Open-Meteo's call (roadmap item 12): no outside round trip on a new place, fewer calls. | ★★★ first open of a new place | M | a decision | **yes, slightly** (16 m steps; the low coast reads 0) |

### Level E — scoring v3

The question was whether a v3 «thinking of the computation» would have considerable impact. **Short answer: for speed, no; B gives more, sooner, with no change of numbers. For consistency and for what comes next, yes, and it is cheaper than it looks.**

**What a v3 would change for the computation: a continuous state.** Today each date is scored with its own 100-day window, restarting the water buckets and the warm state every time (`gotchas.md`, «the warm state depends on where the calculation starts»). That forces one full computation per date, and it is why the map, the calendar and the stored series can disagree (1–3 points on forecast days; up to 16 in rare cells; mean 0.05). A v3 would carry the buckets and the warm state day after day from a fixed anchor (for example the start of the season), so the score of a day no longer depends on where the calculation began.

| Effect | Size |
|---|---|
| Computing every day of the day bar | One pass per cell and band gives **all** days: the cost of ~2–3 single dates instead of ~180. Backfills, previous years (the «compare seasons» idea) and D2's files become cheap |
| A single new date on demand | Little change once B exists (already ~1–2 s) |
| Consistency | Map, calendar, weekly band and observed zone say the same number for the same day and place |
| The v2.2 candidates already written in `pending.md` | **Micro-sites** (~5 buckets instead of 2) would multiply the per-date cost of v2 by ~2–3; with a continuous state and numpy it is affordable. **Which wind** (mean or maximum) needs its own version bump anyway |

**Is it a big migration?** Less than feared: no schema change is needed for the model itself.
- `MODEL_VERSION` changes; stored answers (C1) are keyed by it, so the old ones stop being served and a job (Render at night with B, or D1) recomputes them. `meteo_day_series` gets a `SERIES_VERSION` bump and the existing job refills it.
- What does cost: re-pinning the golden tests (Montseny 49, La Molina 7, Setcases 16, Costabona 20), the prototype's `v2Series` stops being the reference, the app's copy of the scoring, and **users see numbers move** (small for the continuous state alone: mean 0.05 points, 0.57 % of cell-days above 2 points on local data; bigger with micro-sites or the wind change).
- The real blocker is not technical: micro-sites and wind should be judged with the **field-trip log** (calibration, `pending.md`), which does not exist yet.

**Recommendation for v3:** do not do it for speed. Do B now. Bundle continuous state + micro-sites + the wind choice into **one** model version when there is field data to calibrate with, so the numbers move once. If the map/calendar mismatch starts to bother before that, the continuous state alone can go as v2.2 (small number change, one recompute).

## 5. Recommended order

| Step | What | Why then | Supervision |
|---|---|---|---|
| 1 | **A1 + A2 + A3** in one small branch | Hours of work; −2 s on every layer request, cached or not | one deploy |
| 2 | **B1 + B2 (+B3)** behind `SCORING_ENGINE` | The keystone; prove byte-equal answers on real local data, then measure on Render with the harness (`map-default`, `map-old-date`, `map-scrub`) and compare with the baseline | one deploy, a harness run, flip the setting if needed |
| 3 | **Decide C1 with the new figures.** If a new date takes ≤ 3–5 s on Render, store only the excellent layer (restarts, old dates); species stay on demand | Avoids storing what is already fast | migration |
| 4 | **A4 + D3** (client painting) | What is left of «rasca» on a phone is likely the main-thread painting | deploy (front) |
| 5 | **Z2 → Z3 / Z4** (observed zone) | Measure first, then the reads | one or two deploys |
| 6 | **C2, D2** if instant species changes become a product goal | Bigger change; needs B or D1 to produce the features | — |
| 7 | **v3** with field data | One version bump for all model changes | Marcos's calibration |
| — | **D1** only if B does not hold on Render | Free extra CPU, at the cost of another moving part | — |

Steps 1–2 are about 2–3 days of Claude, two deploys, no migration and no change of numbers.

## 6. What this spike did not do

- **No Render figure for numpy.** The 21× is from a laptop; T4 showed that Render can behave differently. Step 2 measures it before anything depends on it.
- The bench used synthetic climate and skipped the altitude fit and the in-season filter (applied the same way to both paths). The real-data byte-equal check belongs to B1's tests.
- D2's file size (~50–80 KB a date) is an estimate from the number of values, not a built file.
- Phone painting was not measured; A4/D3's gain there is an expectation.
- Free-tier limits in section 2 are from memory, not re-read today.
