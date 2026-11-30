# Plan — One date for the whole observed zone (`epic/observatory-zone-time`)

> Technical plan of [`observatory-zone-time-prd.md`](observatory-zone-time-prd.md) (approved 2026-11-29). Written 2026-11-29 from the code.
> **Status: ✅ approved by Marcos on 2026-11-29**, with A1–A6 as proposed and one point made explicit in T5: the saved corner opens in view, never straight into the form.

---

## Branch, order and state

One branch, `feat/observatory-zone-time` (PRD, «One branch»): commits per task, code then docs. **Changed 2026-11-30 (Marcos):** no squash into an epic branch cut from `main`. After the release commits, the branch is renamed to `epic/observatory-zone-time` and gets the PR into `main`, with *Create a merge commit* (steps in «Release»).

**Order (A6):** T1 → T5 → T2 → T3 → T4. T5 takes the corner card out of the right column before T2 rebuilds that column.

| Stage | State |
|---|---|
| 0 · PRD and plan | ✅ 2026-11-29 |
| T1 · Back end (TDD) | ✅ 2026-11-29 |
| T5 · Corner card, modal and form | ✅ closed 2026-11-30 (Marcos tested the open points; «As built — R») |
| T2 · Date state, slider, filters column, sheet and panel | ✅ closed 2026-11-30 (Marcos tested the open points; «As built — R») |
| T3 · Weather card | ✅ closed by Marcos 2026-11-30 (`6368ef5`; the chart's changes asked along the way in `176df11`) |
| T4 · Calendar by months | ✅ left as it is by Marcos 2026-11-30 (general approval); the ⬜ point of its QA stands |
| R · Release (version, QA, retrospective, docs, into `main`) | 🟡 2026-11-30: version 7.9.0, docs, Definition of Done recorded and retrospective held, release commits made; pending: push, rename, PR, tag and the checks after the deploy |

Each stage leaves the app usable: `npm run build` and the back-end tests pass before its commit.

---

## Found while reading the code

| Finding | Effect on the plan |
|---|---|
| `window_fields` (`layer_probability.py`) already builds `date`, `last_data_date`, `max_date`, `forecast_from`, `basis`, `clamped` for the layers; `prepare_climate` already takes `forecast_until` and `fresh_since` | T1 reuses both: same contract and same rule as the map |
| `build_snapshot` and `species_for_point` take the last prepared day as «last data» | With the forecast appended they must take the last **observed** day |
| `/point/forecast` and `/point/calendar` read every stored forecast row, with no freshness or continuity check | T1 moves both to `forecast_chain` (PRD, question 2) |
| `resolveWindow` pushes the window's end forward until `dias` fits before it | T2: the end wins and the window is drawn shorter |
| `handleObserve` writes the map's day into `hasta`, even the last day with data | T2: see «Hand-off from the map» |
| The list of saved points opened from the zone also calls `handleObserve` | T2: from inside the zone it keeps the zone's date |
| Nothing in the app handles the browser's Back for an overlay (no `popstate`, no `pushState`) | New shared hook; the riskiest piece (see «Back») |
| `ObsModal` handles Esc and its stack, but neither moves the focus in nor gives it back | T5 adds both |
| The series request lives inside `ChartSection` | T3 lifts it to `ObservedZone`: chart, weather and calendar read one answer |
| Some thermometer texts assume now («mínima de anoche», «Qué pesa ahora») | T2: dated wording for past and future dates, ES / CA / EN |
| The PRD's layout table has no column for 640–1023 px that is not a short landscape | A1 |

---

## Technical decisions

### The zone's date

A new pure module, `src/lib/zoneDate.js`, is the only place that reads the rules of the PRD.

- **Input:** `hasta` (or none) and the limits `{ floor, lastDate, today, maxDate }`. **Output:** `{ mode: 'now' | 'past' | 'future', date, hasta }`.
- `floor` = first day of the series + 15. `lastDate` and `maxDate` come from the snapshot answer; without `maxDate` (older server) there are no future days.
- `hasta` equal to today is dropped when the URL is parsed.
- **Nothing is corrected before the limits are known.** Until the series and the snapshot answer, `hasta` is sent as it is (the server cuts to its reach) and the URL is left alone. Then it is clamped once, history replaced.
- If the cell has not been refreshed (`lastDate` before yesterday), the days between it and today cannot be chosen and there is no future; «Hoy» stays the last position.
- Days are UTC dates, as in the back end and `todayIso`.

### Chart window

- The URL keeps `{ hasta, dias }`. What is drawn is `[max(0, end − dias + 1), end]`, with `end` = the date, or the last observed day when the date is «now» or in the future.
- `dias` is only written by stretching an edge or by the keyboard's stretch, never by the clamp.
- **The date changes only if the window's end moves.** Stretching the start keeps `hasta` (a future one too, and an explicit yesterday).
- Moving the end to the last observed day writes «now». The key End and «Volver a hoy» write «now» even when the end does not move.
- The end cannot go before the floor, by drag, click or keyboard.
- With a future date the score tab marks it among the days ahead.

### Hand-off from the map

| Map's day (Meteo on, with a data layer) | Zone opens |
|---|---|
| None (the default) or the last day with data | «Now» |
| Today | «Now» (PRD, question 1) |
| Another past day | That day, then clamped to the floor |
| A future day | That day, then clamped to the reach |
| Meteo off | «Now» |

From the saved points list **inside the zone**, the new point opens on the zone's date and `dias`.

### Slider

`DayBar` is adapted, not copied: new props for the first and last day, for the days that cannot be chosen and for the value that means «now». With no `weeks` it draws the track alone, without the 60 px of weekly figures. The map's use does not change (checked in T2's QA).

### Back

A hook, `useBackClose(open, onClose)`, used by the sheet, the landscape panel and the corner dialogs: opening adds a history entry with the same URL; Back closes the top overlay only; closing by another way removes its entry.

- **Trap:** the date and species change **while** the sheet is open and replace the current entry. Going back would restore the URL from before. After a Back that closes an overlay, the hook writes the current view parameters again (history replaced).
- **Built first, alone, in T5** (the first task that needs it), with a throwaway check of the sequences: open → change date → Back; sheet → species card → Back twice; close by × → Back leaves the zone; reload with an overlay open.
- If it cannot be made reliable with React Router 6, Marcos is told before any other way is tried.

---

## API contract (T1)

`GET /observatory/point/snapshot`, `GET /observatory/point/species` and `GET /observatory/saved-points/{id}/species`. Same parameters as today; `date` may now be after the last observed day.

| Field | Meaning |
|---|---|
| `date` | The day scored |
| `last_data_date` | Last **observed** day (unchanged meaning) |
| `max_date` | Last day that can be asked: end of the recent forecast with no gaps, at most today + 7; equal to `last_data_date` without one |
| `forecast_from` | Today (UTC) |
| `basis` | `real` or `forecast`, by which side of today `date` falls |
| `clamped` | The asked date was after `max_date` |

- No `date`: the last observed day, same figures as today.
- A past `date`: same figures as today.
- A date between the last observed day and today (stale cell): cut as today, no forecast.
- Forecast rows count only if fetched since `forecast_fresh_since(today)` and continuous from today with yesterday observed (`forecast_chain`). No new Open-Meteo call, no new query.
- `max_date` is in every answer, past dates included: the front needs it before offering the future.

`GET /observatory/point/forecast`: same shape; `days` is now that chain, up to 16 days. `GET /observatory/point/calendar`: same shape; its forecast days are that chain, and the days after it are estimates.

Cache headers are not touched: the species routes stay `no-store`, the others keep `public, max-age=3600`.

---

## T1 — back end (TDD)

| # | Given | When | Then |
|---|---|---|---|
| 1.1 | Observed rows to yesterday, fresh forecast of 16 days | Snapshot with no date | Date = yesterday, same figures as before the change, `max_date` = today + 7, `basis` real |
| 1.2 | Same | A past date | Same figures as before; same `max_date` |
| 1.3 | Same | Today | `basis` forecast, scored with today's forecast row |
| 1.4 | Same | Today + 7 / today + 12 | Scored / cut to today + 7, `clamped` |
| 1.5 | A gap at today + 3 | Today + 5 | Cut to today + 2, `max_date` today + 2 |
| 1.6 | Forecast fetched before the freshness limit | A future date | Cut to yesterday; `max_date` = `last_data_date` |
| 1.7 | Yesterday missing | A future date | No forecast; cut to the last observed day |
| 1.8 | Species list and saved point | Cases 1.1–1.7 | Same fields and rules; season judged by the month of the date |
| 1.9 | The excellent ensemble | A future date in another month | `ensemble.count` follows that month |
| 1.10 | Snapshot at today + 2 | — | `last_data_date` is yesterday; trend, pending rains and conditions end on the date |
| 1.11 | Stale or broken forecast | `/point/forecast` | Only the chain's days; none if it does not start |
| 1.12 | Same | `/point/calendar` | Forecast days = the chain; estimates after it; the real week unchanged |
| 1.13 | Calendar with an earlier date | — | Pure estimate, as today |

