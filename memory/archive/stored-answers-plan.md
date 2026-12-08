# Plan — Stored layer answers (`feat/stored-answers`)

> Technical plan of [`stored-answers-prd.md`](stored-answers-prd.md). Written 2026-12-06 from the code (`routers/observatory_layer.py`, `services/layer_cache.py`, `services/cell_store.py`, `services/layer_warmup.py`, `services/forecast_window.py`).
> **Status: 🟡 draft, waiting for Marcos on the cap of the table (default 60 MB). Backfill depth decided 2026-12-06: from 2025-01-01, for comparing 2025 with 2026.**

---

## Branch, order and state

One branch, `feat/stored-answers`, from `main`. Commits per task, code then docs, squash into `main`. Each stage leaves the app working and the tests passing (`npm run build` and the unit suite) before its commit.

| Stage | State |
|---|---|
| 0 · PRD and plan | 🟡 2026-12-06 |
| S1 · Table and store | ✅ 2026-12-06 (built and tried on a local Postgres 16; not deployed) |
| S2 · Final-date rule and key | ✅ 2026-12-06 (built and tried on a local Postgres 16; not deployed) |
| S3 · Read path (memory → table → compute) | ✅ 2026-12-06 (built and tried end to end on a local Postgres 16; not deployed) |
| S4 · Cap, eviction and slots | ✅ 2026-12-06 (built and tried on a local Postgres 16; not deployed) |
| S5 · Warm start stores; restart check | ✅ 2026-12-06 (built and tried on a local Postgres 16; **the restart check on Render is still to do after the deploy**) |
| S6 · Backfill script, measurement, docs | ✅ script and docs (2026-12-06); measurement and the backfill run wait for the deploy |

Order: S1 → S2 → S3 → S4 → S5 → S6. S3 is the first one visible in production.

---

## Found while reading the code

| Finding | Effect on the plan |
|---|---|
| The keys are `("excellent", today, on, signature, tuple(species))` and `("species", today, on, signature, record)`; `signature = store.data_signature()` is global (cell count, latest `refreshed_at`, `loaded_to`, latest `fetched_at`, forecast signature). | It changes every night, so it cannot key a final answer. S2 builds a per-date fingerprint instead. |
| `_scored_once(key, request, compute)` wraps `layer_cache.compute_once` and turns `Abandoned` into 499. | The table lookup goes inside `compute` of `_scored_once`'s caller, or just before it, so single-flight still applies. S3 decides after reading it again. |
| `window_fields(ref, last, reach, today, on)` builds `date`, `last_data_date`, `max_date`, `forecast_from`, `basis`, `clamped`; those depend on `today`. | The stored part is the answer without them; they are added at read (PRD item 4). S3 must find where in `species_layer` / `excellent_layer` they are merged. |
| `_until(today, on)` limits the read to `until=on` plus `recent_from` (today − RECENT_DAYS) for old dates. | The fingerprint covers `[history_start, on]` for the score; the recent days only feed `max_date`/`clamped`, so they stay out of the key. To confirm in S2 (PRD question 4). |
| `MODEL_VERSION = "2.1"` exists in `scoring_v2.py`; `day_series.py` already digests `(MODEL_VERSION, SERIES_VERSION, species)`. | Reuse that pattern for the species digest. |
| `forecast_fresh_since(today)` filters old forecast rows. | A date whose window has no forecast row is unaffected, so final answers do not depend on it; check in S2 that it cannot change a final date's score. |
| Migrations stop at `028_corner_labels.py`. | New migration is `029_layer_answers.py`. |
| `layer_warmup.warm_default_layers()` calls the endpoint functions with `on=None`, `request=None`. | With S3 in place, the warm start stores by itself; S5 only adds the check and the latest-slot. |
| `layer_cache.answers` holds 64 entries; a restart empties it. | The table makes a restart harmless; memory stays as the first level. |

---

## Tasks

### S1 · Table and store (TDD)

- Migration `029_layer_answers.py` (Alembic) and model `LayerAnswer`: `id`, `layer` (`excellent`|`species`), `species_id` (nullable), `answer_date` (the date scored), `model_version`, `key_hash` (text), `payload` (`bytea`, gzip JSON), `size_bytes`, `final` (bool), `created_at`, `last_used_at`. Unique `(layer, species_id, answer_date, key_hash)`; index on `last_used_at`.
- `services/layer_answer_store.py`: `get(layer, species_id, date, key_hash) -> dict | None`, `put(...)`, `touch` (once a day per row), `total_bytes()`, `evict_to(limit)`. Compress with gzip level 6; decode returns the dict.
- Tests: round trip byte for byte, unique key, touch only after a day, eviction order.

