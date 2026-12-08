# PRD — Stored layer answers (`feat/stored-answers`)

> Product Requirements Document. Written before the first task of the branch.
> Last updated: 2026-12-06 (Claude with Marcos). Continues [`observatory-layer-speed-prd.md`](observatory-layer-speed-prd.md): it **replaces its items 0, 1 and 2** (the rule «final = older than 8 days» becomes «final = no `forecast` row», and the nightly store and the backfill are redefined below). Items 3 (debounce, single-flight) and 4 (keep awake) were done in cut 1 and 2 (#231, #232).
> Roadmap items 6 and 13 ([`speed-and-pending-prds-roadmap.md`](speed-and-pending-prds-roadmap.md)) are this branch.
> **Status 2026-12-08:** built and deployed. The two DoD boxes left open continue in [`observatory-free-speed-plan.md`](../observatory-free-speed-plan.md): «default date ≤ 2 s after a restart» (6 s measured from memory) is F2; the backfill (species and 2025) is F5.

---

## Problem / Why

A map layer costs seconds of CPU to compute (the excellent edibles ~18 s, one species ~3–6 s on Render's 0.1 CPU) and the answer is kept only in the process memory (`layer_cache`, 64 entries). Three things follow, all seen in production:

- **Every restart empties it.** Render restarts the instance on its own every night after the 00:40 UTC refresh (health check timed out at 00:45:15 and 00:53:14 on 2026-12-06; the same at 00:43 and 00:49 on 2026-12-05; already in November, `pending.md` «Still happening, seen again 2026-11-17»). The T3 warm start computes the default map after each refresh, but a restart after it loses it, and the first visit of the day pays again.
- **Old dates are computed again and again.** Going back to a date of last month computes ~30–43 s each time (measured 2026-12-05), although its data will never change: the key carries `today` and the data signature, so it expires every day.
- **A deploy empties it too.** Each deploy restarts the process; the warm start (~24 s of throttled CPU) is the only recovery.

**The rule behind the design (Marcos, 2026-12-06):** a date's answer is final when its climate rows say so, not after a number of days. The rows carry `source` (`archive` or `forecast`) and the upsert never replaces an archive row with a forecast one. So the answer for date D is final when **no row of date ≤ D is `forecast`**. Past dates are history and are not modified.

**Measured on 2026-12-06 (read-only aggregates through the Supabase connector):** 202 species; database 101 MB of the 500 MB free; `climate_history` 46 MB (186 k rows), `climate_cell_history` 25 MB (138 k rows); ~424 cells. The excellent layer weighs ~27 KB compressed on the wire and a species layer ~6 KB.

---

## Scope

### In — must ship

| Feature | Notes |
|---|---|
| **1. Table of stored answers** | New Alembic migration. One row per answer: layer (`excellent` or `species`), species id (null for the excellent set), date, `model_version`, a **key hash** (see 3), the gzip-compressed JSON (`bytea`), its size, `created_at`, `last_used_at`. Unique on (layer, species, date, key hash). |
| **2. Final-date rule** | `store.is_final(on)`: true when no row of date ≤ `on` inside the window the layer reads is `forecast`. One aggregate query, with count and latest `fetched_at` of those rows (the fingerprint of 3). |
| **3. Key** | Scoring version (`MODEL_VERSION`) + fingerprint of the rows up to D that the layer reads (count, latest `fetched_at`) + the species record(s) the score reads (digest of the `SpeciesRecord`s) + the cell set (ids and elevations; **not** `refreshed_at`, which changes every night and would invalidate all). A day filled or corrected later, an edited species or a model change make a new key by themselves; old rows age out. |
| **4. Read path** | `_scored_once`: memory → table → compute. A hit in the table is put in memory too. A computed final answer is written to the table (after the response, so it does not delay it). `max_date`, `clamped`, `basis` (they depend on today) are **added when reading**, not stored. Served with the same JSON as now. |
| **5. Slots for the dates that are not final** | **Widened by Marcos, 2026-12-06:** not only the default date (last day with data) but every date that is not final (the last week and today up to +7) is stored, in a slot per date **replaced** each time the data signature changes (the first to ask pays, the rest read; only the default date is precomputed). That survives a restart or a deploy: the first visit of the day reads it instead of computing. Only one such row per layer and species. |
| **6. Excellent edibles precomputed** | After the nightly refresh the T3 warm start computes the default date's excellent layer (already does); now it also stores it (item 5). The backfill (7) fills the rest of the day bar. |
| **7. Backfill** | A script that asks the API for each date of every date the data has (`--from`/`--to`, default the whole stored history), one at a time and oldest-first-or-newest-first as configured; each request computes and stores through the normal path. Run from the Mac against production, in the background, never during the 00:00–01:00 UTC refresh. No new endpoint. |
| **8. Species on demand, with a cap** | A single species is stored the first time someone asks for a final date. The table has a size cap (below); beyond it the rows with the oldest `last_used_at` are deleted. `last_used_at` is updated at most once a day per row. |

### Out — explicitly excluded

| Feature | Reason / deferred to |
|---|---|
| Storing every species, every day ahead of time | 202 × ~182 days × ~6 KB ≈ 220 MB, almost half the free quota, to hold answers nobody asks for, and hours of throttled CPU to compute them. Lazy with a cap instead. |
| Rain, temperature and wind | Not scoring layers: sums over stored rows, 2 s each. They stay in memory and in the warm start. Revisit only if measurements say they matter. |
| Tiles (answers by area when zoomed in) | Item 5 of the old PRD. Not needed if the whole-map answers are stored. |
| `scoring_v2` refactor | Its own block (old PRD, «Rewriting `scoring_v2`»). |
| Fix of the nightly restarts (CPU yield in the refresh, T1) | Its own small branch: it removes the cause, this one makes the loss harmless. |
| Supabase Storage / a bucket | Marcos, 2026-12-06: a table with `bytea`. |

---

## User flows

**Flow 1 — First visit of the day after a restart**
1. User opens the Observatory at 08:00 after a restart at 00:53.
2. The map paints in ~1–2 s: the API reads the default date's stored answer instead of computing it.

**Flow 2 — Going back in time**
1. User drags the day bar to a date of last month.
2. If the answer is stored (the backfill ran), it paints in ~1 s. If not, the first one to ask pays the computation once; everyone after, and after any restart, gets it stored.

**Flow 3 — A species**
1. User picks a species. For a final date already asked by anyone it answers in ~1 s; otherwise the first time takes the computation, as today.

---

## Decisions taken (Marcos, 2026-12-06)

| # | Decision |
|---|---|
| 1 | Where: a Postgres table with a `bytea` gzip column. |
| 2 | What: the excellent edibles precomputed; the other species lazy, with a cap. |
| 3 | Order of lookup: memory first, then the table. |
| 4 | Final = no `forecast` row of date ≤ D (not a number of days). |

## Open questions

| # | Question | Owner | Answer |
|---|---|---|---|
| 1 | Cap of the table: proposed **60 MB** for lazy species (about 10,000 species-days at ~6 KB), plus ~10 MB for the excellent ones. Leaves 400 MB free of the 500. | Marcos | ✅ 60 MB (`LAYER_ANSWERS_CAP_MB`), counting final answers and slots of the species' layer together |
| 2 | How far back the backfill goes. **Marcos, 2026-12-06: back to 2025-01-01**, to compare one season with another. The date to aim at does not wait for the data: the store and the script are by date, and the 2025 data is loaded by its own script (`python -m scripts.ingest_cells backfill --from 2025-01-01`, see `pending.md` «Weather history of previous years»). Size: ~680 days × ~27 KB ≈ 18 MB for the excellent edibles (outside the cap); one species over two seasons ≈ 4 MB. **To check in S2/S6:** the score reads the 100 days before a date, so the first ~3 months of 2025 have a shorter window (the data starts on 2025-01-01) and may come without score; the autumn season, the one compared, is not affected. | Marcos | ✅ Decided: from 2025-01-01 |
| 3 | Check that nothing else the layer reads is left out of the key (forest and substrate weights are applied on the client; the layer reads cells, climate rows and species fields). | Claude, task S2 | ✅ 2026-12-06: the key carries the cells, the species records, the rows' digest and the layer's constants; code-only changes need `ANSWER_VERSION` (`decisions.md`) |
| 4 | How the key hash handles the window the layer reads (date − 107 days to date, plus the recent days for `max_date`): which rows exactly enter the fingerprint. | Claude, task S2 | ✅ 2026-12-06: rows of loaded cells from `history_start` to the date, as a digest of what the model reads; `max_date`/`clamped` days stay out (`decisions.md`) |

---

## Deployment readiness

- New environment variable (optional): `LAYER_ANSWERS_ENABLED`, default `true`; `false` keeps the answers in memory only (a switch if the table ever misbehaves). Set in Render, never needed otherwise.
- The table arrives by Alembic and applies on production's start-up (`ENVIRONMENT=production`). Any manual SQL is Marcos's.
- On the first deploy the table is empty: everything computes as today and fills as it is asked. The backfill (item 7) is run by Marcos or Claude on his go-ahead, one request at a time, outside the 00:00–01:00 UTC window.
- Measure on Render with the harness: `map-default` cold after a forced restart, `map-old-date` and `map-scrub`, before and after (baseline: first load 24.8 s before cut 2; 6.8 s after cut 2 with a warm API; scrub 31–43 s per date).
- Watch the table size after the backfill (**corrected 2026-12-07:** measured in production, a final answer of the excellent set is ~76 KB and one species ~11 KB, so the set alone is ~53 MB for 2025-01-01 to today and grows ~28 MB a year; the first estimate of ~5 MB was about ten times short) and write it in `pending.md`. Read-only aggregates through the Supabase connector are allowed for this (`CLAUDE.md`).

---

## Definition of Done

- [ ] After a restart, the first map load of the default date paints in ≤ 2 s (harness `map-default` cold right after a restart; figure in the plan).
- [ ] A final date already stored answers in ≤ 1 s, also after a restart.
- [x] A stored answer is identical to a computed one (test: byte for byte after decoding, with `max_date`/`clamped` added at read).
- [x] Not stored when any row of date ≤ D is `forecast` (test); a row filled or corrected later makes a new key (test); an edited species or a new `MODEL_VERSION` stops serving the old answer (test).
- [x] The table respects its cap and evicts the least recently used (test); a failure writing or reading the table never breaks the layer (it computes, as today).
- [x] The default date's answer survives a restart (the latest-slot).
- [ ] Backfill script run on production; table size checked and written in `pending.md`.
- [x] Docs: `decisions.md`, `gotchas.md` if needed, `backend_architecture.md`, `CHANGELOG.md`, roadmap and `pending.md` updated.
- [ ] Branch squash-merged into `main`; tag only after the merge is in `origin/main`.