**Files:** `services/point_series.py`, `point_species.py`, `point_forecast.py`, `point_calendar.py`; `window_fields` and `forecast_fresh_since` to a shared place if importing them from `layer_probability` would tie the point to the layers; `routers/observatory.py`, `routers/saved_points.py`; tests `test_point_series.py`, `test_point_species.py`, `test_point_forecast.py`, `test_point_calendar.py`, `test_observatory_router.py`, `test_saved_points.py`; `docs/backend_architecture.md`, `system/project.spec.md` (endpoints). Check every front use of `clamped` before closing.

---

## T5 — «Mi rincón» in the header

**Stack of dialogs (A5).** One corner dialog at a time; the photo viewer and a species card open over it.

**View first (Marcos, 2026-11-29):** only «Guardar rincón» (a point not saved) opens a form. «Mi rincón» opens the corner to be read, with «Editar» inside; «Editar» turns **the same window** into the form, and leaving the form turns it back. In the table, «replaces» means that: the window does not close and open again (no second entry animation, on a phone neither).

| From | Action | Result | Close, Esc or Back goes to | Focus returns to |
|---|---|---|---|---|
| Header, not saved | «Guardar rincón» | Form | The zone | The header button |
| Form | Save | Dialog closes; button turns into «Mi rincón» | — | The header button |
| Header, saved | «Mi rincón» | Corner modal | The zone | The header button |
| Corner modal | «Editar» | Edit form replaces it | Corner modal (also after saving) | «Editar» |
| Edit form | «Eliminar rincón» | Confirmation replaces it | Edit form; after removing, the zone | «Eliminar»; after removing, the header button |
| Corner modal or edit form | A photo | Viewer over it | The dialog under it | The thumbnail |
| Corner modal | A species | Species card over it | Corner modal | The species |
| Corner modal | «Mis rincones» | The list replaces it | The zone | The header button |
| List | Another corner | That point's zone, on the same date | — | The new zone |

- The map's point panel also uses `CornerModals`: its behaviour does not change.
- `ObsModal` gains moving the focus in and giving it back, which every Observatory dialog gets.
- The button reserves its size while the saved points load (and if they fail: the failure and retry are settled in the task).
- Under 640 px the dialogs are bottom sheets, as `ObsModal` does today.
- Its look is chosen among 4–5 drawings before coding.
- **Changed twice on 2026-11-29:** first the header button on two lines; then, seeing it built, back to the corner's card with «Ver mi rincón» (PRD, «Corner card», size A). **The final design is in «As built — T5»**: in the table above, read «the card's button» for «the header button».

| # | Given | When | Then |
|---|---|---|---|
| 5.1 | Saved points loading / not saved / saved | Header | Reserved space / «Guardar rincón» / «Mi rincón» with the kind's pin; same size |
| 5.2 | Every row of the stack table | × , Esc, Back | The stated destination and focus |
| 5.3 | A long toponym at 360 px | — | It truncates; button and × keep 44 px |

**Files:** new `CornerButton.jsx`; `CornerCard.jsx` (its body becomes the modal's content), `CornerModals.jsx` (`view` mode), `ObsModal.jsx`, `ObservedZone.jsx` (header slot, card out), `pages/Observatory.jsx` (list), new `hooks/useBackClose.js`, `i18n.js`.

---

## T2 — date state, slider and filters

**States of the filters** (the PRD's stack table, plus):

| | Desktop | Sheet (A1) | Short landscape |
|---|---|---|---|
| Closed | — | Bar: species · date | Button: species · date |
| Open | Always | Middle: slider fixed, species list scrolls. Tall: the same, more list | Slider fixed, list scrolls |
| Species list loading or in error | Inside the column, same height; the slider keeps working | Same | Same |
| No forecast | Slider ends at «Hoy» | Same | Same |
| Limits not known yet | Slider's space reserved | Bar with the species and no date | Same |

- The closed bar, the slider without weekly figures and the future stretch are each chosen among 4–5 drawings before coding. Heights are measured then.
- The sheet reuses `useSheetDrag` and `SheetHandle`; the slider is `role="slider"`, which the drag hook already ignores.
- The page keeps room at the bottom so that the closed bar covers no content.
- «Remove species» and «Hoy» are reachable in every layout (the pills go, with `filtersSlot` and its stuck-bar code).
- Thermometer and species say when the figures are forecast (`basis`). Texts with relative words get dated variants.

| # | Given | When | Then |
|---|---|---|---|
| 2.1 | «Now» | ‹ once | `hasta` = yesterday; same figures, past view |
| 2.2 | Yesterday | › once | «Now», no `hasta` |
| 2.3 | «Now», reach today + 7 | Drag to the end | `hasta` = today + 7; thermometer and species say forecast |
| 2.4 | A link before the floor / past the reach / `hasta` = today | Opened | Clamped / clamped / dropped; URL rewritten once |
| 2.5 | An older server (no `max_date`) | — | No future days |
| 2.6 | `dias` = 180 | Slider to the floor | The date moves; the chart draws what fits; `dias` stays 180 |
| 2.7 | Future date | Stretch the chart's start | `hasta` unchanged |
| 2.8 | Past date | «Volver a hoy» or End | «Now» |
| 2.9 | Each row of «Hand-off from the map» | «Observar» | As the table |
| 2.10 | Sheet open, date changed | Back | Sheet goes back one height; the date stays |
| 2.11 | Map's day selector | After the change | Looks and works as before |

**Files:** new `lib/zoneDate.js`, `components/observatory/zone/` (`ZoneFilters.jsx`, `FiltersSheet.jsx`, `FiltersPanel.jsx`, `ZoneDayBar` wiring); `DayBar.jsx`, `lib/dayBar.js`, `lib/timeline.js`, `lib/observatoryView.js`, `hooks/useObservatoryView.js`, `ObservedZone.jsx`, `ChartSection.jsx`, `WeatherChart.jsx`, `Timeline.jsx`, `SpeciesPanel.jsx`, `Thermometer.jsx`, `lib/thermometer.js`, `pages/Observatory.jsx`, `FilterPills.jsx` (removed), `i18n.js`, `tokens.css`.

The front end has no tests: `zoneDate.js` and the window functions are checked with a throwaway script against hand-written cases (2.1–2.9).

---

## T3 — weather card

**Redesigned 2026-11-29 (Marcos), before it was built:** one row of 7 days with arrows replaces the 7 cards plus strip. The product rules are in the PRD, «Weather card»; this replaces the first plan of this task and, for the card, A4.

- `lib/forecastData.js`: the 7 days around a centre, when it moves, where the arrows stop, which days can be tapped, and the 7 days with their summary, from the series (before today) and `/point/forecast` (today on).
- The series request is in `ObservedZone` since T2; it keeps the last answer while a new species loads, and the zone keeps the last days seen: changing species must not blank the weather.

| # | Given | When | Then |
|---|---|---|---|
| 3.1 | A past date | — | D in view, marked |
| 3.2 | «Now» | — | Today−3…today+3, today marked and dashed |
| 3.3 | +3 / +7 | — | D in view, marked, dashed |
| 3.4 | The floor | — | The 7 days complete; earlier days are not buttons; ‹ stops |
| 3.5 | A day without data; a short forecast | — | Gap cards; same height |
| 3.6 | Species changed on a past date | — | The card does not blank |
| 3.7 | Arrows | — | Up to 3 days, one day in view kept at every width; date and URL unchanged; they stop at both ends |
| 3.8 | A day tapped | — | It becomes the date (today: «now»); the row does not move |

**Files:** `ForecastSection.jsx`, `lib/forecastData.js`, `ObservedZone.jsx`, `i18n.js`.

---

## T4 — calendar by months

- `lib/calendarData.js` builds a month: 6 × 7 cells from the Monday on or before the 1st. Up to `lastDate`, scores from the series (`v2.score`); after it, from today's calendar answer, with its `basis`.
- The shown month is local state; it jumps to the date's month whenever the date changes. Changing species keeps the month.
- A tap: between the floor and the reach it writes the date (today writes «now»); with a score outside that range it shows the detail; without a score it does nothing.
- The summaries are worked out in the front end (threshold 55, as the server's); the server's `summary` is no longer read.
- Cells are buttons with their full accessible name; arrow keys move among them.
- The detail line and the cell's states (date, today, outside, dimmed, estimate) are chosen among 4–5 drawings before coding. The detail has a fixed place under the grid.

| # | Given | When | Then |
|---|---|---|---|
| 4.1 | Any month | Paged | 6 rows; nothing else in the zone changes |
| 4.2 | The first and last month with data | — | The pager stops |
| 4.3 | The date changed by slider or chart | — | The calendar goes to its month and marks it |
| 4.4 | Taps: past in range, below the floor, today, +5, +20, empty | — | Date · detail · «now» · date · detail · nothing |
| 4.5 | Past, current (on its last day) and future month | — | The three summaries of the PRD |
| 4.6 | A month with part of its days | — | The summary says so |
| 4.7 | 360 px | — | Cell size measured and noted; contrast ≥ 4.5:1, dimmed cells included |

**Files:** `CalendarSection.jsx`, `lib/calendarData.js`, `ObservedZone.jsx`, `i18n.js`, `tokens.css`.

---

## Agreed (2026-11-29: the proposal in every row)

| # | Question | Options | Agreed |
|---|---|---|---|
| A1 | From 640 to 1023 px (tablet upright, narrow window), not a short landscape | **a)** Bottom sheet, as the phone · **b)** The desktop column, narrower · **c)** Side panel, as landscape | **a)**: the map already treats these widths as the phone layout. The corner button follows PRD question 4: icon only under 1024 px |
| A2 | Desktop under 48 rem high | **a)** The whole column sticks: slider fixed, list takes the rest; under a minimum list height the column scrolls inside · **b)** Only the slider sticks, the list goes with the page · **c)** Nothing sticks (as today) | **a)** |
| A3 | Page behind the landscape panel (a tap outside already closes it) | **a)** Not dimmed; that tap only closes · **b)** Dimmed | **a)**: the effect of the date stays visible |
| A4 | Weather summary on future dates | **a)** It describes the 7 cards: «en los próximos 7 días» up to +6; «del {from} al {to}» at +7 · **b)** It describes the days from today to D | **a)**: one rule, «the summary speaks of the cards». Kept as the rule in T3's redesign, always with «del {from} al {to}» |
| A5 | The corner's stack of dialogs (table in T5) | As written · changes | As written |
| A6 | Order of the tasks | **a)** T1 → T5 → T2 → T3 → T4 · **b)** T1 → T2 → T3 → T4 → T5 | **a)** |

