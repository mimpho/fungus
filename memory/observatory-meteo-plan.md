# Plan — Meteo layers (`epic/observatory-meteo`): rain (cut 1), temperature (cut 2) and wind (cut 3, at the end)

> Technical plan. Product contract: [`observatory-meteo-prd.md`](observatory-meteo-prd.md).
> Written 2026-11-27. **Status: ✅ approved by Marcos on 2026-11-27, with P1–P4 as proposed.** No feature branch before the epic exists and holds these docs.
> Everything down to «Cut 2 — Temperature» is about rain. Temperature and wind are planned at the end.

---

## Decisions this plan adds to the PRD (approved)

| # | Decision | Discarded |
|---|---|---|
| P1 | A gap is estimated when **at least 3 neighbouring cells** have the whole window | 1 (fills almost everything, sometimes from one side only) or 5 (safer, leaves border cells empty) |
| P2 | The map paints an estimated cell like any other; **only the card says it is estimated** | Also mark it on the map (dotted outline) |
| P3 | A **past day downloaded after it ended** (UTC) counts as observed. One downloaded **on the day or up to 2 days before** also counts, and the window is tagged «incluye previsión». An older one is missing (changed on 2026-11-27, during branch 1) | The first version, only rows downloaded after the day: the whole map would lose today and the coming days every night until the refresh, or all day if it failed. Accepting any stored row, as Condiciones does: an old forecast would pass as rain that fell, with no tag |
| P4 | A day for which Open-Meteo sends **no rain value** is no longer stored as 0 mm for cells (small connector change, no migration) | Leave it and record it in `memory/gotchas.md` |

---

## Technical decisions

### What a day and a window are

- The window is the `n` days (1, 7, 21) ending on the reference day, both included. `24h` is one calendar day, not the last 24 hours.
- **Past day** (before today, UTC): usable if the row exists and, for `source = forecast`, its `fetched_at` date is at most `FORECAST_MAX_AGE_DAYS` (2) days before the day (P3). With a `fetched_at` date later than the day it is not flagged; otherwise it is provisional and flags the window.
- **Today and later:** the rule of the conditions layer: a continuous chain of forecast days from today, each fetched at most `FORECAST_MAX_AGE_DAYS` (2) days ago, up to today + 7.
- The sum uses the stored rain only: no altitude, forest or soil correction, and none of the gap filling of the scoring model (`scoring_v2` fills a missing day with 0 mm, so the rain layer does not go through it).

### Cell states and estimate

| `status` | When | `mm` |
|---|---|---|
| `measured` | All the days of the window are usable | Their sum |
| `estimated` | Some day is missing and at least 3 neighbours are `measured` (P1) | Weighted mean of those neighbours |
| `no_data` | Some day is missing and there are fewer | `null` |

- **Neighbours:** cells whose centre is within 3 half-cells, with the distance measured as `hypot(Δlat / half_lat, Δlon / half_lon)` using the footprint of `build_grid` (rows have their own width and offset). That reaches the surrounding ring.
- **Weight:** `1 / distance²`. Only `measured` cells count: an estimate never feeds another, so a large hole stays empty.
- An estimate replaces the whole window of the cell; its own partial sum is not used.
- It is done in the back end, where it has tests (the front end has none).

### Endpoint

```
GET /api/v1/observatory/layer/rain?window=24h|7d|21d&date=YYYY-MM-DD
```

Login required (router dependency). `window` defaults to `7d`, any other value is 422; `date` defaults to the last day with data. No migration and no Open-Meteo calls.

```json
{
  "window": "7d", "window_days": 7, "window_from": "…", "date": "…",
  "last_data_date": "…", "max_date": "…", "forecast_from": "…",
  "basis": "real | forecast", "includes_forecast": false, "clamped": false,
  "cells": [{"id": "…", "lat": 0, "lon": 0, "half_lat": 0, "half_lon": 0,
             "elevation_m": 0, "status": "measured", "mm": 48.2}]
}
```

- `includes_forecast` is what raises «incluye previsión»: the date is today or later, or the sum of some measured cell has a provisional past day. It is one flag for the whole answer. `basis` keeps its meaning of the conditions layer (which side of today the date is).
- `last_data_date`, `max_date`, `forecast_from` and `clamped` mean the same as in the conditions layer, so the shared slider reads either answer.
- Cached in `layer_cache` with a key `("rain", today, date, window, data_signature)`.

### Map

- Own painter, `src/lib/rainLayer.js` (pure). It reuses the grid of `reliefLayer.js` (`buildReliefGrid`) and its blend: weight by distance in half-cells, up to 2. At a cell's centre only that cell counts, so **the colour and the card there are the cell's figure**; halfway to the next centre both weigh the same.
- **That blend does not fill a gap** (neighbours weigh 0 at its centre): the estimate comes as the cell's value from the back end and is blended like the rest.
- `no_data` cells are hatched; they give nothing to the blend and no neighbour paints over their footprint.
- **Clip:** only pixels inside the footprint of a cell of the answer are painted (the blend alone reaches further), and sea pixels are left out using the elevation raster. Without the raster the layer is still drawn, over the sea too.
- **No blend mode:** the conditions pane uses `multiply` on the relief and `hard-light` on the satellite, which would hide or distort white. Rain uses plain alpha, with its own factor per base map; the pane's blend is restored for Condiciones.
- Canvas colours are literal hex in the painter; the legend uses `--meteo-rain-1`…`6` in `tokens.css` with the same values (not through `gen:css-vars`, which is stale). Starting values: `#f4f8fc`, `#8cc3ea`, `#2f6fc0`, `#6a3f98`, `#8c1c38`, `#4a0818`, tuned in the browser.
- Colour is interpolated between marks in mm; the marks are evenly spaced on the legend. 0 → 1 mm fades in from transparent. Above the sixth mark the colour stays.
- `LayerLegend` gets numbered marks and places the 21 d band (60–120) on the marks instead of proportionally.

### Point card

| State | Headline | Under it |
|---|---|---|
| Loading | Three dots (as today) | — |
| Measured | «≈ 48 mm» | Dates and length |
| Under 1 mm | «< 1 mm» | Dates and length |
| Point in an `estimated` cell | «≈ 48 mm» | Dates, length and «estimado con celdas vecinas» |
| Point in a `no_data` cell | «Sin datos de lluvia» | Dates and length |
| Point outside every cell | «Sin datos de lluvia» | — |
| Request failed | The map's error notice with retry | — |

- With `includes_forecast`, the «incluye previsión» tag is added to any state with a window, in the card and in the panel.
- Whole mm. The figure is read from the same blend as the colour. The state is that of the cell containing the point, even if its pixel is blended with others.
- The card keeps its size between states, and only the headline block changes. Its place on desktop and phone does not change, nor do the panel's controls (already built).
- With Meteo off, or hidden by Hábitat · De la seta, the card shows the conditions percentage as today, and the Meteo panel's hidden note also covers Lluvia.

### URL, «Observar», species

- `capa=lluvia`, `dia` (shared), `acum=24h|7d|14d|21d`; `7d` is left out, an unknown value means `7d`, and `acum` goes when the layer is not rain.
- `handleObserve` sends the Meteo day with Condiciones **or** Lluvia; a forecast day opens on `last_data_date`.
- The species is still the whole map's: choosing one in the search bar switches to Condiciones, as today.

---

## Files

| File | Change | Branch |
|---|---|---|
| `backend/app/services/layer_rain.py` | New, pure: usable days, sum, states, estimate | 1 |
| `backend/app/services/layer_probability.py`, `point_series.py` | Share the reference-day and forecast-chain helpers (move or export; no change of behaviour) | 1 |
| `backend/app/routers/observatory_layer.py` | `GET /rain` | 1 |
| `backend/app/connectors/base.py`, `open_meteo.py`, `services/cell_provider.py` | P4: flag a missing rain value; `build_rows` skips that day. Zone ingest unchanged | 1 |
| `backend/tests/unit/test_layer_rain.py` (+ router, connector and provider tests) | New | 1 |
| `system/project.spec.md`, `docs/backend_architecture.md` | Endpoint | 1 |
| `src/lib/rainLayer.js` | New: colours, blend, hatching, clip, value at a point | 2 |
| `src/lib/meteoLayers.js` | `RAIN_SCALES` with marks and six colours | 2 |
| `src/hooks/useRainLayer.js`, `src/services/observatoryService.js` | New request, cancels like `useProbabilityLayer` | 2 |
| `src/components/observatory/ObservatoryMap.jsx` | `rainLayer` prop, pane blend | 2 |
| `src/components/observatory/nav/MeteoPanel.jsx`, `LayerLegend.jsx`, new `RainPanel.jsx` | Real rain panel: loading, error, legend | 2 |
| `src/styles/tokens.css`, `src/data/i18n.js` | Tokens and texts (ES / CA / EN) | 2, 3 |
| `src/pages/Observatory.jsx` | Layer state, loading bar, data credit (2); card, «Observar», preset from the URL (3) | 2, 3 |
| `src/components/observatory/PointPanel.jsx` | Rain headline (new small component for the figure) | 3 |
| `src/lib/observatoryView.js`, `src/hooks/useObservatoryView.js` | `acum` | 3 |

---

## Branches

| Branch | State |
|---|---|
| 1 `feat/observatory-meteo-rain-api` | ✅ 2026-11-27 (scenarios 1.1–1.13) |
| 2 `feat/observatory-meteo-rain-map` | ✅ 2026-11-27 (scenarios 2.1–2.6; see «As built — branch 2») |
| `feat/observatory-meteo-day-selector-rain-card` (first named `…-day-selector`) | ✅ 2026-11-27: day selector (back end and front end), 14 d, Lluvia on, the map layout changes of its QA and the work of branch 3. Checks still pending: `pending.md` |
| `feat/observatory-meteo-rain-release` | ✅ 2026-11-28: filled line, short help texts, `/weeks` cache, short landscape layout, v7.6.0 (QA passed; see «Release» and «Release checks») |
| 3 `feat/observatory-meteo-rain-card` | ✅ 2026-11-27, no branch of its own: built inside the one above (Marcos). See «As built — branch 3» |

### As built — branch 1 (2026-11-27)

