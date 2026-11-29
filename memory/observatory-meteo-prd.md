# PRD — Meteo layers: rain, temperature and wind (`epic/observatory-meteo`)

> Product Requirements Document. Written before the first feature branch.
> Last updated: 2026-11-29 (wind plan and scale cuts approved)
>
> Status: **one epic for the three layers (Marcos, 2026-11-26). Rain is delivered (v7.6.0), temperature is delivered (v7.7.0; checks after the deploy to be recorded) and wind is specified (cut 3), each extended in this same file when taken up.** All the rain questions are answered (2026-11-27); the plan is in [`observatory-meteo-plan.md`](observatory-meteo-plan.md).
> Builds on [`observatory-navigation-prd.md`](observatory-navigation-prd.md) (the Meteo tab; its Q2, Q3, Q6 and Q8 apply here).

---

## Problem / Why

The Meteo tab only has Condiciones. Lluvia, Temp. and Viento show «Pronto». Condiciones says how favourable a place is, but not how much it has rained, how warm it has been or how windy: the map cannot answer those.

---

## Phasing

| Cut | Content | State |
|---|---|---|
| **1** | Rain | Delivered in v7.6.0 |
| **2** | Temperature | Delivered in v7.7.0 (2026-11-28) |
| **3** | Wind | Specified on 2026-11-28; plan approved on 2026-11-29 |

**Decided (Marcos, 2026-11-26):** each layer is merged into `main` when it is ready, keeping one epic and one PRD. It departs from the cadence rule of `system/workflows.spec.md`, which closes an epic at a coherent delivery and moves the rest to a follow-up epic with its own PRD. **Settled for the rain merge (Marcos, 2026-11-27):** tag v7.6.0; no retrospective until the epic closes.

---

## Common to the three layers

- One data layer at a time in Meteo; all of them share the day selector (from the Monday 26 weeks before the current week to today + 7, forecast marked; see «Day selector») and the loading bar and error notice of the map. Until the selector is built, the app still has the slider from −30 d.
- No species field outside Condiciones. Each layer has its own legend with a fixed scale, never fitted to the data on screen.
- A layer is turned on by setting `ready: true` in `src/lib/meteoLayers.js`; only then can the URL name it (`capa`).
- Data comes from what is already stored per cell (`climate_cell_history`): reading a layer makes no Open-Meteo calls. Login required, as for the other layers.
- For today and later days, only a forecast that is fresh enough counts (the rule of the conditions layer).
- **Point card:** same card; only the headline figure changes with the active layer. Name, comarca, altitude, forest, habitat, «Mi rincón» and the buttons stay. One figure at a time, never two layers together. With Meteo off, or while it is hidden by Hábitat's species view, the card shows the conditions percentage as today.

---

## Cut 1 — Rain

### Scope — In

| Feature | Notes |
|---|---|
| Rain endpoint | Accumulated rain per stored cell over a window that **ends on the day of the slider**: 24 h (1 day), 7 d, 14 d (added 2026-11-27, marks 1 · 15 · 30 · 60 · 100 · 150+) or 21 d. No migration. |
| Map layer | The accumulated rain of every cell, in the draw order of Meteo, smoothed between cells with a continuous gradient (R1), clipped to Catalonia's boundary, coast included. Transparent up to 1 mm. |
| Panel and legend | The panel already built for development: presets 24 h · 7 d (default) · 21 d, the window's dates, the shared slider. One fixed scale per preset, in mm (= l/m²), with the six marks and colours of R2, evenly spaced. 21 d keeps the 60–120 mm «good» band of the observed zone's rain chart, marked on the legend with a green line under the numbers, «favorable para setas» (2026-11-27). |
| Forecast flag | When the slider's day is today or later, the window includes forecast days: hatched stretch of the slider and the tag «incluye previsión», in the panel and in the point card. A past window is tagged too when one of its days is still as it was forecast: downloaded on that day or up to 2 days before (2026-11-27). Past days whose stored value comes from the forecast API but was downloaded after the day ended are not flagged. |
| Point card | Headline: the accumulated mm of the active window, with its dates and length (e.g. «48 mm · 20–26 nov · 7 días», invented figures). It follows the slider and the preset while the card is open. The figure is «≈ N mm», the value interpolated between cells that matches the colour at the point, so two points of one cell can differ. The source is one value per cell, with no correction for altitude, forest or soil. |
| Missing data | A cell with a day of the window missing never shows its partial sum as the total. If enough neighbouring cells have the whole window, its value is estimated by weighting theirs, and the card says it is estimated; otherwise the cell shows as without data, on the map and in the card. The threshold and the weighting are in the plan. |
| «Observar» with Lluvia on | The zone opens on the slider's day, or on the last day with real data when the day is in the forecast, as with Condiciones. |
| URL | `capa=lluvia`, the shared `dia`, and `acum` for the preset. |
| i18n and themes | ES / CA / EN; light and dark. |

### Scope — Out

| Excluded | Reason / deferred to |
|---|---|
| A window of free length (two handles) | Possible later improvement (navigation PRD, Q2) |
| Correcting rain by altitude or terrain | The data is one value per cell |
| New ingest, deeper history, previous years | See «Weather history of previous years» in `memory/pending.md` |
| Fixing the Open-Meteo quota (paid plan) | Its own task (429 block of `memory/pending.md`) |

### User flows

**Flow 1 — How much did it rain?** In Meteo the user picks Lluvia: the species field goes, the slider stays, the map shows the last 7 days ending on that day. They tap «21 d»: dates, legend and map change.

**Flow 2 — How is it moving?** The user drags the slider and the map follows. Past today, the «incluye previsión» tag appears.

**Flow 3 — How much here?** The user taps the map: the card shows the mm of the active window for that point. With the card open they change the preset and the figure follows. «Observar» opens the zone on that day.

---

## Day selector (shared by Condiciones and Lluvia) — specified

**Decided (Marcos, 2026-11-27):** the next piece of work, before the point card. One bar replaces the slider and the static strip under it (past, today and forecast in the same bar), reaching back about six months instead of 30 days, with the months marked and the weekly figures behind the handle (a bar per week as specified; **a filled line since 2026-11-27**, see below): in Lluvia the rain of all Catalonia; in Condiciones a rating of all Catalonia, in the five score-band colours from green to red. It is common to the two layers. Dragging makes no Open-Meteo calls. Measurements and discarded options: `memory/decisions.md`.

### Scope — In