---

## QA

- Each UI task: ES / CA / EN, light and dark, contrast on the real surface, 1440 × 900, 1024 px, a desktop under 48 rem, 768 × 1024, 375 × 812, 360 × 740, 924 × 412, 740 × 360; heights between states.
- Real phone: **not required (Marcos, 2026-11-30)**, neither before a task closes nor after the deploy (`system/workflows.spec.md`). The «real phone» rows of «As built» stay as the record of what was not tried; none of them is pending.
- Points recorded one by one: done, failed, not done.
- **Local services:** Claude says so before starting anything, with the ports and the Open-Meteo cost. The local database is a snapshot: its forecast is old, so with the new rule it shows no future. Future days need either altered answers in the browser (cheapest) or a refresh of a few cells from Marcos's IP; asked when T2 gets there.

## Release

- No migration, variable or service (PRD, «Deployment readiness»). Next free MINOR, assigned at the merge: **v7.9.0** if no other epic is merged first (latest tag on 2026-11-30: `v7.8.0`).
- Version, `CHANGELOG.md`, `README.md` and `system/project.spec.md` in the branch before its PR; retrospective before the epic's PR into `main`.
- **Order (2026-11-30):** retrospective and release commits on `feat/observatory-zone-time` (Claude, when Marcos asks) → Marcos, one command at a time: push, so that CI checks the last commit → rename to `epic/observatory-zone-time` → push it → delete the old remote `feat/observatory-zone-time`, only once the new one is on `origin` → PR into `main`, *Create a merge commit* → tag on the merge hash.
- **The `epic/*` ruleset** (read 2026-11-30): it requires a PR and the three checks, with no bypass actor. Whether it lets a new `epic/*` branch be created by push is **not verified**. If the push is refused, Claude says so; the ruleset is only switched off for that push by Marcos.
- `docs/observatory-zone-history-prd`: not found on 2026-11-30, neither local nor on `origin`. Nothing to delete.
- Cadence: if the epic passes two or three weeks, the natural cut is after T2.

## Risks

| Risk | Effect | Mitigation |
|---|---|---|
| Back with overlays fights React Router and the date written meanwhile | Lost date, or leaving the zone by mistake | Built and checked alone first; told to Marcos if it fails |
| T2 is large (state, slider, three layouts, chart, map hand-off) | Long task, hard to review | Commits by piece: date state and chart → desktop column → sheet → landscape → pills out |
| The front end has no tests | Date rules regress unnoticed | Rules in pure modules with a throwaway check |
| Adapting `DayBar` breaks the map | The map's selector changes | New behaviour only behind new props; case 2.11 |
| The stricter forecast rule leaves gaps when the refresh fails | «Sin datos», estimates, no future | Intended (PRD, question 2); said in the deploy checks |
| One scoring per snapshot and species request over a longer series | Slower answers | At most 8 more days; not measured: compared locally in T1 |
| Sheet over a long page on iOS and Android | Drags that scroll the page | Not required (2026-11-30); a drag that scrolls the page would show in Marcos's QA after publishing |

---

## As built

_Filled as each task closes: what differs from the plan, what was checked and what was not._

### T1

Built 2026-11-29. No migration, no new data, no new Open-Meteo call or query (the same `history` read per cell), scoring untouched.

**As planned:** the contract, scenarios 1.1–1.13 and the files listed.

**Differences and choices:**
- New module `services/forecast_window.py` (`FORECAST_LAYER_DAYS`, `FORECAST_MAX_AGE_DAYS`, `forecast_limit`, `forecast_fresh_since`, `window_fields`). It was needed: `layer_probability` imports `point_species`, so the point could not import from it. `layer_probability` re-exports the names; the layers' imports did not change.
- `prepare_up_to_a_week_ahead` (`point_series.py`), shared by snapshot and species: the climate, the last observed day and the reach.
- The point builders apply the freshness rule themselves (they take no `fresh_since` parameter), so no caller can leave it out. The layers still take it from their router.
- The routers only changed descriptions.
- Two older tests fixed the previous rule (an incomplete forecast day was skipped and the forecast went on): they now expect it to end there.
- Tests' shared rows and cases: `tests/unit/point_dates.py`. «Scored with the forecast» is checked against the same rows read as observed the day after.

**Not covered by the contract, left as it was:** when there is no forest and no CREAF raster at the point, the species routes answer before scoring, with none of the date fields (`date`, `last_data_date` and `clamped` were not there either). The front takes its limits from the snapshot.

**Front uses of `clamped`:** searched in all of `src/`: the field of the API is not read anywhere (the matches are comments about other clamps).

**For T2:** today's front would show a future date asked by the map's «Observar» with forecast figures and no label saying so, if this back end were deployed without it. The one branch for the whole epic avoids it; it matters only if the epic were cut after T1.

**Checked (2026-11-29):**
- `python -m pytest tests/unit/`: 1418 passed (1357 before). The new scenarios were seen failing first (55 failures: no `max_date`, dates cut to yesterday, forecast used when stale, broken or without yesterday). `ruff check app/`: clean (local ruff 0.15.10; CI installs the latest).
- On real climate of 5 cells of the local database, old code against new: 460 answers (snapshot, species, calendar, forecast and series; no date and five past dates) identical apart from the three added keys. Forecast rows placed as complete and fresh.
- On a cell's ORM rows as stored (their own `fetched_at`): a future date is answered and `max_date` is today + 7.
- Compute time, median over those 5 cells and 202 species, old → new, three alternated runs: snapshot of one species 1.1 → 1.2 ms; species 45.2–45.4 → 45.2–45.5 ms; at today + 7 (new only) 1.2 ms and 46.3–47.1 ms. No habitat rasters in it.

**Not checked:** no API started, so no HTTP times and nothing against Open-Meteo, the ICGC or the rasters; the ensemble's time; integration tests (there is no `tests/integration/` folder); Render and production.

**Local data for T2:** the plan's QA note expects an old forecast in the local database. On 2026-11-29 the cell looked at had one downloaded on 2026-11-28, still recent; it ages again unless refreshed.