**As built (2026-12-06):** `app/models/layer_answer.py`, `migrations/versions/029_layer_answers.py`, `app/services/layer_answer_store.py`, `tests/unit/test_layer_answer_store.py`. Unique constraint `NULLS NOT DISTINCT` (Supabase is Postgres 17) and a check that `species_id` is null only for `excellent`. Eviction is one `DELETE` with a running sum over the layer's rows ordered by last use, newest first. The touch guard in SQL repeats the Python rule (`<=`, exactly a day old is touched). The store has no tests against a database in the repo (`tests/unit` is DB-free; a `tests/integration/` folder would make the CI integration job strict, not decided).

### S2 · Final-date rule and key (TDD)

- `store.final_fingerprint(on)`: one aggregate query over `climate_cell_history` for the window the score reads (`history_start(today, on)` … `on`): count, latest `fetched_at`, and `bool_or(source = 'forecast')`. Returns `(final, fingerprint)`.
- `answer_key(layer, species_records, cells, fingerprint)` → hash of `MODEL_VERSION`, species digest, cells (ids + elevations) and the fingerprint. Not `today`, not `refreshed_at`.
- Closes PRD questions 3 and 4 in writing (`decisions.md`).
- Tests: a forecast row in the window → not final; archive only → final; adding or correcting a row changes the fingerprint; editing a species or `MODEL_VERSION` changes the key; `today` does not.

**As built (2026-12-06):** `app/services/layer_answer_key.py` (`fingerprint_window`, `is_final`, `answer_key`, `ANSWER_VERSION`) and, in `cell_store.py`, `RowsFingerprint`, `rows_fingerprint_statement` and `SqlCellStore.rows_fingerprint`. The fingerprint is a digest of the values, not `count` + `max(fetched_at)`: see `decisions.md`, 2026-12-06. Tests: `test_layer_answer_key.py`. **For S3:** the key needs the loaded cells and the species the request already has (`list_cells`, `excellent_species`), the fingerprint costs one aggregate (28–46 ms locally) on every request, and `is_final` also asks `on < today` and that the data reaches `on`.

### S3 · Read path (TDD)

- In `/probability` and `/probability-excellent`: for a date with `final` true, look in memory (`layer_cache`), then in the table; on a miss compute through `compute_once` and write the table after the response. A failure of the table (read or write) logs a warning and falls back to computing.
- Split the answer: stored part vs the fields that depend on `today` (`max_date`, `clamped`, `basis`, `forecast_from`), added at read. Test: stored then read equals computed, byte for byte after decoding, on a final date and on a date near `max_date`.
- Header: keep what T2 set (`private` cache).

**As built (2026-12-06):** `app/services/layer_answer_path.py` (`serve_final`, `split_answer`, `join_answer`, `WINDOW_KEYS`), `reference_dates` in `layer_probability.py`, `LayerAnswers` in `layer_answer_store.py` (a session per call), `get_layer_answers` and `_final_or_scored` in `routers/observatory_layer.py`, `LAYER_ANSWERS_ENABLED` in `config.py`. `tests/unit/conftest.py` switches it off for the existing tests; the new ones hand in a fake table. The warm start is not touched (it asks with no date). Tried through HTTP with the real `SqlCellStore` and `LayerAnswers` on a throwaway Postgres: computed once, written after the response, read from the table after a simulated restart with the same JSON and key order, not stored for today. See `decisions.md`, 2026-12-06 (S3). **What S3 does not do:** the default date, so the DoD's «first load after a restart ≤ 2 s» waits for S4 and S5.

### S4 · Cap, eviction and slots (TDD)

- After a write, if `total_bytes()` exceeds the cap (`LAYER_ANSWERS_CAP_MB`, default 60 for species; the excellent are exempt), delete the rows with the oldest `last_used_at` of the species layer.
- Latest-slot: for the default date (not final) store with `final=false` and the key of the **current data signature**; keep one per (layer, species) and delete the older ones in the same transaction. A hit requires the signature to match, so a stale slot is never served.
- Tests: cap respected, eviction order, one latest row per layer, a changed signature misses.

