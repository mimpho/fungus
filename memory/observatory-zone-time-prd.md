# PRD — One date for the whole observed zone (`epic/observatory-zone-time`)

> Product Requirements Document. Written before the first feature branch.
> Last updated: 2026-11-29
>
> Status: **approved by Marcos on 2026-11-29**, with the four open questions answered. The technical plan (`observatory-zone-time-plan.md`) comes next.
> **Marked in the text:** «Decided» = agreed with Marcos on 2026-11-29. «Proposal» = proposed by Claude, to be settled in the plan.

---

## Problem / Why

In the observed zone only the chart can go back in time. The weather card always starts today, and the calendar «¿Cuándo me conviene ir?» is fixed around the last day with data. Choosing a past date on the chart moves the thermometer and the species list but not the other two blocks, so the page shows two moments at once.

- The user cannot ask «what had happened here before that day?» or «how was that month?».
- On a phone (under 640 px) the chart has no timeline: dragging the chart moves the window, but there is no control to go back to today other than removing the date pill.
- A forecast day chosen on the map is lost on «Observar»: the zone stops at the last day with real data.

**Changed 2026-11-29 (Marcos, during T3):** the chart's end date and the zone's date are no longer always the same value: the zone's day is the one under the chart's marker, which can be put on any day in view («Date rules», «The chart's marker»).

**Principle (Decided):** the observed zone has two filters, **date** and **species**. They are always in sight and every block that depends on them reads them. The chart keeps its own timeline because it also chooses a range; its end date and the zone's date are the same value.

---

## How it works today (read in the code, 2026-11-29)

| Piece | Today |
|---|---|
| Date | `hasta` (last day of the chart's window) and `dias` (its length, 7–180) in the URL. No `hasta` = last day with data. The thermometer and the species list read `hasta`; the weather card and the calendar do not |
| Weather card | `/point/forecast`, from today, up to 16 stored days: 7 cards and a compact trend for days 8–16. No past |
| Calendar | `/point/calendar`: 7 real days and 35 ahead, in a Monday-first grid of 6 or 7 rows. Asked once per species, with no date; its days ahead are also the end of the score chart |
| Series | The chart asks once for 180 days with climate and scores for the species being looked at |
| Future dates | The map's layers reach today + 7. `/point/snapshot`, `/point/species` and a saved point's species use observed days only: a later date is cut to the last one |
| Stored forecasts | One row per cell and day, overwritten by each download. **Past forecasts, as they were issued, are not kept** |
| Phone | No timeline under 640 px. A short landscape screen (640 px wide or more) shows it |

---

## Data behind each figure

Two read-only queries run by Marcos on production on 2026-11-29 (`cells`, `climate_cell_history`):

| Check | Result |
|---|---|
| Loaded cells | 423. Their data starts between 2026-01-29 and 2026-01-31 |
| Days without a row | None |
| Past rows | All are archive or forecast-API rows downloaded after their day ended |
| Rows downloaded during or before their day (provisional or stale), incomplete rows | None |
| Mean wind on past days | None (expected to start with the cell refresh after v7.8.0; not part of this epic) |

- **Scored depth:** with about 100 days of warm-up, the loaded cells can be scored from about 2026-05-11 (about 200 days on 2026-11-29). A cell loaded from scratch gets 280 days (read from the code), so about 180 scored ones.
- **What «past» is:** Open-Meteo's archive (reanalysis) or its forecast API. It is not a station measurement, and no text may say «measured».
- **Weather card figures:** air temperature maximum and minimum (corrected by altitude), the cell's rain, and `wind_kmh`, which is **the day's maximum sustained wind** (not the mean, not the gust). All stored for the whole history. Humidity only chooses the icon.

---

## Scope

### In — must ship

| Feature | Notes |
|---|---|
| One date for the zone | `hasta` is read by the thermometer, species list, weather card and calendar, and written by the zone's slider, the chart's timeline and the calendar's days |
| Filters column and sheet | Date slider and active species, always in sight (see «Layout») |
| Going back | To the floor of the 180-day series (see «Date rules») |
| Up to 7 days ahead | In the whole zone, from the stored forecast. **Needs back end** |
| Weather card around the date, past and forecast | See «Weather card» |
| Calendar by months | Month pager, tappable days, summary per month |
| The corner's card | A card, to be read, with «Ver mi rincón»; editing stays in its dialog. See «Corner card» |
| ES / CA / EN, light and dark | Desktop, phone upright, short landscape |

### Out — explicitly excluded

| Excluded | Reason / where it goes |
|---|---|
| More than 180 days, the whole year, comparing with previous years, a non-linear timeline | `memory/product-ideas.md`, section 9; related study in `memory/pending.md` |
| Backfill of the wind history | Its own block in `memory/pending.md`. The card does not need it |
| Any change to the scoring, including which wind it reads | |
| A «provisional» label on past days, and treating stale past forecasts as gaps | Follow-up for the whole zone at once (see «Known limits») |
| What the forecast said on a past date | Not stored |
| A one-off tooltip explaining what a corner holds | Later improvement |
| A sheet that turns transparent while the slider is dragged | Idea to try only if the sheet's two heights are not enough (see «Ideas to try») |
| A timeline for the chart on phones | Separate decision |
| Top 10, zones of interest, changes to the map's layers and day selector | Their own epics |
| What can be saved in a corner | Unchanged |

---

## Date rules (Decided, except where marked)

| Slider position | URL | Thermometer and species | Weather card (see «Weather card») | Calendar | Chart |
|---|---|---|---|---|---|
| A past day, yesterday included | `hasta=D` | Up to D | D in view and marked | D's month, D marked | Window ends on D |
| **Hoy** = «now» | no `hasta` | Last day with data, as today | Today in view and marked | Current month | Window ends on the last day with data |
| +1 to +7 | `hasta=D` | D, from the forecast, and say so | D in view and marked | D's month, D marked | Window ends on the last day with data; D marked among the score days ahead |

- **Today is not a separate position:** «Hoy» is «now». With no `hasta` the figures are those of the last day with data. Choosing yesterday writes `hasta` and is a past view.
- **Forecast reach:** the future stretch goes only as far as there is a recent forecast with no gaps, at most +7. It can be shorter than 7 days or empty.
- **Floor:** the oldest day that can be chosen is the start of the series plus 15 days, which the weather card needs (on 2026-11-29 about 165 days back, mid-June). An older `hasta` (a link, the map's selector, which reaches further back) is raised to the floor in every block and in the URL.
- **A later `hasta`** than the forecast reaches is lowered to the last day it reaches.
- **`dias` is the chart's alone.** The slider never changes it. If the window does not fit before D (near the floor, or near the start of the series), the chart draws fewer days and keeps `dias`; moving forward brings them back. So a 180-day window no longer blocks going back.
- **Chart timeline and chart drag:** moving the window moves the data under the chart's marker, and the date is the day under it. With the marker where it normally stands (on the window's end), this is the first rule: the end is the date, and dragging it to the last day with data means «now». Stretching the window's start only changes `dias`. See «The chart's marker».
- **Species:** unchanged meaning. It affects the thermometer, chart, calendar and species list, not the weather card.
- **Species that do not fit the point (added 2026-11-29, Marcos, during T2):** a search in the zone's list also finds them, last, under «No encaja en esta zona», with a note that it comes from the point's altitude, forest and soil and **is not for identifying a mushroom**. Without a search they are not listed. They can be chosen; the chosen one stays at the top with «No encaja aquí». Never «does not grow here»: it is the model's estimate. The reason (altitude, forest or soil) is not said in the list.
- **The chart's marker (added 2026-11-29, Marcos, on trying the chart; replaces the click that slid the chart, built the same day):** one rule, **the observed day is the one under the marker, and the user can put the marker anywhere in view**.

| Action | Effect |
|---|---|
| Drag the marker's handle | The marker goes to the day under the pointer; the chart stays. The date is written on release |
| Click or tap on a day, with no drag | As the handle: the marker jumps there, the chart stays |
| Drag the chart or the timeline, or move the window with its keys | The marker keeps its place; on release the date is the day under it |
| «Volver a hoy», the key End | Chart and marker back to their usual place, «now» |
| The date from the slider, the weather card or the calendar | The chart as usual: the window ends on the date |
| Reload or a link | Usual place: the URL does not keep where the marker was left |

  - **Days:** from the floor to the forecast's reach (+7), today meaning «now»; the handle stops there, though the score tab draws about three weeks ahead. A click on any other day only shows its figures. A gesture the browser cancels to scroll the page picks nothing.
  - **The limit is shown (2026-11-30, Marcos; chosen from drawings, L3 + L5).** The score tab draws 21 days ahead and only up to +7 can be picked (kept: further ahead a score means less; discarded: trimming the chart, picking up to the forecast's end). **Rail:** solid gold on the axis over the days in view that can be picked, dotted over the rest, with a stop at each end that is in view; on any tab where a day in view cannot be picked (on the others, only before the floor). **Notice**, only on trying to pass an end (dragging the handle beyond it, or a click or tap beyond it): «Máximo: {date}» with why (7 days from today, or the forecast ends there), or «Mínimo: {date}» (the oldest day). It stays while the handle is held there and 3 s afterwards. It sits low in the plot, as the day's box takes the top.
  - **Timeline:** where the window's end is not the observed day, a small mark shows it (at the strip's right end for a day after it). This gives up «the timeline's right end is the observed day», knowingly (Marcos had raised it).
  - **The mark (chosen from drawings, M4):** a gold line with a handle on the axis, as the date slider's cursor, and the date under it; on «now», the last day with data. The handle's touch area is 44 px.
  - **Every tab alike (2026-11-30, Marcos; closes what was open):** the five draw the same days (the window, the real ones after it and the ones ahead), so the zone's day keeps its place from one tab to another and the marker, its handle and the rail work on all. Ahead, the weather tabs draw the stored forecast (the weather card's, no new request): dotted lines, outlined faint bars for rain, a fainter temperature band, and the 21-day rain counted on with it. The soil temperature ends at the last real day (the forecast has none), and where the forecast ends the plot is empty. The dotted bars and the faint band are Claude's choice, after the dashed-means-forecast rule; not chosen from drawings.
- **From the map:** «Observar» keeps the map's day when it is a future one, up to +7. The map's default day (the last with data) opens the zone at «now», not at «yesterday». The map's today, a forecast position, also opens «now»: the thermometer may differ from the map's figure for today (question 1).

---

## Layout

### Order of the stack, what folds, what closes

| | Desktop (from 1024 px) | Phone upright | Short landscape |
|---|---|---|---|
| Header (changed 2026-11-29) | One line: toponym · × | As desktop | As desktop |
| Corner card (changed 2026-11-29) | Top of the right column; scrolls away, the filters under it stick | First thing of the page, above everything; scrolls away | As phone |
| Filters | Right column, sticky under the header: date slider, then the species | Bottom sheet over the page | Side panel from the right, folded by default |
| Species list | Under the filters, in the same column, scrolls inside | Inside the sheet, under the slider | Inside the panel, under the slider, which stays fixed while the list scrolls |
| Folded | Does not fold | A closed bar: species and date | One floating button: species and date |
| Opens | — | A tap on the bar opens the **middle** height; dragging up opens the **tall** one | A tap on the button |
| Closes (Decided, question 3) | — | Dragging down or the handle goes back one height, down to the closed bar; the bar never goes away. Esc and Back do the same | ×, Esc, Back, or a tap outside. The button stays |
| Page behind | — | Middle height does not dim it | To be set in the plan |

- **The header leaves with the scroll (decided 2026-11-29, while building T5):** hidden going down, back going up, as the site's header; what sticks under it follows it. With it hidden, the × needs a scroll up; Esc and Back still close.
- **Same flow container** for the stacked pieces on each device: none is positioned from measured heights.
- **Filter pills (Decided):** the pill bar under the header goes: the filters show themselves. Each one keeps its own way back (remove the species; «Hoy»).
- **Low desktop screens:** under 48 rem of height the right column does not stick today. At least the filters must stay; how far the list shrinks is set in the plan.
- **Narrow column:** near 1024 px it is about 320 px (estimate), under 2 px per day: ‹ › and the magnifier give the precision.
- **Under 1024 px** the species list leaves the page's flow (today a tall card after the thermometer) for the sheet or panel.

### Date slider

The map's day selector (`DayBar`) adapted: ‹ › move **one day**, dragging covers long jumps, the magnifier and «Hoy» stay. Differences: it runs from the floor to the forecast's reach, it tells «now» from «yesterday», it drops the weekly figures of all Catalonia (they are not the point's), and its forecast stretch is marked. The server is asked once the finger rests or lifts, as today. No separate date picker.

**Kept (Marcos, 2026-11-30; tried since 2026-11-29):** a simplified graph of **the point's** score behind the slider, from data the zone already loads (plan, «As built — T2»). Chosen from drawings: slider like the map's, dashed forecast stretch, two-line closed bar.

### Corner card

**Changed 2026-11-29 (Marcos, on seeing T5 built):** the header button of the first design hid the corner's notes and photos, which the card showed at a glance. The card stays; the header has no corner action, also when it comes back going up. It replaces «Corner button» and the answer to question 4. Chosen among three sizes: **A, complete**.

| State | Card | Its button |
|---|---|---|
| Saved points still loading | Title and reserved blocks | None: it never invites to save what is saved |
| Saved points failed | The common notice with «Reintentar» | — |
| Not saved | «Guardar rincón» and the text that invites | «Guardar rincón» opens the form directly |
| Saved | «Mi rincón», «Mis rincones», pin, kind, name, place, notes, species, photos | «Ver mi rincón» opens the dialog to be read; «Editar» is inside it |
| Just saved | Turns into the saved card | No other modal opens |

- Photos and species open from the card too, over the page. A photo changed in one view changes in the other.
- The card's height depends on what the corner has; it does not keep one height between states.
- Stacked dialogs (modal → edit, photos, photo viewer, list) need what closes and where Back, Esc and focus return, written in the plan before coding.
- The corner's species describe the place; opening the modal does not change the species filter.

---

## Weather card

**Changed 2026-11-29 (Marcos, during T3).** It replaces the first design (7 cards from a window that depended on the date, plus a strip of 9 days): with the card tied to the date filter, «the coming days» and «previous days» are no longer two things. Chosen from drawings: **S2** (today in the middle), **F1** (arrows in the head), **H2** (today drawn as forecast), **A3** (day without data), **B4** and **P1** (chosen day). **Then, on trying it:** the arrows no longer move a whole week (the continuation between one batch and the next could not be seen), and on «Hoy» today's card is drawn as the chosen day.

- **One row of 7 days** around a centre: today to start with (today−3 to today+3).
- **A new date**, from any control, moves the 7 days only if they do not hold it; then they are centred on it. So a tapped day never moves them. Changing species moves nothing.
- **Arrows ‹ ›** move the 7 days without changing the date or the URL, and the row stays where it is, so a day that was in view still is. The step is 3 days, or fewer where fewer cards fit: one less than fit (seen: 3 at 768 and 1440, 2 at 1024, 1 at 360). The smaller steps were Claude's, to keep what Marcos asked 3 days for (with 2 cards in view, a step of 3 loses every one of them); **accepted by Marcos on 2026-11-30**. Back, until the floor is among the 7; forward, until the end of the stored forecast is (at most today + 15).
- **Tapping a day** between the floor and the forecast's reach (+7) makes it the zone's date; today means «now». Any other day is not a button. Days +8 to +15 are read with the arrows.
- **States of a day:** **Past** (filled card), **Forecast** (today on: dashed border, no fill), **No data** (the same rows with dashes and «Sin datos»). **The zone's day** (the chosen one; **today on «now»**): gold border over a tint of it, dashed if forecast, today included. No «measured», no «provisional».
- **Title:** «El tiempo en {place}», always (the 7 days may mix past and forecast).
- **Summary:** the 7 days shown: rain, useful rain, nights below zero, and how many have no data («faltan 2 días»).
- **Footnote:** always the same: the source, what the dashed border means, that it is less reliable more than a week ahead, and that the forecast also feeds the calendar.
- **Narrow rows:** the row slides sideways and opens on the chosen day, or on today.
- **Wind:** the day's maximum sustained wind, labelled as maximum («máx.»).
- **Source:** days before today, the series the chart already loads; today on, `/point/forecast`. No new request.
- The card keeps its height wherever the arrows take it.

---

## Calendar

| Action | Effect (Decided) |
|---|---|
| ‹ › month pager | Changes the month **of the calendar only** |
| Slider or timeline | The calendar goes to the date's month and marks the day |
| Tap a day between the floor and the forecast's reach | It becomes the zone's date |
| Tap today | «Now» |
| Tap a day with a score outside that range | Shows its detail (score, and what it is based on); the filter does not move |
| A day without a score | Nothing |

- **Grid:** natural month, Monday first, **6 rows always**; days of the neighbouring months show their score, dimmed.
- **Content:** past days, the score of what happened with the stored data (from the chart's series); from today on, the forecast as far as it reaches, then the estimate without forecast, each marked as today.
- **Reach:** from the start of the series to the end of today's calendar (35 days ahead). The pager stops at the first and last month with data. The calendar's request stays without a date (the score chart needs it).
- **No estimate «as it would have been seen then»:** the forecasts of that time are not stored.
- **Look (chosen from drawings 2026-11-30, Marcos: K1 and D2).** Each day is filled with its score's band: past days filled only; forecast ones with a thin dashed border; estimates with a dotted one, a faint fill and «≈»; the neighbouring months' with a fainter fill and softer ink. **The zone's day** (today on «now»): a thick border in the theme's ink (white in dark), dashed if forecast or today. Today is labelled «Hoy». The legend: the five bands, forecast and estimate.
- **Colours in dark (W1, chosen 2026-11-30 after seeing it built):** white text on the five bands, each darkened only as much as that needs to reach 4.5:1 (low `#7e554e`, mid `#a96435`, ok `#936f31`, good `#7c754e`, high `#338359`; the lowest band fades a little with the score). Estimates at half strength and neighbouring months at 45 %, both with white text. Only the calendar uses these colours. In light, the app's band colours toned towards white under the theme's ink.
- **Month head:** the month's name and ‹ › over the grid.
- **Detail (D2), a fixed place under the grid:** the score large, the day and its band, and what the score comes from (stored data, forecast, estimate without forecast). It shows the zone's day until another is tapped. For a day that cannot be chosen it also says up to which day, or from which, one can (the grid carries no mark of the limit).
- **A tapped day of a neighbouring month** that can be chosen takes the calendar to its month, as any new date does.

| Month shown | Summary |
|---|---|
| Past | Its best day and how many days reach 55 or more |
| Current | The best day from today over the next 5 weeks, even in the next month, and the text says so |
| Future | The best of its days with data, saying whether it is forecast or estimate |

The summaries of past and future months leave the dimmed days out. A month with part of its days says that it speaks of those.

---

## User flows

**Flow 1 — What led to that day**
1. In an observed zone the user drags the date slider back to 3 September.
2. The thermometer and the species list show that date. The weather card shows the days around the 3rd, with the day marked. The calendar goes to September with the 3rd marked, and the chart's window ends there.
3. «Hoy» brings everything back to now.

**Flow 2 — Browse the calendar and pick a day**
1. The user pages the calendar back to August. Nothing else in the zone changes.
2. They read the month's best day and tap it.
3. It becomes the zone's date.

**Flow 3 — The days ahead**
1. On the map the user looks at a day four days ahead and taps «Observar».
2. The zone opens on that day: thermometer and species say they come from the forecast.
3. They can move up to +7. Further days in the calendar show their detail without moving the date.

**Flow 4 — On the phone, and the corner**
1. A bar at the bottom shows species and date. A tap opens the sheet at its middle height, with the page visible above.
2. The user moves the slider, releases, and sees the page above change. Dragging up gives more room to the species list.
3. «Guardar rincón» in the corner's card opens the form; once saved, the card shows the corner and «Ver mi rincón» opens it.

---

## Open questions (all answered)

| # | Question | Agreed answer | Owner | Status |
|---|---|---|---|---|
| 1 | The map has a «today» position, which is forecast. In the zone «Hoy» is «now», with the last day's figures. What does «Observar» do from the map's today? | Open the zone at «now», accepting that the thermometer may differ from the map's figure for today | Marcos | ✅ 2026-11-29 |
| 2 | The new endpoints would only use a recent forecast with no gaps (the map's rule, read in `forecast_chain`). `/point/forecast` and `/point/calendar` show whatever forecast is stored. Should the four follow the same rule? | Yes: the card shows «No data» and the calendar falls back to its estimate. It changes what is shown when the cell refresh fails, not the formula | Marcos | ✅ 2026-11-29 |
| 3 | Phone sheet and landscape panel: is the «Closes» row of the layout table right? | As written | Marcos | ✅ 2026-11-29 |
| 4 | «Guardar rincón» as text: on desktop only, or on the phone too? | Desktop only; icon on phone and short landscape, leaving the room to the toponym | Marcos | ✅ 2026-11-29 |

---

## Known limits

- If the cell refresh fails, the zone can show as past a day that was only forecast. A short failure is repaired by the next good refresh, which rewrites the last 10 days; a longer one can leave days unrepaired. The map's layers drop a past forecast downloaded more than 2 days ahead; the point services do not. None was stored on 2026-11-29. Follow-up: one rule for weather, chart, thermometer and calendar.
- Past scores in the calendar come from the series, whose warm-up starts on another day than the calendar's: a score may differ slightly from today's card. Not measured.
- Past scores use today's data, model and species records, not what the app showed then.

## Ideas to try (not part of the Definition of Done)

- While the slider is dragged, only the slider stays opaque. Doubts: nothing changes behind until the finger rests or lifts, and the sheet seems to close and come back. If tried, it is built as an experiment (own folder, one switch) for Marcos to judge.

---

## Tasks and what each one needs

Full stack. **No migration, no new data.**

| Task | Content | Back end |
|---|---|---|
| T1 | Dates up to today + 7 in `/point/snapshot`, `/point/species` and `/saved-points/{id}/species`: forecast basis and reach in the answer, with tests; the same forecast rule in `/point/forecast` and `/point/calendar` (question 2) | **Endpoint** |
| T2 | The zone's date state, slider, filters column, sheet and panel; chart timeline in step; hand-off from the map; pills out | No. The future stretch needs T1 |
| T3 | Weather card: past and future views | No beyond T1 |
| T4 | Calendar by months | No |
| T5 | Corner card, modal and form | No |

**One branch (Decided, 2026-11-29), as for temperature and wind:** `feat/observatory-zone-time` holds the whole epic: this PRD, the plan, the five tasks and the release, with commits per task (code, then docs). It continues from `docs/observatory-zone-history-prd`, which gets no PR of its own. **Changed 2026-11-30 (Marcos), replaces «squash into an epic branch cut from `main`»:** once the release commits are made, the branch is **renamed** to `epic/observatory-zone-time` and that branch gets the PR into `main`, with *Create a merge commit*. The release commits come first because `CLAUDE.md` lets Claude commit on `feat/*`, not on `epic/*`. `main` keeps the epic's commits one by one. **Why one branch:** separate branches cost too much time in integrations. The version is assigned when the epic is merged. If it grows past two or three weeks, it is cut at the last coherent delivery (see «Cadence» in `system/workflows.spec.md`).

---

## Definition of Done

State on 2026-11-30, with the limits of each check: plan, «As built — R». The unticked points on texts and colours, contrast and targets, and sizes do not hold the release (Marcos, 2026-11-30).

- [x] From every date control (slider, chart timeline and drag, calendar day, weather card day), the thermometer, species list, weather card, calendar, chart and URL show the same date, as in «Date rules».
- [x] A link with `hasta` opens that date; one before the floor or past the forecast's reach is corrected in every block and in the URL. A 180-day chart window does not stop the slider from going back.
- [x] From +1 to +7 the thermometer and the species list (saved points too) are computed for the chosen day and say they are forecast; with a shorter forecast the slider ends where it ends. Back-end tests cover: a past date, the last day with data, a future day, past the reach, a gap and a stale forecast.
- [x] The weather card matches «Weather card» on a past date, «now», +3, +7 and a day without data; its arrows leave the date and the URL alone.
- [x] The calendar matches its tables: paging moves nothing else, 6 rows in every month, and the three summaries, including the current month in its last days.
- [x] The corner card matches its states; Back, Esc and focus work through the stacked dialogs.
- [x] No extra Open-Meteo calls come from changing the date (checked in the code and in the local log).
- [x] The slider's, the weather card's and the calendar's heights do not change between their states.
- [ ] Every new text in ES, CA and EN; sizes in px where controls line up; colours from `src/styles/tokens.css`.
- [ ] Text contrast ≥ 4.5:1 in light and dark, measured per task on the real surface, calendar cells and dimmed days included; touch targets of 44 px for the new buttons. The size of the calendar cells on a 360 px phone is measured and noted.
- [ ] Checked at 1440 × 900, 1024 px wide, a desktop under 48 rem high, 375 × 812, 360 × 740, 924 × 412 and 740 × 360.
- [x] `npm run build` and the back-end tests pass.
- [ ] Retrospective held and release commits made on `feat/observatory-zone-time`; the branch renamed to `epic/observatory-zone-time` (changed 2026-11-30, «One branch»); merged into `main` by PR with a merge commit and tagged.

---

## Deployment readiness

| Item | State |
|---|---|
| External sources and licence | No new source. Open-Meteo, already credited; its free API is for non-commercial use |
| Environment variables, buckets, services | None |
| Migrations | None |
| Bulk loads and quota | None. Future days use the forecast already stored by the cell refresh |
| Order of the deploy | Render and Vercel deploy from the same merge and need not finish together. **If the front end is live before the back end**, today's server cuts a future date to the last day with data, which would show past figures under a future date. So the front end offers future days only when the answer says how far the forecast reaches; otherwise the slider ends at «Hoy». With that, any order works |
| If the cell refresh has not run | The forecast ages: the future stretch shortens or disappears, and the weather card shows «No data» for those days and the calendar falls back to its estimate |
| Checks after the deploy | A short list, recorded point by point: past, «now», +7, a saved point, an old link, the corner |