### T5

Built 2026-11-29. Front end only: no back-end change, no migration, no new request.

**The design changed while building (Marcos; the PRD carries the result):**
1. First, a button in the header: two lines under 640 px, the header hidden on scroll, «Ver mi rincón», drawing B. Built (commit `023856e`).
2. Seeing it, back to the corner's card, because the button hid the notes and photos. **Final, size A (complete):** the card is first on the page in one column and on top of the right column from 1024 px; it scrolls away and only the species filter sticks (the date filter joins it in T2). The header is one line, toponym and ×, hidden on scroll and back going up, with no corner action.

**The card** (`CornerCard.jsx`): saved, it shows the corner and «Ver mi rincón» opens the dialog; not saved, it invites and «Guardar rincón» opens the form; loading, it holds a place; failed, the common notice with «Reintentar». `CornerDetails` (`CornerView.jsx`) is shared with the dialog. Its height follows the corner's content.

**`useBackClose`** (`hooks/useBackClose.jsx`, logic in `lib/backStack.js`, no React): works with React Router 6.30.3, so no other way was tried. As the plan says, plus:
- Overlays are told apart by the router's history index, not by location state: the page's `replace` writes drop the state.
- Entries are interchangeable «Back levels»: one dialog replacing another touches no history; several closing at once are one jump.
- After a Back, the view's parameters are written again when it lands on one of the hook's entries or on the one right under them; further down it is another view.
- A reload with an overlay open drops its entries by itself; Forward onto a stale entry bounces back.
- `BackCloseScope` / `useScopedBackClose`: the photo viewer (and its tag and delete steps) and the species card take part only over the zone's corner, so the map's point panel is unchanged. `useBackTakeOver`: choosing another saved point replaces the list's entry.
- T2 uses `useBackClose` for the sheet and the panel; what opens over them must be inside a `BackCloseScope` to take its turn.

**Other differences from the plan:**
- New `ZoneLayer.jsx` (the layer and its header, taken out of `Observatory.jsx` so that scrolling does not render the map) and `hooks/useRevealHeader.js`, now used by `Layout.jsx` too: **the site's header runs on the shared hook**. The filter bar and the right column follow `--zone-head-shown`. T2 keeps that variable for what sticks.
- `hooks/useDialogFocus.js`: every `ObsModal`, the photo viewer and the species card take the focus and give it back.
- `useCornerPhotos`: a change made in one view of a corner's photos is applied to the others (card and dialog). Photo changes do not move `updated_at`; the card and the edit form had the same stale list before.
- `observe` accepts `replace`; from the list inside a zone the next point keeps `hasta` and `dias`.
- Fixed on the way: the hidden file input of «Añadir foto» widened the dialog on a phone (360 → 421 px); the viewer lost the focus when its step changed.
- Contrast: «Ver mi rincón» and «Editar» use `--nav-active`; the card's kind, place, notes and invitation use a stronger cream (they were 3.0–4.3 in places).

**How it was checked (2026-11-29):** `npm run build`. Vite only on port 5173, no API, no Open-Meteo calls, no database. Throwaway pages (removed) ran the real app against a fake API in the browser pane; before them, another one ran the hook with the real `useObservatoryView` under StrictMode. Back was `history.back()` from code. The rows below are of the final design unless they say otherwise.

