# Roadmap — speed (map and observed zone) and the PRDs not yet done

> Written 2026-12-05 by Claude from a read of every PRD in `memory/`, `pending.md`, `product-ideas.md`, `gotchas.md` and the code of the point endpoints. **Nothing here is decided or scheduled**: it is the input for choosing a small epic. Figures marked *PRD* come from `observatory-layer-speed-prd.md` (local measurements on Claude's machine, not Render). Production was never measured.
>
> **2026-12-08:** for speed, superseded by [`observatory-free-speed-plan.md`](../observatory-free-speed-plan.md) (from [`observatory-speed-spike.md`](observatory-speed-spike.md)). Section 3's items 6, 8 and 13 are built (stored answers, warm start); the rest of section 3 is mapped to tasks F1–F10 there. Section 4 (the other PRDs) still holds.

## 1. How the list is ordered

Not by complexity. Each item gets four numbers and the order balances them:

| Column | Meaning |
|---|---|
| **Gain** | What the user feels: ★ small … ★★★★★ the wait disappears |
| **Claude** | Development time with tests: XS < 30 min · S 1–2 h · M half a day · L days |
| **Marcos / deploy** | Supervision that slows QA: `0` nothing · `5 min` a setting or a look · `deploy` a normal deploy and a check · `migration` Alembic on production · `prod run` a script or SQL run by Marcos against production (never Claude) |
| **Risk** | Of changing a score, a look or what users see |

A hard item that is only development (tests prove it) goes before an easy one that needs production back and forth. Items marked ⚖ depend on a measurement that nobody has taken.

## 2. State of every PRD

| PRD | State | What is left |
|---|---|---|
| `observatory-layer-speed-prd.md` | **Not started** (8 questions ⬜, 10 DoD boxes open) | Section 3 below |
| `observatory-zones-of-interest-prd.md` | **Not started** (9 questions ⬜, 13 DoD boxes open) | Section 4 |
| `corner-field-data-prd.md` | Built, closed v7.11.0; its 12 «⬜» questions carry old proposals that were taken while building | Marcos: push, PR into `main`, tag after merge, bucket size. Tick the boxes and mark the questions answered (housekeeping) |
| `observatory-meteo-prd.md` (rain, temperature, wind) | Delivered v7.6–v7.8 | Production checks of the wind (needs the cell refresh and the history backfill), temperature and rain checks, real phone |
| `observatory-zone-time-prd.md` | Delivered v7.9.0 | Only post-deploy checks and the loose ends of `pending.md` |
| `observatory-navigation-prd.md`, `observatory-species-filter-prd.md` | Delivered (v7.4, v7.5.0) | Real-device checks (iOS Safari, Android Chrome); species sheet T4 stays or goes (Marcos) |
| `design-system-prd.md` | Delivered v7.10.0 | By-eye pass of the screens that changed |
| `observatory-prd.md` (phase 1) | Delivered; its 11 DoD boxes were never ticked | Housekeeping only |
| `observatory-free-map-prd.md` | Delivered; no DoD | Composition wiring (`feat/observatory-composition`) is its one open build item |
| Ideas without a PRD | `pending.md`: previous years' history, hourly breakdown of forecast days, wind history backfill; `product-ideas.md` §9–§10 | Section 4 |

## 3. Speed — one ordered list

Two different problems hide behind «slow»:

- **The map layers** (Condiciones, rain, temperature, wind, Hábitat). Cause measured (*PRD*): `scoring_v2` in pure Python, ~5 s per date for the whole map on a fast machine, several times more on Render's 0.1 CPU; a memory cache that dies every day and every restart; no debounce; cold start of 30–60 s.
- **The observed zone.** Not measured at all. Read from the code: opening a point fires six requests at once (`species`, `snapshot`, `series`, `forest`, `forecast`, `calendar`, in `ObservedZone.jsx`). Each one resolves the cell and reads its rows again (`_cell_and_rows`), and each scores the series on its own. They all wait on one external call, Open-Meteo's elevation API, cached per ~500 m bucket (`point_elevation.py`), so **the first open of a new place pays an outside round trip**. The date is already debounced (250 ms, `ObservedZone.jsx:52`); the map layers' date is not.

| # | Item | Targets | Gain | Claude | Marcos / deploy | Risk | Notes |
|---|---|---|---|---|---|---|---|
| 1 | **Measure on production** with DevTools → Network → Timing: the default «Condiciones», an old date, rain/temperature/wind, and the six calls of a point (cold and warm) | both | decides everything | 0 | 15 min | none | Q8 of the PRD. Without it items 10–12 and 15 are guesses. Write the figures in the plan |
| 2 | **Keep the API awake**: free external ping to `/health` every ~10 min | both | ★★★★★ for the first open after idle | 0 | 10 min | none | Removes the 30–60 s cold start. Uses ~730 of Render's 750 free hours (one service). Does not add CPU; the paid instance (Q4/Q9) does |
| 3 | **Raster size check** (`forest-raster`, `substrate-raster`: «transferred» against «size», second visit from disk cache) | Hábitat layer | ★★ if big | 0 (or M for the compression) | 5 min | none | Item 1 of «Production checks left from v7.2.0». ~1 MB: close it. ~13 MB: build option C of `decisions.md` |
| 4 | **Debounce the layers' date** (~300 ms) in `useProbabilityLayer`, `useRainLayer`, `useTemperatureLayer`, `useWindLayer`; the zone already has it | layers | ★★★ when scrubbing | XS | deploy (front only) | none | Reuses `useDebouncedValue`. The browser aborts, the server does not: pairs with item 5 |
| 5 | **Single-flight on the server**: one computation per key, a second request waits for the first | layers | ★★★ when scrubbing, ★★ when two people open | S | deploy | low | Pattern exists (`_species_series_lock`) |
| 6 | **Cache key without `today` and the data signature for final dates** (older than 8 days) in `layer_cache.py` | layers | ★★ | XS–S | deploy | low | Today an old date's answer expires every day for nothing. Memory only, so restarts still lose it |
| 7 | **HTTP cache headers by answer**: final-date layers `private, max-age` long; point endpoints `private, max-age=60`; today `public, max-age=3600` on login-only answers | both | ★★★ going back to a seen date or point, instant | S | deploy | low | Already an open idea in `pending.md` («Browser cache»). Side effect to know: a new field in an answer can wait up to the max-age (`gotchas.md`) |
| 8 | **Warm the cache at start-up and after the nightly refresh**: compute the excellent edibles for the default date in the background, so the first user finds it ready | layers | ★★★★ for the default opening | S–M | deploy + a look at the log | low | *Claude's variant of item 0 of the PRD with no table.* Weak spot: on 0.1 CPU the warm-up may take a minute and slow requests meanwhile; restarts repeat it. Strong with item 2 |
| 9 | **`scoring_v2` level-1 refactor** (convert each day once per cell, shift temperatures without new dataclasses), same model, same numbers | layers, **observed zone**, nightly job | ★★★★ (2–3× estimated, all scoring) | M | deploy | low if golden tests hold | The profile names the target (*PRD*: `_series`, `ClimateDay.from_row` ~390,000 calls, `correct_day`). **Complex but pure development**: tests must give identical scores (Montseny 49, La Molina 7, Setcases 16, Costabona 20 on 2026-10-06) and a byte-equal layer. Speeds the observed zone's three scoring endpoints too |
| 10 | ⚖ **Share the work of the six point requests**: a short in-memory cache of «cell rows + species params» per cell and data signature | observed zone | ★★★ if the six queue on 0.1 CPU | S–M | deploy | low | Only after item 1 shows the zone is CPU- or DB-bound. Same pattern as item 6 |
| 11 | ⚖ **Staged start in the zone**: the three requests that draw the first screen go first; `forecast`, `calendar`, `forest` wait for idle or for the first answer (`usePointData` already has `enabled`) | observed zone | ★★ perceived | S | deploy (front) | low | Does not make the server faster, only paints sooner. Try with the fake API; check on a real phone |
| 12 | ⚖ **Observed-zone elevation from our own raster** instead of Open-Meteo's elevation call | observed zone | ★★★ first open of a new place; frees quota; ends the card/zone elevation mismatch noted in `decisions.md` | M | deploy + a look at the figures | **medium**: scores move slightly (16 m steps against a 90 m DEM; the raster misreads the low coast as sea, `gotchas.md`) | Needs a decision: accept small score changes and re-pin the golden tests, or keep Open-Meteo. The raster lives in `public/data/` and the API would need it loaded like the forest raster |
| 13 | **Stored answers for final dates + today precomputed by the nightly job + backfill** (items 0–2 of the PRD; Q1, Q2, Q3, Q5) | layers | ★★★★★ old dates ≈ 1 s forever, independent of restarts and CPU | M | **migration + prod run**: Alembic table, a backfill from the Mac at night, table size check; the nightly job must not break `cell_refresh` | medium (key must change with model and species) | The only item that is both big and slow to supervise. Decide **after** 8 and 9: if warm-up + refactor give ≤ 2 s for the default and a few seconds for old dates, it may only be worth it for scrubbing far back |
| 14 | ⚖ **Rain / temperature / wind layers**: no work until measured | layers | ? | ? | — | — | They sum stored rows, not `scoring_v2`; slowness is probably cold start or painting (PRD) |
| 15 | ⚖ **Paint only the visible part** (client) | layers, phone | ★ on desktop (0.15–0.5 s), unknown on a phone | M | deploy | low | Measure a real phone first (item 1) |
| 16 | **One bundled point endpoint** (`series` + `snapshot` + `calendar` + `forecast` in one read and one pass) | observed zone | ★★★ | L | deploy | medium (front hooks change) | Only if 10 + 11 are not enough |
| 17 | **Money**: Render's smallest paid instance (CPU, no sleep); Open-Meteo paid plan (quota, ends the 429s, needed to monetise) | both | ★★★★ CPU | 0 | decision + setting | none | Q9 of the PRD. The one lever that speeds every item above |
| 18 | **`scoring_v2` with numpy** (10–50× possible) | all scoring | ★★★★★ | L | deploy | **high**: regression tests that prove identical scores | Only if the level-1 refactor is not enough |
| 19 | **Answers by tile when zoomed in** (item 5 of the PRD) | layers | ★★ | L | deploy | medium | Only for what is computed on demand; the overview keeps the stored answer |
| — | Fewer cells by zoom level | — | — | — | — | — | **Discarded** (Marcos, 2026-12-04), reasons in the PRD |

**Related, not speed, but the precompute chain depends on it:** *Cell refresh stops when the archive API is slow* (`pending.md`, 2026-12-01). If the nightly refresh does not run, items 8 and 13 precompute stale data. S, a `fix/` branch with tests; Marcos then checks `Cell refresh finished … refreshed≈423` in Render's log.

## 4. The rest of the unfinished PRDs and ideas

Ordered by the same balance. None is speed.

| # | Item | Claude | Marcos / deploy | Why here |
|---|---|---|---|---|
| A | **Close what is built**: corner-content PR, tag v7.11.0, bucket size; readability branch PR; PRD housekeeping (tick boxes, mark answered questions) | XS | 20 min of git | Pure paperwork; unblocks the next epic's base |
| B | **Cell-refresh fix** (see above) | S | deploy + a look at the log | Small, protects data freshness |
| C | **Chance of rain on the forecast card**: migration 025 and the 136 px check (built, not pushed) | 0 | **migration** + a look | Done; only its deploy |
| D | **Wind history backfill**: `ingest_cells backfill` from the Mac at night (script written, not run); then step 2 of the wind check | 0 | **prod run** (several nights, `caffeinate`) | No code, but days of calendar time and the quota; it is also the data for previous years |
| E | **Production checks pending** (v7.2.0 raster and login, v7.8.0 wind, temperature, rain, a real phone) | 0 | 5–10 min each | Cheap; item 3 above is one of them |
| F | **Zones of interest** (`epic/observatory-zones-of-interest`) | L: table with visibility, admin endpoints, pins, list, form switch, tests that a private corner never leaks | **migration**, and Marcos supplies 10–15 places with coordinates and answers 9 questions | The biggest unbuilt PRD. Corner content (v7.11.0) was its prerequisite and is done. Cannot start before the answers |
| G | **Previous years / a whole year of history** | M backend + M front | **prod run** (backfill of 423 cells × a year ≈ 26 weighted calls each, nights) + a `SELECT` to size it | Needs D first or at the same time; open design questions (which series, 29 Feb, phone) |
| H | **Hourly breakdown of forecast days** (cache table `cell_hourly_forecast`) | M (4 tasks) | first step: Marcos measures one Open-Meteo request's weight; then **migration** | Idea only; its first step is a measurement |
| I | **Composition wiring** (`feat/observatory-composition`) | M–L | tiles to a private bucket; licence answer from CREAF needed before monetising | Open since phase 1 |
| J | Species photos (148 files missing, one duplicate) | S–M | Marcos decides where the images come from | Content, not code |
| K | Email domain for Resend | 0 | Marcos buys the domain, DNS | Blocks sign-up emails for every user but one; 🔴 in `pending.md` |

## 5. Proposal for a small epic

**`epic/observatory-speed`, one-branch epic cut in two.** Cut 1 is only development and settings; cut 2 only if the figures say so.

**Before any branch (Marcos, 30 min, no code):** items 2 and 3, and the access for T0 below. Item 1 (the measuring) is done by T0, not by hand; its figures go into the PRD (closes Q8, helps Q4 and Q9).

**T0 — Playwright performance harness (first task, `feat/perf-harness`; decided 2026-12-05).** So Claude can measure production without Marcos relaying DevTools figures.
- **Access it needs (Marcos, once):** this cloud environment must allow `fungus-api.onrender.com` and `fungus-ashen.vercel.app` (Network access of the environment; the first proposal was declined, so Marcos does it in settings or says so and Claude asks again); a **dedicated test account** (email and password saved as environment secrets or variables on Marcos's Mac, never in the chat or the repo); read-only use only (no saving corners, no uploads).
- **What it builds:** `scripts/perf/` with Playwright (already installed in the cloud image; the repo pins no version). Scenarios as data, one run per scenario, results as JSON and a Markdown table (per request: start, wait, download, size; time to first paint of the layer).
- **Phases of each scenario:** cold (wait past Render's sleep, or the first hit after a long idle), warm (same again), repeat visit (browser cache), and scrub (drag of the day bar).
- **Profiles:** desktop 1440 × 900 and phone (375 × 812, CPU throttled 4× to stand in for a real phone; a real phone stays Marcos's check).
- **Scenarios:** open the map with Condiciones; an old date; each of rain, temperature, wind and Hábitat; a species chosen; open a point (the six calls, cold cell and stored cell); change the point's date; change species in the zone; back to a seen date.
- **Output rule:** every later task of the epic re-runs it and writes before/after in its plan.
- **Limits to state:** one network path from the cloud, not Marcos's; Render's free instance varies by hour; the Open-Meteo quota is not touched (reads only, but a point in an unstored cell would spend it: use stored cells).
- Size: M. Supervision: access once, then none.

**Cut 1 — branches, in this order**

| Task | Items | Claude | Supervision |
|---|---|---|---|
| T0 `feat/perf-harness` | 1 | M | access once |
| T1 `fix/cell-refresh-archive-slow` (chore before the epic) | B | S | deploy + log |
| T2 Requests and caches | 4, 5, 6, 7 | ~half a day | one deploy; a look at Timing with a scrub of the day bar |
| T3 Warm start | 8 | S–M | one deploy; read the start-up log |
| T4 `scoring_v2` level 1 | 9 | M | one deploy; golden tests are the proof, then re-run item 1 |
| T5 Observed zone, only if item 1 shows it needs it | 10, 11 | S–M | one deploy; real phone |

Rough total **2–3 working days of Claude** and **three or four deploys**, no migration and no production SQL. Everything is reversible by reverting the branch.

**Cut 2 (decide with the new figures):** 13 (the stored answers, the only one that needs a migration and a night backfill), 12 (elevation from our raster, needs Marcos's decision on score drift), then 17 (money). 16, 18 and 19 stay parked.

**Not in the epic, in this order after it:** F (zones of interest, once Marcos answers the questions and gives the places), then D → G.

## 6. What this document did not do

- No production figure exists. Every «gain» is an estimate from local measurements and from reading the code.
- The six point endpoints were read in their routers, not profiled: items 10–12 are hypotheses until item 1 is done.
- The PRD's open questions (1–9) are Marcos's; this file only marks which items need which answer: Q1–Q3 and Q5 for item 13, Q4 and Q9 for items 2 and 17, Q6 for item 9 (here proposed inside the epic).

## 7. T0 as built and the baseline of 2026-12-05

Harness in `scripts/perf/` (`feat/perf-harness`; see its README). Baseline in `scripts/perf/baseline/2026-12-05/` (`full-*` all scenarios, desktop and phone with CPU 4×; `scrub-*` the day bar moved back five days). Run from the cloud container, API awake, production as of that day.

| Scenario (desktop) | Cold (first of the day on the server) | Warm | Repeat (browser cache) |
|---|---|---|---|
| `/health` | 0.7 s | 0.7 s | 0.05 s |
| Condiciones, default date | **36 s** the very first time, then 4–5 s | 4.7 s | 4.0 s |
| Rain / temperature / wind | 3.8 / 3.8 / 2.8 s | 2.2 / 1.7 / 1.9 s | 1.3 / 1.4 / 1.5 s |
| Date 40 days ago | **31 s** | **71 s** | 5.5 s |
| Day bar, five days back | **31–43 s per date**, queued | 0.5 s per date | 0 s |
| Observed zone, open a point | 6.2 s (phone 11–14 s) | 6.7 s | 4.5 s |
| Observed zone, change date | 2.2 s per step | 2.2 s | 1.7 s |

**Findings:** (1) the cost is `scoring_v2` on Render: one date ≈ 31 s there against ≈ 5 s on Claude's machine; the server's memory cache turns 31 s into 0.5 s, so items 8 and 13 pay most. (2) `forest-raster` is 13 MB and `substrate-raster` 3.5 MB, **uncompressed**: the check of v7.2.0 is answered, option C of `decisions.md` applies. (3) Opening a point sends six requests at once; `species` 3.7 s, `calendar` 2.7 s, `series` 2.7 s, `snapshot` 2.5 s; `/point/forest` is requested **twice**. (4) On the throttled phone the map and the zone take 6–14 s: part of it looks like painting in the browser (a stand-in, not a real phone).

**Limits and open points:** the server's cache survives between runs, so later «cold» numbers are not cold; a true cold start needs `--idle-wait 20` (not run: `/health` was always awake). `zone-species` does not trigger requests (the URL does not drive the species): to rewrite with clicks. The numbers come from the cloud container's network.

**Next:** real cold run; fix `zone-species`; then T1 onwards. The account is `FUNGUS_PERF_EMAIL` / `FUNGUS_PERF_PASSWORD` in the environment (cloud) or the shell (a Mac).

### Real cold start, 2026-12-06 07:00 UTC (08:00 Madrid)

Run after about 18 hours without anyone touching the app (no ping, no paid plan). Desktop, `cold-real-report.md`.

- **The first `/health` took 541 ms: Render was NOT asleep**, so the 30–60 s cold start still has not been seen in these measurements. Three probes in two days (775, 541 ms and the earlier ones) all found the API awake: the free instance does not seem to sleep here, or something wakes it that is not known.
- **What was seen instead is the first scoring of the day:** `map-default` cold 24.8 s (warm 6.2 s), `map-old-date` cold 36.9 s (warm 7.8 s), `zone-open` 6.0 s (warm 5.5 s). The server's answer cache (key includes `today`) was empty, so the first map load of a new day pays the whole scoring (item 8, warm start, is what removes it). It matches the first-of-the-day 36 s of the baseline.
- Consequence: item 2 (keep-alive ping) can drop in priority; item 8 (warm the cache at start-up and after the nightly refresh) is the one that matters for the first visitor of the day.

## 8. T2 as built (`feat/speed-requests-caches`, 2026-12-05)

Built: item 4 (debounce 300 ms in the four layer hooks), item 5 (`layer_cache.compute_once`: one scoring layer at a time, one computation per key, a request whose client left is dropped, `499`), and the `public` → `private` change of item 7. `npm run build` and the back end's 1499 unit tests pass; ruff clean.

**Changed from the plan after reading the code and the baseline:**
- **Item 6 (cache key without `today` and the signature for final dates) was not done.** The answer carries `max_date` and `clamped`, which depend on today, so a key that outlives the day would serve a stale `max_date`; and the signature already changes only at the nightly refresh, as `today` does. Persistence is what would help, and that is item 13.
- **Item 7 was nearly moot:** the baseline's repeat phase shows the layers already come from the browser cache (0 ms); only the header's `public` was wrong.
- **Not tried in production:** the drop of an abandoned request depends on Render's proxy closing the upstream connection when the browser aborts; if it does not, nothing is skipped and the behaviour is as before (never worse). To check after the deploy with `map-scrub` and the server's log (`499`).
- **Found, not done:** `/point/forest` is requested twice when a point opens (`PointPanel.jsx` and `ObservedZone.jsx`): item 11 / T5.

**To measure after the deploy:** `node scripts/perf/run.mjs --scenario map-scrub,map-old-date --profile desktop` and compare with the baseline (31–43 s per date, queued).

## 9. T4 and the stage timing, measured in production (2026-12-05)

**T4** (`scoring_v2` level 1, #229, deployed 14:06): the layer reads and windows each cell's days once and shifts them per band. On Claude's machine, with the local database's real data (426 cells, 64,752 rows, 36 excellent species, a date 40 days back): scoring 3.13 s → 1.68 s, same answer (same hash). The profile after it puts most of the rest in `_series` (54,238 calls, one per species and band, rebuilding lists that do not depend on the species): a level 1b is possible (~1.3×) and not done.

**Stage timing** (#230): one log line per real computation. First lines from Render:

| Case | species | signature | load | score | total |
|---|---|---|---|---|---|
| One date asked alone | 0.5 s | 2.0 s | 3.5 s | **23.2 s** | 29.2 s |
| Second, overlapping the third | 0.2 s | 0.2 s | 3.0 s | 30.1 s | 33.6 s |
| Third, overlapping the second | 1.0 s | 0.8 s | **23.9 s** | 25.8 s | 51.5 s |

**Findings:** (1) scoring is ~80 % of a layer on Render; reading the 64,872 rows from Supabase is ~12 %, so the database is not the cost. (2) T4 gave about 10 % there (31 s before, 29 s now), not 1.9×: Render's core is not just «slower», it does not scale the same; not explained. (3) **Concurrency is what hurts:** with two scoring threads the single throttled core leaves nothing for the event loop, and `load` went 3 → 24 s with the query unchanged; the browser's cancelled requests are still worked out by the server (the 4th request of the scrub took 52 s). T2 (one scoring layer at a time, a gone client dropped) answers exactly that, and its log line adds `queue=`. (4) Level 1b would take the alone case to ~17 s: not seconds. T3 (warm the default date) and item 13 (stored answers for final dates) are the levers that reach seconds.

**Also measured:** the harness's «cold» runs of that day were all against an awake server (first `/health` 322–775 ms); a layer already in the server's memory answers in 1–2.4 s, so what is slow is the computation, not the sending (75 KB, brotli). The same date asked twice is served from memory until the server restarts.

## 10. T3 as built (`feat/speed-requests-caches`, 2026-12-06)

Built: item 8 (warm start). `app/services/layer_warmup.py` (`warm_default_layers`) calls the endpoints' own functions (`probability_excellent_layer`, `rain` 7 d, `temperature`, `wind`) with no date and `request=None`, so the answer-cache keys are the ones the page asks first. It runs at the end of `_scheduled_cell_refresh` and `_startup_cell_refresh` (after the day series), behind `observatory_layer_warmup` (default on). Unit suite passes; `test_layer_warmup.py` covers the calls and a failing layer.

**Cost to expect:** production showed ~29 s of 0.1 CPU per scoring layer (section 9), so the warm-up keeps the instance busy for about half a minute for the excellent layer plus the three meteo ones after each refresh and each start-up; it runs after the day series, the scoring layers go one at a time, and a visitor arriving meanwhile waits for the one in progress and then finds the others cached.

**Why only the default day:** a scrub asks other dates, which still pay the first time; warming 30+ dates per species would hold the 0.1 CPU for minutes after each refresh. Decide after measuring.

**Not tried in production:** that a first visit after the refresh finds the answers (keys equal by construction, not observed), and what the warm-up costs Render while users arrive. **To check after the deploy:** the log line «Layer warm-up finished: {…}» after 00:40 UTC and after a deploy; then `node scripts/perf/run.mjs --scenario map-default --profile desktop --phases cold` and compare with 24.8 s (cold-real) and `started_at` in `/health`.

## 11. Stored answers as built (`feat/stored-answers`, 2026-12-06)

Items 6 and 13: the map's layer answers live in the table `layer_answers` (gzip `bytea`), read memory → table → compute. S1 table and store, S2 final-date rule and key, S3 read path (written after the response), S4 slots for the dates that are not final, S5 warm start through the table, S6 backfill script and docs. Details in `stored-answers-plan.md` and `decisions.md`.

**Baseline in production, 2026-12-06 ~21:20 UTC (desktop, harness, instance up 5 min, table holding one slot):** server time of `/probability-excellent` (the «Wait» column).

| Case | First ask | Asked again (same process) |
|---|---|---|
| Default date (`map-default`) | 3.3 s | 2.3 s |
| A date 40 days back (`2026-10-27`) | 32.0 s (computed, then stored) | 1.25 s |
| Day bar moved back 5 dates (`map-scrub`) | 16.8–27.1 s each | 0.7–0.9 s each |

Page settle: `map-default` 6.2 s cold / 4.1 s warm; `map-old-date` 35.9 s / 6.8 s; `map-scrub` steps 18–29 s cold / 2.2–2.7 s warm. First start-up after the deploy: excellent layer computed in 19.3 s (against ~29 s measured before), written at once; warm-up total 19.6 s excellent, <2 s each of rain, temperature, wind. The repeats cannot tell memory from table (same process): that shows after a restart. Species other than the excellent ones are stored lazily on first ask (cap 60 MB), so their first ask per date still costs the full computation.

**Still to measure:** `map-default` cold right after a restart (target ≤ 2 s; probably the one at 00:45 UTC), `map-old-date` and `map-scrub` after the backfill, the fingerprint's cost on Supabase, the table's size. Local figures on a throwaway Postgres only show the shape (0.1 s read against 0.6 s computed at that size).