- `layer_rain.py` as planned; `forecast_chain`, `cell_dict` and `window_fields` became public (renames only).
- P3 changed while building (see its row): `includes_forecast` was added to the answer.
- **For branches 2 and 3:** `includes_forecast` is one flag for the whole map, so with a partial refresh the card of a fully observed cell is tagged too. `last_data_date` can be a day that is still provisional: the default view is then tagged, and «Observar» can open the zone on it.
- **Not checked:** the endpoint over HTTP against a real database (the service was run with the real SQL store on the local one, read only, and one cell's sum matched SQL); a real Open-Meteo answer without a rain value (tested with a fake payload).

### As built — branch 2 (2026-11-27)

- As planned: `rainLayer.js`, `useRainLayer.js`, `RainPanel.jsx`, the scales with six marks, the pane without blend (set with each picture), and the picture swapped only once decoded.
- **Changed in QA** (see `decisions.md`, same date). Where the Map section above differs, this wins: no white (first mark transparent, second light blue at 60 %); the clip is the ICGC boundary (`cataloniaOutline.js`) and not the footprints plus the elevation raster, which rain no longer uses; border strips held by no footprint are painted with the blend; the 21 d band is a green line under the numbers.
- **For branch 3:** `rainValueAt(rainGrid(cells), cells, lat, lon)` gives `{ status, mm }`, or null outside Catalonia or beyond every cell's reach; a spot in a border strip comes as `estimated`. It has not been tried in the card, nor on a real border strip.
- **Checked:** build; painter with made-up cells in Node (before the boundary change); in the browser with local data the three windows, a past and a forecast day, no empty frame between pictures, the three base maps, Condiciones' blend restored, the boundary zoomed in on the north, the delta and the Empordà coast (before the last simplification, ~40 → ~120 m), phone and desktop, both themes. The request failure and the cells without data were simulated. Marcos approved the look.
- **Not checked:** loading bar seen on screen; the hidden note under Hábitat · De la seta; text contrast measured; slider with a finger; the sources dialog's new credit; the 21 d band's CA and EN texts and its desktop legend; real `no_data` or `estimated` cells.

All cut from `epic/observatory-meteo`, which Marcos creates from `main`. One after another; each is squashed into the epic. These doc changes must be in the epic (or in `main`) before branch 1.

### As built — branch 3 (2026-11-27, inside the day selector branch)

`components/observatory/PointRain.jsx` is the card's headline while Lluvia is drawn; `rainAtPoint` (`lib/rainLayer.js`) says what it shows, from `rainValueAt`; `handleObserve` sends the Meteo day with Condiciones or Lluvia; `acum` (`24h|14d|21d`, `7d` left out) in `lib/observatoryView.js`. No back-end change.

**Seen in the built-in browser, local data:** `?capa=lluvia&acum=21d&dia=2026-10-07` opening that layer, window and day; the card's figure following window and day with only the loading dots in between (3.2); past, today and forecast days, the last two tagged; «Observar» from 7 October opening the zone on it, and from a forecast day on 26 November, the last real one; a bad `acum` and an `acum` with Condiciones dropped from the link; a failed request (patched `fetch`) with an empty block of the same height, retry in the panel and recovery; Meteo off showing the conditions percentage. 400 px dark, 1280 px dark and light. The tag was 3.3:1 in dark and is 6.9:1 dark and 13.4:1 light after the fix. The states «sin datos», «estimado» and outside every cell were checked on `rainAtPoint` with made-up cells, **not seen on screen**.

**Not checked:** CA and EN on screen; Hábitat · De la seta with a point (same condition as Meteo off in the code); the three base maps; a real phone; a real border strip.

### 1. `feat/observatory-meteo-rain-api` (back end, TDD)

| # | Given | When | Then |
|---|---|---|---|
| 1.1 | A cell with 30 archive days | `7d` on day D is asked | `mm` is the sum of D−6…D; D−7 and D+1 do not count |
| 1.2 | The same cell | `24h` and `21d` | One day and 21 days |
| 1.3 | A date today or later with a fresh, continuous forecast | The layer is asked | It sums observed and forecast days; `basis = forecast`, `includes_forecast` |
| 1.4 | A stale forecast, or a hole before the date | The layer is asked | The cell is not `measured` |
| 1.5 | A date beyond today + 7, or beyond every forecast | The layer is asked | The date is limited and `clamped = true` |
| 1.6 | A past row `forecast` fetched after its day | The window includes it | It counts; `includes_forecast = false` |
| 1.7 | A past row `forecast` fetched on its day or up to 2 days before / 3 or more before | The window includes it | It counts, `includes_forecast = true`, `basis = real` / that day is missing (P3) |
| 1.8 | A cell with one day missing and 3 or more measured neighbours | The layer is asked | `estimated`, with the weighted mean; its partial sum does not appear |
| 1.9 | The same with 2 neighbours, or with neighbours that are only estimated | The layer is asked | `no_data`, `mm = null` |
| 1.10 | No cell has the whole window | The layer is asked | Every cell is `no_data`, answer 200 |
| 1.11 | A measured cell with 0 mm | The layer is asked | `mm = 0`, `measured` (not missing) |
| 1.12 | No session / `window=3d` | The endpoint is called | 401 / 422 |
| 1.13 | Open-Meteo sends `null` rain for one day | A cell is loaded or refreshed | No row is written for that day and an existing row is kept (P4) |

### 2. `feat/observatory-meteo-rain-map` (front end)

`ready` stays `false`: the layer can be seen only in development builds.

| # | Given | When | Then |
|---|---|---|---|
| 2.1 | Meteo with Lluvia chosen | The data arrives | The smoothed layer, 7 d by default, no species field, loading bar while it loads and draws |
| 2.2 | The layer drawn | Preset or slider changes | Map, dates, legend and tag change; no blank frame between pictures |
| 2.3 | An estimated cell and a `no_data` one | The layer is drawn | The first is painted, the second hatched |
| 2.4 | Any base map | It changes, or Condiciones is chosen again | Rain is readable on all three; Condiciones keeps its blend |
| 2.5 | 21 d | The legend is shown | Six marks and the 60–120 band between its two marks |
| 2.6 | The request fails | — | Notice with retry, in the panel and with it closed |

### 3. `feat/observatory-meteo-rain-card` (front end, turns the layer on)

| # | Given | When | Then |
|---|---|---|---|
| 3.1 | Lluvia on | A point is picked | The card shows the state of the table above, with no conditions percentage |
| 3.2 | The card open | Preset or day changes | The figure follows; it never shows the previous window's figure under the new dates |
| 3.3 | A forecast day | The card is open and «Observar» pressed | Tag in the card; the zone opens on the last real day |
| 3.4 | A past day | «Observar» | The zone opens on that day |
| 3.5 | `?capa=lluvia&acum=21d&dia=…` | The link is opened | Meteo on with that layer, preset and day |
| 3.6 | `ready: true` and a production build | The Meteo tab is opened | Lluvia has no «Pronto»; Temp. and Viento keep it |
| 3.7 | — | QA | ES / CA / EN, light and dark, contrast ≥ 4.5:1, three base maps, slider with a finger on a phone |

Checks for every front-end branch: `npm run build` and Marcos's QA in the browser.

---

## Day selector (`feat/observatory-meteo-day-selector`)

**Branch name (2026-11-27):** it also holds the rain card, so before its first push Marcos renames it to `feat/observatory-meteo-day-selector-rain-card`. The earlier name in these docs is the same branch.

Written 2026-11-27. **Status: ✅ updated with Marcos's answers of 2026-11-27 (S1 A, S2 A, S3 B, S4 A, S5 D, S6 A; PRD) and with his choice of a single branch.**

### Feasibility (2026-11-27, local database on the Mac, 425 cells, read only; no server started)

| Date asked | Rain 21 d: read + compute | Conditions, 36 excellent: read + compute | One species (*L. deliciosus*) |
|---|---|---|---|
| default | 0.12 + 0.06 s | 0.21 + 2.60 s | 0.25 + 1.61 s |
| −30 d | 0.21 + 0.06 s | 0.27 + 3.22 s | 0.28 + 1.91 s |
| −90 d | 0.31 + 0.09 s | 0.36 + 3.47 s | out of season |
| −150 d | 0.38 + 0.11 s | 0.48 + 4.02 s | out of season |
| −180 d | 0.42 + 0.13 s | 0.50 + 4.55 s | out of season |

Answers are 64 kB (rain) and ~550 kB (excellent) before compression, whatever the date. Conditions grows with age because `loaded_cells_climate(since)` has no upper bound and every later row is prepared for nothing. **Render: not measured.**

| Series | Cost on the Mac |
|---|---|
| Rain, 26 weeks | read as above + 0.09 s |
| Conditions, one pass per cell, 182 days, 36 species | 24 s |
| Conditions, each day as the map computes it, mean elevation | 0.64 s a day (all days ≈ 2 min) |
| The same for the days a refresh changes (19 days) | 7.2 s |
| One species, one pass, 26 weeks | 1.3–1.6 s |

Peak memory of the process: 145 MB reading what 19 days need, 294 MB reading 295 days of every column.

Local history: first stored day 11–31 January, no gap in the last 188 days or their 107-day warm-up in any of the 425 cells. Production: see the result under the query below.

### Why the series differed from the map by up to 7 points

The model's **«warm» state** chains from day to day: whether a day is warm depends on the activation of the 21 days before, which depends on whether the days of each rain were warm. So it depends on where the calculation starts. The map starts 100 days before the date; the one-pass series starts before its oldest week, so recent days have up to ~290.

Full comparison (10,958 cell-days, mean of the excellent species at mean elevation): mean difference 0.05 points, 99 % within 1.0, 0.57 % above 2, **maximum 16.3** (the earlier 7 came from a sample of 42). Worst case, one cell at 1,942 m on 15 October: with 100 or 130 days of warm-up it is cold (*Craterellus tubaeformis*: activation 11, score 6); with 160 or more it is warm (68, score 36). Soil water and every other factor are equal. The daily mean of all Catalonia differs by at most 0.14 points, so a bar would not show it. The effect on a p90 was not measured.

It is not specific to the series: `point_series.build_series` gives the observed zone's chart a longer warm-up for its later days than the map has, so the two can disagree there too (not looked for on screen). Out of scope here; see `memory/gotchas.md`.

### History depth in production (Marcos runs it; read only)

```sql
-- Read only. 188 = 26 calendar weeks back (up to 6 extra days); +107 = days read before the first scored day
WITH p AS (
  SELECT (now() AT TIME ZONE 'utc')::date        AS today,
         (now() AT TIME ZONE 'utc')::date - 188  AS bar_from,
         (now() AT TIME ZONE 'utc')::date - 295  AS warm_from
), per AS (
  SELECT c.id,
         min(h.date) AS first_day,
         count(*) FILTER (WHERE h.date >= p.bar_from  AND h.date < p.today) AS bar_days,
         count(*) FILTER (WHERE h.date >= p.warm_from AND h.date < p.today) AS warm_days,
         count(*) FILTER (WHERE h.date >= p.warm_from AND h.date < p.today
           AND num_nulls(h.temp_max_c, h.temp_min_c, h.temp_avg_c, h.soil_temp_c, h.humidity_pct, h.wind_kmh) > 0) AS incomplete,
         count(*) FILTER (WHERE h.date >= p.bar_from - 20 AND h.date < p.today AND h.source = 'forecast'
           AND h.date - (h.fetched_at AT TIME ZONE 'utc')::date > 2) AS stale_forecast
  FROM cells c
  JOIN climate_cell_history h ON h.cell_id = c.id
  CROSS JOIN p
  WHERE c.loaded_to IS NOT NULL
  GROUP BY c.id
)
SELECT p.today,
       count(*)                                                             AS cells,
       min(first_day)                                                       AS earliest_first_day,
       percentile_disc(0.5) WITHIN GROUP (ORDER BY first_day)               AS median_first_day,
       max(first_day)                                                       AS latest_first_day,
       count(*) FILTER (WHERE first_day <= p.bar_from - 20)                 AS cells_rain_21d_ok,
       count(*) FILTER (WHERE first_day <= p.bar_from - 107)                AS cells_full_warmup,
       count(*) FILTER (WHERE bar_days  = p.today - p.bar_from)             AS cells_no_gap_in_bar,
       count(*) FILTER (WHERE warm_days = p.today - p.warm_from)            AS cells_no_gap_with_warmup,
       min(bar_days)                                                        AS min_bar_days,
       p.today - p.bar_from                                                 AS expected_bar_days,
       sum(incomplete)                                                      AS incomplete_rows,
       sum(stale_forecast)                                                  AS stale_forecast_rows
FROM per CROSS JOIN p
GROUP BY p.today, p.bar_from, p.warm_from;
```

What to read: `cells_rain_21d_ok`, `cells_full_warmup` and `cells_no_gap_with_warmup` should equal `cells` (423 expected); if not, `latest_first_day` and `min_bar_days` say how far short. `incomplete_rows` are days the model fills in. `stale_forecast_rows` are days the rain layer treats as missing (forecast never replaced). On the local database: 425 / 425 / 425 / 425, 188 of 188 days, 0 and 9. It does not tell whether the stored values are right.

**Production, run by Marcos on 2026-11-27:** 423 cells; first stored day 29–31 January (median 30); 423 of 423 cells have the 21-day rain window, the full warm-up and no gap in the bar or the warm-up (188 of 188 days); 0 incomplete rows and 0 stale forecast rows. Six months are available in every cell. The newest cell starts on 31 January and the warm-up of the query's oldest day on 5 February, so there were few spare days that day; the bar moves forward in time, so the margin grows while no history is deleted.

### Decisions this plan adds

- **A week** is Monday–Sunday (UTC days). The bar starts on the Monday 26 weeks before the current week and ends on the last day that can be asked. When today is a Monday the last week holds one day.
- **Rain of a week** = sum over its days of the mean over the cells that have the day (the rules of `_usable_days`, so a never-refreshed forecast does not count). A week cut short adds only the days it has.
- **Conditions of a day** = per cell, the mean of the in-season excellent species that reach its mean elevation, computed like `_scores_at_many` (100-day window); then over the cells, the mean and the p90. Both are stored, so S6 can change without computing again. A week = the mean of its days (S6 A: the bar shows `mean`; `p90` is kept in case S6 is changed). The current week comes in two parts, real and forecast.
- **Species that are not stored (S1 A):** 166 of the 202 are not excellent. Each is computed when asked, **in one pass** per cell, and cached like the layers; rows are read in bounded batches and one such computation runs at a time. One pass took 1.0–1.5 s on the Mac against 0.13–0.41 s *per day* the map's way. Measured on six species (four excellent, two not), 26 sampled days: the daily mean of all Catalonia differs from the map's way by at most 0.26 points (single cells by up to 26).
- **Storage (S4 A):** `meteo_day_series(day, series, mean, p90, cells, inputs, computed_at)`, primary key `(day, series)`, `series` = `excellent` or a species id (the 36 come from the same pass at no extra model cost). `inputs` = hash of the model version and the species records: when it changes, every day is computed again.
- **Job:** after the cell refresh (00:40 and the start-up recovery) and also at start-up when days are missing, even if the refresh is not due. It computes the days the refresh rewrites (today − 11 to today + 7) plus any missing or outdated day, newest first, commits day by day (a restart resumes) and reads the rows in bounded batches. It never calls Open-Meteo. A forecast day computed more than 2 days ago is not served.
- **Endpoint:** `GET /api/v1/observatory/layer/weeks?layer=rain|conditions&species=` (login). Answer: `first_date`, `forecast_from`, `max_date`, `series` (`excellent` or the species id), `weeks: [{from, to, real: {days, value}, forecast: {days, value}}]` (S3 B splits the current week at today; today is forecast). No `species` means the excellent ones. Rain is computed when asked, from a query of only the columns it needs, and cached like the layers.
- **Old dates:** for a past date the conditions layer reads `[since, date]` plus the last 10 days (which keep `last_data_date` and `max_date`), not everything in between. Same answer, tested; the time gain is expected, not measured.
- **Front end:** `MAX_DAYS_BACK` becomes `firstBarDay(today)`, used by `clampDay` and by the bar, so link and bar cannot differ. The server's `first_date` follows the same rule.
- **Migration:** `023_meteo_day_series.py`, RLS enabled like 012 and 021. **To settle:** Render runs Alembic at start-up, so a deploy applies it by itself unless Marcos applies it first (from the machine, with `alembic upgrade head`, which records the revision). SQL pasted in Supabase without the revision would make the start-up migration fail.

### One branch, two stages

Back end first (TDD), then front end, each with its own commits while the branch is open; it is squashed into the epic as one, after QA of the whole.

#### Stage 1: back end (TDD)

| # | Given | When | Then |
|---|---|---|---|
| D1.1 | A date inside a week | The weeks are asked | They run Monday–Sunday from the Monday 26 weeks before the current week to `max_date`; the first and today's are checked on a Monday and on a Sunday |
| D1.2 | Cells with a week of rain | Rain weeks | Each part's `value` (`real`, `forecast`) is the sum of its daily means; the preset plays no part |
| D1.3 | A day missing in some cells / in all | Rain weeks | The mean uses the cells that have it / the week counts one day fewer; with no day, `value` null |
| D1.4 | A fresh forecast / a stale one | Rain weeks | Forecast days counted in `forecast.days` / left out |
| D1.5 | Cells and species | A conditions day is computed | Per cell the same figure as `_scores_at_many` at its elevation; mean and p90 over the cells with a figure |
| D1.6 | No species in season or none reaches any cell | The day is computed | Stored with no value, not 0 |
| D1.7 | An empty table | The job runs and is cut half way | Days done are kept; the next run computes only the rest, plus the refresh window |
| D1.8 | Species or model changed | The job runs | Every day is computed again |
| D1.9 | A forecast day computed 3 days ago | Conditions weeks | It does not count |
| D1.10 | The cell refresh finishes, or the app starts with days missing | — | The job runs, one at a time; a failure is logged and the refresh's result stands |
| D1.11 | An excellent species / another one / none / unknown | `species=` | Its stored series / its series computed then, and cached until the data changes / the excellent one / 404 |
| D1.12 | No session / another `layer` | The endpoint | 401 / 422 |
| D1.13 | A date 150 days back | Conditions and rain layers | Same answer as reading everything, `last_data_date` and `max_date` included |
| D1.14 | The job and the endpoint | Run with a provider that fails on any call | No Open-Meteo call |

Files: new `services/meteo_weeks.py` (pure), `services/day_series.py` (job and store), `models`, migration 023; `routers/observatory_layer.py`, `services/cell_store.py` (bounded and light reads), `main.py` (job hook); tests; `system/project.spec.md`, `docs/backend_architecture.md`.

#### As built — stage 1 (2026-11-27)

Scenarios D1.1–D1.14 have tests (1,247 unit tests pass; `ruff check app/` is clean). Where this differs from «Decisions this plan adds», this wins:

- **Old dates** also read the last **30** days (`RECENT_DAYS`), not 10, the margin the rain layer already used.
- **Memory** of the job is bounded by days (14 computed per read), not by cells; the species computed when asked read 50 cells at a time.
- A day is pending when missing, computed from other species or another model, past but computed before it ended, or in the refresh window with climate downloaded after its computation. So a restart with no new data computes nothing.
- The job also follows the refresh when the refresh is switched off or fails.
- `excellent_species` (in `day_series_store.py`) is now shared by the excellent layer and the job.

**Checked on a throwaway copy of the local database** (then dropped; the local database itself is still at revision 022): migration 023 up, down and up; first run 194 days in 79 s, peak memory 191 MB, 7,178 rows (888 kB); second run 0 days; the stored figure of three days (1, 40 and 150 days back) equal to the excellent layer's cells at mean elevation; rain weeks from the real SQL in 0.36 s; a species computed when asked in 2.2 s. Weekly excellent series 25 May – 4 December: maximum 63.5.

**Not checked:** the endpoint over HTTP against a real database; the job inside a running API; anything on Render; response times of old dates with the bounded read.

**To run the API locally on this branch** the local database needs migration 023 (`alembic upgrade head`); without it the job logs a failure and `layer=conditions` fails.

#### Stage 2: front end

| # | Given | When | Then |
|---|---|---|---|
| D2.1 | Lluvia or Condiciones | The panel is open | One bar with months and weekly bars; changing layer keeps the day and changes only the bars |
| D2.2 | A finger or the mouse on the bar | It drags | The magnifier shows ±5 days and the label follows; the map is asked once it rests; the phone sheet does not move; the height does not change |
| D2.3 | ‹ ›, keyboard, «Hoy» | — | One day, one week with Page keys, today |
| D2.4 | The forecast | — | Outlined bars, the current week split at today with a dashed line, and said in the day's label |
| D2.5 | The states of the PRD table | — | Same height in all |
| D2.6 | `dia` five months back / older than the bar | The link is opened | That day / the bar's first day |
| D2.7 | A species chosen, excellent or not | — | Its bars; none of the previous species while they load |
| D2.8 | An old day | «Observar» with Condiciones | The zone opens on it |
| D2.9 | — | QA | ES / CA / EN, light and dark, month labels ≥ 4.5:1, desktop and phone, with a finger on a real phone |

Files: new `components/observatory/DayBar.jsx` (replaces `LayerDayControl.jsx`), `hooks/useMeteoWeeks.js`, `services/observatoryService.js`, `lib/layerDays.js` (weeks, `firstBarDay`), `lib/observatoryView.js`, `SpeciesLayerPicker.jsx`, `nav/RainPanel.jsx`, `nav/MeteoPanel.jsx`, `styles/tokens.css` (bar colours; canvas not needed, the bar is SVG), `data/i18n.js`. Production shows the bar with Condiciones, which is already live, so **it is visible to users at the next merge to `main` even with Lluvia still off**.

To check in the browser at real width: the two halves of the current week and a one-day last week (about 12 px per week), light blue outlines (S2 A with S3 B), and the dark garnet over the panel in both themes.

**Order:** stage 1, stage 2, then the point card branch. At deploy, back end first; the bars appear once the job has filled the table.

#### As built — stage 2 (2026-11-27, in review: Marcos's QA pending)

`DayBar.jsx` replaces `LayerDayControl.jsx`; geometry and colours in `lib/dayBar.js`, figures from `hooks/useMeteoWeeks.js`; `firstBarDay` (in `lib/layerDays.js`) replaces `MAX_DAYS_BACK`. The bars are positioned HTML, not canvas. «Hoy» sits in the strip above the bars that turns into the magnifier. The control is 177 px high in every state seen (about 75 px more than before, estimated from the code). `npm run build` passes.

**Seen in the built-in browser, local data:** both layers' bars; a mouse drag and a simulated pointer drag with the magnifier (one request, to the layer, on release or rest); arrows, Page keys, End and «Hoy»; `dia=2026-01-01` opening on 25 May; a species that is not excellent (empty while loading, 2.3 s) and its help text; 375 × 812 in dark and light (forced with `data-theme`). Contrast: months 6.4:1 dark and 7.2:1 light (phone surface); «Hoy» 5.0:1 dark and 6.3:1 light. No console errors.

**Fixed after the review:** the forecast was about 13 px wide and could not be read. Forecast days are now four times wider (`dayScale`, `FORECAST_STRETCH`), with bars at least 7 px high, opaque outlines, the «hoy» line over the handle and «+n d» (decision in `memory/decisions.md`). Seen at 1024 × 768 in dark: the current week's forecast part 15.8 px, the next 27.4 px; pointer positions over the forecast give the expected days; height unchanged. Not seen again: phone, light theme and Lluvia.

**Found, open:**
- Light rain bars are faint on the light theme (1.2:1 against the surface; 2.0:1 dark).
- Phone, Lluvia: the sheet now scrolls by 12 px at 375 × 812.
- The conditions help text is long: its tooltip covers most of the panel.
- At start-up the series waits for the cell refresh: on a first deploy Condiciones has no bars until it ends.

**Not checked:** a finger on a real phone; CA and EN on screen; «Observar» from an old day; Temperatura and Viento; desktop in light; the failure and Meteo-off states of the bar.

### 14-day rain window (asked by Marcos, 2026-11-27)

A fourth preset between 7 d and 21 d, scale B: 1 · 15 · 30 · 60 · 100 · 150+, no band. Back end (`window=14d`, with tests) and front end done. Seen: desktop dark, and 375 × 812 light (the four presets fit in one row; the forecast bars measure 16 and 28 px, and the sheet still scrolls 12 px in Lluvia). Condiciones with the wider forecast seen at 375 × 812 dark. A freshly loaded tab logged no console errors (the open tab had logged `useApp must be used inside AppProvider` during a hot reload).

### The accumulation window on the bar (Marcos's QA, 2026-11-27)

In Lluvia the bar marked the chosen day's calendar week, not what the map adds up. Now it marks the window itself: the 1, 7, 14 or 21 days ending on the chosen day, from the handle to the left, over the bars and on the track (`windowDays`; at least 3 px, cut at the start of the bar). It is wider where it covers forecast days. Condiciones, a single day, keeps the week mark. Seen: 1024 × 768 dark (3, 10, 20 and 30 px for the four presets), and a 14 d window ending on 4 December at 375 × 812 light (56 px).

### Lluvia turned on (Marcos's QA, 2026-11-27)

`ready: true` for rain, ahead of branch 3. Seen at 1024 × 768: no «Pronto» on Lluvia (Temp. and Viento keep it) and `?capa=lluvia&dia=2026-10-07` opening that layer and day. From the code, not tried: the point card and «Observar» still behave as for Condiciones. Not checked: a production build in a browser, the loading bar, the note under Hábitat · De la seta.

### Experiment: filled lines instead of bars (Marcos, 2026-11-27; adopted)

**Adopted the same day** (`feat/observatory-meteo-rain-release`): the drawing is `components/observatory/DayArea.jsx`; the switch, the bars' code in `lib/dayBar.js` and the folder `dayArea/` are gone, and a lone week is drawn as a dot. The «To remove», «Switch» and «Possible follow-up» notes below are history (the follow-up was declined).

Both layers' weekly bars drawn as one filled line down to 0, with the curve of the observed zone's charts (it never goes beyond its points). Same weekly figures, no back-end change. One point per part of a week (the current one has two). 
- **Lluvia:** the blue of the zone's accumulated rain; a part of fewer than seven days is drawn at its weekly pace (sum × 7 / days), so a short part is an extrapolation; 60 mm still fills the height. Tried first, on its own.
- **Condiciones:** coloured by height with the five score bands (the stops of the zone chart's score line); its figures are means, so nothing is extrapolated.
- The forecast has a fainter fill and a dashed line. If adopted it replaces S2 A and the outline of S3 B, and both help texts, which still speak of bars and outlines, must change.
- **Switch:** on by default; `localStorage['fungus-exp-day-area'] = 'off'` and a reload bring the bars back (both layers).
- **To remove:** delete `src/components/observatory/dayArea/`; in `DayBar.jsx` remove its import, the `asArea` line (restoring `const segments = weeks ? … : []`) and the `<DayArea>` line.
- **Seen:** Lluvia at 1024 × 768 dark and 375 × 812 light; Condiciones at 1024 × 768 dark and 375 × 812 light. The bars with the switch off were not looked at again.
- **Possible follow-up for Lluvia (Claude's suggestion, not decided):** each day's point = the rain of the 7 days ending on it, from a daily series in the endpoint: no extrapolation.

### Rain panel compacted (Marcos's QA on the phone, 2026-11-27)

The «incluye previsión» line is gone: from today on the day's pill already says «previsión», and on a past day whose window still has forecast the same pill says «incluye previsión» (no extra line). «mm (= l/m²)» and the bars' help sit to the right of the window's title (14 px). On a phone the 21 d legend drops the «good» band and its text (desktop keeps it). The preset pills are outlined, each with the colour its fill had (2 px). Seen at 375 × 812 with a short title: one line and no sheet scroll, dark and light. **Open:** with the longest dates («Acumulado 17 sept–7 oct · 21 días») the title wraps to two lines at 1024 × 768 and at 360 × 740, where the sheet scrolls 64 px. Not seen: CA, EN, the past-day «incluye previsión» pill.

### Phone tab sheets: handle in the header row (Marcos, 2026-11-27)

See `decisions.md`. Seen at 375 × 812: in the four sheets the header starts 18 px from the top and the side, the handle is 1 px off the row's centre (moved up in later QA: its line is now 13 px under the sheet's edge, as on the other sheets; measured on Meteo at 450), a tap on it folds the sheet; Meteo, Zonas and Vista seen in dark or measured, Hábitat seen in light. Not seen: a drag with a finger, a narrower phone, CA and EN titles, the desktop Vista panel after the change to its ×.

### Phone layout under 1024 px, Meteo's panel at 450 px (Marcos, 2026-11-27)

See `decisions.md`; it replaces the fluid width tried the same day, and closes the two-line rain title on desktop. `compact = !useIsWide()` drives the map's layout in `pages/Observatory.jsx`. Seen: 642 (Lluvia), 900 and 1023 with the bottom bar and full-width sheets, 1024 with the 450 px panel and the search 24 px short of it; at 900 a tap with a sheet open only closing it and the next one picking a point, whose card comes as a sheet; no console errors in a freshly loaded tab; ESLint `no-undef` clean on `Observatory.jsx`. Not seen: the species' sheet and the observed zone between 640 and 1023, drags with a finger on a tablet, a mouse drag of the sheets (the drag is touch only; the handle's tap folds), fullscreen, landscape phones.

### One column at the left under 1024 px (Marcos, 2026-11-27)

See `decisions.md` (centred widths of 767 and 450 px were tried first). Seen at 804: bar, Meteo's sheet and the species sheet from 0 to 450, search 14 to 440, the date pill starting with the search, the map's attribution whole beside the sheets. At 375 everything spans the screen. Not seen: the point's sheet at its final place; widths between 451 and about 700, where the attribution may fall partly behind an open sheet.

### Catalonia kept clear of the interface (Marcos, 2026-11-27)

See `decisions.md`. Seen: 1440 × 900 with nothing open, Meteo, Hábitat and Meteo plus the species card, and back to the same place after repeated open/close; zoomed in, opening panels does not move the map; 1023 with Meteo (Catalonia beside the column); 375 × 812 with Zonas (whole between search and sheet) and Meteo (centred but cut: minimum zoom). The free-area search was checked in Node on random layouts. Not seen: a window resized by hand, the point's card, fullscreen, wheel and pinch with quarter steps, a real phone, how long it takes on a slow one.

### Risks of the selector

| Risk | Mitigation |
|---|---|
| The first fill or the nightly job is slow or runs out of memory on Render (not measured) | Day by day, bounded batches, resumable; read its duration in the log after the deploy |
| A restart or the Open-Meteo quota stops the refresh | The job also runs at start-up; stale forecast days are left out |
| A cell loaded later has a shorter history | A new cell reads 280 days back (`HISTORY_DAYS`), short of the 295 the oldest day plus warm-up can need: its oldest days get a shorter warm-up. Production had all 423 complete on 2026-11-27 |
| Old dates are slow on Render | Bounded read (D1.13); read production response times before and after |
| About 1.7 px a day on the bar | The magnifier (S5 D) and ‹ ›; checked with a finger |
| A species computed when asked is slow on Render or competes for memory (not measured) | One at a time, bounded batches, cached; the bar waits without blocking the map |

---

## Release

- Back end (Render) before or with the front end (Vercel); one epic → `main` PR for the cut. No migration for the rain layer; the day selector adds migration 023 (how it is applied is to be settled, see «Day selector»). No new variables or services. Rollback: revert the merge commit; the new table can stay.
- **Settled (Marcos, 2026-11-27):** tag v7.6.0; the retrospective waits for the epic's close; Render applies migration 023 at start-up. The cadence rule asks to deploy every two to three weeks.
- **Order:** (1) check that production is at revision 022; (2) merge by day, after that night's cell refresh (00:40 UTC) has finished, so the start-up does not have to refresh first; (3) Render migrates and starts, then computes the series from stored data; (4) read `/health` and the log (`DB migrations complete`, `Day series finished: …`); (5) check the web and the final `SELECT`. Render and Vercel deploy at once: until the API is up, the new front end gets errors from the two new endpoints.

### Deploy of v7.6.0 (2026-11-28, Spanish time; reported by Marcos)

- PR #213, merge `65cfc1aa818cab04ca2e253f21991f0729d8c02b`, tag `v7.6.0` pushed.
- Production was at revision 022; Render applied migration 023 at start-up. `/health`: ok, version 7.6.0, rasters ok.
- **First fill of the day series on Render:** 194 days in 1062 s, finished at 23:50 UTC on 2026-11-27 (79 s on the Mac). Peak memory on Render was not reported.
- Final `SELECT`: revision 023, RLS true, 37 series, 7,178 rows, 2026-05-25 to 2026-12-04.
- **Checked afterwards** (confirmed on 2026-11-28; the log figures were not recorded): the night's tasks (`last_ingest` dated 2026-11-28 UTC, the zones' weather, the cell refresh and the `Day series finished` after it), the production web, a real phone upright and sideways (including scrolling the species card without it folding), and one rain figure against its stored rows.
- **Not named in those checks:** pinch, a window resized by hand, real fullscreen, the layer base map by base map; response times on Render of old dates and of a species computed when asked.

### Release checks (2026-11-27, `feat/observatory-meteo-rain-release`, local data of the same day; before the deploy)

Built-in browser, emulated sizes, the dev server and a local API with the cell refresh budget at 0.

- **Figures against the stored rows:** the endpoint's service equals a SQL sum in the 425 measured cells for the four windows on four dates (largest difference 0.05 mm, the rounding to one decimal). The card at one cell's centre, 12 readings (three days × four windows), matches that cell's rows in whole mm; one boundary case, 1.5 mm stored, read «≈ 1» (the card reads the pixel that holds the point, so neighbours weigh a little).
- **Border strip:** 0.53 % of 139,203 sample points inside the boundary are held by no footprint and come as `estimated` (0.56 % before); one on the Empordà coast showed «≈ 143 mm · estimado con celdas vecinas» in the card. Picking it loaded a new local cell, which is what picking any spot outside the stored cells does.
- **Seen:** the line and the help texts in ES and CA (desktop; the rain help in CA also on a 375 px phone), the conditions help in EN with a species and in ES on the phone; desktop dark and light; 375 px light and dark; rain on the satellite and street base maps, and on the relief with the light theme forced by hand; `/weeks` arriving with `private, no-cache`; «Observar» from 15 August with Condiciones; the chart with its request failing (empty, same 177 px, day still choosable) and with Meteo off (dimmed, no figures, the card back to the percentage); the card's «estimado» and «sin datos» states and the hatching, **with the answer altered in the browser** (no such cells locally); a width change from 1440 to 1023 and back; the wheel stopping at quarter levels; the layout without header of fullscreen (the pane does not confirm a real fullscreen).
- **Not checked:** a real phone (drags on the line and the sheets), pinch, a window resized by hand, real fullscreen, a lone-week dot on screen, the relief with the light theme after a normal load, contrast measurements of the new drawing, the first-deploy run on Render.
- **Fixed in Marcos's QA:** at 924 × 412 with the site's header the bottom bar was below the screen (the map's `min-h-[420px]` over 313 px of room). It became the short landscape layout (`decisions.md`). Seen after it, emulated: 924 × 412 (mouse) and 740 × 360 (touch): rail and «My location» without overlapping, Meteo's panel (225 px of 478 at 360) and Vista, no zoom with touch, no page scroll; 1440 × 900, 375 × 812 and 1023 × 800 as before. No real phone.
- **Fixed, the cards of the short landscape layout** (option 1, `decisions.md`). Seen, emulated: at 740 × 360 (touch) the unfolded point's card shows 236 of its 304 px and the species card 236 of 269, scrolling to its buttons; both folded fit under the day pill; with Meteo open the card and the panel do not overlap. At 924 × 412 (mouse) the species card is whole; picking another point with it unfolded gives the column to the new point's card, and closing the point brings the search back. 1440 × 900 (both cards side by side) and 375 × 812 (accordion) as before. **Not checked:** a real phone (dragging the species card down while scrolled), the saved point's card with photos, the keyboard.
- **Fixed in the last QA:** in fullscreen the floating menu button sat 14 px off the narrow rail; centred now (same centre at 924 × 412 and 800 × 360, in the pane's layout without header; not seen in the installed app).
- **Found, open:** at 360 × 740 with the longest dates (EN) the window's title wraps to two lines, the rain sheet scrolls 37 px (64 px before) and the day's pill covers part of the credits; on the dark street map the garnet and dark blue stand out little; close up, the hatching is coarse.

---

## Risks

| Risk | Effect | Mitigation |
|---|---|---|
| `cell_refresh` does not run or covers part of the map (Open-Meteo quota, 429 block of `pending.md`) | After more than 2 nights without it: hatched stretches or no data for the windows with the missing days (P3) | Estimate for isolated gaps; read `Cell refresh finished` after the deploy; the clean fix is the paid plan (out of scope) |
| Estimates and smoothing look more precise than the data | A local storm can be missed or spread | «≈» in the card, estimate declared, one value per ~8 × 11 km recorded in the PRD |
| Garnet, dark garnet and dark blue get lost over the satellite, or for colour-blind users | Heavy rain is hard to read | Tune tones in branch 2 without moving the marks |
| White covers the base map or its labels | Light rain hides the map | Alpha factor per base map; labels pane above on streets and relief (the satellite's names are part of the tile) |
| Painting holds the main thread on a phone | The slider stutters | Same `afterPaint` and slider debounce as Condiciones; do not repaint for the card |
| Rain answers push conditions answers out of the 64-entry cache | Condiciones recomputes (~3 s for the excellent edibles) | Watch it; a separate cache for rain if needed |
| Rows already stored as 0 mm because the value was missing | A wrong 0 cannot be told apart | Not repaired. The production query found no window with a day lacking temperatures, which does not rule out a lone missing rain value |
| The local database is a snapshot (on 2026-11-27: downloaded on the 25th, forecast to 12-04) | It ages: under P3 the days from its download on count as provisional, those more than 2 days after it are missing, and the forecast goes stale after 2 days | Unit tests with fixtures; a local refresh spends Open-Meteo quota, only on purpose |
| The «≈» figure matches no stored row | Harder to check in production | Check the endpoint's sum against the rows, then the card at the cell's centre |

---

# Cut 2 — Temperature

> Written 2026-11-28 from the PRD's answers T1–T7. **Status: ✅ approved by Marcos on 2026-11-28, with P-T1 and P-T3 as proposed and P-T2 rejected; P-T4 changed when the docs were closed: one branch for the whole of temperature, these docs included.** The docs and the code travel in the same branch.

## Decisions this plan adds to the PRD (P-T2 rejected, P-T4 changed)

| # | Decision | Discarded |
|---|---|---|
| P-T1 | The map **never paints an uncorrected temperature**: it waits for the elevation raster (loading bar), and if the raster fails it shows the layer's error with retry | Falling back to uncorrected figures, as Condiciones falls back without relief: same colours, other meaning, and the card would change with it |
| P-T2 | ❌ **Rejected.** The card's figures take **no colour of the scale** (Marcos) | Proposed: the legend's hue adjusted per theme until 4.5:1. Also discarded: the exact legend colours, a darker box behind the figures, a dot of colour beside each end |
| P-T3 | The weekly band uses the legend's range, −10 to 40 °C, over the drawing's 60 px, coloured by height with the legend's colours, the mean line on top; it is not filled down to the bottom | A range fitted to the data (changes with the weeks on screen) |
| P-T4 | 🔁 **Changed** (Marcos): **one task and one branch for the whole of temperature**, back end, map, point card and the rest, with these docs, up to its integration into `main` | Proposed: two code branches and the release branch. Also considered when closing the docs: no branch, with commits per task straight on the epic |

## Technical decisions

### What a day is

- One calendar day, the selector's. No window.
- **Past day:** usable if the row has the three temperatures and passes rain's download rule (P3 of cut 1: a forecast-API row counts if downloaded at most 2 days before the end of its day; if not after it, it flags `includes_forecast`).
- **Today and later:** `forecast_chain`, as the other layers (so a forecast day also needs the other fields the model asks of a row).
- The download rule lives in `layer_rain.py` (`_downloaded_ahead`): it moves to a shared place, with no change of behaviour.

### Cell states and estimate

`measured`, `estimated` and `no_data`, with rain's neighbours, weights and minimum of 3. The difference is altitude: neighbours are reduced to sea level before the weighted mean and the result is brought back to the cell's elevation, for each of the three values:

`T_estimated = Σ w·(T_n + k·h_n) / Σ w − k·h_cell`, with `k = TEMP_LAPSE_C_PER_100M / 100`.

### Endpoint

```
GET /api/v1/observatory/layer/temperature?date=YYYY-MM-DD
```

Login required. No migration, no Open-Meteo calls. The three values come in one answer, so the selector repaints without asking again and the card always has all three.

```json
{
  "date": "…", "last_data_date": "…", "max_date": "…", "forecast_from": "…",
  "basis": "real | forecast", "includes_forecast": false, "clamped": false,
  "lapse_c_per_100m": 0.65,
  "cells": [{"id": "…", "lat": 0, "lon": 0, "half_lat": 0, "half_lon": 0,
             "elevation_m": 0, "status": "measured", "tmin": 6.1, "tavg": 11.4, "tmax": 17.0}]
}
```

- Cell figures are at the cell's mean elevation, uncorrected; `lapse_c_per_100m` gives the front end the one rate of `elevation_correction.py`.
- Cached in `layer_cache` with `("temperature", today, date, data_signature)`.

### Weekly band

`GET /layer/weeks?layer=temperature`: per day, the mean over the cells of each of the three values (usable days as above, cells at their mean elevation, no estimate). Per week and per part (`real`, `forecast`): `low` = the lowest of the daily minima, `value` = the mean of the daily averages, `high` = the highest of the daily maxima, and `days`. Computed when asked from a query of only the columns it needs, cached; `private, no-cache` as today. Rain and conditions answers do not change.

### Map

- `src/lib/temperatureLayer.js` (pure). Grid from `reliefGrid(elevation, cells)`, which already holds each pixel's elevation; rain's blend, footprints, hatching and clip to Catalonia (exported from `rainLayer.js` or moved to a shared module, with no change to rain).
- Per pixel: `T = Σ w·(T_cell + k·h_cell) / Σ w − k·h_pixel`.
- **A pixel with elevation 0 is painted** (sea level and low coast; `memory/gotchas.md`, byte 0 of the raster).
- Plain alpha, one factor per base map, tuned in the browser; the pane's blend is restored for Condiciones.
- Colours: palette B as literal hex in the painter, one stop every 5 °C, with the same values in `--meteo-temp-1`…`11` of `tokens.css` (replacing the five placeholders; `gen:css-vars` is not run):

| °C | −10 | −5 | 0 | 5 | 10 | 15 | 20 | 25 | 30 | 35 | 40 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Colour | `#6b3fa0` | `#4a55b5` | `#3b7fd0` | `#58b4d1` | `#7cc6a4` | `#b9d77a` | `#f0d65c` | `#ee9f3c` | `#dc5a2e` | `#a82226` | `#5e0f24` |

- Legend: the gradient of the 11 stops with numbers every 10 °C (−10 … 40+). `LayerLegend` today places one number per colour: it gains the case with fewer numbers than colours.
- Repainting on a value change or a new day runs after `afterPaint`, as the other layers; the picture is not repainted for the card.

### Point card

- Figure read from the map's computation at the pixel that holds the point (F1), for the three values.
- `PointTemperature.jsx`: minimum over maximum at the left, both lines inside the 40 px, the average large and unlabelled at the right with «≈»; whole degrees; the minus sign as «−», never «-0». Under it: the day, «previsión» or «incluye previsión», and «estimado con celdas vecinas» when it applies. States: loading, measured, estimated, no data, outside every cell; a failed request uses the map's notice. Same height in all (40 px + 34 px).
- The three figures use the card's own text colour; the scale's colours stay on the map, the legend and the band.
- Screen readers get «mínima», «máxima» and «media» with each figure: the screen labels only the first two.
- The header's elevation keeps coming from the elevation service; it can differ from the raster's, which the figure uses. Said in the PRD's known limits, not shown.

### URL, panel, «Observar»

- `capa=temperatura`, the shared `dia`, `temp=max|min` (left out for the average; unknown = average); `temp` goes when the layer is not temperature.
- Selector buttons in the order Máx · Media · Mín, same look and 44 px as rain's presets.
- ⓘ beside the unit: air temperature of the day, adjusted to the altitude of each point at 0.65 °C per 100 m from one figure every ~8 × 11 km; cold valley floors can be colder than shown. A second text for the band.
- «Observar» sends the day with Temp. on as with the other layers.
- With Hábitat · De la seta, the hidden note covers Temp. too.

## Files

| File | Change | Stage |
|---|---|---|
| `backend/app/services/layer_temperature.py` | New, pure: usable days, states, estimate | 1 |
| `backend/app/services/layer_rain.py` (and where the shared rules go) | Move the shared download and neighbour rules; same behaviour | 1 |
| `backend/app/services/meteo_weeks.py`, `cell_store.py` | Temperature days, weekly low / mean / high, light query | 1 |
| `backend/app/routers/observatory_layer.py` | `GET /temperature`; `layer=temperature` in `/weeks` | 1 |
| `backend/tests/unit/` | New and extended | 1 |
| `system/project.spec.md`, `docs/backend_architecture.md` | Endpoints | 1 |
| `src/lib/temperatureLayer.js`, `meteoLayers.js`, `rainLayer.js` | Painter, scale, shared pieces | 2 |
| `src/hooks/useTemperatureLayer.js`, `useMeteoWeeks.js`, `src/services/observatoryService.js` | Requests | 2 |
| `src/components/observatory/ObservatoryMap.jsx`, `DayArea.jsx`, `DayBar.jsx`, `src/lib/dayBar.js` | Layer, band | 2 |
| `nav/TemperaturePanel.jsx` (new), `nav/TemperaturePresets.jsx` (new), `nav/MeteoPanel.jsx`, `nav/LayerLegend.jsx` | Panel and legend; the preview panel stays for Viento | 2 |
| `PointPanel.jsx`, `PointTemperature.jsx` (new) | Card | 2 |
| `src/pages/Observatory.jsx`, `lib/observatoryView.js`, `hooks/useObservatoryView.js` | State, loading bar, credits, URL, «Observar» | 2 |
| `src/styles/tokens.css`, `src/data/i18n.js` | Tokens; ES / CA / EN | 2 |

## One branch

`feat/observatory-meteo-temperature` holds the whole task: specification and plan, development and the way to `main`, as subtasks. It continues from the commits first made on `docs/observatory-meteo-temperature`, which gets no PR of its own. Each stage gets its own commits (code, then docs). It reaches `main` **through the epic**, as `system/workflows.spec.md` says (Marcos, 2026-11-28): squash into the epic, then the epic's PR into `main` with a merge commit.

| Stage | State |
|---|---|
| 0 · Specification and plan | ✅ 2026-11-28 |
| 1 · Back end (TDD) | ✅ 2026-11-28 (see «As built — stage 1») |
| 2 · Front end: map, panel, day selector band, URL and point card (`ready: true` is the last step, after its QA) | ✅ 2026-11-28: built, Marcos's QA passed, turned on (see «As built — stage 2») |
| 3 · Release (version, QA, docs, into `main`) | 🟡 2026-11-28: in `main` and tagged `v7.7.0` (PRs #214–#217); the checks after the deploy are not recorded yet (see «How it reached `main`») |

### 1. Back end: scenarios

| # | Given | When | Then |
|---|---|---|---|
| T1.1 | Cells with the day stored | The layer is asked | Each is `measured` with its stored minimum, average and maximum, uncorrected, and the answer carries the rate |
| T1.2 | No `date` / one in the future / one beyond reach | Asked | Last past day with data / from the forecast, `basis` forecast / `clamped` |
| T1.3 | A past row downloaded after its day / 1–2 days before / 3 or more | Asked | Counts / counts and flags `includes_forecast` / missing |
| T1.4 | A stale or broken forecast chain | A day beyond the break | Missing |
| T1.5 | A past row with one temperature null | Asked | The cell is missing for the three |
| T1.6 | A missing cell with 3 neighbours at other elevations | Asked | `estimated` by the formula above; with neighbours following the lapse rate exactly, the result is the rate's figure at its elevation |
| T1.7 | 2 measured neighbours, or only estimated ones | Asked | `no_data`, figures null |
| T1.8 | No session / a bad date | Asked | 401 / 422 |
| T1.9 | A date 150 days back | Asked | Same answer as reading the whole history |
| T1.10 | A week with one very cold day | Weeks of temperature | `low` is that day's mean minimum, `high` the warmest day's mean maximum, `value` the mean of the daily averages |
| T1.11 | The current week / a week with no days | Weeks | Split in `real` and `forecast` / nulls, `days` 0 |
| T1.12 | A provider that fails on any call | Layer and weeks | No Open-Meteo call |
| T1.13 | Rain and conditions | Their tests | Unchanged |

### As built — stage 1 (2026-11-28)

- As planned. The shared rules are in a new `services/layer_days.py` (`past_day`, `near_cells`, `MIN_NEIGHBOURS`, `NEIGHBOUR_REACH`); `layer_rain.py` uses them and still exports `MIN_NEIGHBOURS`. `usable_temperatures` and `Temperatures` live in `layer_temperature.py`; the weekly band in `meteo_weeks.py` (`temperature_daily`, `temperature_weeks_answer`); the light query is `temperature_statement` / `loaded_cells_temperature`.
- Cells without data carry `tmin`, `tavg` and `tmax` null. `species` is ignored with `layer=temperature`.
- **Checks:** 1,295 unit tests pass and `ruff check app/` is clean. The existing tests of rain and conditions were not changed (T1.13); the old-dates and query tests gained the temperature case (T1.9 and the light query). There are no integration tests in the repo, and the unit tests use fake stores.
- **Against the local database** (read only, the service called directly, 426 cells): on four dates (the last with data, 2026-11-27, and 2026-07-01, 2026-10-19 and the forecast of 2026-12-01) every cell's three figures equal its stored row; the week of 2026-10-12 of the band equals a SQL computation; the band runs from 2.5 to 36.1 °C, inside −10 to 40. On the Mac a layer answer took 0.14–0.24 s (about 77 kB before compression) and the weeks 0.47 s.
- **Not checked:** the estimate on real data (those dates had no gaps; tests only); the endpoint over HTTP with a session (without one, the running local API answers 401); time and memory on Render.

### 2. Front end: scenarios

| # | Given | When | Then |
|---|---|---|---|
| T2.1 | Temp. chosen | — | Average painted, selector, band, legend; no species field |
| T2.2 | Another value | Tapped | Map repainted with no new request; the card keeps its three figures |
| T2.3 | The elevation raster loading / failed | — | Loading bar, nothing painted / error with retry |
| T2.4 | A point | Picked, then the day changed | The three figures follow; at a spot the average matches the painted colour |
| T2.5 | Estimated, no data, loading, forecast | — | Said in the card, same height |
| T2.6 | `?capa=temperatura&temp=min&dia=…` | Opened | That layer, value and day |
| T2.7 | — | «Observar» | The zone opens on the day, or on the last real one |
| T2.8 | — | QA | ES / CA / EN, light and dark, three base maps, the card's text ≥ 4.5:1 in both themes; desktop, phone upright and short landscape (1440 × 900, 375 × 812, 360 × 740, 924 × 412, 740 × 360); a real phone, painting time included |

The front end has no tests: pure pieces (the pixel formula, the figure at a point) are checked with a throwaway script against hand-computed values.

### As built — stage 2 (2026-11-28)

- As planned. `rainLayer.js` only exports the pieces the temperature painter shares (blend weight, footprints, clip, outline test); its behaviour is unchanged. The map tells the two weather pictures apart (`weatherKind`).
- **Turned on after QA:** while it was being checked `ready` stayed false, with a temporary flag that let development builds link to it; the flag is gone with `ready: true`. After turning it on: the build passes, a production-mode bundle of the code resolves `capa=temperatura`, and in the browser the segment has no «Pronto» and the map is painted.
- **Marcos's QA (2026-11-28):** tested by Marcos, who reported everything right and asked for no change. What was tried, and whether on a real phone, was not itemised.
- The card's tag says «previsión» on a forecast day and «incluye previsión» on a past day still as it was forecast (the first build said the second for both).
- The relief failing is a new notice kind (`relief`) of `ObservatoryNotice`.
- **Throwaway script** (real elevation raster): with cells that follow the rate, the figure is the rate's at each pixel's height; one cell alone gives its stored figure shifted to the pixel; the painted colour is that of the card's figure; scale ends, pixels at elevation 0, no data, no relief, outside Catalonia, the URL and the band's heights as expected.
- **Seen by Claude before the QA** (built-in browser, local data, Marcos's session): 1440 × 900 dark and light; the three base maps (dark theme); 375 × 812 panel and card; 360 × 740 panel in ES, CA and EN; 924 × 412 panel and 740 × 360 card; changing the value repaints with no request (0.1–0.6 s in the pane) and writes `temp`; the day by keyboard, a forecast day; the ⓘ in ES; «Observar» from a forecast day opening on the last real one; a point outside Catalonia; the relief request blocked (nothing painted, notice, retry); «estimado» and «sin datos» in the card with the hatching and its key, **with the answer altered in the browser** (no gaps locally); Lluvia and Condiciones still painting; no console errors. The card's headline kept its height (83.5 px; 84.5 with the «estimado» line).
- **Contrast** (computed from the page, 1440 × 900): every new text of the card and the panel ≥ 5.1:1 in dark and ≥ 6.4:1 in light. The day bar's «Hoy», shared with the other layers, gave 4.1:1 in dark.
- **Found, open:** at 360 × 740 the sheet scrolls 16 px; the month «dic» overlaps «+7 d» in the day bar (shared; it depends on the date).
- **Not checked by Claude** (not known whether the QA covered them): a real phone (drags, painting time, memory); the Hábitat note; a drag on the band with a mouse or a finger; the card and the ⓘ in CA and EN; the light theme on phone sizes and on the other base maps; a lone week on the band; a summit and a valley against the observed zone.

## Release

No migration, variable, bucket or Open-Meteo load. Back end before or with the front end: Render and Vercel deploy at once, and until the API is up the new front end gets errors from the temperature layer and its band. **v7.7.0** (Marcos, 2026-11-28), the next free MINOR; the backend carries the number. **No retrospective at this merge:** one at the epic's close. Rollback: revert the merge commit. Checks after the deploy: PRD, «Deployment readiness (cut 2)».

### How it reached `main` (2026-11-28)

- The branch was pushed and merged before the release commit existed: PR #214 into the epic (`94e2a33`, one parent) and PR #215, epic → `main` (`1c319ca`, a merge commit with two parents). `main` held exactly the tree of the last pushed commit (`a8801f7`). Both PRs kept GitHub's default «Merge pull request #214…» title; history is not rewritten.
- **Read right after (public, no session):** the deployed API answered `/health` ok, rasters ok, **version 7.6.0**, and `/observatory/layer/temperature` answered 401, so the route is deployed. The web and the layer with a session were not checked by Claude.
- **To close (Marcos chose it):** the release commit goes to the epic from `chore/observatory-meteo-temperature-release`, cut from the epic, and from there to `main` by a second PR with a merge commit. **`v7.7.0` is tagged on that second merge**, not on `1c319ca`. **Discarded:** a PR straight into `main` (leaves the epic behind) and tagging `1c319ca` (the tag would say 7.7.0 and the API 7.6.0).
- **Done as chosen (2026-11-28):** PR #216 put the release commit (version and docs) into the epic (`827e2db`) and PR #217 took the epic into `main` with a merge commit, `2a56f004ea68af425bc7e21f725ed4b9344b48e2`. Tag `v7.7.0` is pushed on that merge. Checked in git on 2026-11-28: the tag is in `origin` on that hash and `origin/main` holds it.
- **`/health`:** when the tag was set it answered ok, still version 7.6.0 (Marcos). Read again later the same day (public, no session, by Claude): ok, **version 7.7.0**, rasters ok. In that answer `last_ingest` was 2026-11-27 00:08 UTC, with no stale zones and `weather_outdated: 0`; why it showed no later ingest was not looked into.
- **PR titles:** the squashes into the epic of #214 (`94e2a33`) and #216 (`827e2db`) and the merges into `main` of #215 and #217 kept GitHub's «Merge pull request …» title, against `system/workflows.spec.md`. To review: the repository's default squash message.

### Release checks (2026-11-28, on the branch, before the PRs)

- Unit tests, `ruff check app/` and `npm run build` with the version bumped (results in the PR's checklist).
- The browser checks are those of «As built — stage 2», plus Marcos's QA.
- **Not checked before the merge:** the deployed API; a real phone, unless Marcos's QA covered it (not itemised); time and memory on Render.

## Risks

| Risk | Effect | Mitigation |
|---|---|---|
| A fixed rate and no inversions | Cold valley floors painted warmer than they are; summits extrapolated | Said in the ⓘ; not compared with stations |
| The corrected map looks more precise than the data | One value every ~8 × 11 km read as a local measurement | «≈» on the card, the ⓘ |
| Painting holds the main thread on a phone (not measured) | The selector stutters | Same debounce and `afterPaint`; time it on a real phone; keep the sea-level field between value changes only if needed |
| Memory with another full-size picture (not measured) | A weak phone struggles | Same grid size as rain; checked on a real phone |
| The palette's green reads as «favourable»; colour blindness not tested | Misreading | Legend with numbers; revisit in QA |
| Weekly temperatures on Render (not measured) | A slow band | Cached; the day can be chosen without it |
| Local data is a snapshot | Forecast checks fail after 2 days | Fixtures in tests; look at the dates before blaming the code |

---

# Cut 3 — Wind

> Written 2026-11-28 from the PRD's answers W1–W7 and N1–N6. **Status: ✅ approved by Marcos on 2026-11-29, with P-W1 to P-W6 as proposed.**

## Decisions this plan adds to the PRD (approved)

| # | Decision | Discarded |
|---|---|---|
| P-W1 | **Cuts** (km/h): mean **5 · 10 · 20 · 30 · 40+**, gust **30 · 50 · 70 · 90 · 110+**, evenly spaced on the legend, same five colours. In the sample the mean reaches its marks about as often as the accepted palette did on the maximum (80 · 21 · 3.5 · 0.6 · 0.1 %); the gust is close (72 · 15 · 4.1 · 1.3 %, and under 0.6 % at 110) | Gust 20 · 40 · 60 · 80 · 100+ (paints 95 % of the days from the first mark); mean 5 · 10 · 15 · 20 · 30+ (more strong colour: 7.9 % at 15) |
| P-W2 | **Average** is the default value | Gust |
| P-W3 | Direction in **eight points**. Between cells it is the weighted mean of unit vectors, never of degrees. Where they nearly cancel (resultant under 0.2) there is no arrow and the card says «variable» | Sixteen points (more than the data supports); the nearest cell's direction |
| P-W4 | Arrows: one every **48 px** of screen to start with (tuned in QA), all the same size, light with a dark edge, redrawn when the map stops moving | Size by speed (the colour already says it); animation |
| P-W5 | The «data from» day and the weekly band count a day only when **at least half the loaded cells** have the figures: a cell first loaded after the deploy brings months of history and must not speak for all Catalonia. The map and the card still show whatever cells have | Any cell counts (temperature's rule) |
| P-W6 | `ready: true` goes in the same delivery. The merge into `main` is made **late in the day, before the 00:40 UTC cell refresh**, and the figures are checked next morning. Until then the layer is empty | A second delivery to switch it on (against N4); merging by day |

## Technical decisions

### Capture

- Migration 024: `wind_mean_kmh`, `wind_gust_kmh`, `wind_dir_deg` in `climate_cell_history`, integer and nullable.
- The cells' connector also asks for `wind_speed_10m_mean`, `wind_gusts_10m_max` and `wind_direction_10m_dominant`, on both APIs. The zones' ingest asks for the same variables as today.
- `DailyWeatherData` gains the three, default `None`; a missing value stays `None`. `windspeed_10m_max` keeps its behaviour, and so does the scoring.
- The upsert writes them. **They do not join the column list the other layers select** (`_METRICS` in `cell_store.py` is used both to write and to read: it is split), so those reads use no more memory.
- Estimates of quota: unchanged constants (`REFRESH_COST` rounds up and covers the heavier forecast request).

### Wind days, states and estimate

- A day needs the three figures; with any null it is missing for the three.
- Past days: `layer_days.past_day`. Today and later: `forecast_chain`, and the row must also have the three.
- `measured`, `estimated`, `no_data` with the shared neighbours and minimum of 3. Mean and gust: weighted mean, no altitude. Direction: P-W3.

### Endpoint

```
GET /api/v1/observatory/layer/wind?date=YYYY-MM-DD
```

The window fields of the other layers, `includes_forecast`, `data_from` (P-W5; null with none) and per cell `status`, `mean`, `gust`, `dir` (degrees the wind comes from). Cached in `layer_cache` with `("wind", today, date, data_signature)`. Its own light query: past rows with the three columns, date, source and download time; rows from today on whole, plus the three.

`GET /layer/weeks?layer=wind`: per day, the mean over the cells of the mean and of the gust (no estimate; P-W5). Per week and part: `value` = mean of the daily means, `high` = the highest of the daily gusts, `days`. Computed when asked; `private, no-cache`.

### Map

- `src/lib/windLayer.js` (pure): rain's blend, footprints, hatching and clip; colour, value and direction at a point.
- Colours, literal hex in the painter and the same in `--meteo-wind-1`…`5` of `tokens.css` (replacing the four placeholders; `gen:css-vars` is not run), one per mark: `#9fdccb`, `#4fb3ad`, `#2f79a8`, `#4a45a5`, `#5b1f72`. From 0 to the first mark it fades in from transparent; the first is faint. Alpha per base map tuned in the browser.
- Arrows: a canvas layer of its own, over the colour and under the markers, with the screen grid of P-W4; no arrow outside Catalonia or without direction. Removed with the layer and while Hábitat hides it. It does not take clicks.
- Colour repaints after `afterPaint`, as the other layers; arrows redraw on `moveend` and never during a drag or zoom.

### Point card, panel, URL

- `PointWind.jsx`: «≈ N km/h» of the painted value, large; beside it the other value with its name and «del NO» with a small arrow. Under it the day, «previsión» / «incluye previsión», «estimado con celdas vecinas». States: loading, measured, estimated, no data, before `data_from`, outside every cell. Headline 40 px + 34 px in all. Screen readers get both values with their names.
- `WindPanel.jsx`, `WindPresets.jsx`; the development preview panel and its text go, since no layer is left unbuilt.
- Band: mean line with the area up to `high`, on a fixed 0–60 km/h axis, cut above (to check in QA).
- ⓘ: one figure per cell of about 8 × 11 km, not corrected by altitude or relief; the arrows between cells are interpolated; a second text for the band.
- `capa=viento`, `dia`, `viento=racha`; `viento` goes when the layer is not wind.
- Chart labels (W7): `obsChWindMean`, `obsChTitle_wind` and `obsTlWind` say «máximo» / «máxima diaria»; every other wind text of the zone is read before changing.

## Files

| File | Change | Stage |
|---|---|---|
| `backend/migrations/versions/024_cell_wind_detail.py`, `models/climate_cell.py` | Three columns | 1 |
| `connectors/base.py`, `connectors/open_meteo.py`, `services/cell_provider.py`, `services/cell_store.py` | Ask, parse, store | 1 |
| `services/layer_wind.py` (new), `meteo_weeks.py`, `cell_store.py`, `routers/observatory_layer.py` | Layer and weeks | 2 |
| `backend/tests/unit/` | New and extended | 1, 2 |
| `system/project.spec.md`, `docs/backend_architecture.md` | Endpoints and columns | 2 |
| `src/lib/windLayer.js` and the arrow layer (new), `meteoLayers.js` | Painter, arrows, scales | 3 |
| `src/hooks/useWindLayer.js` (new), `useMeteoWeeks.js`, `services/observatoryService.js` | Requests | 3 |
| `ObservatoryMap.jsx`, `DayArea.jsx`, `DayBar.jsx`, `lib/dayBar.js` | Layer, arrows, band | 3 |
| `nav/WindPanel.jsx`, `nav/WindPresets.jsx` (new), `nav/MeteoPanel.jsx`, `nav/LayerLegend.jsx`, `PointPanel.jsx`, `PointWind.jsx` (new) | Panel and card | 3 |
| `pages/Observatory.jsx`, `lib/observatoryView.js`, `hooks/useObservatoryView.js` | State, URL, «Observar» | 3 |
| `styles/tokens.css`, `data/i18n.js`, the chart's and timeline's labels | Tokens, ES / CA / EN | 3 |

## One branch

`feat/observatory-meteo-wind`, with commits per stage (code, then docs). Into the epic by squash, then the epic's PR into `main` with a merge commit.

| Stage | State |
|---|---|
| 0 · Specification and plan | ✅ 2026-11-29 |
| 1 · Capture (TDD) | ✅ 2026-11-29 (see «As built — wind capture») |
| 2 · Layer back end (TDD) | ✅ 2026-11-29 (see «As built — wind layer back end») |
| 3 · Front end (`ready: true` last, after its QA) | ✅ 2026-11-29: built, checked by Claude in the browser, Marcos's QA (it goes well), turned on; 🟡 a real phone not reported (see «Browser check») |
| 4 · Release | 🟡 2026-11-29: version 7.8.0 and docs in the branch, retrospective held; pending: PRs, deploy and checks |

### 1. Capture: scenarios

| # | Given | When | Then |
|---|---|---|---|
| W1.1 | An answer with the three variables | A cell is loaded or refreshed | The rows hold them, rounded |
| W1.2 | One of them null or absent | Same | Stored null, not 0; the rest of the row is written as today |
| W1.3 | The zones' ingest | It asks | Same variables as before |
| W1.4 | A stored archive day | A forecast row arrives | Nothing is replaced, the new columns neither |
| W1.5 | The reads of conditions, rain and temperature | Built | They do not select the three columns |
| W1.6 | The existing tests of scoring and layers | Run | Pass unchanged |

### As built — wind capture (2026-11-29)

- As planned. The three new variables are asked only with `wind_detail=True`, which only the cells' default connector factory sets: the zones' ingest and the scripts ask as before. A direction is kept in 0–359 (360 becomes 0).
- In `cell_store.py`, `_WIND_DETAIL` is written by the upsert and left out of `_METRICS`. The per-point read (`history`, a whole-row read of one cell) does load the three columns.
- Quota constants unchanged.
- **Checks:** 16 new tests (W1.1–W1.5; 11 failed before the code, the 5 about what must not change already passed); 1,311 tests pass and ruff is clean on `app/` and the touched files. The existing tests of scoring and layers pass unchanged (W1.6); the one change to an old test is the migration 023 one, which also asserted there was no 024: that check moved to the 024 test. The SQL of 024, generated offline, is three `ADD COLUMN … INTEGER`.
- **Not checked:** the migration applied to a database; the upsert against a real database; a real answer parsed by the connector (the names were checked with the two requests of the specification); quota use.
- **Careful locally:** with this code the database must be at 024 (`alembic upgrade head`, on purpose, host checked first); without it the point endpoints and the cell loads fail.

### 2. Layer back end: scenarios

| # | Given | When | Then |
|---|---|---|---|
| W2.1 | Cells with the day stored | Asked | `measured`, with the stored mean, gust and direction |
| W2.2 | No `date` / future / beyond reach | Asked | As the other layers |
| W2.3 | Past rows by download date; a broken forecast chain | Asked | As temperature (T1.3, T1.4) |
| W2.4 | A day before the capture | Asked | Every cell `no_data`; `data_from` says from when |
| W2.5 | One of the three null | Asked | The cell is missing for the three |
| W2.6 | A gap with 3 neighbours / with 2 | Asked | `estimated` / `no_data` |
| W2.7 | Neighbours at 350° and 10° / opposite ones | Estimated | North, not south / no direction |
| W2.8 | One cell with long history, the rest without | `data_from` and weeks | That cell alone does not start either; the map shows it |
| W2.9 | A week with one gusty day; the current week; an empty one | Weeks | `high` is that day's; split in `real` and `forecast`; nulls and `days` 0 |
| W2.10 | No session / a bad date / a provider that always fails | Asked | 401 / 422 / no Open-Meteo call |

### As built — wind layer back end (2026-11-29)

- As planned: `services/layer_wind.py`, `wind_daily` and `wind_weeks_answer` in `meteo_weeks.py`, `GET /layer/wind` and `layer=wind` in `/layer/weeks`.
- **Not in the plan:** `data_from` cannot come from the layer's read, which only loads some weeks. It is its own aggregate query (`wind_data_from_statement`), cached with the answer. It counts stored rows without the download rules, so a stale forecast row counts for it.
- A forecast day without the wind detail is missing, and the days after it still count (the forecast's continuity is the other layers', which does not look at these columns).
- An estimate whose neighbours' directions nearly cancel out keeps `mean` and `gust` with `dir` null.
- Light reads: past days with only the three columns, date, source and download time (`wind_statement`); from today on whole rows plus the three (`wind_ahead_statement`).
- **Checks:** 46 more tests (W2.1–W2.10 and the old-date case); 1,357 pass, ruff clean on `app/` and the touched tests. Two old tests changed: the weeks one used `layer=wind` as its unknown layer (now `snow`), and the old-dates list and fake store gained wind. Rain, conditions and temperature figures are asserted as before.
- **Not checked:** any query against a real database (the local one is not at 024, so the new SQL, `data_from` included, is only compiled in the tests); the endpoint over HTTP with a session; time and memory, locally or on Render.

### Local check with real data (2026-11-29)

- Migration 024 applied to the local database (host checked first). A cell refresh was started from Marcos's IP and **stopped on purpose at 92 of the 426 cells** (Marcos preferred part of the cells): about 276 weighted calls by the budget's 3 per cell; real use not measured. The refresh takes the least recently refreshed cells first, so another run goes on with the rest.
- Seen: the connector parses real answers and the upsert stores them; 2,300 rows with the three figures, none with only some; directions 0–359. In 2 rows the gust is below the stored maximum sustained wind (the provider's figures, not looked into).
- The new queries run: for the last past day and for today, 92 `measured` (all equal to their stored row), 20 `estimated`, 314 `no_data`; a day 60 days back reads with its bounds and is all `no_data`. The read and two answers took 0.17 s on the Mac.
- As designed, with fewer than half the cells `data_from` is null and the weeks are empty (P-W5): **neither has been seen with figures on real data.**
- **Not checked:** the estimate with `dir` null on real data (none came up); the endpoint over HTTP with a session; Render.

### 3. Front end: scenarios

| # | Given | When | Then |
|---|---|---|---|
| W3.1 | Wind chosen | — | Average painted with arrows, selector, band, legend; no species field |
| W3.2 | The gust | Tapped | Repainted with no new request; same arrows; the card swaps the large value |
| W3.3 | — | The map is dragged or zoomed | Arrows keep their spacing once it stops; none outside Catalonia |
| W3.4 | A point | Picked, day changed | Value and direction follow; the value matches the colour and the direction the arrows beside it |
| W3.5 | Estimated, no data, before capture, loading, forecast, variable | — | Said in the card, same height; the panel names the first day with data |
| W3.6 | `?capa=viento&viento=racha&dia=…` | Opened | That layer, value and day |
| W3.7 | — | «Observar» | As the other layers |
| W3.8 | Hábitat · De la seta | Shown | Colour and arrows hidden, with the note |
| W3.9 | The observed zone's wind tab and timeline | ES / CA / EN | They say maximum |
| W3.10 | — | QA | ES / CA / EN, light and dark, three base maps, contrast ≥ 4.5:1; 1440 × 900, 375 × 812, 360 × 740, 924 × 412, 740 × 360; a real phone moving the map with arrows on |

The front end has no tests: the pure pieces (value, vector mean, compass point, arrow grid) are checked with a throwaway script against hand-computed values.

**Data for local QA.** The local database is a snapshot without the new figures. It needs migration 024 applied locally on purpose (`alembic upgrade head`, after confirming the host is local) and one cell refresh from Marcos's IP, which uses his Open-Meteo quota (about 1,270 calls by the budget's estimate) and gives the last 10 days and the forecast. **Claude asks before running it.** From `backend/`: `alembic upgrade head`, then `python -m scripts.ingest_cells refresh --max-calls 1500` (the script never migrates and writes where `DATABASE_URL` / `backend/.env` points).

### As built — wind front end (2026-11-29, before the browser QA)

- As planned: `lib/windLayer.js`, `lib/windArrows.js`, `hooks/useWindLayer.js`, `nav/WindPanel.jsx`, `nav/WindPresets.jsx`, `PointWind.jsx`; the preview panel of `MeteoPanel` and its text are gone.
- **Until its QA passes**, `ready` is `SHOW_PREVIEWS`: on in development builds (the link `capa=viento` works there), off in production. It becomes `true`, and `SHOW_PREVIEWS` is reviewed, as the last step.
- Arrows: their own pane (`obsArrows`, 357), over the colours and **under the place names** and markers. They are redrawn on `moveend` and `resize`; a zoom hides them (`leaflet-zoom-hide`).
- A direction at a spot is blended from the cells' unit vectors with the colour's weights; a cell estimated without direction counts as pointing nowhere.
- The URL's `viento=racha` needed a `write` function in `LAYER_PARAM`: the page's value is `gust`.
- The band reuses temperature's, generalised (`Band`), in one colour (`--meteo-wind-2`), 0–60 km/h.
- «Since when» shows on a day before `data_from`; with `data_from` null only an answer with no cell at all says there is no data.
- Chart and timeline labels (W7) say maximum; the column of the data table too (`obsChColWind`). The forecast cards' plain «viento» was left as it was.
- **Checks:** `npm run build` passes; every wind text exists in the three languages; a throwaway script checked the pure pieces against hand-computed values (figures at a cell's centre and halfway, vectors either side of north and opposite, compass points, colour equal to the card's figure, arrow grid, URL, «since»).
- **Not seen at that point:** anything in a browser; see the check below.

### Browser check (2026-11-29, by Claude, built-in browser, Marcos's session, 92 of 426 local cells with wind)

The local API ran with `OBSERVATORY_CELL_REFRESH_BUDGET=0` and `WEATHER_DAILY_CALL_BUDGET=0` (temporary `api-no-jobs` entry in `.claude/launch.json`, untracked; removed on 2026-11-29). Its log shows that night's two jobs spending nothing: the weather refresh skipped the 214 zones (budget 0) and the cell refresh ended in 0.06 s. `localStorage` was put back as it was.

- **Seen:** colour, arrows and hatching; arrows gone over cells without data; panel at 1440 × 900 and 375 × 812; Average · Gust repaints with no new request and writes `viento=racha`; the card (measured, estimated, forecast, past still as forecast, no data, a point in the sea), headline 83.5 px (84.5 estimated), as temperature's; direction in the card matching the arrows beside it; a day before the capture all hatched with no arrows; after a zoom and a keyboard pan the grid is redrawn, fixed to the screen; «Observar» from a forecast day opens on the last real one; the chart's wind tab and timeline say maximum; the three base maps; light theme at 1440 × 900; panel in CA (with the ⓘ) and EN, card in EN; «De la seta» switches Meteo off and the arrows go, and they return with Meteo.
- **Only with the answers altered in the browser (invented figures):** the «since» text in panel and card, and the weekly band.
- **Contrast** (computed, 1440 × 900): every text of the card and the panel ≥ 5.1:1 in dark and ≥ 6.3:1 in light, except two of the shared day bar: its «incluye previsión» pill, 2.55:1 dark and 3.91:1 light, and «Hoy», 4.1:1 dark (known).
- **Found, open:** (1) **on the relief base map, which is pale, the light arrows are hard to see**; (2) on a calm day the colour is nearly invisible, the gust below its first mark (30) above all, and on the dark street map; (3) sheet scroll: 42 px at 360 × 740 (temperature had 16) and 234 px at 924 × 412 (temperature 209), the difference being about the hatching key, which shows because the local data has gaps; 0 at 375 × 812; (4) «dic» over «+7 d» in the day bar (known, shared). At 375 × 812 with the sheet open the strip of free map did not show Catalonia, the same with temperature.
- **Not checked:** dragging the map with a mouse or a finger (the pane's synthetic drag threw the map far, with temperature too; the scripted one did not end properly and logged two Leaflet errors from the script's events); a real phone, drawing time and memory; 740 × 360; the card at 924 × 412; CA and EN on phone sizes; the light theme on phone sizes; the note of a layer hidden by Hábitat (not reached); a direction «variable» and an estimate without direction on real data.
- **Arrows on the pale map, fixed the same day (Marcos chose option B):** on the relief base map they are dark with a light edge; satellite and streets keep the light ones with a dark edge (`arrowStyle` in `windArrows.js`; it changes P-W4's one look). Offered side by side, with real relief and satellite tiles and a flat dark ground for streets: the look as it was · B · thicker light arrows on all three · solid light arrowheads · dark arrows on all three. Seen in the app afterwards at 1440 × 900 on the three base maps, one canvas kept when the base map changes; not on a phone.
- **Marcos's QA (2026-11-29):** «va bien». He did not say what he went through; no finding reported.
- **Turned on after the QA (2026-11-29, Marcos):** `ready: true`. `SHOW_PREVIEWS` and `canOpenLayer` are removed: they only served the placeholder panels, and none is left; `ready` and the «Pronto» segment stay. The build passes and a production-mode bundle of `meteoLayers.js` resolves `capa=viento`. Development builds behave as during the check; **nothing looked at in a browser after this change, nor a production build in one.**
- **Open-Meteo:** picking a point asks its elevation service (one call a point, about ten in this check), which Claude had not said beforehand. No cell was refreshed (database).

## Release

- No variable or service; migration 024 (PRD, «Deployment readiness (cut 3)»). Next free MINOR, expected **v7.8.0**; the backend carries the number.
- **Everything, the version commit included, is in the branch before its PR** (temperature reached `main` before its version).
- Wind is the last cut, so the epic closes: **its retrospective, covering rain and temperature, is held before the PR into `main`**.
- When: **P-W6 changed by Marcos on 2026-11-29: merge by day**, accepting that the layer shows empty or incomplete until a cell refresh runs. The night timing was never about Open-Meteo's quota: if every loaded cell was refreshed that day, starting up spends nothing on cells; if one was not, the start-up recovery refreshes them all within the budget (read from the code).
- Before the merge: `select version_num from alembic_version;` gives `023`. The morning after the first cell refresh Marcos runs, read only:

```sql
select column_name, data_type, is_nullable from information_schema.columns
where table_name = 'climate_cell_history' and column_name like 'wind%' order by column_name;
```

```sql
select date, count(*) as cells, count(wind_mean_kmh) as with_mean,
  count(wind_gust_kmh) as with_gust, count(wind_dir_deg) as with_dir
from climate_cell_history where date >= current_date - 12
group by date order by date;
```

Expected: the first lists `wind_kmh` and the three new columns, all nullable; in the second, from about ten days back to the end of the forecast, the three counts are close to `cells`.

## Risks

| Risk | Effect | Mitigation |
|---|---|---|
| The past is empty until the backfill | The layer looks broken six months back | The «data from» text; the backfill is in `memory/pending.md` |
| The cell refresh stops by quota (429 block) | Cells without wind, estimated or hatched | The query above; the quota's own task |
| Dense arrows hide names, or slow a phone (not measured) | Hard to read, stutters | Spacing tuned in QA; drawn only when the map stops; real phone |
| Interpolated arrows read as local wind; mountains | False precision | Said in the ⓘ |
| Cuts from 20 cells of one year, archive only | Colours too faint or too strong | Look again with production data after some months |
| Forecast and archive may differ for the new figures (not measured) | A jump at today | Forecast tag; not measurable from stored data, which keeps one version per day |
| How the dominant direction is computed is not documented in the pages read | A day of turning wind read as steady | Said as «dominant» in the ⓘ |