| Feature | Notes |
|---|---|
| One bar | Day label with ‹ ›, the weekly bars, a month axis, the handle over the whole range and «Hoy». The slider, its forecast strip and the «−30 d» / «+n d» labels go. |
| Range | From the first day of the oldest week to the last day the layer can be asked (`max_date`, at most today + 7). With S3's calendar weeks it starts on the Monday 26 weeks before the current week: 182–188 days back. |
| Link | `dia` is limited to the same range: the fixed `MAX_DAYS_BACK = 30` becomes the bar's first day. An older link opens on that day. |
| Weekly figures | From the back end, from stored data only. Lluvia: the rain of all Catalonia in the week (mean over the cells of each day, added up). It does not change with the 24 h · 7 d · 21 d preset. Condiciones: the mean of all Catalonia (S6), of the chosen species or of the excellent ones (S1). |
| Observed zone and card | A day up to six months back works like any other: card, «Observar» (the zone's window ends on it). |
| Place | Where the slider is today, inside the Meteo panel, on desktop and on phone. |

### Scope — Out

Point card with rain, «Observar» with Lluvia, `acum` in the URL and `ready: true` (planned as branch `feat/observatory-meteo-rain-card`; taken into the day selector's branch on 2026-11-27); previous years; any change to the scoring model.

### States of the component

The bar keeps the same height in every state.

| State | What is drawn |
|---|---|
| Weekly figures loading | Months, handle and «Hoy», usable; the bar area empty |
| Figures ready | The bars, the chosen week told apart from the others |
| Figures failed | As loading, with no blocking notice: the day can still be chosen. The map's own error notice is unchanged |
| A species whose figures are computed when asked (S1) | As loading until they arrive; the previous species' bars are not left under the new name |
| Lluvia: the forecast note and the legend (2026-11-27) | No line of its own: «previsión» beside the day from today on, «incluye previsión» there on a past day that includes some. The unit and help sit beside the window's title. The 21 d «good» band is shown on desktop only |
| Lluvia: what the map adds up | The window (1, 7, 14 or 21 days ending on the chosen day) marked from the handle to the left, over the bars and on the track, instead of the week mark of Condiciones |
| A week without figure (no data, or out of season) | No bar, a baseline mark |
| Condiciones series not filled yet (first run) or forecast part stale | Only the weeks that have it |
| Meteo off | Dimmed and out of reach, as the rest of the panel |
| Temperatura, Viento (development only) | The same bar with no weekly bars |

Dragging asks the map only once the finger rests (as today). The bar is a `slider` for the keyboard and screen readers (← → one day, Page Up / Down one week, Home / End the ends), which also keeps the phone sheet's drag off it; the drawing is `aria-hidden` and the day's text is its value.

### Decisions (Marcos, 2026-11-27)

The options are in `memory/decisions.md`.

| # | Question | Answer |
|---|---|---|
| S1 | With a species chosen, which figures do Condiciones' bars show? | **A.** Those of the chosen species, whichever it is. The excellent ones are stored; any other is computed when asked. With no species, the excellent ones together. |
| S2 | Colour of the rain bars | **A.** The map's 7 d scale, one colour per bar, whatever the preset. As in the drawing he chose, a light week keeps a minimum opacity (0.35 at 0 mm, rising to the scale's 0.6 at 10 mm) so its bar can be seen; the map and legend stay transparent up to 1 mm. A fixed height: 60 mm fills the bar, more is cut. |
| S3 | Forecast look, and what a week is | **B.** Outline only. Calendar weeks, Monday–Sunday; the current one is split at today (real part filled, forecast part, today included, outlined), with a dashed «hoy» line. |
| S4 | Where Condiciones' series is computed and kept | **A.** A table filled after the daily refresh, each day computed as the map computes it, only the changed days each night (migration 023). |
| S5 | Picking a day with a finger | **D.** Drag by day with a magnifier of ±5 days, shown while dragging, in a strip whose room is always reserved; ‹ › move one day. Temperatura and Viento: the same bar with no weekly bars (proposed with S5, no objection). |
| S6 | What the weekly rating means | **A.** The mean of all Catalonia. |

**Known cost of S6 A:** on the local data of 29 May – 26 November the mean of the excellent ones never passed 62, so no week was gold or green (one species alone, *L. deliciosus*, reached 70). The five band colours stay; the upper two will be rare.

**Filled line instead of bars (Marcos, 2026-11-27, for the rain delivery):** it replaces S2 A and S3 B. Where this section says «bar» about a week, read the line: rain in one blue, conditions coloured by height with the five score bands, the forecast with a fainter fill and a dashed line. A week without figure breaks the line (no baseline mark); a lone one is a dot. A rain week of fewer than seven days is drawn at its weekly pace.

**Help of Condiciones** (one ⓘ, two paragraphs; ES, with no species chosen): «Mapa: media de las setas excelentes que pueden crecer en cada punto, según clima, altitud, bosque y suelo. Indica si las condiciones son favorables, no la probabilidad de encontrar setas.» «Gráfico: media semanal de las setas excelentes en toda Cataluña, sin tener en cuenta bosque ni suelo. No equivale a la puntuación de un punto. La línea discontinua es previsión.» With a species both paragraphs name it, and the map one adds that no colour means outside its altitude or habitat. Forest and soil are named only when the map uses them. Cells the species does not reach by altitude do not count.

---

## Cut 2 — Temperature

Specified on 2026-11-28, with T1–T7 answered (see «Open questions»; the options offered are in «Temperature options»).

### What is already there

- Daily air maximum, average and minimum per stored cell (`climate_cell_history`), at the cell's mean elevation.
- The point's series (chart and thermometer of the observed zone) already shifts them to the point's elevation, 0.65 °C per 100 m (`services/elevation_correction.py`).
- The front end already loads an elevation raster (Copernicus DEM, about 250 m per pixel, 16 m steps) for Condiciones.
- A development-only panel with a placeholder scale (−5 to 35 °C, `src/lib/meteoLayers.js`, `--meteo-temp-*`).
- Soil temperature is stored too, but it is **out**: past days hold the 0–7 cm layer and forecast days the surface (0 cm), so a map would jump at today.

### Scope — In

| Feature | Notes |
|---|---|
| Temperature endpoint | `GET /layer/temperature`: maximum, average and minimum air temperature of every stored cell on the chosen day, with the cell's mean elevation. Login required. No migration and no Open-Meteo calls. Same date limits, forecast rules and answer fields as the other layers. |
| Map layer | In the draw order of Meteo, smoothed between cells and corrected by altitude with the relief, clipped to Catalonia's boundary like rain. It paints the value chosen with Max · Average (default) · Min. |
| Panel and legend | The selector Max · Average · Min, the shared day selector with its weekly band, and one fixed scale (−10 to 40+ °C, continuous, the same for the three; below −10 and above 40 the end colour stays), with the unit and a help ⓘ that says the figures are adjusted by altitude. |
| Forecast flag | From today on the day is a forecast and is said as in the other layers. Past days still as they were forecast are tagged as in rain. |
| Point card | Same card; the headline shows the three temperatures at the point whatever the selector says: minimum and maximum on two lines, the average large beside them, in the card's own text colour. Whole degrees, «≈» on the average. One layer at a time. |
| Missing data | Rain's rules: forecast freshness; a gap is estimated from at least 3 neighbouring cells, adjusted by altitude, and the card says so; with fewer, no data. A cell without data never shows a made-up figure unmarked. |
| «Observar» with Temp. on | The zone opens on the selector's day, or on the last day with real data when it is a forecast, as with the other layers. |
| URL | `capa=temperatura` and the shared `dia`; `temp=max|min` for the value; the average, the default, is left out. |
| i18n and themes | ES / CA / EN; light and dark. |

### Scope — Out

| Excluded | Reason / deferred to |
|---|---|
| Soil temperature | Two different layers across today (see above) |
| Temperature inversions, or a rate fitted per day | Not modelled; one fixed rate, if any |
| Correction by slope orientation, forest or wind | Not in the data |
| A window of days (a mean, the coldest night of the last days) and a map of the temperature drop | T4; possible later improvements |
| Hourly or current temperature | The cells hold daily figures |
| New ingest, deeper history, previous years, anomaly against a normal year | See «Weather history of previous years» in `memory/pending.md` |
| Wind, Top 10, zones of interest, changes to the scoring model | Their own cut or epic |

### User flows

**Flow 1 — How warm was it?** In Meteo the user picks Temp.: the species field goes, the day selector stays, and the map shows the chosen day's average with its legend. They switch between maximum, average and minimum.

**Flow 2 — How is it changing?** The user drags the day and the map follows. From today on it says it is a forecast.

**Flow 3 — How warm here?** The user taps the map: the card shows the temperature at that point on that day. With the card open they change the day and the figures follow. «Observar» opens the zone on that day.

### Where each control sits and its states

«Phone» is upright; from 640 to 1023 px, short landscape apart, the layout is the phone's in a 450 px column. Short landscape: at most 500 px high and at least 640 wide.

| Control or state | Desktop (≥ 1024 px) | Phone | Short landscape |
|---|---|---|---|
| Max · Average · Min, 44 px | Meteo panel (450 px), under the layers | Same, in the bottom sheet | Same, in the right panel (360 px) |
| Title with day, unit and ⓘ | Above the day selector | Same | Same |
| «Previsión» / «incluye previsión» | Beside the day | Same | Same |
| Day selector, its loading and failure | Under the title (about 176 px) | Same | Same |
| Legend and «no data» key | Under the day selector | Same | Same |
| Map loading, error, no data | As rain: panel and the map's notices | Same | Same |
| Card: figure, estimated, no data, loading | Card at the bottom left | Point's sheet | Card in the left column |
| Note that Hábitat hides the layer | Under the layers | Same | Same |

- **Stack:** no new sheet or card; what folds and what closes does not change.
- **Heights:** with its one row of buttons the panel has rain's structure. It does not change between values or states, except error notices and the «no data» key, as in rain. The card's headline block keeps 40 px + 34 px. Temperature's heights are not measured; rain already scrolls at some sizes.
- **What needs back end:** the new endpoint and `/layer/weeks` extended with `layer=temperature`. No migration and no new data.

### Temperature options

Side-by-side drawings were shown to Marcos on 2026-11-28 (a throwaway page built from the local database, not in the repo). The table is what was offered; «proposed» was Claude's proposal. The answers are in «Open questions».

| # | Question | Options (**proposed** in bold) |
|---|---|---|
| T1 | Which value | A average only · B minimum only · C maximum only · **D selector Max · Average · Min, average by default** |
| T2 | Altitude | A none, one figure per cell, smoothed · **B corrected in the browser with the relief, 0.65 °C per 100 m: each cell is reduced to sea level, smoothed, and shifted to the pixel's elevation** · C elevation bands computed in the back end, as in Condiciones |
| T3 | Scale | Range: **R1 one for the three values, −10 to 40+** · R2 one per value. Shape: **S1 continuous, marks every 10 °C** · S2 bands of 5 °C · S3 bands of 2.5 °C. Palette: A the placeholder · **B violet → blue → green → yellow → red → garnet** · C blue → cream → red · D dark blue → yellow · E no green, with a jump at 0 °C |
| T4 | Window | **A the chosen day only** · B mean of 1 · 7 · 20 days · C the window's extremes |
| T5a | Card headline | T1 the chosen value only · **T2 the chosen value large, the other two under it** · T3 the three at once. Proposed with any: whole degrees with «≈» |
| T5b | Where the card's figure comes from | **F1 the map's own computation** (matches the colour) · F2 the point's computation (matches the observed zone) |
| T6 | Day selector drawing | A line of the weekly mean · **B weekly band from mean minimum to mean maximum with the mean line, the same for any value** · C three lines, the chosen one highlighted · D none |
| T7 | Missing days | **G1 rain's rules** (forecast freshness; estimate from at least 3 neighbours, reduced to sea level first if T2 is B or C) · G2 no estimate, hatched |

**Notes on the options.**
- T2, what the correction does: a cell stores one temperature, asked from Open-Meteo for the cell's mean elevation (`cell_provider.py` sends it as `elevation`), so the points of a cell have no figure of their own. B shifts it only by the difference between the pixel and that elevation, `T = T_cell − 0.65 × (h_pixel − h_cell) / 100`: at the mean elevation nothing changes, and altitude is not counted twice. Neighbouring cells are reduced to sea level before they are blended, for the same reason.
- T2: the observed zone corrects at the elevation of Open-Meteo's elevation service, and the card shows that one when it answers; the map would use the raster. Every 100 m of difference is 0.65 °C (T5b). A fixed rate does not reproduce inversions: with cold air in a valley it can err even in the direction, above all for the minimum. Not compared with weather stations.
- T3: of the palettes, B told places apart best in the drawings and its green may read as «favourable», as in Condiciones; C was pale on 15 November; D was nearly grey on the dark background. Colour blindness was not tested on any.
- T6: A, B and C are means over all cells at their mean elevation, computed when asked. B as drawn was a mean of minima and maxima, which hides a one-day peak; B2, chosen, was offered afterwards: the band's edges are the coldest and the warmest day of the week, each day still the mean over the cells, so it shows general peaks, not a local frost.

### Data behind the temperature scale

**Size of the altitude correction** (2026-11-28, local cells and the app's raster, 20,567 sample points inside Catalonia against the nearest cell, without smoothing): median 0.6 °C; ≥ 1 °C in 31 % of the points, ≥ 2 °C in 12 %, ≥ 3 °C in 5 %, ≥ 5 °C in 0.6 %; maximum 6.9 °C. The highest sampled pixel is 2,912 m and the highest cell's mean 2,274 m.

**Range on the local database** (archive days, 2026-01-11 to 2026-11-19, 426 cells, uncorrected): minimum −13.6 to 30.0 °C (7.0 % below 0), average −10.5 to 33.8 °C, maximum −7.4 to 42.7 °C (6.4 % at 35 °C or more). The placeholder's −5 to 35 does not hold them.

**Production** (read-only query below, run by Marcos on 2026-11-28): archive days 2026-01-29 to 2026-11-20, 124,509 cell-days, cells **uncorrected** (summits and valley floors can fall outside these extremes). December and most of January are missing. °C:

| Value | Scope | Lowest | p1 | p50 | p99 | Highest | Below 0 | ≥ 35 |
|---|---|---|---|---|---|---|---|---|
| Minimum | all | −12.6 | −5.8 | 11.6 | 24.5 | 29.0 | 5.6 % | 0 % |
| Minimum | Jan 29 – Feb | −12.6 | −8.5 | 4.3 | 12.1 | 15.6 | 20.1 % | 0 % |
| Minimum | Sep 1 – Nov 20 | −6.6 | −2.0 | 12.0 | 22.5 | 25.7 | 2.5 % | 0 % |
| Average | all | −10.6 | −1.3 | 16.6 | 30.2 | 33.9 | 1.6 % | 0 % |
| Maximum | all | −8.3 | 2.3 | 22.3 | 38.6 | 42.7 | 0.4 % | 6.5 % |
| Maximum | Jun – Aug | 6.5 | 15.9 | 31.5 | 40.0 | 42.7 | 0 % | 18.0 % |

**Reading:** −10 to 40+ (R1) holds at least 99 % of the cell values of the three; only a few lie beyond (minimum down to −12.6, average to −10.6, and about 1 % of the summer maxima at 40 or more). The colour stays beyond both ends. With T2 B, summits will pass −10 more often than cells do (not measured).

```sql
with d as (
  select h.date, v.metric, v.t
  from climate_cell_history h
  cross join lateral (values ('1 max', h.temp_max_c), ('2 avg', h.temp_avg_c), ('3 min', h.temp_min_c)) v(metric, t)
  where h.source = 'archive' and v.t is not null
), s as (
  select metric, t, date, 'all' as scope from d
  union all
  select metric, t, date,
    case when extract(month from date) in (12,1,2) then 'a Dec-Feb'
         when extract(month from date) in (3,4,5)  then 'b Mar-May'
         when extract(month from date) in (6,7,8)  then 'c Jun-Aug'
         else 'd Sep-Nov' end
  from d
)
select metric, scope, count(*) as n, min(date) as first_day, max(date) as last_day,
  min(t) as t_min,
  (percentile_cont(array[0.01,0.03,0.10,0.25,0.50,0.75,0.90,0.97,0.99])
     within group (order by t::float8))::numeric[]::numeric(4,1)[] as p1_3_10_25_50_75_90_97_99,
  max(t) as t_max,
  round(100.0 * count(*) filter (where t < 0)   / count(*), 1) as pct_below_0,
  round(100.0 * count(*) filter (where t >= 30) / count(*), 1) as pct_30_up,
  round(100.0 * count(*) filter (where t >= 35) / count(*), 1) as pct_35_up
from s
group by metric, scope
order by metric, scope;
```

## Cut 3 — Wind

Specified on 2026-11-28, with W1–W7 and N1–N6 answered (see «Open questions»; the options offered are in «Wind options»). The two scales' cuts were approved with the plan on 2026-11-29: mean 5 · 10 · 20 · 30 · 40+ and gust 30 · 50 · 70 · 90 · 110+ km/h.

### What is already there

- One wind figure per cell and day, `climate_cell_history.wind_kmh`: Open-Meteo's `windspeed_10m_max`, the highest of the day's hourly instantaneous 10 m values. It is neither the day's mean nor a gust. No direction and no gusts are stored. It is not corrected by altitude.
- The scoring model reads it (soil drying and a dry-day brake). **It does not change.**
- The observed zone's chart and its timeline call it «Viento medio»: wrong labels (W7).
- The connector stores a missing value of it as 0.
- A development-only panel with a placeholder scale (0 to 60 km/h, `--meteo-wind-*`).
- Checked on 2026-11-28 (two small requests for central Barcelona): the archive and the forecast API both serve `wind_speed_10m_mean`, `wind_gusts_10m_max` and `wind_direction_10m_dominant`. Open-Meteo's documentation pages read that day do not say how the dominant direction is computed.

### Scope — In

| Feature | Notes |
|---|---|
| Capture | Every cell row also stores the day's **mean** wind, **maximum gust** and **dominant direction**, from the nightly cell refresh and the first load of a new cell. Migration 024 (three nullable columns). A value the provider does not send is stored as null, never as 0. The maximum stays stored for the scoring. The zones' ingest does not change. |
| Wind endpoint | `GET /layer/wind`: mean, gust and direction of every stored cell on the chosen day. Login required. Reading it makes no Open-Meteo calls. Same date limits, forecast rules and answer fields as the other layers. |
| Map layer | In the draw order of Meteo, smoothed between cells, clipped to Catalonia's boundary, no altitude correction. It paints the value chosen with Average (default) · Gust. |
| Arrows | A **dense grid of arrows fixed on the screen** (N3 B) over the colour, inside Catalonia, where there is a direction. An arrow points where the wind goes; the texts say where it comes from. Light with a dark edge, and dark with a light edge on the relief base map (2026-11-29). |
| Panel and legend | The selector Average · Gust, the shared day selector with its weekly band, one fixed scale per value (colours of palette B, calm almost transparent), the unit and a help ⓘ. |
| Point card | Same card. Large, «≈ N km/h» of the value the map paints; beside it the other value and the direction in words («del NO», eight points). Whole numbers, the card's own text colour, read from the map's computation. |
| Days without the new figures | Days before the capture started show as without data, on the map, in the card and in the band, with a text that says from which day the figures exist. The stored maximum is never shown in their place. |
| Forecast flag and missing data | As in the other layers: forecast from today on; past days still as forecast are tagged; a gap is estimated from at least 3 neighbouring cells (direction as a mean of vectors) and the card says so; with fewer, no data. |
| «Observar» with Wind on | The zone opens on the selector's day, or on the last day with real data when it is a forecast. |
| Chart labels | The observed zone's «Viento medio» texts say what they show, the day's maximum (ES / CA / EN, text only). |
| URL | `capa=viento` and the shared `dia`; `viento=racha` for the gust; the average, the default, is left out. |
| i18n and themes | ES / CA / EN; light and dark. |

### Scope — Out

| Excluded | Reason / deferred to |
|---|---|
| Backfill of mean, gust and direction for past days | Its own task («Wind history» in `memory/pending.md`) |
| The daily maximum in the wind layer | N1: three close figures are hard to tell apart. It stays stored and in the observed zone's chart |
| Showing the new figures in the observed zone, the forecast cards or the calendar | Only the labels are fixed |
| Using them in the scoring, or any change to it | The model keeps the daily maximum |
| Correction by altitude, ridge, valley or orientation | Not in the data |
| A window of days, a count of windy days, hourly or current wind, animated arrows or particles | W3 A; possible later improvements |
| New figures for the zones' tables (`climate_history`, `zone_forecast`) | The layer reads cells only |
| Top 10, zones of interest, previous years, the open points of rain and temperature | Their own cut or epic |

### User flows

**Flow 1 — How windy was it?** In Meteo the user picks Viento: the species field goes, the day selector stays, and the map shows the chosen day's average with arrows and its legend. They switch to the gust.

**Flow 2 — How is it changing?** The user drags the day and colours and arrows follow. From today on it says it is a forecast. On a day before the capture it says there is no data and from when there is.

**Flow 3 — How windy here, and from where?** The user taps the map: the card shows the value painted, the other one and where the wind comes from. With the card open they change the day or the value. «Observar» opens the zone on that day.

### Where each control sits and its states

«Phone» is upright; from 640 to 1023 px, short landscape apart, the layout is the phone's in a 450 px column. Short landscape: at most 500 px high and at least 640 wide.

| Control or state | Desktop (≥ 1024 px) | Phone | Short landscape |
|---|---|---|---|
| Average · Gust, 44 px | Meteo panel (450 px), under the layers | Same, in the bottom sheet | Same, in the right panel (360 px) |
| Title with day, unit and ⓘ; «previsión» beside the day | Above the day selector | Same | Same |
| Day selector with the weekly band, its loading and failure | Under the title | Same | Same |
| Legend of the chosen value and «no data» key | Under the day selector | Same | Same |
| Arrows | On the map, over the colour, under the markers | Same, same spacing in px | Same |
| Map loading, error, day without data | As rain: panel and the map's notices | Same | Same |
| Card: figure, estimated, no data, before capture, loading, outside | Card at the bottom left | Point's sheet | Card in the left column |
| Note that Hábitat hides the layer (colour and arrows) | Under the layers | Same | Same |

- **Stack:** no new sheet or card; what folds and what closes does not change.
- **Heights:** the panel has temperature's structure (one row of buttons). It does not change between values or states, except error notices and the «no data» key. The card's headline keeps 40 px + 34 px. Wind's heights are not measured; temperature scrolls 16 px at 360 × 740.
- **What needs back end:** migration 024, the capture, `/layer/wind` and `layer=wind` in `/layer/weeks`.

### Wind options

Side-by-side drawings on 2026-11-28 (throwaway pages built from the local database, not in the repo; the cards' figures and every arrow were invented). **Bold**: chosen.

| # | Question | Options offered |
|---|---|---|
| W1 | What the figures are | The stored daily maximum (no new data) · daily mean · maximum gust · maximum and direction. **Chosen (Marcos's proposal): mean, maximum gust and direction**, captured from now on, history later |
| W2 / N6 | Colours and cuts | The placeholder 0–60 · **cold, calm almost transparent, teal → violet** · warm · Beaufort-like bands · highlight from 20 km/h. Cuts for mean and gust: **from a sample** · wait for production data · by eye |
| W3 | Window | **The chosen day only** · mean of the daily maxima over 1 · 7 · 14 days · the window's highest · days ≥ 20 km/h out of 7 |
| N1 | What the map paints | The stored maximum, new figures only in the card · **Average · Gust** · Average · Gust · Max · gust only |
| W4 / N2 | Card | Stacked figures, large direction · **the map's value large, the other and the direction beside it** · three equal columns · a direction disc with the mean large |
| N3 | Direction on the map | Card only · **dense grid fixed on the screen** · sparse grid · one arrow per cell when zoomed in (proposed) · only on the tapped point |
| N4 | Delivery | Capture first, then the layer · **all together, one branch** |
| W5 / N5 | Day selector | Line of the maximum's mean · band from calmest to windiest day · others · none; once N1 was answered: the maximum · **mean line with a band up to the gust** · no band until the backfill |
| W6 | Missing data | Rain's rules with the connector writing no 0 · **rain's rules, a stored 0 of the maximum read as missing** · 0 is calm. With N1 the layer no longer reads the maximum: what stays is rain's rules and that **the new figures are stored as null when missing** |
| W7 | «Viento medio» labels | **Fix them in this cut** · another branch · leave them |

**Notes on the options.** The dense grid (N3 B) is interpolated between cells: zoomed in, several arrows come from one cell's figure, and in mountains the wind at a place can differ much from it. It also covers part of the base map and its names. Palette B's blues and violets are close to rain's. Colour blindness was not tested.

### Data behind the wind scales

**Daily maximum, production** (read-only query below, run by Marcos on 2026-11-28; archive days 2026-01-29 to 2026-11-20, 124,509 cell-days, no null and no 0). It is not painted by the layer; it served to judge the sample.

| Scope | p50 | p90 | p97 | p99 | Highest | ≥ 20 | ≥ 30 | ≥ 40 | ≥ 50 km/h |
|---|---|---|---|---|---|---|---|---|---|
| All | 15 | 24 | 32 | 40 | 75 | 22.4 % | 4.5 % | 1.1 % | 0.2 % |
| Jan 29 – Feb | 16 | 34 | 43 | 49 | 75 | 39.7 % | 17.1 % | 5.1 % | 0.9 % |
| Mar–May | 15 | 26 | 35 | 42 | 63 | 23.7 % | 6.1 % | 1.5 % | 0.3 % |
| Jun–Aug | 16 | 23 | 27 | 30 | 46 | 24.0 % | 1.4 % | 0.1 % | 0.0 % |
| Sep 1 – Nov 20 | 12 | 21 | 27 | 32 | 50 | 12.7 % | 1.8 % | 0.2 % | 0.0 % |

**Mean and gust, sample** (2026-11-28, Claude, authorised by Marcos): Open-Meteo's archive, 20 cells picked evenly by their elevation rank (−17 to 2,274 m), 2025-11-20 to 2026-11-19, 7,300 cell-days, no null. 20 cells of about 426, archive only: the forecast was not compared.

| Value | p50 | p90 | p97 | p99 | Highest | Share at or above |
|---|---|---|---|---|---|---|
| Mean | 7.0 | 13.5 | 20.6 | 26.8 | 48.6 | 5: 80.4 % · 10: 21.2 % · 20: 3.5 % · 30: 0.6 % · 40: 0.1 % |
| Gust | 36.0 | 55.4 | 75.6 | 93.6 | 154.8 | 20: 95.2 % · 30: 72.4 % · 50: 15.4 % · 70: 4.1 % · 90: 1.3 % |

Against the day's maximum, per day (10th / 50th / 90th percentile): mean 0.40 / 0.52 / 0.68, gust 2.05 / 2.51 / 3.39. Windiest season of the sample: December–May (gust p99 102–104; June–August 71).

```sql
with d as (
  select date, wind_kmh as w from climate_cell_history where source = 'archive'
), s as (
  select 'all' as scope, date, w from d
  union all
  select case when extract(month from date) in (12,1,2) then 'a Dec-Feb'
              when extract(month from date) in (3,4,5)  then 'b Mar-May'
              when extract(month from date) in (6,7,8)  then 'c Jun-Aug'
              else 'd Sep-Nov' end, date, w from d
)
select scope, count(*) as n, min(date) as first_day, max(date) as last_day,
  count(*) filter (where w is null) as nulls,
  count(*) filter (where w = 0) as zeros,
  min(w) as w_min,
  (percentile_cont(array[0.01,0.10,0.25,0.50,0.75,0.90,0.97,0.99])
     within group (order by w::float8))::numeric[]::numeric(4,1)[] as p1_10_25_50_75_90_97_99,
  max(w) as w_max,
  round(100.0 * count(*) filter (where w >= 20) / count(*), 1) as pct_20_up,
  round(100.0 * count(*) filter (where w >= 30) / count(*), 1) as pct_30_up,
  round(100.0 * count(*) filter (where w >= 40) / count(*), 1) as pct_40_up,
  round(100.0 * count(*) filter (where w >= 50) / count(*), 1) as pct_50_up
from s group by scope order by scope;
```

---

## Open questions

All the rain ones must be answered before the first feature branch. Those of cuts 2 and 3 are written and answered before the first branch of each cut. The temperature ones are T1–T7, with their options in «Temperature options», and the wind ones W1–W7 and N1–N6, in «Wind options»; the answers are in the table below.

| # | Question | Owner | Answer |
|---|---|---|---|
| 1 | One PRD and one epic, or one per layer? | Marcos | ✅ One PRD and one epic for rain, temperature and wind; rain first (2026-11-26). |
| 2 | What does the point card show with Lluvia on? | Marcos | ✅ The same card, with the accumulated mm of the active window as headline (2026-11-26). |
| 3 | Rain and conditions at once in the card? | Marcos | ✅ No, only the active layer's figure (2026-11-26). |
| 4 | Days missing in the window? | Marcos | ✅ No partial sum as total (2026-11-26). A cell with missing days and neighbours with data is estimated from them (2026-11-27, replaces «say so» for that case). |
| 5 | «Observar» with Lluvia on? | Marcos | ✅ Opens on the slider's day, as with Condiciones (2026-11-26). |
| 6 | When does each layer reach `main`? | Marcos | ✅ Layer by layer, in the same epic (2026-11-26). |
| T1 | Temperature: which value | Marcos | ✅ D: one map, with a selector Max · Average · Min that repaints it; average by default (2026-11-28) |
| T2 | Temperature: altitude correction | Marcos | ✅ B: corrected in the browser with the relief, 0.65 °C per 100 m (2026-11-28) |
| T3 | Temperature: scale | Marcos | ✅ R1, S1, palette B: one scale for the three values, −10 to 40+, continuous, violet → blue → green → yellow → red → garnet (2026-11-28) |
| T4 | Temperature: window | Marcos | ✅ A: the chosen day only. A mean adds little; cold peaks and drops are found by moving the day (2026-11-28) |
| T5 | Temperature: point card | Marcos | ✅ Layout A: minimum and maximum on two lines, labelled, at the left, and beside them the average, large and unlabelled, as tall as both. The three in the card's own text colour: figures coloured by the scale were drawn, with and without a dot, to be ruled out. The figure is read from the map's computation (F1) (2026-11-28) |
| T6 | Temperature: day selector drawing | Marcos | ✅ B2: a weekly band from the minimum of the week's coldest day to the maximum of its warmest, with the mean line, so peak days show (2026-11-28) |
| T7 | Temperature: missing days | Marcos | ✅ G1: rain's rules (2026-11-28) |
| W1 | Wind: what the figures are | Marcos | ✅ Daily mean, maximum gust and dominant direction of every cell, stored from the deploy on; the history of past days is a pending task (2026-11-28) |
| W2 | Wind: colours | Marcos | ✅ Cold palette, calm almost transparent, teal → violet (2026-11-28) |
| W3 | Wind: window | Marcos | ✅ The chosen day only (2026-11-28) |
| W4 / N2 | Wind: point card | Marcos | ✅ The value the map paints, large; the other and the direction beside it (2026-11-28) |
| W5 / N5 | Wind: day selector drawing | Marcos | ✅ Weekly line of the mean with a band up to the gust, means over the cells; it fills as days are captured (2026-11-28) |
| W6 | Wind: missing days | Marcos | ✅ Rain's rules; a missing figure is never a 0 (2026-11-28) |
| W7 | Wind: the «Viento medio» labels | Marcos | ✅ Fixed in this cut (2026-11-28) |
| N1 | Wind: what the map paints | Marcos | ✅ Selector Average · Gust (2026-11-28) |
| N3 | Wind: direction on the map | Marcos | ✅ B: dense grid of arrows fixed on the screen (2026-11-28) |
| N4 | Wind: order of delivery | Marcos | ✅ Everything together, in this branch (2026-11-28) |
| N6 | Wind: cuts of the two scales | Marcos | ✅ From the sample: mean 5 · 10 · 20 · 30 · 40+, gust 30 · 50 · 70 · 90 · 110+ km/h, same five colours; approved with the plan (2026-11-29) |
| R1 | **Look on the map:** squares per cell, smoothed or other variants. It also settles whether the card shows the cell's value or the interpolated one that matches the colour. | Marcos | ✅ Smoothed with a continuous gradient, and the interpolated figure («≈ N mm») in the card: rain has no steps at cell borders, and it matches the conditions map (2026-11-27). |
| R2 | **Colour scales of the three presets.** | Marcos | ✅ Marks evenly spaced on the legend. 24 h: 1 · 5 · 10 · 20 · 40 · 60+; 7 d: 1 · 10 · 20 · 40 · 60 · 100+; 21 d: 1 · 20 · 40 · 60 · 120 · 180+. Colours, changed in QA the same day: transparent → light blue (60 %) → blue → violet → garnet → dark garnet (the first version started in white) (2026-11-27). |

### Data behind R2

Read-only query on production, run by Marcos on 2026-11-27: accumulated rain per cell and end day, complete windows, `archive` days only, windows ending up to 2026-11-18. The history starts between late January and mid-February 2026 (by window length), so December and most of January are missing and there is one unfinished autumn: these are initial scales, not a normal year. No window had a day without temperatures.

| Window | Scope | Windows | Under 1 mm | p50 / p90 / p97 (windows ≥ 1 mm) | Max | Reaching the 5th mark |
|---|---|---|---|---|---|---|
| 1 d | all | 123,663 | 73.1 % | 4.2 / 17.7 / 29.8 mm | 140.7 | ≥ 40 mm: 0.4 % |
| 1 d | Sep–Nov | 33,331 | 70.4 % | 6.2 / 24.5 / 36.8 mm | 140.7 | ≥ 40 mm: 0.7 % |
| 7 d | all | 120,609 | 27.3 % | 12.3 / 48.2 / 79.2 mm | 202.8 | ≥ 60 mm: 4.5 % |
| 7 d | Sep–Nov | 32,815 | 25.0 % | 21.4 / 64.5 / 92.4 mm | 202.8 | ≥ 60 mm: 8.7 % |
| 21 d | all | 114,138 | 3.9 % | 32.1 / 99.4 / 141.9 mm | 281.8 | ≥ 120 mm: 5.4 % |
| 21 d | Sep–Nov | 32,266 | 0.6 % | 52.6 / 120.0 / 161.1 mm | 281.8 | ≥ 120 mm: 9.9 % |

Sixth mark: 60 mm in one day was reached by 0.1 % of the windows (0.2 % in Sep–Nov). The shares for 100 mm in 7 days and 180 mm in 21 days were not measured.

---

## Deployment readiness (cut 1)

- **Sources and attribution:** no new source; Open-Meteo is already credited in the credits modal. Its free plan is for non-commercial use.
- **Migrations, environment variables, buckets, services:** none for the rain layer (the day selector may add one, below).
- **Quota:** no new calls and no bulk load.
- **Day selector:** migration 023 (one small table, RLS enabled). Alembic runs at start-up on Render, so how Marcos applies it is settled before the merge (plan, «Day selector»). The series is empty after the first deploy until it is filled: 79 s on the Mac for all days (peak 191 MB) and 1062 s on Render at the v7.6.0 deploy (see the result below; its memory there was not reported); a full read of the history took the local process to 294 MB. A species that is not excellent is computed on request (about 1.5 s on the Mac, not measured on Render). **Migration 023 is applied by Render at start-up** (Marcos, 2026-11-27); merge by day, after that night's cell refresh has finished, so the series is computed as soon as the API starts. `/layer/weeks` is not reused by the browser without asking again. History depth in production, checked on 2026-11-27 (query run by Marcos, result in the plan): all 423 cells cover the bar and its warm-up with no gap.
- **Order:** back end (Render) before or with the front end (Vercel); the layer is only visible once the front end sets `ready`.
- **Data:** checked on 2026-11-26 (query run by Marcos): 423 cells on every date from 2026-11-05 to 2026-12-03 (item 8 of the 429 block of `memory/pending.md`). It depends on the daily `cell_refresh`: with the Open-Meteo quota spent it may stop, leaving missing or stale days. The query does not show that every cell was downloaded that night.
- **Rollback:** revert the merge commit.
- **To check after deploy:** the layer on the three base maps, light and dark, ES / CA / EN, phone and desktop; the endpoint's sum of one cell against its stored rows, and the card's figure at that cell's centre against that sum; the dark garnet and the dark blue over the three base maps; a window that includes forecast days.

**Result of the deploy (v7.6.0, 2026-11-28 Spanish time):** migration 023 applied by Render at start-up over revision 022; `/health` ok with rasters ok; the first fill of the series took **1062 s on Render for 194 days** (79 s on the Mac), so after a first deploy the day selector's conditions figures take about 18 minutes to be complete (the job stores them day by day, newest first). 37 series, 7,178 rows, RLS on. The night's tasks, the production web, a real phone and one rain figure were checked afterwards (plan, «Deploy of v7.6.0»). Still not measured on Render: peak memory, response times of old dates and of a species computed when asked.

---

## Deployment readiness (cut 2)

Written on 2026-11-28 with the answers to T1–T7; reviewed the same day against what was built: it holds as written.

- **Sources and attribution:** no new source. Open-Meteo is already credited; its free plan is for non-commercial use. The relief is the Copernicus DEM raster the app already serves and credits in the credits modal.
- **Migrations, environment variables, buckets, services:** none.
- **Quota:** no new Open-Meteo calls and no bulk load: the layer and its weekly figures read stored days only.
- **Load on Render (512 MB):** one new layer request, cached like the others. The weekly temperatures are computed when asked; time and memory are not measured, locally or on Render.
- **Data:** the same daily rows per cell as rain. It depends on the daily cell refresh in the same way. Local rows (downloaded 2026-11-27) had no missing air temperature; production is not checked until the scale query is run, and that query does not count missing values.
- **Order:** back end (Render) before or with the front end (Vercel); the layer is only visible once the front end sets `ready`.
- **Rollback:** revert the merge commit.
- **To check after deploy:** the endpoint's figure of one cell against its stored row (at the cell's mean elevation); the card against the map's colour, on a summit and in a valley; the layer on the three base maps, light and dark, ES / CA / EN, desktop, phone upright and short landscape; a forecast day; the response time of the first request.

A cut 3 that needs anything else updates these sections before its first branch.

---

## Deployment readiness (cut 3)

Written on 2026-11-28 with the answers; to be reviewed against what is built.

- **Sources and attribution:** no new source: three more variables of Open-Meteo, already credited. Its free plan is for non-commercial use.
- **Migration:** 024, three nullable columns in `climate_cell_history`, no data rewritten. Applied by Render at start-up, as 023 (to confirm by Marcos before the merge). Then Marcos checks the columns with a `SELECT` the plan gives.
- **Environment variables, buckets, services:** none.
- **Quota:** no bulk load. The forecast request of a cell goes from 8 to 11 variables; Open-Meteo weighs requests over 10 variables (about +10 % on that request; how it combines with the weight by days is not spelled out). The archive request goes from 7 to 10. The refresh's estimate per cell (3 calls, rounded up) still covers it: about 1,270 for 423 cells against a budget of 1,500. A cell's first load grows alike.
- **When the figures appear:** with the first cell refresh after the deploy (00:40 UTC, or the start-up one if it is due), which rewrites the last 10 days and the forecast (read from the code, not seen). A merge by day would show an empty layer until that night: when to merge is in the plan (P-W6). The quota problem of the 429 block of `memory/pending.md` can leave cells without them.
- **Load on Render (512 MB):** the new columns are not added to the other layers' reads. Time and memory of the wind layer and its weeks are not measured.
- **Order:** back end (Render) before or with the front end (Vercel).
- **Rollback:** revert the merge commit; the columns can stay.
- **To check after deploy:** `/health`; the refresh's log line; the share of cells with the new figures per day (read-only query in the plan); one cell's figures in the endpoint against its row; arrow and card at a point against that cell; the layer on the three base maps, light and dark, ES / CA / EN, desktop, phone upright and short landscape, a real phone with arrows while moving the map; a forecast day and a day before the capture; Condiciones still painting; the first request's time.

---

## Definition of Done

**Cut 1 — Rain**

- [ ] The endpoint returns the accumulated rain per cell for the three presets, with tests for the window's limits, the forecast days, missing days and estimated cells.
- [ ] Lluvia is `ready`: map, panel and legend with the final cuts, and `capa` / `dia` / `acum` in the URL.
- [ ] The point card shows the mm, follows slider and preset, and flags forecast, estimated and missing data.
- [ ] «Observar» opens the zone on the right day.
- [x] R1 and R2 answered and written in `memory/decisions.md`.
- [x] S1–S6 answered and written in `memory/decisions.md`.
- [ ] Day selector: one bar for Lluvia and Condiciones over about six months, with the weekly figures from stored data; `dia` limited to the same range.
- [ ] ES / CA / EN, light and dark; text contrast ≥ 4.5:1 in both themes; the slider checked with a finger on a phone.

**Cut 2 — Temperature**

- [x] T1–T7 answered and written in `memory/decisions.md`; scale range checked against the production query.
- [x] The plan approved before any code (2026-11-28).
- [x] The endpoint returns the temperature of every stored cell, with tests for the date limits, forecast days, missing days and estimated cells; the weekly band too.
- [x] Temp. is `ready`: map, panel and legend with the final scale, and `capa` / `dia` / `temp` in the URL.
- [x] At a cell's mean elevation the figure is the stored one when its neighbours do not weigh, and the same elevation rate as the point's series is used.
- [x] The point card shows the three temperatures, follows the day, and flags forecast, estimated and missing data (estimated and missing seen with the answer altered in the browser).
- [x] The day selector draws the weekly band (B2) with the mean line, from stored data only.
- [x] «Observar» opens the zone on the right day.
- [ ] ES / CA / EN, light and dark; text contrast ≥ 4.5:1 in both themes; every new control in its place on desktop, phone and short landscape, checked with a finger on a real phone. **State:** new texts measured ≥ 5.1:1 dark and ≥ 6.4:1 light on desktop; the shared «Hoy» gave 4.1:1 in dark; a real phone is not confirmed (plan, «As built — stage 2»).

**Cut 3 — Wind**

- [x] W1–W7 and N1–N5 answered and written in `memory/decisions.md`.
- [x] The cuts of the two scales (N6) and the plan approved before any code (2026-11-29).
- [x] A cell row stores mean, gust and direction, null when not sent (unit tests; seen stored in the local database, 92 cells); the maximum and the scoring are unchanged (existing tests pass unchanged); the other layers' reads do not select the new columns.
- [x] The endpoint returns the three figures of every stored cell, with tests for date limits, forecast days, days before the capture, missing and estimated cells and directions either side of north; the weekly band too (unit tests; the queries run on the local database, `data_from` and the weeks only with less than half the cells, so empty).
- [x] Wind is `ready`: colour, arrows, panel and legend, and `capa` / `dia` / `viento` in the URL (2026-11-29; seen in a development build, in production mode only the layer list resolving `capa=viento`).
- [x] The card shows the painted value, the other and the direction, follows day and selector, and flags forecast, estimated and missing data (seen in the browser with local data; «variable» and an estimate without direction not seen).
- [x] The day selector draws the weekly band from stored data only (back end by unit tests; the drawing seen only with invented figures).
- [x] «Observar» opens the zone on the right day (seen from a forecast day).
- [x] The observed zone no longer calls the daily maximum «medio», in ES / CA / EN (chart tab and timeline seen in ES; CA and EN texts changed, not looked at on screen).
- [ ] ES / CA / EN, light and dark; text contrast ≥ 4.5:1 in both themes; every new control and state in its place on desktop, phone and short landscape; arrows readable on the three base maps and checked with a finger on a real phone.
- [ ] After the deploy, the new figures seen stored in production.

**Epic:** the three cuts delivered, or the ones left consciously moved elsewhere; deployment readiness checked; retrospective held (one, at the close, covering the rain delivery too).

**Retrospective (2026-11-29):** held with Marcos; five changes to `system/workflows.spec.md` («retro v7.8»).

**Close review (2026-11-29):** the three cuts are built; wind's deploy is pending. Unticked boxes are checks not recorded or only possible after the deploy; the open ones are carried in `memory/pending.md`, item 5. Cut 1's boxes were never ticked here: rain was delivered in v7.6.0 (plan, «Release checks» and «Deploy of v7.6.0»). Moved elsewhere on purpose: the wind history and the weather of previous years (backlog), Top 10 («Zonas» tab).