| QA point | Result |
|---|---|
| Hook: change date then Back; sheet + card then Back twice; close by × then Back leaves the zone; reload with overlays open | ✅ done (throwaway hook page) |
| Hook: three levels, replace of one dialog by another, close and reopen at once, two quick Backs, a refusing dialog, a foreign entry on top, Forward after a close | ✅ done (after the last change to the rewrite rule only the first sequence and two jumps were run again) |
| 5.1 loading / not saved / saved / failed with retry, as the card | ✅ done: loading has no action; retry recovers |
| 5.2 stack table by × , Esc and Back from the card and the dialog: destination, focus, history index | ✅ done: view, edit, confirmation, viewer, species card, list; from the card too (viewer, species card, list) |
| 5.2 save a new corner, remove, other point from the list on the same date and dias, Back to the previous zone | ✅ done |
| 5.2 save an edit; the catalogue photo viewer over the species card; tap outside; sheet drag (synthetic touch) ; Back while tagging or deleting, also with a delete running; a species card link that leaves the page (family and its ×, confusable species, zone) | ✅ done with the header-button build; that part of the dialogs did not change, not run again |
| A photo deleted in the dialog disappears from the card, with no new request | ✅ done |
| Uploading a photo; tagging seen from the other view | ⬜ not done |
| Card first in its column; scrolls away; the species filter sticks (18–882 px with the header hidden, 118–882 shown); the returning header brings no card | ✅ done at 1440 × 900 (positions) and 360 × 740 (screenshots) |
| 5.3 long toponym at 360 px: truncates, × keeps 44 px | 🟡 partly: seen truncated at 360; the × was measured (44 px) on the build before, its code unchanged since T5's first version of the layer |
| 1440 × 900, 1024 × 768, 768 × 1024, 924 × 412, 740 × 360, 375 × 812, 360 × 740: card widths, nothing overflows | ✅ done |
| A desktop under 48 rem high | ⬜ not done on this build (the column does not stick there, as before; A2 is T2's) |
| ES / CA / EN, card saved and not saved | ✅ done; the dialogs in the three at 360 px on the build before |
| Card contrast, light and dark | ✅ done: lowest 4.69 dark, 4.93 light |
| Contrast of the shared primary button (the form's «Guardar» / «Guardar cambios») | ❌ failed, from before: 4.22 dark / 3.91 light; not changed |
| Header returns when its × is reached with the keyboard | 🟡 done with the header-button build, not run again |
| The site's header on `/especies` after sharing the hook | 🟡 partly: hidden going down and back going up at 1440 and 375 px; not on a real phone, nor the floating menu button |
| Map's point panel unchanged (edit, remove, keep, photo strip; no history entries) | ✅ done with the header-button build |
| Browser's own Back button, pressed by hand | ⬜ not done (Chrome may skip entries added without a tap) |
| Real phone: dialogs, Back gesture, header with a finger; installed iPhone app (status strip) | ⬜ not done |
| Safari, screen reader | ⬜ not done |
| Against the real API | ⬜ not done |

### T2

Built 2026-11-29. Front end only: no back-end change, no migration, no new request (see «Series» below).

**Chosen from drawings (Marcos):** slider **D1** (the map's, without the weekly bars), forecast stretch **F2** (dashed track), closed bar **B2** (two lines). The landscape button is the compact form of B2. He also asked to **try a simplified score graph** behind the slider: built as an experiment, not decided yet.

**As planned:** `lib/zoneDate.js` as the only reader of the date rules; the chart window rules; the hand-off table; `DayBar` adapted with new props only; `useBackClose` for sheet and panel inside a `BackCloseScope`; `useSheetDrag` and `SheetHandle`; the pills and `filtersSlot` removed; A1–A3.

**Differences and choices:**
- **Series:** its request moved from `ChartSection` to `ObservedZone` now (planned for T3): the slider needs its first day. Same one request per species.
- A link to a future day when there is no forecast opens «now» (the slider ends at «Hoy», its last position), not an explicit yesterday. A past day between a stale cell's last day and today goes to that last day.
- `dragWindow`, `keyWindow` and `centreOn` take `{ length, days, floor }`; a stretched window is marked `stretched` and only then is `dias` written; `toNow` marks End.
- Dated wording: every i18n key with an `_on` variant takes it on a past or future date (`datedStrings`). Only relative words changed; tenses mostly stay.
- Under the species list's title, the chosen species has its own bar with a × (without the pills, a species hidden by the edibility selector would not show).
- The column is always sticky; under 600 px of room it scrolls inside (A2).
- Landscape: the panel's × is in the slider's first row. The panel is `min(360px, 60vw)`.
- The slider's «previsión» and «Hoy» pills use full cream in the zone (the map's colours gave 2.7 and 4.4:1); the map's are unchanged.
- **Bug fixed outside T2's files:** `SpeciesSlot.jsx` registered «a dialog is above» whenever a species was chosen, open or not, so Esc did nothing in the zone. Now only while the card is open.
- New files: `components/observatory/zone/` (`ZoneFilters`, `ZoneDayBar`, `FiltersSheet`, `FiltersPanel`, `ZoneSummary`, `useZoneEscape`, `curve/ScoreCurve`). The summary line of the plan's «`ZoneDayBar` wiring» is `ZoneDayBar.jsx`.
- `tokens.css` was not touched.

**Filters' head, added after the first build (2026-11-29).** Marcos missed a title that says these are filters. Chosen among five drawings: **3, «Zona filtrada por»** over the species and the date, with the filter's icon (`IC.filter`) at the right, in place of the drawing's chevron and ×. One card for date and species, with thin lines between its parts; the same head (`ZoneFilterHeader.jsx`, which replaces `ZoneSummary`) on the closed and open sheet, the column, the panel (its × takes the icon's place) and the panel's button. A past date reads «3 sep», without «Hasta el». The list's part is headed «Cambiar de seta» / «Elegir una seta», with «Quitar» (replacing the chosen species' bar), the season summary and ⓘ. The panel's × left the slider's row, so `DayBar` has no `trailing` prop. This replaces, in the notes above, the species' own bar and the panel's × placement.

Checked with the fake API: head and card at 1440 × 900 and 360 × 740 and the light sheet at 375 × 812 (screenshots), the panel and its button at 740 × 360 (seen, dark); new texts ≥ 5.1:1 dark and ≥ 5.7:1 light on the sheet; Back and Esc from the middle height, and «Quitar». Not run again: the other sequences of 2.10, the tall height and drags, the panel's closing ways, 1024 and the other sizes, CA and EN, the contrast on the column and the panel.

**Space after the new head:** it did not solve it. With a species at 360 × 740 the first row starts at 769 of 740 (787 before). Without one at 375 × 812 it starts at about 787 (read from the screenshot; 742 before): **less list than before**. In the 740 × 360 panel no species is in view.

**Second pass on the filters (2026-11-29, Marcos, to try).** After the drawings of the space options:
- **Pills in the head.** A filter in force is a pill with its × (the species with its photo; a date that is not «now»), as the pills in production; the rest is plain text («Setas excelentes · Hoy»). The head's left photo went. A pill's × only takes its filter off (on the closed sheet and the panel's button too, without opening them); the date's goes back to «now» and keeps `dias`. White on `--nav-active` (production's `--color-bar` is under 4.5:1). 30 px high, a 44 px target. The pills are where the head is (sticky column, closed bar, button), not in a bar under the zone's header.
- **Search and edibility on one line** (from option L2), both 44 px, 16 px text (iOS does not zoom); the edibility's visible label went.
- **The chosen species first in the list,** outlined, whatever the group or the search leave out; choosing it again takes it off. Under the line: the season summary and ⓘ. «Cambiar de seta», «Quitar» and the species' own bar went (the list's heading is for screen readers only).

This replaces, in the notes above, those parts and the `ZoneFilterHeader` without pills. Not applied: removing the graph in landscape (not asked).

Checked with the fake API: pills' × on the closed sheet (neither opens it, the other filter stays); pick, pinned with a search with no match, unpick from the pinned row; «Hoy»; Back from the middle height; placeholder and edibility text fit at 360; pills ≥ 4.9:1 light, 5.4:1 dark, target wider than the ×. Screenshots at 360 × 740, 740 × 360 (button and panel) and 1440 × 900 (the column's list: 484 px). **First row of the list:** at 360 × 740 it starts at 667 (73 of its 84 px in view; it was off screen); in the 740 × 360 panel at 338 (only its top edge). **Open:** with a future date, «3 dic · previsión» cuts the species' name in its pill at 360 and on the panel («Boleto ne…»). Not run again: tall height and drags, the panel's closing ways and its pills' ×, 1024, 768, 375, 924, CA and EN, Esc.

**Two changes on seeing it (2026-11-29, Marcos):** (1) beside the species' pill a future date's pill is only the day («3 dic»); alone it keeps «· previsión», and the head's accessible name keeps it always. This closes the «Open» of the second pass. (2) **The filter icon is the sliders one everywhere:** the shared `IC.filter` (`helpers.jsx`) is now lucide's `SlidersHorizontal` instead of the funnel. It changes the zone's head and `SearchFilterBar` (catalogue, zones, «Mis rincones»); there was no other funnel in `src/`. Checked: both pill texts at 360 × 740 (no cut with «Boleto negro»; a longer name still truncates), the icon seen in the zone's closed bar and on `/especies` at 375; `/zonas` and «Mis rincones» not seen.

**Species that do not fit the point (2026-11-29, added to T2; PRD, «Date rules», Species).** Chosen among three: **A, only while searching** (discarded: a block always at the end, up to well over a hundred rows; a folded block). `SpeciesPanel.jsx`: the catalogue's species that the point's list does not have (`buildPickerRows` minus the answer's ids), filtered by the same search, after the out-of-season ones; dimmed, no score, card button kept. With no list (loading, error, no forest) nothing is said. This also pins a chosen species that does not fit (chosen on the map, or here), which the second pass did not. No back-end change and no new request: the front relies on the point's list being every species that fits (`species_for_point`: altitude, forest, forest × soil over `MIN_FACTOR`). Scoring a chosen one needs nothing new: the server multiplies its score by the point's fit (read in `routers/observatory.py`; the breakdown shows «Encaje con el punto»); all 202 species of the local database have a temperature range, which the server requires (production not checked).

Known: the chart's temperature band is not drawn for a species outside the list (its thresholds come from the list). The search also matches Latin synonyms, so «boletus» finds species now in other genera. Checked with the fake API (three species fit): search with matches in both blocks, only outside and none; no block without a search; choosing one outside (pinned, labelled, pill, search cleared); the phone's tall sheet at 360 with a species chosen from the URL; block heading and note ≥ 4.7:1 dark, 6.1:1 light (its cards use the dimming of the out-of-season ones, not measured). Not checked: thermometer and chart of one of them against a real API, CA and EN on screen.

**Click on the chart and its mark (2026-11-29, Marcos, asked during T3; goes in its own commit).** Rules in the PRD, «Date rules». Mark **M4** (discarded: line with the date on top, point with the score, highlighted column, «Hasta… / Después»; M1 and M5 would run into the events' numbers). Weighed and dropped: a drag that does not move the date (it would break «the window's end is the observed day»); moving the day to the middle (on the score tab it already sits at `dias / (dias + days ahead)`, the middle with 20 days).
- `isSelectable` moved to `lib/zoneDate.js` (the weather card and the chart share it). `ChartSection` writes the date and says which day is marked (while dragging, the window's end); `WeatherChart` draws the mark, drops the axis dates under it and tells a click from a drag: under 4 px with a mouse, 8 px with a finger, no vertical stray, and `pointerup` only.
- A finger's day box now stays after lifting (`pointerleave` clears it only for a mouse); it closes when the date changes from elsewhere.
- Checked with the fake API: a real mouse click and synthetic pointer events at 1440 (today, +4, beyond the reach, a past day, a day after the date, a shaky click, a drag, a tap, a shaky tap, a cancelled gesture, a vertical stray), a tap at 375 light, before the floor with `dias` 180, the rain tab. `npm run build`; the script for the pure functions, 64 of 64. **Not done:** a real finger, the other tabs but rain, CA / EN, dark on the phone, the mark's contrast other than the pill's colours (`--nav-active` with white), a future date on a tab other than the score's on screen.
- Seen, from before: the line over the chart reads «12 con previsión y el resto estimados» when there is no rest.
- **Marcos, 2026-11-29, asked how the click went when tried on his front:** «Va bien». A general approval of the click: no point was reported one by one, so what is marked not done above stands.

**Movable marker (2026-11-29, Marcos, after the click; it replaces the click that slid the chart).** Rules and table in the PRD, «Date rules», «The chart's marker». Why: dragging the chart stops at today, so the days ahead could not be reached by dragging. Agreed from a table before building; discarded: keeping the old rule and sliding the chart after the release.
- `lib/timeline.js`: `dayIndex`, `markerDay`; `commitOf` takes the marker's offset (0 = the previous rules, unchanged).
- `ChartSection` keeps where the chart was left (`held`: the window's last day, for the date it wrote) and drops it when the date comes from elsewhere. The window's lower bound lets the marker, not the end, reach the floor.
- `WeatherChart`: the handle is an HTML box over the SVG (`touch-action: none`). `Timeline`: the small mark.
- This changes T2's chart rules: cases 2.2 to 2.8 hold with the marker in its usual place; 2.7 (stretch the start with a future date) was not run again with a future date.
- Checked: a throwaway script for the marker's date rules (12 of 12) and the weather card's (64 of 64); `npm run build`. With the fake API at 1440: the handle dragged by a real mouse ahead and past the reach; with synthetic events, into the past, a cancelled gesture, chart drags with the marker inside and ahead, «Volver a hoy», clicks, the slider by key, a weather card tap, the timeline's left arrow, stretch, Home and End, a drag from «now». At 375 light: the handle's box (44 × 44, on top, `touch-action: none`), synthetic touch to +4, past the reach and past the first day in view; no sideways overflow.
- **Not done:** a real finger, the timeline dragged by pointer, the other tabs with the marker moved, CA / EN, dark on the phone, species change with the marker moved, the contrast of the timeline's mark. The handle has no keyboard (the date slider and the weather card do the same job).
- Known: dragging the handle over today writes «now», so on release the mark goes to the last day with data.
- **Then (Marcos):** the faint band over the days after the window's end went: that end no longer means the observed day. The band from today, with its dashed line and «Desde hoy: previsión», stays (Claude's reading of the request: it marks where the forecast starts). Seen at 1440 dark with the fake API: one band.

**The chart's event circles (2026-11-30, Marcos; goes with the chart's commit).** They looked clickable and did nothing. A click or tap unfolds «Detonantes y frenos» at the foot of the card; hovering or focusing one shows its number and kind and, in bold, what happened (first built with the dates, which Marcos found less important). Claude's additions: the list scrolls to the event and highlights it (unfolded alone it may stay below the screen; Marcos then asked for the highlight to fade on its own instead (5 s at first, then 3 s) of staying until the list is folded); the circles are real buttons over the drawing, 28 × 26 px.
- Checked with the fake API (four events added to it): at 1440 dark a real hover and click (list open, event 2 in view, date and URL unchanged), reopening with the same circle, another circle, Tab and Enter, no circles with the layer off, the rain and wind tabs; at 375 light a synthetic tap (event in view above the filters' bar, no date change). `npm run build`.
- **Not done:** a real finger, CA / EN. Known: the touch area is under 44 px, and events a few days apart overlap (15 px between two at 375), as their circles already did.

**The pick limit on the chart (2026-11-30, Marcos).** He saw the chart draw further than the marker goes. Option A (keep the 21 days and show the limit), then **L3 + L5** (discarded: a labelled limit line, a veil, a grey curve). Rules in the PRD. ES / CA / EN.
- Checked with the fake API: at 1440 dark the rail, the notice while the handle is held past the limit (still there after 3.5 s), gone back inside, 3 s after release and after a click beyond, gone on a click inside; the floor end by the handle, and its rail on the rain tab; a forecast of 3 days ahead («Hasta ahí llega la previsión»); at 360 light CA a tap beyond, notice inside the plot (it stuck out in the first build) and clear of the day's box. `npm run build`.
- **Not done:** EN on screen, a real mouse on this change (synthetic pointer events).

**Every tab as the score's (2026-11-30, Marcos).** Rules in the PRD. The forecast request moved to `ObservedZone` (one for the weather card and the chart); `ChartSection` gives each day ahead its weather and the 21-day rain, and the real days after the window their accumulated rain.
- Checked with the fake API: at 1440 dark, on «now» and a past date the five tabs put the day at the same place with the same range, handle and no broken coordinate; the handle dragged on the rain tab, the limit's notice there, its tooltip and legend, the temperature's tooltip; wind on light; humidity at 375 light with a tap ahead; the weather card still there. `npm run build`.
- **Not done:** CA / EN, the humidity and wind forecast on dark seen close, contrast of the new strokes, a real mouse.
- Seen, from before: the wind line (`#c9d0d8`) is very pale on the light theme, and its dotted forecast hardly shows.
- **Marcos, 2026-11-30, asked how the tabs went when tried on his front:** «Van bien». A general approval, no point reported one by one: what is marked not done stands.

**Marcos, 2026-11-29, after trying it in the browser against his local API:** «ya lo tenemos», and asked for the commit. A general approval: no point was reported one by one, so every ⬜ and 🟡 below stands, the real phone among them. The score graph is in the approved version; he did not rule on it by itself, so it stays behind its switch. The table below is of the first build; the later passes say what was checked after each change.

**The score graph** (`zone/curve/ScoreCurve.jsx`; built as an experiment, **kept by Marcos on 2026-11-30**, the code unchanged: its folder, switch and recipe stay): past from the series (one figure per week counted back from yesterday), forecast days from the calendar's answer, drawn with the map's `DayArea`, 40 px high. No request of its own. Switch: `localStorage` `fungus-zone-curve` = `off`. **Recipe to remove:** delete `zone/curve/`; in `ZoneDayBar.jsx` remove the import, `withCurve`, `last` and the `curve` prop (`height` = `BASE_PX`; the `series` and `calendar` props go too, and in `ObservedZone.jsx`'s `slider`); in `DayBar.jsx` the `curve` prop (`barsPx` = `zoneBar ? 0 : BARS_PX`); in `DayArea.jsx` the `height` prop.

**Heights measured (px):** slider 156 in «now», past, future and while dragging (116 without the graph, worked out, not measured). Sheet: closed 76; middle 471 at 375 × 812, 440 at 360 × 740, 594 at 768 × 1024; tall 800 at 812. Column 360 wide at 1024. Panel 360 wide; its button 52 high.

**How it was checked (2026-11-29):** `npm run build`; a throwaway script for `zoneDate`, the window functions and the URL (45 of 45); a throwaway fake API in the browser pane, Vite only. Touch drags were synthetic. The script, the fake and its config were removed.

⚠️ **One slip while testing:** the first fake lived in its own HTML page. The page reloaded by itself (probably a full Vite reload) and loaded the real app against an API already running on port 8000 (not started by this task), signed in with the local session: the point's reads for 41.7679, 2.3978, the layers, favourites and saved points. No direct Open-Meteo call from the browser was seen; whether that API spent quota (a cell or an elevation not stored) was **not checked**. The fake was then injected in every load, with the API base on a closed port (`memory/gotchas.md`).

| QA point | Result |
|---|---|
| 2.1 ‹ from «now» · 2.2 › from yesterday | ✅ done |
| 2.3 to the end of the slider, by key and by mouse drag | ✅ done: thermometer and species say forecast; the chart marks the day |
| 2.4 before the floor, past the reach, `hasta` = today | ✅ done: clamped, clamped, dropped; history replaced (`idx` 0) |
| 2.5 answer without `max_date` | ✅ done: no future days |
| 2.6 `dias` 180 down to the floor | ✅ done (16 days drawn, `dias` 180) |
| 2.7 stretch the start with a future date | ✅ done by keyboard (and in the script) |
| 2.8 «Volver a hoy», End | ✅ done |
| 2.9 hand-off: default, last day, today, past, future, Meteo off | ✅ done; the saved points list inside a zone keeps `hasta` and `dias` ✅ |
| 2.10 sheet, date changed, Back | ✅ done; also tall → middle → bar by Back, Esc, handle and drag, species card first, the date stays |
| 2.11 the map's day selector | ✅ done: same look, 96 px, 60 px graph, week mark (fake weekly figures, Condiciones only) |
| Chart pointer drag and timeline drag | ⬜ not done (keys and the script only) |
| Landscape panel: ×, Esc, Back, tap outside, species card; focus back to the button; not dimmed | ✅ done |
| Slider drag: magnifier, same height, no request while dragging; then only snapshot and species | ✅ done (synthetic pointer) |
| No extra Open-Meteo calls from changing the date | 🟡 partly: code and the fake's request log; not in a back end's log |
| Saved point's species asked with the date | ✅ done |
| ES / CA / EN | 🟡 partly: CA and EN at 360 px, slider, bar, summary and thermometer texts fit, no raw key; the column and the panel not seen in CA / EN |
| Contrast, light and dark, T2's new texts | ✅ done after the pill fix: ≥ 5.5 dark, ≥ 6.1 light (closed bar, slider, panel button, forecast pill) |
| Contrast of the species list on the sheet and panel | ❌ failed, from before: rows in dark 2.4–2.6 (2.6–2.7 in the old column card; the sheet's surface makes it a little worse); light «Excelente» 3.8, «Comestibilidad» 3.9 |
| Sizes: 1440 × 900, 1024 × 768, desktop under 48 rem (1440 × 700, 1100 × 520), 375 × 812 | ✅ done with screenshots, no sideways overflow in the measured ones |
| Sizes: 768 × 1024, 360 × 740, 924 × 412, 740 × 360 | 🟡 partly: measured, no screenshot (the pane was hidden); **landscape not seen** |
| The closed bar covers no content | ✅ done at 360 × 740 |
| Middle height and landscape panel show the list | 🟡 partly, after the second pass: 360 × 740 shows the first row almost whole; the 740 × 360 panel only its edge |
| List loading or in error inside the column; slider while the limits are unknown | ⬜ not done |
| Real phone: sheet drags, slider drags, edge gestures, Back, landscape panel | ⬜ not done |
| Real API, Safari, screen reader, browser's own Back button | ⬜ not done |

### T3

Built 2026-11-29. Front end only: no back-end change, no migration, no new request.

**Commits (2026-11-30):** `6368ef5`, the weather card, and `176df11`, the chart (click, movable marker, event circles; notes under «As built — T2»). Each was built from a clean copy of its commit, and the throwaway scripts passed on it. Marcos asked for them after iterating on both in the browser; the points below were not reported one by one, so what is marked not done stands.

**Closed (Marcos, 2026-11-30):**
- **Real phone:** not required, before or after the deploy (Marcos: he does his own QA on desktop and phone once published, and nothing waits for it). The swipe of the card's row and the taps were not tried on one.
- **CA / EN on screen:** waived («seguro que ya queda bien»). Not seen; measured by the script and the height sweep of the weekly version.
- **Smaller steps of the arrows on narrow rows:** accepted.
- **Event circles under 44 px (the chart):** accepted as they are: they cannot be made bigger, and a tap on the neighbour still unfolds the list, with the wanted event next to it.
- **Real API:** Claude's checks used a fake one. Marcos tried the screens on his front, which asks his local API; no point was reported one by one.

**The design changed before the screen was built (Marcos; the PRD, «Weather card», has the result).** A first version of the pure functions followed the approved table (window by mode plus a strip). On the drawings of the strip Marcos dropped the second row. Chosen: **A3** (day without data), **B4** (chosen day), then **S2** (weeks with today in the middle of the current one; discarded: Monday to Sunday, from today, today sixth), **F1** (arrows in the head; discarded: beside the row, below it, over its edges), **H2** (today drawn as forecast), **P1** (chosen forecast day dashed). Strip options C1–C4 discarded.

**Changes on trying it, the same day (Marcos):**
1. Arrows of 3 days instead of a week, so that the continuation shows. This drops S2's fixed blocks for a window that slides.
2. On «Hoy», today's card selected. First asked with a solid border, corrected at once: dashed, as today is still forecast. The footnote is as it was.
3. Found in the check, Claude's fix, **not ruled on:** with a step of 3 and 2 cards in view (360 px) every day in view was lost from the second press on. The step is now one less than the cards that fit, 3 at most. The arrows' labels no longer name a number («Días anteriores / siguientes»).

**The card** (`ForecastSection.jsx`, `lib/forecastData.js`):
- `windowDays`, `centerFor`, `arrowsFor`, `isSelectable`, `buildWindow`. Days are UTC dates (`todayIso`), as in the rest of the zone; before this task the card marked «Hoy» with the user's local day.
- The centre of the 7 days is local state: the arrows move it, and a date it does not hold takes it along.
- The row opens on the zone's day when a date moves the 7 days; within them it scrolls only if the card is not fully in view. After an arrow its scroll is set back to where it was (scroll snapping would follow the card). The step is measured on the click (`stepFor`).
- A day that can be tapped is a button with `aria-pressed`; the others are plain cards. The arrows use `aria-disabled`, so the focus stays at the ends. Forecast days say so in their accessible name.
- Height: every card keeps the tag's row, the summary keeps room for 3 lines under 640 px and 2 from there, and the loading block is about the card's height (560 / 420 px; it was 360).
- Under F1 the summary went to its own full-width line (beside the arrows it took more lines at 360).
- Failed forecast, or failed series before any day was seen: the common notice with «Reintentar» in the card's place.
- `ObservedZone`: the series keeps its previous answer (`keepPrevious`) and the zone keeps the last days seen for the card. The chart still reads the series only when it is ready.
- Contrast, to reach 4.5:1: the cards' secondary text is cream at 80 % (70 % gave 4.24, 3.84 on the chosen card, dark); the chosen tint is 16 %; the text of «Helada» and «Lluvia útil» is cream, as «Calor» already was (their colours gave 3.04 and 3.38, dark).
- Texts: the title and the summary changed in ES, CA and EN. In CA the range reads «entre {from} i {to}» (a «del {from}» would need «de l'1»).

**How it was checked (2026-11-29):** `npm run build`; a throwaway script for the pure functions (64 of 64, ES / CA / EN, run again after the last change to them); a throwaway fake API injected by a throwaway Vite config on port 5174, with the API base on a closed port (all removed, `launch.json` restored). No request to port 8000 or to Open-Meteo was seen in the page's resources. Marcos's front (5173) and API (8000) were already running and were not touched; while the functions were being rewritten the app on 5173 had a broken import for a few minutes (hot reload), fixed with a temporary shim.

| QA point | Result |
|---|---|
| 3.1 past · 3.2 «now» · 3.3 +7 · 3.4 floor | ✅ done (+3 and +7 on screen; +1 and +6 too) |
| 3.5 gap in the past, forecast of 2 and 3 days, none | ✅ done: same height, › stops |
| 3.6 species changed on a past date, series slowed 2.5 s | ✅ done by removing the species with its pill's × (same node, no loading block). Choosing another species in the list: not done (the fake lists none) |
| 3.6 with the new species' series failing | ⬜ not done (the attempt did not change the species); read in the code |
| 3.7 arrows, last version: 60 presses at each width with both ends and both ends of the row's scroll: at least one day in view kept every time; steps 1 (360), 3 (768), 2 (1024), 3 (1440); height unchanged | ✅ done; no request and date / URL unchanged checked on the 3-day version at 1440 |
| 3.8 tap past, future and today (last version, 375): the 7 days unmoved, today marked and dashed on «now»; Enter on a focused card (weekly version: one snapshot and one species request, focus stays) | ✅ done |
| Date from the URL on load (before the floor) and from the slider by keys | ✅ done |
| Date from the chart's timeline or drag | ⬜ not done (same value; not driven) |
| Failed forecast and failed series, retry | ✅ done |
| Same height wherever the card goes | ✅ done on the weekly version in all 27 weeks: 360 (580 px), 375 (562, CA), 768, 1024 × 768, 924 × 412, 740 × 360, 1440 × 700; 360 in ES, CA and EN. With the sliding days, ✅ again at 360, 768, 1024 and 1440 in ES (the presses above); the other sizes, CA and EN not swept again |
| No sideways page overflow, no raw key, nothing outside its card | ✅ done in the weekly version's sweep |
| Seen on screen | ✅ weekly version: 1440 × 900 dark and light, 360 × 740 dark, 375 × 812 light. Last version: 1440 × 900 (today marked, still solid) and 375 × 812 dark (today marked, dashed). The other sizes were measured, not seen |
| CA and EN seen on screen | ⬜ not done (measured only) |
| Contrast, light and dark, every week (weekly version) | ✅ done after the fixes: lowest 4.57 dark, 5.16 light (computed colours over the three gradient colours; the disabled arrow exempt). Today marked uses the chosen day's colours; not measured again. Dashed border and gold border: not measured |
| Keyboard focus ring on a day | ✅ done (seen, light) |
| «Hoy» with a stale cell | 🟡 script only |
| Real phone: swiping the row and tapping a day | ⬜ not done |
| Real API, Safari, screen reader | ⬜ not done |

**Known:** the row is wider than the card at every width, as before, so at 1440 not all 7 days are in view; at 360 the title takes three lines beside the arrows with a long place name. On a phone the arrows move one day: the date slider is the way to go far.

### T4

Built 2026-11-30. Front end only: no back-end change, no migration, no new request (the series the chart loads and the calendar's answer).

**Chosen from drawings (Marcos):** day states **K1** with the zone's day in a thick white border (dashed if forecast or today), detail **D2** (discarded: K2–K5, D1, D3, D4). The behaviour table shown with them was not commented and was applied as proposed.

**As planned:** `lib/calendarData.js` builds the month, the summaries and the detail; the month is local state that follows the date; the server's `summary` is not read; cells are buttons with arrow keys.

**Differences and choices:**
- `RoundArrow.jsx`: the weather card's arrow, now shared with the month pager.
- Today is the UTC day (`todayIso`), as in the rest of the zone; before, the calendar marked the device's local day. `localIso` is gone.
- A day without a score is not a button; the arrow keys skip it. One day of the grid is in the tab order (the detail's, or the month's first with a score).
- Claude's choices: the other forecast days' border is thinner and fainter than in the drawing, so that the thick one stands out; the detail's score ink leans towards the theme's; the legend samples are at the band's full strength.
- **Colours (changed on seeing it, Marcos).** First build: the old fills at 60 % gave 3.1:1; then every band was toned towards black, and in dark some could hardly be told apart or from the card. He asked why the old ones were not kept: as read from his screenshot, cream text on them reached about 1.8:1 (Excelente) to 3.9:1. Offered: four vivid palettes with dark text (P1–P4), the old fills with black or white text (R), then white text on darkened fills (W1–W4). **Chosen: W1.** Colours in `styles/glass.css` (`--cal-*`, `.obs-cal-fill`); light as before. Then tried on paper, not built: the score in the species list's colours over translucent days (T1–T3; over a white veil in dark some of those colours fall under 4.5:1, by the drawing's own figures). **Marcos: leave it as it is.**
- The calendar needs the series too: it waits for both, dims on a new species and offers «Reintentar» for either.

**How it was checked (2026-11-30):** `npm run build`; a throwaway script for the pure functions (49 of 49, ES / CA / EN); the weather card's (64) and the marker's (12) still pass. A throwaway fake API on port 5174, as in T3 (removed, `launch.json` restored); Marcos's front and API were not touched.

| QA point | Result |
|---|---|
| 4.1 six rows in every month; paging moves nothing else, no request | ✅ done (all 8 months with data) |
| 4.2 the pager stops at both ends | ✅ done |
| 4.3 date from the slider by keys: month follows and day marked | ✅ done; from the chart: not driven (same value) |
| 4.4 taps: past, below the floor, today, +5, +8, +20 | ✅ done (an empty day is not a button) |
| 4.5 / 4.6 the three summaries and a partial month | ✅ script; on screen the current and a future month |
| 4.7 360 px: cell size | ✅ 35 × 52 px (375: 37 × 52; 768: 92 × 58; 1024: 74 × 58; 924: 114 × 58; 740: 88 × 58; 1440: 125 × 58). **Under 44 px wide at 360 and 375** |
| Same height in every month | ✅ 1440, 1024, 924, 768, 740 (CA), 375 (CA), 360 (CA) |
| No overflow of the page or of a day, no raw key | ✅ in that sweep; «Hoy» was cut at 360 and fixed; «Hoy», «Avui», «Today» then fit |
| Contrast, every month, light and dark (final colours) | ✅ lowest day 4.60 dark, 5.74 light; whole card 4.60 / 5.16. The thick, dashed and dotted borders: not measured |
| Arrow keys, Enter on a day that cannot be chosen, focus ring | ✅ done |
| Species changed: month kept, dimmed, same card · failed calendar, retry | ✅ done |
| Seen on screen | ✅ final colours: 1440 × 900 dark (a past month with a past day chosen, whole number in view; a future month) and light. 360 × 740 seen with the earlier colours; other sizes measured only |
| Real API, screen reader | ⬜ not done |

### R — release

**Checked 2026-11-30** on `5f61385` (clean tree). `git fetch`: `origin/main` has nothing the branch lacks; the branch is 20 commits ahead of it and 13 ahead of its remote. `npm run build` passes; back-end unit tests 1418 passed; `ruff check app/` clean (local 0.15.10). There is no `backend/tests/integration/` folder. Nothing new was checked in a browser and no local service was started or stopped. Evidence for the screens is that of «As built — T1…T4», mostly against a fake API, plus Marcos's own tests of T2 and T5 (below).

**Definition of Done (PRD), point by point.** «Done» keeps the limits of the check it cites.

| # | Point | State | What is missing or failed |
|---|---|---|---|
| 1 | Every date control moves every block and the URL | ✅ done | Slider, calendar day, weather day, chart marker, click and drag driven by Claude (fake API); the timeline drag and the calendar following the chart tested by Marcos |
| 2 | Links with `hasta`, correction, 180-day window | ✅ done | 2.4, 2.6 and the weather card by Claude (fake API); the calendar from a link tested by Marcos |
| 3 | +1 to +7 computed and labelled; back-end tests | ✅ done | UI against the fake API; tests run today |
| 4 | Weather card as «Weather card» | ✅ done | Fake API. «Arrows leave date and URL alone» was last checked on the 3-day step version |
| 5 | Calendar as its tables | ✅ done | Fake API. The past month's summary and the current month in its last days: script only |
| 6 | Corner states; Back, Esc, focus | ✅ done | The browser's own Back button and the rows run only on the header-button build tested by Marcos |
| 7 | No extra Open-Meteo calls (code **and** local log) | ✅ done | Code: no new connector call or front request (diff against `origin/main`). Local log: checked by Marcos |
| 8 | Same heights between states | ✅ done | Slider measured on T2's first build; weather card with the sliding days at 360, 768, 1024 and 1440 in ES only (all sizes on the weekly version); calendar at seven widths |
| 9 | Texts in ES / CA / EN; px; colours from `tokens.css` | 🟡 not done in full | The three dictionaries have the same 1012 keys. T2's CA / EN on screen tested by Marcos; waived for T3. The calendar's colours are in `styles/glass.css`, not `tokens.css`, and the chart marker's text is a literal `#fff`. px sizes not reviewed as a whole |
| 10 | Contrast ≥ 4.5:1 and 44 px targets | ❌ failed | Species list on the sheet and panel, dark 2.4–2.6, light 3.8–3.9 (from before). Shared primary button 4.22 / 3.91 (from before). Calendar days 35 px wide at 360 and 37 at 375; the chart's event circles 28 × 26 (accepted). Not measured: the calendar's borders, the chart's new strokes, the timeline's mark |
| 11 | The seven sizes | 🟡 not done in full | T2 and T5: tested by Marcos. T3 and T4: most sizes measured, not seen |
| 12 | `npm run build` and back-end tests | ✅ done | Run today |
| 13 | Retrospective, release commits, rename, merge, tag | ⬜ not done | |

**Open points of T2 and T5 (Marcos, 2026-11-30: «todo probado menos el D»).** Said of the list Claude gave him by groups, as one statement: no result point by point, and no failure reported. The ⬜ and 🟡 rows of «As built — T2» and «As built — T5» stay as the record of what Claude had not checked.

| Group | Points | State |
|---|---|---|
| A (could be tried with a fake API) | Timeline drag; calendar following the chart and a link; species list loading or failed; 768, 360, 924 and 740; column and panel in CA / EN; after the later filter passes, tall sheet, drags, ways of closing, Esc and other widths; filter icon on `/zonas` and in «Mis rincones»; photo upload and its tags seen from the other view; corner card on a low desktop; dialog sequences run only on the earlier design; long toponym, header by keyboard and on `/especies` | ✅ tested by Marcos |
| B (needs the real API) | Thermometer and chart of a species that does not fit; Open-Meteo local log, the accidental request to port 8000 included | ✅ tested by Marcos |
| C (by hand) | The browser's own Back button | ✅ tested by Marcos |
| D | Safari and screen reader | Discarded by Marcos: not tried, not pending |

Not part of those groups, so unchanged: the failed contrast points (point 10).

**Published as it is (Marcos, 2026-11-30):** the points not met (9, 10, 11) and what was seen and not fixed (below) do not hold the release. They go to `memory/pending.md` as loose ends.

**Retrospective (2026-11-30):** held with Marcos on Claude's observations: design changes while building (corner, weather card and its arrows, the chart's click, the calendar's colours), decisions taken late (the chart's marker and its limit, species that do not fit, the filters' head), two tasks reaching the release with open checks, and a throwaway fake API per task, one of which reached the real one. Three changes to `system/workflows.spec.md` («retro v7.9»): one-branch epics, the open points of a task closed on its acceptance, and what a drawing shows. **Not taken (Marcos):** defining at kick-off how each block reads and writes a shared filter; a reusable fake API that cannot reach the real one.

**Deployment readiness (PRD).**

| Item | State |
|---|---|
| No new external source | ✅ no new connector call in the diff |
| No variable, bucket or service | ✅ no change in `config.py`, `.env.example`, CI or front dependencies |
| No migration | ✅ no file under `backend/migrations` against `origin/main` |
| No bulk load or quota | ✅ read in the code |
| Any deploy order works | ✅ 2.5 (answer without `max_date`: no future days), fake API |
| Cell refresh not run | ✅ back-end tests (stale, gap, calendar's fallback); gap cards with the fake API |
| Checks after the deploy: past, «now», +7, a saved point, an old link, the corner | ⬜ after the merge, recorded point by point |

**Seen and not fixed:** the wind line is very pale on the light theme and its dotted forecast hardly shows; the line over the chart can read «12 con previsión y el resto estimados» with no day estimated; calendar days 35 px wide at 360; the calendar not tried with a screen reader; the 740 × 360 panel barely shows the species list.