**As built (2026-12-06), wider than planned:** the «latest-slot» became a slot **per date that is not final** (default, last week, days ahead), see `decisions.md` (S4). `layer_answer_path.serve` replaces `serve_final` (final → stored part + fields at read; otherwise a slot with the whole answer); `slot_key` in `layer_answer_key.py`; in the store `replace_slot_statement`, `purge_slots_statement`, `enforce_cap` and `LayerAnswers(cap_bytes=…)`; `LAYER_ANSWERS_CAP_MB` in `config.py`. Tried on a throwaway Postgres: one slot per date replaced when the data changes, a stale slot purged and an old final one kept, the oldest species evicted and the excellent set kept, a restart reading the slot.

### S5 · Warm start and restart check

- `warm_default_layers()` already runs the default layers; with S3/S4 it stores the default answer. Add: at start-up, before the warm start, check the latest-slot; if it matches the signature, skip computing (the first visit reads it), else compute and store.
- Check on production after a deploy: the logs say «stored» or «computed»; the harness `map-default` cold after the restart paints in ≤ 2 s.

**As built (2026-12-06):** `warm_default_layers()` hands the excellent layer the table (`layers.get_layer_answers()`) and a `BackgroundTasks` it awaits, so the write the endpoint queues for after the response runs before the next layer (nobody sends a response there). No separate «is the slot there?» step: the read path looks in memory, then in the table, and only computes on a miss, so a start-up with the slot of today's data computes nothing. The warm start runs at every start-up (`_startup_cell_refresh`, also when the refresh is not due), so after the 00:45 restart it finds the slot the 00:40 warm start stored. New log lines of `layer_answer_path`: `<layer> on <date> read from the table` and `… computed (slot|final, to be stored)`. Tried on a throwaway Postgres: warm start after a deploy computes and stores; after a simulated restart it reads the table (0.1 s against 0.6 s at that small size); after a refresh it computes and replaces the slot. **To check on Render after the deploy:** those two log lines at the start-up, and the harness's `map-default` cold right after a restart (≤ 2 s).

### S6 · Backfill, measurement, docs

**As built (2026-12-06):** `scripts/perf/backfill-answers.mjs` (plain Node, no browser; options in `scripts/perf/README.md`). Newest first it stops by itself after 7 dates in a row with no scored cell, which is how it finds where the data starts; the API no longer stores an answer with no scored cell. **Left for after the deploy (Marcos):** the harness measurements, the backfill run (outside 00:00–01:00 UTC, after loading 2025 with `ingest_cells backfill`) and the table size (read-only aggregate), whose figures go in the roadmap and `pending.md`.

- `scripts/perf/backfill-answers.mjs` (or `scripts/`): for each date the data has (default `--from 2025-01-01` up to the last day with data; dates with no stored data are skipped and reported, so it can run before 2025 is loaded and again after; `--to` to narrow), `GET /probability-excellent?date=` one at a time, printing time and status; stop on 5xx; never between 00:00 and 01:00 UTC. It writes nothing itself: the request stores.
- Measure with the harness (`map-default` cold after a restart, `map-old-date`, `map-scrub`) and write the figures in the roadmap and `pending.md`; read-only aggregates of the table size (Supabase connector).
- Docs: `decisions.md` (the stored-answers rule), `gotchas.md` if something turns up, `backend_architecture.md`, `CHANGELOG.md`, `pending.md`, roadmap section 11.

---

## Risks

| Risk | Answer |
|---|---|
| A stored answer goes stale and is served wrong | The key carries the fingerprint of the rows read, the species digest and `MODEL_VERSION`; tests for each; a latest-slot is served only when its signature matches. |
| The table fills Supabase's free quota | Cap with eviction; excellent ≈ 53 MB for 2025–today (76 KB a date, measured 2026-12-07; the first estimate of 5 MB was wrong); size checked after the backfill. |
| Writing the answer slows the response on 0.1 CPU | Write after the response; compression is cheap against the seconds of scoring. |
| The backfill holds the 0.1 CPU for an hour | One request at a time, outside the nightly refresh, stoppable; Marcos starts it. |
| The 00:45 restarts still happen | Out of scope here (own branch); this makes them harmless. |
