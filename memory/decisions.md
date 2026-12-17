# Design and Architecture Decisions

Decisions made during active development, with their reasoning. Complements CLAUDE.md.

---

## There is no home page: `/` redirects to the Observatory (2026-12-14, Marcos, `feat/remove-home-dashboard`)

**Decision:** the dashboard is deleted and `/` redirects to `/observatorio`, keeping that address for the map. Favourite species and followed zones stay in Perfil → «Siguiendo», where they already were. `/zonas` stays as it is, now linked only from there. **Why:** the map and the observed zone say much more; the dashboard showed scoring v2 over the 190 old zones, not the Observatory's cells, and «general conditions», the zone map, species of the month and articles all have a better place. The redirect leaves the PWA's `start_url`, the Android app's `startUrl`, shared map links and the redirects to `/` unchanged. **Discarded:** keeping the code hidden (git has it); serving the Observatory at `/`; a small public landing page.

**Accepted for now:** logged out, the first screen is a sign-in card. Opening the map without an account is a separate task (`pending.md`).

---

## The Android app opens in sticky fullscreen; the web app installed from Chrome stays `standalone` (2026-12-14, Marcos, `feat/android-twa-app`)

**Decision:** `android/twa-manifest.json` has `display: fullscreen-sticky`: status and gesture bars hidden, shown for a moment by swiping from an edge. **Why:** in `standalone`, Chrome 158 does not let an installed app draw behind the gesture bar, so a fixed dark strip showed under the olive sheet (checked on a Pixel 9: bottom safe area 0, and the strip followed neither `theme-color` nor the page's background). Marcos tried it on his phone and prefers it to the strip, giving up the clock and battery in view. **Discarded:** an olive navigation bar in the APK (olive on every screen); waiting for Chrome's edge-to-edge for installed apps (no date). Worth revisiting when Chrome ships it.

---

## Offline, 404 and error pages are painted scenes; unknown addresses no longer go home (2026-12-13, Marcos, `feat/android-twa-app`)

**Decision:** the three states share one painted wood with its mycelium: cut (no network), whole and with no mushrooms (404), a wilted mushroom (error). The catch-all route shows the 404 page instead of redirecting to `/`. A page's crash is caught inside `Layout`, so the menu stays; a crash outside it goes to the router's `errorElement`. **Why:** inside the installed app there is no address bar, so a silent redirect or a blank screen gives no clue of what happened. **Discarded:** line drawings (not the style of the app's illustrations); keeping the redirect; a service worker that caches more than the offline page.

---

## `fungus.cat` is the main address, bare and not `www` (2026-12-12, Marcos, `chore/own-domain`)

**Decision:** the web, the emails' links (`FRONTEND_URL`) and the sender (`no-reply@fungus.cat`) live on the bare `fungus.cat`; `www.fungus.cat` redirects to it with a 308. `fungus-ashen.vercel.app` keeps answering and stays in Google's origins, CARTO's key and `CORS_ORIGINS`, so nothing that points to it breaks. Production's `CORS_ORIGINS` is `http://localhost:5173,https://fungus-ashen.vercel.app,https://fungus.cat`: the first one lets a front end run locally against the production API (Marcos, 2026-12-12). DNS in Cloudflare (free), registrar cdmon, contact `hola@fungus.cat` by Cloudflare forwarding (PRD Q7). **Why:** the Android app (TWA) is tied for good to one origin, and the short one is the one people type; Vercel's default would have made `www` the main one. **Discarded:** `www` as the main address; dropping `fungus-ashen.vercel.app` (shared links and the installed PWA point to it). How it was set up, and how to change it: [`docs/domain-setup.md`](../docs/domain-setup.md).

---

## Express epics: tasks straight on the epic branch (2026-12-10, Marcos)

**Decision:** for an epic where only Marcos writes code, each task is one commit pushed directly to `epic/<name>` (plan line `Mode: express`), with Claude running the whole local suite first and asking «¿Integro?» once per task. First one: `epic/observatory-zones-of-interest`, from T2 (T1 went by PR #259). **Why:** a task PR into an epic is reviewed by nobody and only costs the wait and the pipelines. **Cost accepted:** no gate before a task lands (the local run replaces it; the epic's PR into `main` is the real one) and a task is undone by `git revert`. **Discarded:** keeping task PRs with auto-merge (still waits for the pipelines); dropping `epic/**` from the push trigger of `ci.yml` (left open: each push still runs CI, blocking nothing). **Applies to** an epic only once its branch holds this rule (a merge of `main` into the epic, Marcos's). **Needs the bypass:** the `epic/**` ruleset requires PRs (GH013 on a plain push); Marcos added himself to its bypass list on 2026-12-10 (option A; discarded: dropping the PR requirement for `epic/**`, or a separate ruleset). Each push reports «Bypassed rule violations».

---

## Zones of interest: a «Punto de interés» kind (red heart) next to the Private / Public switch (2026-12-10, `epic/observatory-zones-of-interest`)

**Decision (Marcos, with the PRD's proposals for Q2–Q5, Q7, Q8 and Q10 accepted):** a new corner kind, `point_of_interest`, joins sin tipo, sitio de setas, prospección and aparcamiento. Only the administrator sees it in the kind selector; a normal user never has it, and the private copy of a zone («Añadir como rincón») takes the kind «sin tipo». Its pin is a **red heart** (`#c24a63`, cream outline and heart), chosen among five (violet star, violet mountain, green with a gold border, red heart, violet compass). **The Private / Public switch stays**: saving a point and making it visible to everyone are different acts, so the administrator can keep a point of interest as a private draft (drawn dimmed, for them only) and publish it when ready. The two are tied by a rule: a row is public only with that kind, and changing the kind makes it private (the server enforces it; the form warns first). A public row has no owner and survives the deletion of any account.
**Why:** the kind makes the zones recognisable on the map and in forms without a separate concept, while the switch keeps a draft from reaching users by mistake. **Discarded:** the kind replacing the switch (Claude's first proposal: no visibility column; it would have lost the draft state); a public row of any kind, for example a public car park (not needed now); an administrator's catalogue of base labels for the zones (Marcos: not now).
**Claude's recommendation that was not taken:** the violet star (the violet matches no other kind and a star reads as «featured»); Marcos chose the heart. It can be mistaken for «favourite», which the map does not use for corners.
Plan: `memory/observatory-zones-of-interest-plan.md` (T1–T8 cut 1, then cut 2).

**T2 (2026-12-10, Claude's call, same epic):** a zone keeps its author as `user_id` while the author's account exists (the database then also protects it from duplicates at one place for that author) and becomes ownerless when the account goes; the store's personal methods never return a public row, and an administrator reaches public rows through an explicit `public=True`, so a normal user's 404 does not depend on remembering a filter. **Discarded:** a public row always ownerless (loses the author and the unique key for nothing); a separate admin store or router (a second code path for the same table).

**Downgrade of migration 030 (Marcos, 2026-12-10):** public rows become the private rows of the first administrator (lowest id) with kind `unspecified`, `is_public` false, before the columns and checks go; with no administrator it refuses with a clear message instead of deleting rows or leaving them without an owner. **Detail added in T1 (Claude):** it refuses only when a public row exists (a database with none goes down without an administrator), and also when the first administrator already has a corner at the same coordinates (the unique place would fail). **Discarded:** deleting the public rows (loses data); owner left null (the old column is `NOT NULL`).

---

## Own labels on a corner: a comparison key, a tag shape and a veil by theme (2026-12-04, `feat/corner-field-data`, T8)

**Decision (Marcos, every row of a table, option A):** the user's own labels («etiquetas», `labels` in the code, because «tags» is the species) live in `saved_point_labels` (migration 028), kept as written and compared by a key without case, accents or extra spaces, so «Pinar» and «pínar» are one label and the form first used is shown. Up to 10 per corner, 30 characters, 200 distinct per user. Field = pills with × plus a box that suggests the user's labels; shown after the species in the dialog and, up to two and «+N», in the briefs; «Mis rincones» filters by them with OR inside the labels and AND with the other filters. **Look (Marcos):** a tag shape (pointed left side, rectangular right side with rounded corners) (the «#» that first went before the name was dropped in T8b); olive over the stone and the dialog, a dark veil over the ground colour; species pills and the editor's switch use a dark veil in light, because the glass is white over white.

**Why:** a lower-cased label (the PRD's first proposal) loses the capitals of proper names; a table of labels apart would need its own management, and the vocabulary is already in the corners.

**Discarded:** a comma-separated text line (awkward on a phone keyboard), a list with a «new label» dialog (more taps), the label as a plain glass pill with an icon (does not set it apart from the species), renaming or deleting a label everywhere now (later, Q15).

---

## The score's green and red are lifted so every band takes the dark ink (2026-12-02, `feat/design-system`)

**Decision (Marcos, test 2 of two):** in dark, «Excelente» `#448165` → `#4fa07c` and «Malo» `#a0514b` → `#db726a` (OKLCH, same hue, chroma +25 %, lightness up to 4.55:1 with `#2b2a1f`); the five bands share one ink. In light, the orange and the red are a little more saturated (`#ee8f4f`, `#e46a62`). **Why:** the two darkest bands were the only ones with a white ink. **Cost:** «Malo» is a salmon now, no longer a maroon; the heat layer's low band (opacity 0.34) should be looked at on the satellite. **Discarded:** the same chroma (`#609d80`, `#ce7a72`).

---

## The active species' card is outlined in gold; «Guardar rincón» is a call to action (2026-12-02, `feat/design-system`)

**Decision (Marcos, option A of two):** the selected species' card gets a 2 px outline in `--color-coffee-light` (the gold of the timeline's marker), not a thicker olive one: olive means «press», the gold says «selected». The dashed forecast line of the day bar stops using the gold (grey, as its track). In the observed zone the saved-corner card for an unsaved point is only a `BigCta` «Guardar rincón» with the line «Recuerda el punto, etiqueta setas y añade notas» and five scenes (the pin alone, tags, note, photos, the place stamped with a heart), the whole card being the button on the ground surface; the long paragraph is gone. **Discarded:** olive at 3 px (B).

---

## Edibility badges take the score bands' colours (2026-12-02, `feat/design-system`, T4 started)

**Decision (Marcos, option C of five side by side):** a soft tint (16 %) of the matching score band, cream text and a dot in the band's full colour. Mapping: excelente = high (green), comestible = good (lime), precaución = ok (yellow), tóxica = mid (orange), mortal = low (red); «No comestible» stays neutral (stone), outside the score scale. The species' name coloured by edibility (`nameColor`) keeps a coloured text: `--ui-edib-*-text` now points to the band's text tone.

**Why:** the vivid emerald and teal looked like a second green next to the softer score, and six badge texts were under 4.5:1; cream on the tints is 7.2–10.5:1 in both themes. **Also:** mortal and «Malo» now share the red; the solid variant over photos (`edib-solid-*`) keeps the old vivid colours for now. **Discarded:** solid fill (A), band-coloured text (B), outline (D), dot only (E).

---

## Ramps: the light theme's olives stay literals for now (2026-12-02, `feat/design-system`, T1)

**Decision (Marcos, from a table, option A):** `--stone-*`, `--olive-*` and `--ground-*` hold the dark theme's colours at their steps; light's olives (`#758847`, `#667739`) and its map surface stay as commented literals in `tokens.css` until T4.

**Why:** they have more chroma than olive-500, so they cannot be steps of one smooth ramp without changing pixels, and T1 is visually neutral. **Discarded:** a separate `--olive-light-*` pair (B), redefining light on the ramp (C, changes it); both can come back in T4.

---

## Stone, olive and ground: three colour families, and what each one is for (2026-12-02, `feat/design-system`)

**Decision (Marcos, after side-by-side proposals):** the dark theme's colours come in three families, named after what they look like: **piedra / stone** (dark brownish neutral: page, modals, the map's navigation and its cards), **olivo / olive** (yellowish green: what is active and the primary buttons; the species' sheet and the zone's filters) and **tierra / ground** (yellowish brown, the khaki: the point's sheet and the saved corner, «Mi rincón»). Rule: stone is where you navigate, olive what you filter or press, ground what is yours. Token names: `--surface-stone`, `--surface-olive`, `--surface-ground` (and `--stone-*`, `--olive-*`, `--ground-*` as ramps in the PRD of the epic, not built yet). The ground was chosen as «caqui» (option A) over «humus» and «suelo».

**Why:** the names `coffee/40` and `--color-bar` no longer matched their colours (a greenish opaque; a gold that became olive), three tokens held the same colour (`--color-search-bg`, `--map-surface`, the highlighted card) and nine buttons carried a hardcoded gold hover. **Discarded:** olive for every sheet of the map (it stops meaning «you can act»), all stone (the map loses its warmth).

**Buttons (same session):** the main call to action of the map is not a classic button («Observar zona», «Ver ficha»: `BigCta`, a stone block with an animated illustration, chosen between five proposals; the photo of the zone was discarded because it competes with the satellite map and does not fit mixed forests); the secondary actions are a dark veil (18 %) with `0.5rem` radius and 44 px; on the coloured cards, translucent white at 15 % (primary) and a 2 px outline of the same white (secondary). The translucent white lowers the text contrast on the ground card (3.9:1 with white text, under 4.5): Marcos prefers the look; the option to darken the ground one step is left open.

**Scores and text:** the score bands are 80 % of their chroma, with the dark ink on «Regular» (`#d58b54`); the map's heat layer and its legend follow (their opacity may need raising on the satellite); the text cream is `#f8f2ec`. Light is unchanged by all of this.

---

## The forecast's chance of rain is stored per cell and shown on the point's forecast card (2026-12-01, `feat/observatory-precip-probability`)

**Decision (Marcos, from a table, «forecast card of the point»):** keep `precipitation_probability_max` for the cells' forecast days (`climate_cell_history.precip_prob_pct`) and write it next to the millimetres on each forecast day, as `· 70 %`.

**Why:** the millimetres say how much, not how likely; the figure was already in the forecast request and was thrown away, so it costs no Open-Meteo call. **Also:** past days show nothing (a stored 0 % is shown); it is not altitude-corrected and neither the layers nor the scoring read it. **Discarded for now:** showing it on the map's layers, and on the zones' forecast (zones already store it).

---

## The timeline's frame covers the days the chart draws (2026-11-30, `fix/observatory-zone-readability`)

**Decision (Marcos, from a table, option A):** the frame on the strip under the chart runs from the window's start to the last day drawn, or to the strip's end; the line under it says those dates. What is chosen and dragged is still the window (`dias`).

**Why:** the marker can be put on any day in view, past the window's end too, and then stood outside the frame. **Discarded:** the window following the marker (the chart would move on a tap, discarded in `epic/observatory-zone-time`), stretching it to the marker (a tap would change its length), stopping the marker at the window's end (loses the days ahead).

**Also:** shortening the window cannot leave the marker before it: the start handle stops at it, and from the end handle the marker goes to the first day.

---

## The chart's timeline shows on phones too (2026-11-30, `fix/observatory-zone-readability`)

**Decision (Marcos, after trying it):** the strip under the chart is the same on every size, with its dates and «Volver a hoy» below it. Replaces «No timeline under 640 px» of `epic/observatory-zone-time`.

**Why:** on a phone nothing else set how many days the chart shows. **Discarded for now:** range buttons and «Volver a hoy» instead of the strip (Claude's proposal, for the small drag handles).

---

## A score is a pill, and the desktop zone header stays put (2026-11-30, `fix/observatory-zone-readability`)

**Decision (Marcos, from drawn options):** (1) every score is drawn as a pill, the figure on its band's solid colour, calendar included; (2) from 1024 px the observed zone's header is fixed, keeps its glass, and after the thermometer shows the score cut down to pill, band and day, with no divider from the title.

**Why:** in light, «Buena», «Regular» and «Mala» written as coloured text looked alike (OKLab distance ×100 of 4.1 and 6.1 between neighbours); a colour fills an area better than strokes, and the pill gives the score its own shape. The thermometer sums up the zone, so it should not leave with the scroll.

**Colours (Marcos, same day, after seeing the first build and a side-by-side):** the thermometer's tones, not saturated ones: with pills this present, saturation tired the eye, the calendar most. One set per theme, as the scale showed them at 60 % over the card (dark «Excelente» and «Buena» slightly darker, for white text at 4.5:1). In light «Buena» is a clearer yellow (`#f0b429`): with dark ink contrast is not the limit, and it had to read apart from «Regular»'s orange. Score bars use the same fills, so scale and pill match.

**Dark, after QA (Marcos, four options drawn):** the scale's own tones left «Regular» and «Buena» as two browns and «Muy buena» lost in the page. «Buena» is a clear yellow (`#d9a62e`) and «Muy buena» a lime (`#9cb44c`), both with dark ink (OKLab ×100: yellow to orange 4.9 → 19.2, «Muy buena» to the page 11.2 → 34.2). Accepted: the lime draws the eye before «Excelente». Discarded: a leaf green (too near «Excelente») and a bluish one (breaks the run to green).

**Light matched to dark (Marcos, same day):** each light fill takes the OKLCH hue and chroma of its dark one at its own lightness. Measured first: light «Excelente» was 7° bluer and light «Muy buena» had under half the chroma (a greyish green). «Buena» keeps `#f0b429` (same hue, the yellow he chose). A change to one theme's band is made to both.

**Taken while building, open to change:** the calendar's estimates are a tint, to keep them apart from forecast days. The `--ui-score-*-bar` tokens stay for the chart's lines.

**Discarded:** two sets of text colours (large and small figures); one more separated text palette; ink figures with a colour mark; for the header, the full bar in the same row, a second row, and a header that still hides on scroll.

---

## A real phone is not a condition of anything unless Marcos asks (2026-11-30)

**Decision (Marcos):** no task, epic, release or check after a deploy asks for a test on a real phone or lists it as pending. Replaces the rule in `system/workflows.spec.md` that a gesture was checked with a finger before its task closed.

**Why:** he does his own QA on desktop and phone after publishing and does not want anything waiting for him to confirm it; he can only try a phone against production.

**Accepted:** a touch fault would first show in production.

---

## The calendar is a month filled by score, read from the series and the calendar's answer (2026-11-30, `feat/observatory-zone-time`, T4)

**Decision (Marcos, K1 and D2):** each day filled with its band's colour, the zone's day in a thick ink border, a detail line under the grid with the score large. Rules: PRD, «Calendar».

**Why:** the colour of the whole day lets the good ones be seen at a glance.

**Discarded:** the weather card's look with the score as a bar (Claude's recommendation), colour only on the past, dimming the days that cannot be chosen, the chosen date in a pill.

**Colours in dark (W1):** white text, each band darkened only as far as it needs for 4.5:1; calendar only. **Why:** the old vivid fills failed with cream text, and Claude's first fix, toning every band towards black, made some hard to tell apart. **Discarded:** dark text on vivid fills (P1–P4), black or white per cell (R), three more saturated or re-hued white-text sets (W2–W4). Weighed afterwards and dropped (drawn only): the score coloured as in the species list, over translucent days (Marcos: leave W1).

---

## The zone's chart has a movable marker: the observed day is the one under it (2026-11-29, `feat/observatory-zone-time`)

**Decision (Marcos):** the marker's handle can be dragged to any day in view and the chart stays; a click does the same; dragging the chart or the timeline moves the data under the marker. A date from another control puts it back in its usual place. Replaces the entry below in what a click does to the chart and in «the window's end is the observed day».

**Why:** the chart cannot be dragged past today, so the days ahead were out of reach by dragging; and any day in view should be a choice without moving the chart.

**Given up:** the timeline's right end always being the observed day; a small mark on the timeline says where it is. **Discarded:** keeping the old rule and sliding the chart after the release.

---

## A click on the zone's chart sets its date; a drag still does (2026-11-29, `feat/observatory-zone-time`)

**Decision (Marcos):** a click or tap with no drag picks the day; dragging keeps writing the window's end as the date. One rule stays: the window's end is the observed day. The day is marked as the slider's cursor (M4).

**Why:** a peak seen on the chart is where one wants the whole zone to look. Leaving the date alone while dragging was weighed (it matches the weather card's arrows) and dropped: the timeline moves with the chart, and its right end would no longer mean the observed day.

**Discarded:** a «Ver este día» button for touch; centring the observed day always (with long windows there are not enough days after it).

---

## The weather card is seven days that follow the zone's date, with arrows of its own (2026-11-29, `feat/observatory-zone-time`, T3)

**Decision (Marcos):** the card shows one row of 7 days around a centre, today to start with. Its arrows move them up to 3 days without touching the date, tapping a day sets it, and a date they do not hold centres them on it. Forecast (today included) is drawn dashed with no fill; the zone's day, today on «now», in gold over a tint. Full rules: PRD, «Weather card».

**Step on narrow rows (Claude's proposal, accepted by Marcos 2026-11-30):** one day less than the cards that fit, 3 at most, with the row's scroll left where it was. A fixed 3 loses every card in view on a phone.

**Why:** once the card is tied to the date filter, «the coming 7 days» and a second strip of previous or later days stop making sense: which days to see is given by the date. The days move only when a date is not among them, so a tapped day stays put. Steps shorter than a week show how one batch continues into the next. Today is dashed because its figures are forecast: the day has not ended.

**Discarded:** the approved design (7 cards by mode plus a strip of 9 days; Marcos did not like any of its four drawings); weeks from Monday to Sunday (on a Sunday «Hoy» shows no forecast), from today, or with today sixth; fixed weeks paged one at a time (built, then dropped: the continuation did not show); today solid when chosen; arrows that change the date.

---

## The observed zone's date lives in `hasta`, with today meaning «now», and one module reads its rules (2026-11-29, `feat/observatory-zone-time`, T2)

**Decision:** `lib/zoneDate.js` is the only place that turns `hasta` and the limits into «now», past or future, and clamps it, once the limits are known. The chart draws its window up to that date (shorter near the start) and writes `dias` only when an edge is stretched. The slider is `DayBar` with new props (`nowDay` switches the zone's behaviour), so the map's use does not change. The filters have three layouts (column, sheet, panel) around the same slider and list. A simplified graph of the point's score behind the slider is being tried (experiment with a switch), not decided.

**Why:** the PRD's «Date rules»; the same value moved by the slider, the chart and the map's hand-off must not be interpreted in three places.

**The head (later the same day):** date and species are one card headed «Zona filtrada por» with the summary and the filter's icon, the same piece on the column, the sheet and the panel. **Why:** nothing said these were filters, and desktop and phone should read alike; it matches the map's «Mapa filtrado por». **Discarded:** an eyebrow «Estás viendo», a «Filtrar la zona» title, the questions «¿Cuándo?» and «¿Qué seta?», a full sentence as title; a chevron at the right (the sheet's handle already says it opens).

**Second pass (to try):** a filter in force is a pill with its × inside that head, the chosen species is pinned and outlined at the top of the list, and search and edibility share a line. **Why:** each filter is reset in one tap, as with production's pills, and the list gains height. **Discarded:** a «Quitar» button over the list; the other space options (selector folded behind a button, slider shrinking on scroll, taller middle height, «Fecha» / «Seta» tabs).

**Filter icon:** the app's filter icon (`IC.filter`) is the sliders one, no longer the funnel, for every use of it. **Why (Marcos):** it is the more familiar filter icon.

**Discarded (from drawings):** slider with arrows beside the track, with «Hoy» under the date, or as a month ruler; forecast stretch as a band, one dot per day, hatching or the map's plain «+7 d»; closed bar in two halves, with direct-exit pills, as one sentence or as a floating card.

## The observed zone's corner stays a card; the header is one line and hides on scroll (2026-11-29, `feat/observatory-zone-time`, T5)

**Decision (Marcos):** the corner is a complete card, to be read, first on the page in one column and on top of the right column from 1024 px. It scrolls away; the filters under it stick. «Ver mi rincón» opens the dialog, where «Editar» lives. The header (toponym and ×) hides going down and returns going up, as the site's, and carries no corner action.

**Why:** a header button, which the PRD proposed and was built first, hid the notes and photos that the card showed at a glance.

**Discarded:** the header button (one line with an icon on the phone; then two lines under 640 px, which was built in `023856e`); a summary card and a minimal one.

---

## Back closes overlays through one history stack keyed by the router's index (2026-11-29, `feat/observatory-zone-time`, T5)

**Decision:** `useBackClose(open, onClose)`; one provider around the routes keeps one history entry (same URL) per open overlay. Entries carry no identity: only how many overlays are open counts. They are told apart by React Router's `history.state.idx`.

**Why:** the Observatory rewrites its URL with `replace` while a dialog is open, which keeps the index and drops the location state. Counting levels means a dialog replacing another needs no history operation, and closing three at once is one `go(-3)`.

**Discarded:** one marker per overlay in location state; `window.history.pushState` by hand (the router would not know the entry).

## A point's forecast rule lives with the point's builders, not with their callers (2026-11-29, `feat/observatory-zone-time`)

**Decision (taken while building T1, not discussed beforehand):** the limits and date fields that the map's layers and the point share moved to `services/forecast_window.py`. The point's builders (snapshot, species, forecast, calendar) apply the freshness rule themselves; the layers still receive `fresh_since` from their router.

**Why:** the point could not import from `layer_probability`, which already imports `point_species`. An optional `fresh_since` that defaults to «any age» would let a new caller show a stale forecast without noticing.

**Discarded:** passing `fresh_since` from the routers, as the layers do; keeping the helpers in `layer_probability`.

The product decision (the point follows the map's rule) is question 2 of `observatory-zone-time-prd.md`.

---

## Wind layer: mean, gust and direction captured from now on, Average · Gust on the map, a dense arrow grid (2026-11-28, `feat/observatory-meteo-wind`)

**Decisions (Marcos), cut 3 of the Meteo PRD:**
- **Data:** every cell also stores the daily mean wind, the maximum gust and the dominant direction, from the nightly cell refresh on. The history of past days is a pending task. Marcos's proposal: Claude had proposed painting the stored daily maximum, which needed no new data.
- **Map:** selector Average · Gust, the chosen day only, cold palette with calm almost transparent; the daily maximum is not shown in the layer.
- **Direction:** a dense grid of arrows fixed on the screen. Claude had proposed one arrow per cell when zoomed in.
- **Point card:** the painted value large, the other and the direction beside it.
- **Day selector:** a weekly mean line with a band up to the gust.
- **Missing days:** rain's rules; a missing figure is stored as null, never 0. Days before the capture are without data.
- **Labels:** the observed zone's «Viento medio» texts, which show the daily maximum, are fixed in this cut.
- **Delivery:** everything together in one branch.
- **With the plan (2026-11-29, P-W1 to P-W6):** cuts of mean 5 · 10 · 20 · 30 · 40+ and gust 30 · 50 · 70 · 90 · 110+ km/h; average by default; direction in eight points, interpolated as vectors, «variable» where they nearly cancel; an arrow every 48 px to start with, one size, redrawn when the map stops; the first day with data and the weekly band need at least half the cells; the layer ships turned on, merged late in the day before the 00:40 UTC refresh.

- **When to merge (2026-11-29, Marcos; changes P-W6):** by day, accepting the layer empty or incomplete until a cell refresh runs. Discarded: waiting for the end of the day, just before the 00:40 UTC refresh.
- **Arrows' colour (2026-11-29, after the browser check):** dark with a light edge on the relief base map, which is pale and where the light ones were lost; light with a dark edge on satellite and streets. Discarded: thicker or solid light arrows on all maps, and dark ones on all.

**Discarded:** gust cuts from 20 to 100+, opening on the gust, sixteen points or the nearest cell's direction, arrows sized by speed, a day counting with a single cell, a second delivery to turn the layer on; painting the maximum (alone or as a third value); only the gust; capture shipped before the layer; warm, banded, threshold and placeholder scales; a window of days or a count of windy days; the other cards; arrows only on the card or the tapped point, a sparse grid, arrows only when zoomed in.

**Why:** mean, gust and direction are what describes the wind in detail; the extra work was no reason to leave them out (Marcos). The other choices came from the side-by-side drawings, with no further reasons given.

**Known limits:** one figure per cell (~8 × 11 km), not corrected by altitude or relief; the dense grid interpolates between cells and can look more local than the data; Open-Meteo does not say, in the pages read, how the dominant direction is computed; the past is empty until the backfill.

---

## Temperature layer: the day's maximum, average or minimum, corrected by altitude, on one −10 to 40+ scale (2026-11-28, `docs/observatory-meteo-temperature`)

**Decisions (Marcos), cut 2 of the Meteo PRD:**
- **Value:** one map, with a selector Max · Average · Min; average by default.
- **Altitude:** corrected in the browser with the elevation raster, 0.65 °C per 100 m, the rate of the point's series.
- **Window:** the chosen day only.
- **Scale:** one for the three values, −10 to 40+ °C, continuous, violet → blue → green → yellow → red → garnet.
- **Point card:** the three values: minimum and maximum on two lines, labelled, and the average large and unlabelled beside them, as tall as both; all in the card's own text colour. Read from the map's own computation.
- **Plan:** approved. The map never paints an uncorrected temperature (it waits for the relief, with retry if it fails); the weekly band uses the legend's −10 to 40 °C and colours; back end first, then the front end, then the release.
- **One task, one branch:** temperature is a single task in `feat/observatory-meteo-temperature`: specification and plan, back end, front end and its way to `main` are subtasks of it, with commits per stage (Marcos, when closing the docs). The commits made on `docs/observatory-meteo-temperature` go with it and that branch gets no PR. **Discarded:** a docs branch with its own PR before the code; two code branches and a release branch; committing straight on `epic/observatory-meteo`. **Why:** the separate steps did not seem necessary to Marcos. **Reaches `main` through the epic** (Marcos, 2026-11-28), as `system/workflows.spec.md` says, rather than by a PR straight into `main`, which would have left the epic behind before wind. **Version v7.7.0**, with no retrospective at this merge (one at the epic's close, as settled for rain).
- **Day selector:** a weekly band from the coldest day's minimum to the warmest day's maximum (each day the mean over the cells), with the mean line.
- **Missing days:** the rain layer's rules.

**Discarded:** a single fixed value; no altitude correction, or elevation bands in the back end; a mean or extremes over a window of days; one scale per value, stepped bands, the other four palettes; the card with only the chosen value, with the other two under the large one, or the three in a row; the figures coloured by the scale (a dot beside each end; the text in the exact legend colour, in a hue adjusted until readable, or over a darker box); the point's own computation for the card; a band of mean minima and maxima, a single line, three lines, no drawing; hatching without estimating.

**Why:** a mean of several days adds little for fruiting, while cold peaks and a drop within the good range can matter (window); minimum and maximum matter perhaps more than the average (card); the weekly band was changed to extremes so those peaks show. The production query of the same day (PRD, «Data behind the temperature scale») shows the range holds at least 99 % of the uncorrected cell values. The other choices came from the side-by-side drawings, with no further reasons given.

**Known limits:** a fixed rate does not reproduce inversions, summits above the cells' mean elevations are extrapolated, and neither was compared with weather stations. The card's figure can differ from the observed zone's, which uses another elevation source. The palette's green may read as «favourable», and colour blindness was not tested.

## A short landscape screen keeps the side panels (2026-11-27, `feat/observatory-meteo-rain-release`)

**Decision (Marcos, in QA; option A):** with `(orientation: landscape) and (max-height: 500px) and (min-width: 640px)` the map does not take the bottom bar of «under 1024 px». The right side holds a rail of **icons only** (Meteo, Zonas, Hábitat, Vista; 44 px, 40 up to 380 px high) with «My location» under it, and the open panel beside it, **360 px** for all of them; the left side holds the search, the day pill and the cards, which narrow to the free room. The zoom buttons go only with `pointer: coarse`; with a mouse they sit beside «My location» and the panel ends above them.

**Why:** under the site's header a phone held sideways has about 260–330 px of height: the bottom bar's sheets showed 173 of Meteo's 451 px at 924 × 412 and covered the map. The 640 px keep out a phone held upright, whose keyboard can make it look sideways (not tried on a device).

**Discarded:** the four buttons with their names and «My location» beside the column; keeping the bottom bar and removing the site's header in landscape.

**The cards at the left (option 1, same day):** they did not fit under the search (the point's card showed its title only at 740 × 360 with a species; the unfolded species card went under the search). Now the unfolded card, only one at a time, takes the whole left column: the search, the day pill, the hint and the other card's bar are hidden until it folds or closes. The species card scrolls if it does not fit. With both folded each is one line. **Discarded:** keeping the search in view with one card scrolling under it; the cards at the right, in turns with the panel.

## Rain release: filled line, one short help, `/weeks` not reused, migration and version (2026-11-27, `feat/observatory-meteo-rain-release`)

**Decisions (Marcos), before the rain delivery goes to `main`:**
- **Weekly figures as a filled line** (it was an experiment, `dayArea/`): it stays, for coherence with the observed zone's charts. It replaces S2 A (rain in one blue instead of the 7 d scale) and S3 B (forecast with a fainter fill and a dashed line, not outlined bars). The bars' code and the `localStorage` switch are gone. In Lluvia a week of fewer than seven days is still drawn at its weekly pace (sum × 7 / days), and the help says so. A week with a figure between two without one is a dot.
- **Condiciones' help:** one ⓘ, where it was, with two short paragraphs (map and chart), about 365 characters in ES instead of about 900. The CREAF and ICGC citations leave it: the sources dialog credits both.
- **`/observatory/layer/weeks` answers `Cache-Control: private, no-cache`:** the stored series fills up after a deploy, and the hour the other GETs get could keep an empty or half chart on screen.
- **Migration 023:** Render applies it at start-up. The deploy is merged by day, after that night's cell refresh has finished.
- **Version:** v7.6.0. **No retrospective for this delivery:** it is held when the epic closes.

**Discarded:** weekly bars; each day of the rain line as the sum of its last seven days (back-end change); bars in Lluvia and a line in Condiciones; a second ⓘ for the chart; a dialog for the help; migrating by hand before the merge (from the Mac or with SQL in Supabase); a retrospective at this merge.

## With all of Catalonia in view, the map keeps it clear of the interface (2026-11-27, `feat/observatory-meteo-day-selector`)

**Decision (Marcos):** when the window changes size or a panel, card or sheet opens, closes, folds or grows, and the whole of Catalonia is in view, the map moves it to the part left free. Zoomed in on a place it is left alone.

**How (`hooks/useKeepOverview.js`, `lib/freeArea.js`):** what covers the map is marked `data-map-cover`; among the rectangles bounded by those edges, the one that shows Catalonia's box largest wins (the widest among those of the same zoom step). It runs once, 450 ms after the last change, with no layer recomputed. «In view» = a core a little inside Catalonia's box is visible and the zoom is no more than one level over the one that fits it. With less than 160 px free either way the map stays.

**Consequences:** the map's zoom now goes by quarter levels (`lib/mapZoom.js`): the wheel and pinch stop at quarters, the buttons still move a whole level. It must be the map's own step: restoring whole levels made Leaflet round the fitted zoom back on its next move. The drag limits also admit the fitted view. A fitted view the user has not panned or zoomed keeps being re-fitted even if it does not hold all of Catalonia (fix in QA: with the species' sheet and Meteo at 640 px it ran off the right edge and closing Meteo did not bring it back).

**Minimum zoom stays at 7** (Marcos, 2026-11-27): over a phone's Meteo sheet Catalonia is centred but cut at the top and bottom, and that is accepted; lowering it to 6.5 so that it fits was offered and declined.

## Choosing a species unfolds its sheet (2026-11-27, `feat/observatory-meteo-day-selector`)

**Decision (Marcos):** filtering by a species in the search unfolds its sheet (phone) or card (desktop), with nothing else open or with a tab's sheet or a point's sheet open; on the phone those fold or close, as the accordion already did when the species' bar was tapped. A species that arrives with the link stays folded, and so does one chosen inside the observed zone. On desktop the other cards and panels are left as they are.

## Folded sheets halve while another is unfolded (2026-11-27, `feat/observatory-meteo-day-selector`)

**Decision (Marcos):** in the phone layout, while one sheet is unfolded (a tab's or Vista's, the species' card, the point's sheet) the folded ones show half their height; with all of them folded they have their full folded height again.

**As built:** about 40 px instead of about 80, which only holds one line: handle, name and ×. The species' bar drops «Mapa filtrado por» and narrows its photo to 56 px; the point's sheet cuts its title to one line and hides the comarca, altitude and coordinates. The point's sheet folded by its own handle counts as folded (`onFoldedChange`). Desktop's cards do not change.

## «My location» stays in the corner while it fits beside the column (2026-11-27, `feat/observatory-meteo-day-selector`)

**Decision (Marcos):** in the phone layout, the round button stays at the bottom right while the map is wide enough for it beside the 450 px column (from 534 px: the button plus 16 px at each side); narrower, it rides above the sheets. Its right margin goes from 32 to 16 px, and so does its gap to a sheet.

**Credits:** they drop to the corner too when their one line fits beside the column, with the button just above them. When it does not fit they go on top of whatever the column holds (bar, tab sheet, species' and point's sheets), so no sheet hides them (QA: they stayed at the bar's height, clipped by the species' sheet or hidden under it on a phone); between 534 px and that width the button stays in the corner, below them. Where the button is above the credits it sits just clear of them (`hooks/useMapCorner.js` measures both).

**Up to a 767 px wide map the credits are at the left** (Marcos, later in QA), on top of whatever the column holds, even where they would fit beside it: right-aligned they left a gap. Narrower than 534 px, «My location» comes down to 16 px over the column's top and shares their row at the right; they wrap before reaching it. At 320 px today's one line fits (1 px between the two boxes). This replaces, up to 767 px, what the paragraph above says about the corner. `useMapCorner` also watches the map's box: Leaflet fires no `resize` on some 1 px changes (seen from 767 to 768).

## The Observatory map has the phone's layout under 1024 px; Meteo's panel is 450 px (2026-11-27, `feat/observatory-meteo-day-selector`)

**Decision (Marcos):** from 1023 px down the map uses the phone's layout: the tabs as a bottom bar, and the tabs, the point and the species as sheets in one accordion; no side panels, rail or zoom buttons. From 1024 px the side panels stay, Meteo's (all its segments) at 450 px and the others at 360. What belongs to the device stays at the phone's width (under 640 px): the fullscreen under the camera, dialogs as bottom sheets, the site header, and the rain legend without its «good» band.

**Why:** between 640 and 1023 the side panel left the place and species search unusable and piled up with the point's card.

**One column at the left (same day, final):** under 1024 px the bottom bar and the sheets (tabs, point, species) are at most 450 px wide, the desktop Meteo card's width, flush with the left edge; the place and species search, the filter strip and the map hint start at the same edge with the phone's 12 px at each side, so 426 px (`src/lib/mapColumn.js`). On a screen of 450 px or less they take its whole width, as before.

**Tried on the way:** only the content limited to a centred 767 px with full-width surfaces (Marcos meant the wrappers); the wrappers centred at 767 px; centred at 450 px.

**Discarded:** a card growing from 360 to 450 px between 640 and 1024 (built and seen the same day, then removed); moving the rain unit beside the colour legend.

**Changes earlier decisions:** «below 1024 px the point card and a panel take turns» no longer applies: they are sheets of one accordion.

## Phone tab sheets: the handle takes no room of its own (2026-11-27, `feat/observatory-meteo-day-selector`)

**Decision (Marcos):** in the sheets that open from the bottom bar (Meteo, Zonas, Hábitat, Vista) the drag handle lies over the top of the panel instead of in a strip of its own, its line 13 px under the sheet's edge as on the other sheets (first placed in the middle of the header row, which was lower than on the rest: corrected in QA), so the title starts as far from the top as from the sides. It stays a button (96 × 28 px) for a tap and the keyboard. The Vista header's × was given the row height of the others. The point card's and the species' sheets keep their handle as it was.

**Why:** the whole sheet already drags, so the strip only cost height (about 24 px).

## Lluvia turned on in the day selector branch (2026-11-27, `feat/observatory-meteo-day-selector`)

**Decision (Marcos, in QA):** `ready: true` for rain comes in this branch, not in the point card's: no «Pronto», and `capa=lluvia` can be linked.

**Known gap until the card branch:** with Lluvia on, the point card still shows the conditions percentage, «Observar» does not open the zone on the bar's day, and the preset is not in the URL (`acum`): a link opens on 7 d. A merge into `main` before that branch would publish Lluvia like this. **Closed the same day:** Marcos took the card, «Observar» and `acum` into this branch (little work, front end only, same files; without them it could not go to `main`).

## Rain layer: a 14-day window, with its own scale (2026-11-27, `feat/observatory-meteo-day-selector`)

**Decision (Marcos):** a fourth preset, 14 d, between 7 d and 21 d, with the marks 1 · 15 · 30 · 60 · 100 · 150+ mm and the same six colours. No «good» band: that one belongs to the 21-day chart.

**Why:** Marcos missed it in the panel. The marks keep the strong colours about as rare as in the other windows: on the local data (111,542 complete archive windows, not production, less than a year) 100 mm was reached by 5.6 % and 140 / 160 mm by 1.5 / 0.8 % (150 not measured); in 7 d and 21 d the fifth mark is reached by 5.5–5.8 % and the sixth by 0.9–1.5 %.

**Discarded:** 1 · 15 · 30 · 50 · 90 · 140+ (half way between 7 d and 21 d), the 21 d marks, the 7 d marks.

## Day selector: forecast days four times wider (2026-11-27, `feat/observatory-meteo-day-selector`)

**Decision (Marcos, among five drawings after seeing the bar):** the days from today on take four times the width of a past day (about 46 px of 315 for the week ahead). With it, as drawn: forecast bars at least 7 px high with an opaque outline, the dashed «hoy» line over and below the handle, and «+n d» at the end of the axis.

**Why:** at one scale the forecast was about 13 px: the rest of the current week 3.5 px, its outline looking filled.

**Discarded:** daily forecast bars in a stretch of their own (changes the back end); a scale opening gradually near today (three scales); a separate forecast block with two equal bars; the same scale with a tinted zone.

**Known cost:** the past is 11 % narrower and a drag changes pace at today.

## Day selector of Meteo: bars, forecast, storage and finger (S1–S6, 2026-11-27, `epic/observatory-meteo`)

**Decision (Marcos), after four drawings with six months of local data:**
- **S1:** Condiciones' bars follow the chosen species, whichever it is; excellent ones stored, the rest computed when asked.
- **S2:** rain bars use the map's 7 d scale, one colour per bar, with the drawing's minimum opacity for light weeks; 60 mm fills the bar.
- **S3:** forecast outlined only; calendar weeks Monday–Sunday, the current one split at today.
- **S4:** series in a table (migration 023) filled after the cell refresh, each day computed as the map does.
- **S5:** drag by day with a ±5-day magnifier, arrows of one day.
- **S6:** the rating is the mean of all Catalonia.
- **Delivery:** back end and front end in one branch, `feat/observatory-meteo-day-selector`.

**Discarded:** S1: always the excellent ones; the species only if excellent (else the excellent ones, or no bars). S2: one blue; blue by intensity; the scale stacked by height; neutral. S3: hatched, faded, tinted background (calendar weeks); seven-day weeks from today. S4: the table rebuilt whole in one pass; memory only. S5: arrows and day drag alone; week drag with a row of seven days; week drag keeping the weekday. S6: p90 (Claude's proposal), mean of the best 10 %, share of cells at 55 or more. Two branches (Claude's proposal).

**Why:** the choices are Marcos's, made from the drawings; no further reasons were given.

**Known costs:** with the mean (S6) the excellent series never passed 62 locally between 29 May and 26 November, so gold and green weeks will be rare. A species computed on request uses one pass, whose national daily mean differed from the map's computation by at most 0.26 points on six species. The 7 d scale's dark tones may be hard to see on the panel, and light outlines faint.

## Day selector of Meteo: one bar over six months, with Catalonia's weekly figures (2026-11-27, `epic/observatory-meteo`)

**Decision:** the slider, its static forecast strip and the 30-day limit are to be replaced by one bar over about six months, with a bar per week behind the handle (option E of five drawings): in Lluvia the rain, in Condiciones a rating for all Catalonia coloured with the five score bands from green to red. It is the **next branch**, before the point card. Not built yet; the open points are in the Meteo PRD.

**Why:** the season's course is read at a glance, without moving through the days and waiting for the map. Dragging the day makes no Open-Meteo calls: the layers read only what is stored; no written reason for the 30 days was found.

**Feasibility (local database, Mac, 26 weeks, 425 cells):** loading the rows 0.4 s; the rain series 0.09 s more; the Condiciones series for the 36 excellent species 23 s more (one pass per cell; against the map's own computation, mean difference 0.17 points and maximum 7 over 42 checks, the maximum unexplained). One conditions map took 5 s. So Condiciones has to be computed ahead (proposed: after the daily cell refresh, stored in a small table, which needs a migration). Not measured: Render, one species alone, and whether production holds six months for every cell.

**Discarded:** one bar over 90 days; one bar over 6 months without data; a detail bar over a 6-month one (two bars again); a ruler dragged under a fixed cursor (only a few weeks in view).

## Rain layer on the map: no white, ICGC boundary as the only clip, green line for the 21 d band (2026-11-27, `feat/observatory-meteo-rain-map`)

**Decision:**
- **Scale (changes R2):** the first mark is transparent and the second light blue at 60 %; from the third on as before. Chosen among five on the real map (white; light blue from transparent; this one; a single blue; this one with a 20 % veil).
- **Clip (changes the plan):** the picture is cut along Catalonia's boundary from ICGC «Divisions administratives» v2r2, layer `catalunya` 1:50,000, CC BY 4.0, coast included. The sea is no longer told apart with the elevation raster.
- **Border strips (changes the plan):** what no cell's footprint holds, inside the boundary, takes the blend of the cells in reach; `rainValueAt` calls such a spot `estimated`. On the local data it was 0.56 % of Catalonia; the likely reason is that the cells were chosen with the rough drawing.
- **21 d band:** a green line under the legend's numbers with «favorable para setas».
- **No data:** diagonal hatching, a dark stripe beside a light one.

**Why:** white covered the whole map and made 1 mm look like much. The repo's outline sat kilometres inside the real border, and the elevation raster (16 m steps) reads the low coast, the Ebro delta among it, as sea. The framed band looked like a selected control.

**Discarded:** `catalonia_outline.py` as a mask; dissolving the ICGC lithology polygons already on disk (the map reaches into France, Aragón and Valencia); a bracket above the bar, text only, or no band.

**Known cost:** light rain (1–5 mm) hardly differs from none, above all on the relief. The boundary adds weight to the Observatory's bundle (with the rain code, 72 → 84 kB gzipped).

## Rain layer: smoothed gradient, six-colour scales and gaps estimated from neighbours (2026-11-27, `epic/observatory-meteo`)

**Decision:**
- **Look (R1):** the accumulated rain is smoothed between cells with a continuous gradient. The point card shows the interpolated figure that matches the colour, as «≈ N mm».
- **Scales (R2):** white → light blue → blue → violet → garnet → dark garnet, transparent below 1 mm. Marks evenly spaced on the legend, not proportional to mm. 24 h: 1 · 5 · 10 · 20 · 40 · 60+; 7 d: 1 · 10 · 20 · 40 · 60 · 100+; 21 d: 1 · 20 · 40 · 60 · 120 · 180+ (the 60–120 band stays marked). Figures from a production query: table in the PRD.
- **Gaps:** a cell with a day missing never shows its partial sum. With enough neighbours that have the whole window it gets a weighted estimate; otherwise it shows as without data.

**Why:** rain has no steps at the border of a model cell, and the map stays coherent with Condiciones, whose card also shows the painted value. Two hues separate close amounts in neighbouring cells better than one. The sixth colour was added because 21 days pass 120 mm in 5.4 % of the windows (9.9 % in Sep–Nov), up to 281.8 mm.

**Discarded:** squares per cell (continuous or stepped), smoothed stepped bands, one circle per cell; a single blue scale; garnet for little rain (the white middle reads as a neutral point); five colours; linear scales (light rain all looks alike); showing the cell's own figure over a smoothed map (two taps on one colour could read very differently); leaving every cell with a gap empty.

**Plan decisions (approved the same day, `memory/observatory-meteo-plan.md`):** a gap is estimated only with at least 3 neighbouring cells that have the whole window (weight 1 / distance², estimates never feed others); the map paints an estimate like any cell and only the card says it is one; a past day stored from the forecast counts as observed if it was downloaded after that day ended (UTC); one downloaded on the day or up to 2 days before also counts but tags the window «incluye previsión» (`includes_forecast`); an older one is missing, so a forecast never refreshed does not pass as rain that fell. (The first version counted only rows downloaded after the day; while building branch 1 it turned out that this empties today and the coming days over the whole map every night until the refresh runs, since neighbours cannot estimate a day nobody has.) a missing rain value from Open-Meteo is no longer stored as 0 mm for cells (no migration; rows already stored stay).

**Known costs:** the interpolated figure is not a stored value, and the smoothing suggests more detail than one value per ~8 × 11 km cell.

---

## Meteo layers: one epic for rain, temperature and wind (2026-11-26)

**Decision:** `epic/observatory-meteo` has one PRD (`memory/observatory-meteo-prd.md`) for the three layers. Rain goes first and is the only one specified; the other two are added to the same file when they are taken up. Each layer is merged into `main` when it is ready, an exception to the cadence rule of `system/workflows.spec.md` (a follow-up epic with its own PRD). With Lluvia on, the point card is the same and its headline figure is the accumulated mm of the active window, never next to the conditions percentage; a window with a missing day shows no partial total; «Observar» opens the zone on the slider's day.

**Why:** Marcos wants to go on with the map and treats the missing Meteo tabs as one piece of work. One figure in the card keeps it compact and matching the map.

**Discarded:** a PRD only for rain; both figures in the card.

---

## Password recovery: a hashed single-use token, and Google accounts can set a password (2026-11-25, `feat/password-reset`)

**Decision:** `POST /auth/forgot-password` and `POST /auth/reset-password`. The token is random (`secrets.token_urlsafe(32)`), valid for 1 hour and single-use; the database keeps only its SHA-256 (`users.password_reset_token_hash` + `password_reset_expires_at`, Alembic 022). `forgot-password` always answers 202 with the same message and sends the email as a background task, so neither the answer nor its timing says who has an account. A second request within 60 s does not issue a new link (the cooldown is derived from the expiry, no extra column). **A Google-only account gets the link too:** the password it sets is a second way in next to Google (`auth_provider` and `provider_id` stay; the Google login never clears the hash, and the email login only looks at the hash). Opening the link marks the email as verified.

**Why:** Marcos's only local user was a Google account with no password and had no way to sign in otherwise; the mailbox proves the same thing Google does, and `get_or_create_google_user` already links accounts by email.

**Discarded:** storing the token in clear, like the email-verification one (it opens the account, so a database leak would be an account takeover); skipping Google-only accounts (the first version: the screen answered 202 and nothing came, which looked like a bug); a rate limiter (the project has none; the 60 s cooldown covers inbox flooding for one account).

**Known limit:** refresh tokens already issued stay valid until they expire (30 days; stateless JWTs). Closing them needs a `password_changed_at` checked in `/auth/refresh` and `get_current_user` (`memory/pending.md`).

---

## Product pivot — Observatory first, mobile app paused (2026-10-10)

**Decision:** The web Observatory (scoring v2 + Observatory page) is the priority. The Android app (v8.0) is paused with scaffold, navigation, design system, theming and the zones screens done; species, map, auth, polish and EAS build pending.

**Deviation from `system/workflows.spec.md`:** `epic/v8-android` was merged into `main` (PR #119, merge commit) **without release tag and without closing the epic**, while the app is incomplete. Reasons: everything should live in `main` as the base for the Observatory work; the web theming and fixes inside the epic (light theme, profile tabs) are already valuable in production; `mobile/` is an isolated Expo project, so having it in `main` does not affect the web build, the API or Vercel/Render deploys. The `vX.Y.0` tag and the epic close are deferred until v8.0 is finished.

**Consequences:**
- The Observatory gets its own epic, `epic/observatory`, cut from `main`; its `feat/`, `fix/` and `chore/` branches are cut from that epic as usual.

---

## Observatory navigation: answers to the PRD's open questions (2026-11-10)

Answers to the open questions of `memory/observatory-navigation-prd.md`, recorded as they are taken. The PRD's table holds the same answers.

- **Q1 — Name of the first tab: «Meteo» / «Meteo» / «Weather».** Short enough for the label under the icon in the phone bar, the same word in ES and CA, and it names what the tab's layers have in common: they change by day and share the day slider and the legend. Condiciones is not pure weather, but it is read as «how the forest is after the weather». The code id stays neutral (`data`) so a later rename, or Top 10 joining the tab, does not ripple through the code. **Discarded:** «Datos» (Zonas and Bosque are data too), «Clima» (long-term averages, not days), «Capas» (all three tabs are layers), «Tiempo» (in Spanish it clashes with the day slider inside the same panel), «Condiciones» (clashes with the tab's first segment).
- **Q2 — Rain scale: one fixed scale per preset, in mm.** The map drops the two-handle window: the rain is accumulated over a window that ends on the shared day slider of the Meteo tab, with presets 24 h · 7 d · 21 d (default 7 d). Dragging the slider shows how the heat map moves, which is what a map is for; the observed zone's timeline (180 days, 7–180 day window) makes sense there because its bars are one point's, and on the map it would be an abstract control. The 21 d preset is the same measure as the 21-day line of the zone's rain chart and of the score (PA21), and its scale reuses that chart's 60–120 mm «good» band; the cuts for 24 h and 7 d are set by `observatory-meteo` with real data. **Discarded:** one fixed scale for every length (a 24 h map nearly empty, a 15 d map nearly full); a scale fitted to the data on screen (colours not comparable between days); the two-handle window on the map (kept as a possible future improvement).
- **Q3 — Forecast inside the rain window:** when the slider's day is in the forecast stretch the accumulation includes forecast days, flagged by the hatched stretch of the slider and an «incluye previsión» tag.
- **Rain stays out of this epic; `observatory-layers` becomes `epic/observatory-meteo`.** Drawing rain needs a new endpoint (`/observatory/layer/rain`, a sum over the stored `climate_cell_history`, no migration), and by the scope check of `system/workflows.spec.md` a back-end task does not go in a front-end epic. The weather layers get their own full-stack epic, `epic/observatory-meteo` (rain first, then temperature and wind), which only wires data into the Meteo panel built here. Top 10 is not a weather layer and leaves that epic; its place is decided later. **Discarded:** adding the rain endpoint to this epic (back end and a Render deploy in a front-end epic, and open questions that are not about navigation); a rain-only epic (temperature and wind follow the same pattern and the same panel).
- **Q4 — Base maps: three, no Hybrid.** «Satélite» is already the ICGC hybrid orthophoto (names and roads printed in), so a «Híbrido» option would repeat it. A satellite without labels would read the layer colours better, but needs an ICGC orthophoto without text whose URL was not located: kept as a possible future improvement. **Discarded:** a fourth «Híbrido» entry (same tiles as Satélite); renaming Satélite to «Híbrido» (people expect a satellite view to have names).
- **Q5 — Point card and tab panel.** Desktop: they coexist (card bottom left, panel top right), because the card shows the layer's value at the point and it changes with the species and the day; below 1024 px wide they would overlap and the phone rule applies. Phone: one at a time, as today; the point's sheet rises from above the tab bar so the three icons never move, a tab tap drops the picked point, and with a tab's sheet open the first map tap only closes it. Vista follows the same rule. **Discarded:** one at a time on desktop too (loses watching the point while moving the day); keeping the dropped point's pin on the phone to reopen its sheet (more states; left for the phone improvements).
- **Top 10 goes in the Zonas tab**, as a third row (inert in this epic): it is a set of places with a list, like Mis rincones and Zonas de interés, not a colour layer. It ranks by the species and day chosen in the Meteo tab, even with Meteo switched off. What it ranks, over which region and in which epic it is built stay open (`memory/pending.md`, 7f). **Discarded:** a fifth segment of Meteo (a ranking is markers and a list, and Meteo shows one colour layer at a time).
- **Q6 — URL vs `localStorage`.** The URL holds what is being looked at, so a shared link shows it: `capa`, `seta` and `dia` (only while Meteo is on; `dia` left out when it is today and clamped to −30…+7 on open), later `acum` for the rain preset; written with history replace so Back still walks observed points, not slider days. Preferences stay in `localStorage`: Zonas and Bosque switches and the forest classes, like the base map and Mis rincones today. The open tab is UI state and goes nowhere. Observing a point hands the map's species and, when it is not today, its day (`hasta`, clamped to the last real day) to the zone, once, on opening; no two-way sync. **Discarded:** the forest classes in the URL (eight values for a case that is rarely shared); the open tab in the URL; syncing the zone back to the map.
- **Q7 — Dimmed content and first-visit defaults.** A tap on a panel's dimmed content only turns its switch on; the tapped control does not act, because unticking a forest class to hide it would otherwise show the forest. The species field is the exception: it turns Meteo on and keeps the focus. The content is `inert` under one transparent button «Activar {capa}», so keyboard and screen reader get one clear control. With it, the PRD's «everything off by default» changes: on a first visit **Meteo is on** (Condiciones, mean of the excellent species, today), because conditions are what people come to the map for and an empty map asks for two steps before anything useful; **Zonas is on when the user has saved corners** (today «Mis rincones» is on by default and losing them would read as a bug); Bosque is off. Each switch is then remembered per browser, and URL parameters win. Costs accepted: the first load fetches the layer and its rasters (the base map must show first and the layer must not block it), and out of season the legend must say why the map is grey. **Discarded:** the tap also acting on the control; everything off on entry (the artboard «C · Inicio»).
- **Loading bar on the map.** With Meteo on at entry and its panel closed, nothing would say the layer is coming (today the loading state only lives in the panel). A thin indeterminate bar on the map's top edge shows while a layer that is on is loading, after ~300 ms and for at least ~400 ms; one hook gathers the layers' statuses so the next layers only join a list. A failure with the panel closed would be invisible too, so the bar gives way to a compact notice with «Reintentar». **Discarded:** a percentage (a few requests with no real progress to report); a spinner over the map (covers what is already drawn); errors only inside the panel.
- **Q8 — Rows not built yet: shown, inert, «Pronto».** Five of them after the answers above (Lluvia, Temperatura, Viento in Meteo; Zonas de interés, Top 10 in Zonas). Shown so the tabs keep their final shape and the product's direction is visible; in Meteo, hiding them would leave a one-option segmented control. Their placeholder panels open only in development builds (`import.meta.env.DEV`), so production never shows placeholder figures. **Discarded:** hiding them until built (the panels would change shape when each epic lands). Risk accepted: many «Pronto» in production look abandoned if `observatory-meteo` slips; hiding them is then a one-line change.
- **Q9 — Desktop panel: at the right, ≤ 400 px.** A bottom deck (alternative A) would collide with the point card at the bottom left, which coexists with the panel (Q5). Narrower than the artboard's ~460 px (Meteo's content fits in 400), height to its content, and centring a point leaves the panel's width free. A map click does not close it on desktop; its tab or Esc does. **Discarded:** the bottom deck; a full-height panel.

## Observatory map: one surface colour, and the conditions layer blended on the satellite (2026-11-11, T1 of `epic/observatory-navigation`)

**Decision:** every floating control of the map (search, tab rail, panels, Vista, zoom, failure notice, point card, hint) uses one surface, `.map-surface` = the search's `--color-search-bg` (`#4c5240`; white 85 % in the light theme). On the satellite the conditions layer is blended with `mix-blend-mode: hard-light` and its opacity factor goes from 0.8 to 1.7; the relief keeps `multiply`, the street map plain alpha. The forest layer gets its own opacity factor (0.8 on satellite) and its look is decided in T4 with the new draw order.

**Why:** there were three greens on the map (search `#4c5240`, the new controls `#30372a` of the artboards, translucent olive glass on the card and hint); the search's is the one the app already uses and it stands out more from the dark satellite. With plain alpha the conditions were ~27–50 % opaque on the satellite and the heat map barely showed; `hard-light` keeps the colour strong while valleys, rivers and towns still read through it.

**Follow-up the same day (light theme QA):** the surface is opaque in both themes (white in light; a translucent white let the satellite show through the text) and the active colours depend on the theme: dark keeps the design's gold-brown (`#766a3e` tab and open Vista, gold switch whose thumb is the card's green); light uses the buttons' green (`--color-bar`, `#758847`) with a white thumb. All of them are tokens in `src/styles/tokens.css` (`--map-surface`, `--nav-active`, `--switch-*`, `--shadow-float`, `--shadow-bottom`), pointing at existing tokens where one exists. The light `--color-bar-rgb` typo (`117, 136, 75`, i.e. `#75884b`) is corrected to `#758847` and the light theme now also sets `--color-bar`, so the buttons and the navigation share one green. `npm run gen:css-vars` is stale and was not run (see `memory/pending.md`, loose ends).

**Discarded:** the artboards' `#30372a` for everything (darker, less contrast over the satellite); one active colour for both themes (green looked wrong on the dark olive surface, brown with white text unreadable on white); for the layer, `multiply` (too dark on a dark image), `color` (keeps the ground but the colours go dull, as the satellite's luminosity is low) and plain alpha at 1.7 (the colour hides the ground); sharing the opacity factor with the forest (it became fully opaque).

## Observatory phone: Vista in the tab bar, fullscreen next to the search, no zoom buttons (2026-11-11, T2 of `epic/observatory-navigation`)

**Decision:** on the phone the bottom bar holds Meteo · Zonas · Bosque and, after a thin line, **Vista** (no switch, no dot). Vista opens like a tab: a sheet grows out of the bar with «Vista del mapa» and the three thumbnails, and picking one closes it. The top of the map holds the search and the fullscreen button (round, 44 px). There are no zoom buttons on the phone (neither Leaflet's nor the desktop's +/−): the map is zoomed with a pinch. Desktop is unchanged (Vista and the zoom at the bottom right).

**Why:** Vista went through two places before. Next to the search (the PRD's «junto a la búsqueda») it made the search ~262 px wide and cut its placeholder. As the desktop's floating button at the bottom right it was covered whenever a tab's sheet was open, so the base map could not be changed from there. In the bar it is always reachable, and it follows the phone's one-sheet rule (Q5, which already counts Vista as one more panel): opening Vista swaps the tab's sheet for Vista's, like going from Meteo to Zonas, and the icons never move. Fullscreen must be one tap away in both directions, and on iPhone Safari (no native fullscreen, only the page's own) that button is the only way out, so it stays visible next to the search, where it was before this epic. The +/− are redundant with the pinch on a touch screen, which is what people expect (Google Maps).

**Cost accepted:** four buttons of ~91 px instead of three of ~122 px at 390 px wide; the labels fit.

**Discarded:** Vista next to the search (narrow search); the floating Vista button rising with the open sheet (covers more map, jumps with every sheet height, and under the one-sheet rule its tap closes the sheet anyway); fullscreen inside the Vista panel (two taps, hidden on iPhone); fullscreen in the bar (not a base-map or layer control); the desktop's +/− on the phone.

## Observatory Meteo panel: one list of layers, silent drop of an unknown species, slider from today, drag limits that count the covered edges (2026-11-11, T3 of `epic/observatory-navigation`)

**Decision:**
1. Which Meteo layers are built, and whether placeholders open, lives in **one shared module** (`src/lib/meteoLayers.js`: `ready` per layer, `SHOW_PREVIEWS = import.meta.env.DEV`), not in a flag inside `MeteoPanel`. *(2026-11-29: with the four layers built, `SHOW_PREVIEWS` and `canOpenLayer` are gone; `ready` stays, and a layer without it shows «Pronto» and cannot be chosen, in development builds too.)*
2. A link whose `seta` is not in the catalogue **drops it without a notice** (once the catalogue has loaded) and the URL is rewritten with history replace; the layer shows the mean of the excellent species.
3. The day slider runs from **30 days before today** to the last scorable day, the same range a link's `dia` is clamped to.
4. The map's drag limits **grow by what the interface covers** (search, phone bar or sheet, desktop panel) instead of re-centring the map in the visible strip.

**Why:** (1) the URL parser also needs to know which `capa` values are valid, and `epic/observatory-meteo` turns layers on one at a time: one `ready` flag each, as Q8 asked («one-line change»). (2) It is how a broken `lat/lon` or `hasta` is already treated; a notice for an old link adds noise and a string for little. (3) With the slider counted from the last day with data (often yesterday), a link clamped to −30 days did not land on the slider's first day. (4) With a sheet open at the overview zoom the south of Catalonia sat under the sheet and the fixed limits would not let it be dragged up; growing the limits never moves the map by itself, works the same for the desktop panel, and is a few lines in the effect that already follows the sheet's height.

**Discarded:** a flag inside `MeteoPanel` (the URL could not see it); falling back to the excellent mean with a notice; re-centring Catalonia in the visible strip when a sheet opens (the map jumps on every tab, and at 390 px it does not fit at zoom 7, so the phone would need zoom 6).

## Observatory Bosque and Zonas: forest drawn over the conditions as a translucent fill (2026-11-12, T4 of `epic/observatory-navigation`)

**Decision:** the forest layer moves above the conditions (panes 350 → conditions, 355 → forest, 360 → labels; PRD rule 5) and is painted as a translucent fill (alpha 0.45 × forest share, was 0.7) with plain alpha and no outline. Its per-basemap factors drop to satellite 0.8, streets 1.1, relief 1.1. The «Mis rincones» checkbox of the Zonas panel gets its own key (`fungus-obs-zones-corners`) and the forest classes are stored as a JSON list (`fungus-obs-forest-classes`). `ForestTypeLegend` is replaced by `BosquePanel`, not reworked.

**Why:** compared in the browser over the satellite with Meteo on: with the old alpha and with `hard-light` the forest covered the conditions completely, so the two layers could not be read together; with the lighter fill the conditions read through the forest, and alone the classes stay apart and the ground reads through. A blend on the forest would also mix with the blended conditions into colours neither legend has. `fungus-obs-corners` already means the Zonas switch (T1). `ForestTypeLegend` is only used by code T5 deletes.

**Discarded:** `hard-light` and the old alpha (above); an outline per class (fill 0.45, edge 0.9): built and dropped in QA because the raster is ~250 m per pixel (1100 × 1111 for Catalonia, aggregated from MCSC-4's 25 m grid), so the edges were thick and stepped when zoomed in; a thinner outline would need an upscaled canvas (3300 × 3333 pixels to encode on every class change: slow); storing the classes in the URL (PRD Q6: preferences live in `localStorage`).

## Observatory navigation: one model for desktop and phone, built before the new layers (2026-11-10)

**Decision:** a new front-end epic, `epic/observatory-navigation`, replaces the pills (desktop) and the layers card (phone) with one model: tabs **Datos** (renamed **Meteo**, see the answers above) (Condiciones, Lluvia, Temperatura, Viento), **Zonas** (Mis rincones, Zonas de interés) and **Bosque**, each with its own switch (off by default, content shown dimmed), plus a separate **Vista** button. Layers accumulate on one map; inside Datos only one layer at a time, because they share the day slider and the legend. It is built before the phone improvements, `observatory-zones-of-interest` and `observatory-layers`, which then plug into it. Design: proposal C of the Claude artifact «Observatorio — propuestas de filtros y vistas del mapa»; spec in `memory/observatory-navigation-prd.md`.

**Why:** every new layer would otherwise add a pill, a popover and a phone variant, and the two devices already work differently. Unifying first means the phone improvements are applied once, on the final structure.

**Discarded:** A (always-visible pills plus a shared time deck): keeps the immediacy but needs a different phone solution and does not scale to more layers; B (one side panel / sheet with exclusive data layers and the other layers inside): everything in one place, but it makes accumulating layers awkward and hides the controls behind a sheet on phone.

## `epic/observatory-map` closes with T1–T4; «Zonas de interés» becomes its own epic (2026-11-06)

**Decision:** the epic is closed with the map as the page, the observed zone as a layer, the zoom to the picked point and the layer pills. T5 «Zonas de interés» moves to a new full-stack epic and the cleanup of T6 to a small chore; the page `/zonas` stays deprecated and linked from the dashboard until it is retired.

**Why:** T5 needs an endpoint and data, so it is no longer front-end work, and holding the epic for it would break the rule of merging into `main` every two to three weeks. A deprecated page that still works is not a problem in alpha.

**Discarded:** shipping T5 with a front-end fixture (it would have to be redone with the real source); removing `/zonas` now (it is still linked, and the zones ranking has no replacement until Top 10).

---

## Epics are named, not numbered, until delivery (2026-10-10)

**Decision:** epics and their branches carry a name (`epic/observatory`, `feat/observatory-scoring-v2`), not a version. The version is assigned when the epic is merged into `main`: next free MINOR and tag `vX.Y.0`. The roadmap lists planned epics by priority without numbers.

**Why:** a number on a planned epic implies a sequence that does not exist yet. Reprioritising (today SEO went from v9.0 to v10.0 and back to unnumbered) forces renaming docs and branches, and the numbers stop meaning anything; `/health` still reports 7.1.0 while v8 is already in `main`. The version should describe what was delivered and in what order.

**Details:**
- `system/workflows.spec.md` updated: branch naming (`epic/<name>`, `feat/<epic>-<topic>`), a Versioning section, and the tag rule (version assigned at merge to `main`).
- Legacy: `epic/v8-android` and its `feat/v8-*` branches keep their names; v8.x stays reserved for the Android app.
- The `v2` of the scoring is a model version (`model_version` in `score_detail`), unrelated to product versions.

**Discarded:** keeping sequential numbers and renumbering on each reprioritisation (churn, wrong history); using dates as epic names (do not say what the epic does).
- `memory/pending.md`: Observatory block first; the v8.0 block is marked paused.
- `prebuild` css-vars hook removed (the generator is out of sync); `npm run gen:css-vars` stays as a manual script.

---

## v8.0 Mobile — Framework and architecture (2026-04-17)

**Archived 2026-12-13** (decided 2026-12-10): keeping two front ends was too much for one person, and Google Play goes through a Trusted Web Activity instead (`memory/android-twa-prd.md`). `mobile/`, `shared/colors.ts`, the stale generator `scripts/generate-css-vars.ts` and the mobile docs are gone from the tree; the tag `archive/v8-android-expo` keeps them. The entries below are history.

**Decision:** React Native + Expo SDK 54 (managed workflow) + expo-router v4. App lives in `mobile/` subdirectory of the existing monorepo.

**Chosen stack:**
- Expo managed workflow — no native code in v8.0; EAS Build generates APKs in the cloud
- expo-router v4 — file-based routing, typed routes, deep linking out-of-the-box
- expo-secure-store — encrypted JWT storage
- @react-native-async-storage — cache layer (TTL 3h, same pattern as web)
- TypeScript throughout

**Discarded alternatives:**
- *Bare workflow from the start:* only needed if custom native modules are required. Can migrate later with `expo prebuild`. Starting managed keeps the team unblocked.
- *React Navigation (manual):* expo-router v4 is built on React Navigation but adds file-based routing, typed routes, and automatic deep links. Lower config overhead.
- *Separate repository:* shared git history and easier cross-referencing of constants and scoring logic in the same monorepo outweigh the added noise of a second repo.
- *Flutter / Kotlin native:* would require learning a new language/framework and rewriting all business logic.

**Scoring logic:** ported to `mobile/lib/scoring.ts` as a fork of `weatherService.js`. Not shared directly to avoid coupling web and mobile build pipelines. Refactor as a shared package (`packages/scoring`) is a valid v8.1 upgrade if the algorithm diverges.

**Closed decisions (2026-04-18):**
- Map library: **MapLibre** (`@maplibre/maplibre-react-native`) — no API key, no quota, open-source. react-native-maps (Google Maps) discarded due to API key dependency and quota management overhead.
- Google OAuth: **deferred to v8.1** — requires new backend endpoint `POST /auth/google/mobile`. v8.0 ships email/password only.
- Distribution: **APK direct download** in v8.0 — zero setup cost, suitable for initial user base. Google Play Store ($25 one-time) planned for v8.1.

**Closed decisions (2026-04-19):**
- Navigation structure: **4 tabs** (Zonas · Mapa · Especies · Perfil) — no Dashboard tab, map is a primary tab not a toggle inside Zones.
- Especies icon: custom SVG `MushroomIcon.tsx` ported from web `IC.mushroom` via `react-native-svg` (outline inactive, filled active). MaterialCommunityIcons mushroom discarded — style mismatch with web.
- Design system: **`expo-linear-gradient`** + **`@expo-google-fonts`** (Cormorant Garamond + DM Sans). Gradient matches web `linear-gradient(135deg, #2b3529 → #3d4536 → #43421c)`. All screens use `backgroundColor: transparent` to let root gradient bleed through. Tab bar uses `Colors.modal (#30372a)`.
- Shared tokens: deferred to post-v8.0 — web uses CSS vars + Tailwind, mobile uses JS constants. Scoring algorithm is highest-risk duplication. Tracked in `memory/pending.md`.

See `memory/archive/v8-android-plan.md` for full detail.

---

## v8.0 Mobile — Zones UI design decisions (2026-04-20)

Decisions taken during the zones screen QA pass. All implemented on `feat/v8-0-zones`, squash-merged to `epic/v8-android`.

**Tab bar:**
- Floating (`position: absolute`, transparent), `height: 59px` (+10px over standard 49).
- Inactive tint: `#f4ebe1` (cream, full opacity). Active: `rgb(217,206,161)` (golden cream, `--color-muted` equivalent) with `rgba(217,206,161,0.10)` pill background.
- Active pill covers icon **and** label — implemented via `tabBarButton` (custom `Pressable` wrapping React Navigation's children). Discarded: per-icon `View` wrapper (only covered icon, not label).
- Web blur: `backdropFilter: blur(16px)` via `Platform.OS === 'web'` inline style on `TabBarBackground`. No `expo-blur` — avoids native dependency in managed workflow.

**Search/filter bar:**
- Pill background: `#4c5240` (`--color-search-bg`, web `.search-light` theme). Solid opaque — prevents card bleed-through when sticky without needing a container background.
- Shadow: only applied when sticky (scroll offset > title row height). Implemented via `onScroll` + `titleRowHeight` ref + `isSticky` state. Native: `shadowColor/elevation` on pills. Web: `filter: drop-shadow(0 6px 24px rgba(0,0,0,0.5))` on the row wrapper.
- `stickyHeaderIndices[1]` approach for sticky bar: title at index 0 (scrolls away), search bar at index 1 (pins). `contentContainerStyle` has no horizontal padding — each item owns its own `paddingHorizontal: 16` to avoid double-padding on iOS sticky items.

**Filter sheet:**
- Backdrop: `#232522d9` (`--modal-overlay`) + `backdropFilter: blur(8px)` web.
- Background: `#30372a` (`--color-modal`).
- Max height: `windowHeight - 50` (equivalent to `calc(-50px + 100dvh)`).
- Comarca: always visible (removed `ccaaFilter !== ''` gate). Custom `ComarcaSelect` component — styled trigger + inline dropdown. Discarded: `@react-native-picker/picker` (not in dependencies, platform UI inconsistency).

**Light mode decision:**
- Light mode is explicitly prioritised **before** species and map screens. Building more screens with hardcoded hex tokens would require proportional rework when the colour system is migrated. The right sequence: `Colors.ts` + `theme.ts` → semantic tokens → then build new screens.

---

## Color System (v3.1 migration)

**Decision:** CSS custom properties in `:root` as single source of truth + Tailwind tokens in `tailwind.config.js`.

**Current tokens** (`styles.css` → `tailwind.config.js`):
| Tailwind Token | CSS var | Hex |
|---|---|---|
| `cream` | `--color-cream` | `#f4ebe1` |
| `muted` | `--color-muted` | `#d9cda1` |
| `coffee` | `--color-coffee` | `#8b6f47` |
| `coffee-light` | `--color-coffee-light` | `#a88b63` |
| `green-f` | `--color-green-f` | `#4a7c59` |
| `bar` | `--color-bar` | `#887b4b` |
| `bg-deep` | `--color-bg-deep` | `#30372a` |
| `modal` | `--color-modal` | `#1e2419` |

**Exceptions that do NOT use CSS vars (always hex):**
- `FOREST_COLORS` in `constants.js` → Leaflet needs hex for SVG fill/stroke
- `ArticleCallout` prop `color` → used as `color + '18'` (hex opacity concatenation), CSS var doesn't work here
- Leaflet popup HTML template → same reason as FOREST_COLORS

**Rule:** Use `text-coffee`, `bg-modal`, etc. in JSX. Only direct hex in the documented exceptions above.

---

## Article System

**Decision:** Each article is a JSX component registered in `ARTICLE_REGISTRY` (object in `ArticleModal.jsx`).

**Published articles:**
| Slug | Component | Status |
|---|---|---|
| `micorrizas` | `Micorrizas.jsx` | published |
| `esporas` | `Esporas.jsx` | published |
| `toxinas` | `Venenos.jsx` | published |

**Components available inside articles:**
- `ArticleSection` — section with h2/h3 title, coffee side line
- `ArticleCallout` — highlighted block (color prop in hex, see exception above)
- `ArticleFigure` / `Fig` — figure with image and figcaption (overlay or below)
- `Lightbox` — modal gallery, activated via `setLightbox([{url,caption}])` from AppContext

**Image pattern in articles:**
- Single Fig → full width, height 220-260px, overlay caption
- Paired Figs → grid 2 cols, height 260px, overlay caption (same style as single)
- Wide illustrative Fig → can go full width without overlay

---

## ZoneModal — Weather Cache Update Timestamp

**Decision:** Show real cache timestamp instead of "Open-Meteo · updated now".

**Flow:**
1. `getCacheTimestamp()` exported from `weatherService.js` — reads `ts` from localStorage without revalidating TTL
2. `useZoneConditions` returns `updatedAt` (ms timestamp) after resolving the fetch
3. `ZoneModal` formats: `Updated on DD MMM at HH:MM`
4. Timestamp appears at end of conditions block (below icon parameter cards), right-aligned, `text-[11px] text-cream/25`

**Final timestamp position:** after grid of 6 weather parameter cards, INSIDE `<section>` of the thermometer.

---

## ZoneModal — Score Descriptive Text

**Decision:** Replace technical subtitle "Temperature · Rainfall 14 days · Soil humidity" with explanatory line without percentages.

**Current text:**
> "The index weights real-time weather data alongside the seasonal factor of the current month to calculate collection conditions."

Position: between title `{t.termometro}` and score bar. Class: `text-cream/50 text-xs mb-3 leading-relaxed`.

---

## Dashboard — ArticleCard

**Decision:** Replicate article card style from Mycology page (non-featured) in Dashboard.

- Non-featured cards in Mycology have: hero image, family badge, tags, reading time
- Dashboard uses same local `ArticleCard` component with direct `ArticleModal` opening
- "Species" section renamed to "Catalog" in Dashboard

---

## SpeciesModal vs ZoneModal — Hero Gradient

**Decision:** Reduce ZoneModal hero gradient to match SpeciesModal.

- Before: `from-modal via-modal/40 to-transparent`
- After: `from-modal via-modal/0 to-transparent` (same as SpeciesModal)

---

## Modal Navigation System (URL-driven, v3.1)

**Decision:** Modals are tied to the URL. Opening a modal = navigating to its slug. Closing = `navigate(-1)`.

### ModalRenderer as sole navigation authority

`ModalRenderer.jsx` is the only component that calls `navigate()` for modals. All other components only call `setSelected*(item)` and ModalRenderer's `useEffect` reacts by navigating.

```
// ✅ Correct pattern — from any component/modal:
setSelectedSpecies(species)        // ModalRenderer navigates to /especies/:slug

// ❌ Wrong — calling navigate() directly from inside a modal:
navigate('/especies/boletus-edulis')
```

State → route mapping in ModalRenderer:
- `selectedZone` → `/zonas/{slugify(zone.name)}`
- `selectedSpecies` → `/especies/{slugify(species.scientificName)}`
- `selectedFamily` → `/familia/{slugify(family.nombre || family.name)}`
- Articles → navigated directly from Micologia.jsx and Dashboard.jsx

### Modal-from-modal pattern

When opening modal B from inside modal A (e.g., family from species card):

```js
// In SpeciesModal, "See family" button:
setSelectedSpecies(null)   // closes modal A from state
setSelectedFamily(family)  // opens modal B
// ModalRenderer detects selectedFamily and navigates to /familia/:slug
// History becomes: [..., /especies/boletus-edulis, /familia/amanitaceae]
// ESC/Back from /familia/amanitaceae → returns to /especies/boletus-edulis ✓
```

**Anti-pattern:** doing `navigate('/especies', { replace: true })` before opening modal B breaks history: ESC goes to listing instead of previous modal.

### Anti-loop guard in ModalRenderer

Before navigating, always check if we're already at the destination URL:

```js
const target = `/especies/${slugify(selectedSpecies.scientificName)}`
if (location.pathname === target) return   // avoids infinite loop
navigate(target)
```

### URL → state synchronization (pages with useParams)

Pages read `useParams` to synchronize modal when directly loading the URL (deep link / refresh):

```js
// In Species.jsx:
const { id: speciesSlug } = useParams()
useEffect(() => {
  if (speciesSlug) {
    const sp = mockSpecies.find(s => slugify(s.scientificName) === speciesSlug)
    setSelectedSpecies(sp || null)
  } else {
    setSelectedSpecies(null)
  }
  return () => setSelectedSpecies(null)
}, [speciesSlug])
```

---

## ESC + Lightbox Pattern in Modals

**Problem:** If both a modal and the Lightbox it opens have `document.addEventListener('keydown', ...)`, ESC closes both at once.

**Solution:** Modal's ESC effect depends on `[lightbox]`. When lightbox is open, modal's listener is unregistered.

```js
// In any modal that can have lightbox (SpeciesModal, ArticleModal):
const { lightbox } = useApp()
const onCloseRef = useRef(onClose)
useEffect(() => { onCloseRef.current = onClose }, [onClose])

useEffect(() => {
  if (lightbox) return  // Lightbox handles its own ESC
  const onKey = (e) => { if (e.key === 'Escape') onCloseRef.current() }
  document.addEventListener('keydown', onKey)
  return () => document.removeEventListener('keydown', onKey)
}, [lightbox])
```

The `onCloseRef` avoids re-registering the listener on each render (the `onClose` function is new on each ModalRenderer render).

**Modals applying this pattern:** `SpeciesModal`, `ArticleModal`.
**Lightbox:** has its own listener always active. Closes with ESC by calling `setLightbox(null)`.

---

## GallerySection — Gallery with Error Tracking

**Problem:** Mock species have `photo.url` defined even though the file doesn't exist. Gallery appeared even though all images returned 404.

**Solution:** Component `GallerySection` (module-level in `SpeciesModal.jsx`) with `useState(errored)`.

```js
function GallerySection({ species, onOpenLightbox }) {
  const [errored, setErrored] = useState(0)
  const onErr = () => setErrored(n => n + 1)
  // ...
  if (total === 0 || errored >= total) return null   // hides if all failed
  // Render gallery with onError={onErr} on each <img>
}
```

**Rule:** use plain `<img>` with `resolveUrl()` + `onError` in gallery, not `<SpeciesImg>`. `SpeciesImg` has internal fallback that doesn't propagate error upward.

---

## Confusions — Data Structure (v4.6.2)

**Decision:** Confusions are stored per species as flat list in `extra_data.confusions` (JSONB). Each entry has only `with_species_id` and `diff`.

```json
"confusions": [
  { "with_species_id": "esp-003", "diff": "Distinguished by ringed stem and volva…" },
  { "with_species_id": "esp-007", "diff": "Red pores in *B. satanas*, flesh blues on cut" }
]
```

**What's NOT stored in DB:** `icon`, `borderColor`, `nameColor`. These are frontend responsibility and derived from `edibility` of the referenced species object (same system as `EdibilityTag`).

**Why not group by family:** The hardcoded `CONFUSIONES_POR_FAMILIA` used family as grouping level for initial convenience ("all possible look-alikes in this family"), but the approach is wrong:
- Confusions are species-to-species relations, not family-to-family
- There can be cross-family confusions (e.g., Cantharellus vs Hygrophoropsis, different family)
- Not every species in a family confuses with all others in the same family

In the new model, the family level disappears from the data. `ConfusionesBlock` will read directly from `species.confusions` from the API.

**Frontend flow (after migration):**
1. `SpeciesModal` receives `detail.confusions = [{with_species_id, diff}]` from API
2. `ConfusionesBlock` looks up each `with_species_id` in `allSpecies`
3. From found object extracts `scientificName` (display) and `edibility` (for icon/colors)
4. `diff` shown as descriptive text of the difference
5. If referenced species exists in catalog → clickable button that opens its modal
6. If not exists → static div

---

## Fruiting Conditions — Text in DB, Not in JSX (v4.7.1)

**Decision:** "Fruiting Conditions" texts (`cond_temp`, `cond_precip`, `cond_suelo`, `cond_req`) move to `extra_data` in DB with suffixes `_es/ca/en`. Hardcoded `if/else` branching by family in `SpeciesModal.jsx` eliminated.

**Current problem:** The 4 text blocks in `SpeciesModal` use hardcoded strings with branching by `detail.family` and in some cases by `detail.scientificName`. Not DB data and not translatable without code duplication.

**New fields in `extra_data`:**
```
cond_temp_es / cond_temp_ca / cond_temp_en
cond_precip_es / cond_precip_ca / cond_precip_en
cond_suelo_es / cond_suelo_ca / cond_suelo_en
cond_req_es / cond_req_ca / cond_req_en
```

**Generation flow (Gemini):** For each species, numeric fields (`temp_optima_min/max`, `precip_14dias_min/max`, `requiere_helada`, `requiere_choque_termico`, `dias_hasta_fructificacion`, `family`, `forestTypes`) are passed and Gemini generates species-specific text in 3 languages. Not translation of existing text — generation from data.

**In JSX (after migration):** `SpeciesModal` reads `detail.cond_temp_es` (or `_ca/en` by lang) instead of `if/else` block.

**Discarded alternatives:**
- Keep `if/else` in JSX + add i18n keys: unsustainable, text isn't by species but by family, loses specificity.
- Separate `fruiting_conditions` table: unnecessary, `extra_data` JSONB is sufficient and consistent with rest of content fields.

---

## Paginator with URL (?page=N)

**Decision:** Species paginator uses `useSearchParams` instead of `useState`. Current page lives in `?page=N`.

**Reset on filter change — two-effect StrictMode-safe pattern:**

React StrictMode executes effects twice (mount→cleanup→remount). A simple `useRef(isFirstRender)` doesn't work because ref persists between StrictMode's two mounts.

Solution with two effects:

```js
const filterResetReady = useRef(false)

// Effect 1: its cleanup resets flag between StrictMode's two mounts
useEffect(() => {
  return () => { filterResetReady.current = false }
}, [])

// Effect 2: skips on first mount (flag=false), runs on real changes
useEffect(() => {
  if (!filterResetReady.current) { filterResetReady.current = true; return }
  if (!location.pathname.startsWith('/especies')) return  // don't pollute /familia/
  setSearchParams(prev => { const p = new URLSearchParams(prev); p.set('page', '1'); return p }, { replace: true })
}, [searchQuery, order, showFilter, familyFilter])
```

---

## Image Generator — Monorepo vs Microservice (v5.1)

**Decision:** AI image generator (Image 4 + Gemini) lives in monorepo as frontend admin tool, not as independent microservice.

**Main argument (debate closer):** Heavy compute load falls on Google servers. Own backend microservice wouldn't scale anything — only adds network hop and extra failure surface for process that already takes 30–120s and depends on external APIs.

**Secondary arguments:**
- **Native auth:** `AdminGuard` + `role` column in `users` covers frontend and backend without shared tokens between services or API Gateway.
- **Sync-release:** migration `008_add_user_role` and UI changes travel in same commit. No risk of inconsistent state between service versions.
- **Domain reuse:** generator consumes `useSpecies()` (same REST API as rest of app) and `src/data/` constants. Nothing requires special access a microservice couldn't also have — but avoids duplicating types and constants.

**Discarded alternatives:**
- *Separate FastAPI microservice on Render:* second cold start, extra CORS, cross-service auth management, duplicated CI/CD build. Zero scalability gains given client-first model with Google AI.
- *Worker with queue (Celery + Redis):* valid if processing pipeline blocked main backend, but currently calls go directly from client to Google.

**Known tech debt:** `VITE_GEMINI_API_KEY` is exposed in frontend bundle. Acceptable because tool is behind `AdminGuard` (only users with `role = 'admin'`), but only real argument for future microservice would be moving API keys to backend FastAPI and turning generator into authenticated server-side endpoint. Not urgent while admin access is reliable.

---

## Species Image Renaming (decided v5.4, pending implementation)

**Decision:** Migrate from `main`/`photo1`/`photo2` nomenclature to explicit numeric position system. Species images numbered `esp-XXX-01`, `esp-XXX-02`, etc. First position (01) acts as main image in listings and SpeciesModal header.

**Current state:**
- Seed images (static): `esp-001-main.jpg`, `esp-001-main-large.jpg`, `esp-001-foto1.jpg`, `esp-001-foto1-large.jpg`, etc.
- AI-generated images: stored as `data:image/jpeg;base64,...` in `extra_data.photo.url` and `extra_data.photos[].url` (no real filename)
- Ordering: `set-order` already manages ordered array where position 0 = main. Correct concept, legacy file naming.

**Target naming:**
- `esp-161-01.jpg` + `esp-161-01-lg.jpg` (main)
- `esp-161-02.jpg` + `esp-161-02-lg.jpg` (second photo)
- etc., unlimited

**Implementation plan in 3 phases:**

### Phase A — Conceptual (already implemented in v5.4)
- `set-order` as sole source of truth for ordering
- Concept of slot (`main`/`photo1`/`photo2`) disappears from frontend
- `CatalogImagesModal` already uses implicit position (index 0 = main)
- Endpoint `PATCH /species/{id}/images` (slot-based) becomes deprecated

### Phase B — Rename of static seed files (pending, requires migration)
1. Python script (`scripts/rename_images.py`) iterates all species in DB:
   - Reads `extra_data.photo.url` → renames to `esp-XXX-01.jpg` / `esp-XXX-01-lg.jpg`
   - Reads `extra_data.photos[0].url` → renames to `esp-XXX-02.jpg` / `esp-XXX-02-lg.jpg`
   - Updates URLs in `extra_data` in Supabase DB
2. Static files in frontend (`/assets/images/content/species/`) renamed locally and redeployed
3. Manual step: sync physical files on server (Vercel public assets)

### Phase C — File storage for generated images (backlog, requires infrastructure)
- Migrate from `data:` URIs in DB to URLs in Supabase Storage
- When generator saves, backend uploads to `species-images/esp-XXX-NN.jpg` and returns public URL
- Drastically reduces `extra_data` size (currently `data:` URIs can be ~200KB per image in base64)
- Requires: `SUPABASE_SERVICE_KEY` in backend, public bucket, numbering logic on upload

**Discarded alternatives:**
- *Slug in filename* (`esp-boletus-edulis-01.jpg`): more readable but `scientificName` can change; numeric ID is stable.
- *Content hash* (`esp-001-a3f2c8.jpg`): not deterministic for administrator.

**Immediate action:** Phase A ready. Create issue/milestone for Phase B when redesploying frontend assets. Phase C when deciding monetization and needing to optimize DB size.

---

## DB migrations — only on production startup (2026-10-10)

**Decision:** the API applies `alembic upgrade head` on startup only when `RUN_MIGRATIONS_ON_STARTUP` is on; unset, it follows `ENVIRONMENT` (on in production/Render, off locally). An unknown DB revision (DB ahead of the code) logs a warning instead of aborting. The `Dockerfile` no longer migrates before Uvicorn.

**Why:** the local `.env` points at the shared Supabase DB, so any branch started locally migrated production before its code was deployed, and an older branch could not start at all ("Can't locate revision").

**Discarded:** default `false` with the flag set by hand in Render — a forgotten env var would deploy code without its schema. Removing auto-migrate entirely — Render free tier has no pre-deploy hook.

---

## Current weather — scheduled refresh, max age, shared call budget (2026-10-10)

**Decision:** `weather_cache` is filled by a job every 3 h for all active zones (not on demand). Rows are served for 6 h (two cycles); older → no weather ("–"). Open-Meteo calls for it are capped per UTC day (`WEATHER_DAILY_CALL_BUDGET`, in memory) the job calls Open-Meteo one request at a time (parallel calls from one IP get 429 "Too many concurrent requests", retried once) and stops on any other 429; a failed zone keeps its previous row. Alert by email at most once per day and `weather_outdated` in `/health`.

**Why:** on-demand filling left most zones without weather in the list, and the live call from Render failed with no trace. The free Open-Meteo limit is shared with the ingest and backfills, so the job must never be the one that exhausts it.

**Discarded:** serving `climate_history` as a stand-in (it is yesterday's data, shown as current); a persistent budget counter in the DB (a restart only resets the job's share; not worth a migration); refreshing on every startup (frequent redeploys would waste calls — startup refresh only when some zone lacks fresh weather).

---

## Observatory — one thermometer per point, forest splits the species list (2026-10-15)

**Decision:** `/point/snapshot` returns one thermometer per point. The forest around the point (macrotype now, species composition within the radius once the MCSC-4 grid exists) only decides which species are listed in `/point/species`, not the index. Replaces the "index per forest type present" of the 14 Oct free-map PRD.

**Why:** the v2 index does not depend on the forest type, so one entry per type repeated the same numbers. The point already has a radius; if it covers several forest types, the forager looks for different species in each, which is a species-list matter.

**Also decided:** the nearest toponym skips buildings, historic buildings and facilities (Marcos: out of topic for a forager); an unknown forest (failed service, sea) excludes nobody, only a non-forest land-cover class gives `forest: false`.

**Discarded:** one thermometer per forest type with a different score each (would need a forest-dependent model we do not have).


## Observatory — per-user daily limit of new cells (2026-10-16)

**Decision:** each user can create at most 10 new Open-Meteo cells per UTC day (`OBSERVATORY_MAX_NEW_CELLS_PER_USER_PER_DAY`, `0` disables). Over it, a point in a cell that is not stored answers 429 with `Retry-After` until midnight UTC; stored cells are never limited. The creator is recorded in `cells.created_by` (migration 018, nullable, `ON DELETE SET NULL`).

**Why:** the global cap (60 new cells/day, 503) protects the shared Open-Meteo quota but lets one user spend all of it. Each new cell costs ~20 weighted calls (~50 with `compare_years`). Both caps are ours, not Open-Meteo's: with the Professional plan they are raised or removed.

**Also decided:** only the creator pays (cells created by others or by jobs are free); the user's 429 is checked before the global 503; a retry after a provider outage is not a second new cell.


## Observatory — saved points keep provenance, not raw data; the author's forest types win (2026-10-16)

> **Superseded 2026-10-22** by «Mis rincones»: store only what the user writes (see the entry at the end of this file). Migration 020 drops the provenance columns.

**Decision:** a saved point stores the user's choices (name, notes, forest types as a list) and where the derived data came from: land cover layer, class code, name and retrieval date; toponym name and label; MCSC-4 codes with their percentage and radius. Not the services' raw texts, nor the macrotype derived from the class. The server fetches all of it when saving (the client cannot send it). The author's forest types, when present, win over the land cover, even over «no forest»; without them the stored class is read again with the current mapping. `cell_id` has no foreign key. No limit of points per user by default (`OBSERVATORY_MAX_SAVED_POINTS_PER_USER`, 0 = no limit).

**Why:** the raw texts only add legend colours and pixel coordinates, both derivable; keeping the code and name lets a change in the macrotype mapping or in a licence be applied to old points without asking the services again. The curated zones have coordinates that miss the forest (18 of 40 fall outside it), so the author must be able to override what the land cover says. Cells are a rebuildable cache, so a foreign key would let a purge delete a user's points. The Observatory is not born limited (free-map PRD).

**Also decided:** the 40 curated zones stay out of the saved points, to avoid competing with the data obtained from coordinates; a point has several forest types, not one; coordinates cannot be edited (a moved point is a new point); the same place twice is a 409.

**Discarded:** storing the services' answers whole (bytes for nothing, and a second source of truth); a JSON blob for the land cover (a mapping fix becomes a script instead of one `UPDATE`); a single `forest_type`.

---

## Observatory — MCSC-4 grid: 25 m tiles on private object storage (2026-10-17)

**Decision:** the MCSC-4 sheets are preprocessed into a 25 m grid with the class of each cell (1 byte plus a code table), cut in tiles of 1024×1024 cells compressed with `lzma`, kept in a private Supabase Storage bucket, loaded on demand and cached in memory. Composition stored by full code, grouped by species only to display.

**Why:** measured on one real sheet (131 km², 8,628 polygons, 82 codes): 41 KB `lzma`, so ~10 MB for Catalonia against ~51 MB raw; a tile decodes in ~2 ms. Loading on demand needs no disk on Render and no download at startup, and matches how cells are loaded. The bucket is private because the CREAF licence is unconfirmed.

**Discarded:** 50 m (saves ~6 MB, loses small stands and leaves ~144 cells in the 600 m window around the point); collapsing the non-forest classes (saves ~2.6 MB, loses the agricultural check); row/column delta filters (they make it worse); vector polygons (heavier and slower for a radius query); committing the grid to git (licence and binary size).


## Observatory — MCSC-4 grid: construction details (2026-10-17)

**Decision:** one code table for all sheets, built in a first pass (index 0 = no data; 1 byte per cell, 2 bytes by itself beyond 255 codes). Tiles are addressed on a global grid anchored at the UTM 31N origin (`{tx}_{ty}.lzma`, 25,600 m per side), so adjacent sheets join with no seam. A cell takes the class of the polygon that contains its centre (even-odd rule, holes empty, the same convention as `mcsc_lookup.py`); where sheets overlap, the first in name order keeps the cell. `composition()` counts the cells with data whose centre is within the radius (inclusive) and leaves out cells without data. Python standard library only (`lzma`, no numpy), polygons filled by scanlines. The grid is built deterministically and an existing one is replaced only with `--overwrite`.

**Why:** a per-sheet table would make tile bytes mean different things across sheets; a global one costs nothing (82 codes in one sheet). Anchoring tiles globally means a lookup needs no knowledge of the sheets. Not counting the cells without data keeps a window over the sea or outside Catalonia from reading as «no forest». Staying on the standard library adds no dependency to Render, and scanlines make Catalonia (~51 M cells) affordable in pure Python.

**Also decided:** the pure function returns every share; the threshold, the radius limits and the `null` for a point outside the grid belong to the wiring. The raw sheets and the generated tiles are excluded with `.git/info/exclude`, not `.gitignore`, so they cannot be committed from any branch. The grid's in-memory tile cache has no bound (1 MB per tile); the loader of `feat/observatory-composition` must bound it.

**Discarded:** one code table per sheet; sheet-relative tile coordinates; numpy (a new dependency for a one-off job); resume-safe preprocessing (a rebuild of one sheet takes about a second).

---

## Observatory page — construction decisions (2026-10-17)

**Decision:** the page is built in ten steps on `feat/observatory-page`, in this order: base, map/click/panel/URL, thermometer, search, saved points, species list, charts, calendar, header entry with the avatar menu, and a pass on phone, languages and dark theme. Steps 1–6 and 8 are done; the calendar and a zone comparator come next, before the final pass. Out of v1: heat map, downloadable reports, `compare_years`, composition, «Área de territorio» and dragging or stretching the chart window.

**Details:**
- **Place search uses Photon, not Open-Meteo's geocoder.** Open-Meteo only knows populated places; foragers look for passes, peaks and springs. Photon (OpenStreetMap data, typeahead, CORS) runs in the browser and is limited to Catalonia. Risk: a public instance with fair use and no SLA; `geocodingService.js` is the single module to replace with a backend endpoint if traffic grows. Credits for Photon and OpenStreetMap are in `CreditsModal.jsx`.
- **Season texts and the thermometer follow the backend.** The page shows the backend's codes and the season table as it is; it never computes a score and never shows one without its reason. Only v1 is shown, as a reference, never as the main score.
- **The list of species comes from `/point/species` with `synonyms`** (additive field in the species list). Its state lives in `ObservedZone`, not in the list, so the chart can use the chosen species' range.
- **Charts ask for `days + 21` (capped at 180)** so the 21-day rain accumulation is complete from the first visible day. While a new window loads, the previous chart stays dimmed instead of blinking out.
- **The map is hidden while a zone is observed** (superseded on 2026-10-18: see «Observatory page — second block»), and a prominent button «Volver al mapa» brings it back at the last observed position. «Mis puntos» is a button next to Guardar/Editar/Quitar with the cards under it, closed when a zone is observed.
- **Look:** cards use `.obs-card` (the same shadow as the zones page, `.hover-lift`); a stronger dark-theme shadow was tried and rejected as too strong. Selects and inputs have no border (`ObsSelect`, like the species-type filter in the zone card); chart filters and legend sit under the chart.
- **No automated tests for the frontend** (project strategy): checked with `npm run build`, manual review and checklists; browser scripts are temporary checks.

**Discarded:** Open-Meteo's geocoder for search (no peaks, passes or springs); computing a score in the browser; a stronger dark-theme card shadow.


## Observatory page — second block (2026-10-18)

**Decision:** after the calendar, the page takes on the forecast block, the chart's look ahead, dragging, the persistent map and the «Área de territorio» section (first a rain heat map and a zone ranking; the heat map was removed the same day, see below). The territory rain was built over a regular grid of 55 points over Catalonia, not over the catalogue zones.

**Details:**
- **Persistent map (a test of Marcos, kept):** observing a zone no longer hides the map; the page scrolls down to the zone (smooth, instant on first load or with reduced motion) and a strip of map stays above as «Volver al mapa». «Zonas guardadas» is a normal button with a coloured count bullet that opens a wide modal. Vocabulary: «Guardar esta zona», «Eliminar zona»; removing the observed zone stops showing it and scrolls to the map.
- **Look ahead on the chart is told apart:** days with a stored forecast and days estimated without one have different strokes, as in the calendar, so an estimate is never read as a forecast (the prototype did not distinguish them). Only the «Momento» tab looks ahead.
- **No layout jumps:** `usePointData` with `keepPrevious` keeps the last answer dimmed while a new window loads (the thermometer and the species list depend on the window's end date). Dragging the chart fixes the pixels per day at the start.
- **Territory rain over a grid, not the catalogue (built, then removed unshipped):** the catalogue zones are places picked for other reasons (some outside Catalonia, with short histories), so they do not show where it has rained. 55 points (0.2° × 0.3°, inside the outline), 26 weeks Monday–Sunday, batches of 20 locations. Names: the comarca of the nearest catalogue zone within 30 km; the top list shows one point per comarca. Cache: process memory plus one row (`territory_rain_cache`, migration 020); if the table is missing, memory alone.
- **Incremental refresh:** the old weeks never change, so after the first full pull only the last 3 weeks are asked again (the forecast days get revised by ERA5): ~100 Open-Meteo calls a day against ~770 for a full pull (limit 10,000/day, [pricing page](https://open-meteo.com/en/pricing)). A full pull is repeated when the grid changes or the stored answer is older than the weeks being kept.
- **Removed 2026-10-18 (`chore/observatory-remove-territory-rain`):** the grid rain map, its endpoint, store, job and migration 020 are deleted rather than left unused or switched off. Reasons: superseded by the interactive map with layers (item 7, rain layer 7c); migration 020 would have applied itself on Render's startup and the 05:30 job would have spent ~770 Open-Meteo calls on the first run; unused code and a dead table are worse than recovering it from history (PR #135). The two bullets above describe what was built, not what ships. The ranking stays until 7f.
- **Zone ranking** («Cerca (20)» = the 20 zones closest to the observed zone or to the middle of Catalonia; «Seguidas» = followed zones) reuses `/zones` scores; the reason names the limiting factor of scoring v2.
- **`/point/snapshot` scores the nearest earlier day** when the requested one has no row; before the cell's first day it is still a 404.

**Discarded:** heat map over the catalogue zones (not representative); a full 26-week pull every day (cost); a per-day table for the grid (a single cached JSON row is enough, rebuildable); calling Open-Meteo from the browser.

## 7a — server-side cell ingestion (2026-10-18)

**Decision:** the cells that touch Catalonia are discovered by probing Open-Meteo, stored once (`created_by` NULL), loaded in budgeted batches from Marcos' machine and kept fresh by a daily job.

**Details:**
- **Why probing:** the grid is irregular and its size is not documented. Measured: a cell is about 0.0703° of latitude by 0.1272° of longitude near 41.6° N (7.8 × 10.8 km). Its width in degrees changes with the latitude (Open-Meteo keeps it close to constant in kilometres) and each row has its own offset, so the footprint is estimated **per row**, never from all the longitudes at once. A first version did it globally and reported 1,224 false holes on a 443-cell grid.
- **Result on a disposable database:** 647 probe calls → 444 cells stored, 423 touch Catalonia (the PRD estimated ~380; the count includes cells that only touch the border of a hand-drawn outline), 0 holes after one `discover --holes` call. Load: 423 of 423 cells in three runs (about 4,800 + 4,000 + 100 estimated calls); transient 503s from the forecast API failed a few cells, which loaded on the rerun. The estimate of 21 calls per cell is the script's, not measured against Open-Meteo's own count.
- **Budget:** estimated 21 calls per cell to load (280 days of history + 16 of forecast, weighted by ceil(days/14)) → ~8,900 for 423 cells, i.e. close to one day of quota; a project measurement of ~7 would give ~3,000. To be settled with `load --limit 10`. The daily refresh is ~3 calls per cell (~1,300 a day), capped by `OBSERVATORY_CELL_REFRESH_BUDGET`.
- **Interplay to remember:** `discover` creates ~400 cells in one day with `created_by` NULL, and they count in the global `observatory_max_new_cells_per_day` (60) for users that day; discovered but unloaded cells still load on click without a budget check; cells outside Catalonia are stored but ignored by `load`.
- **Who runs it:** Marcos, from his machine, against the real database only after Render has applied migrations 017–019 (project rule: migrations are applied by him; auto-migrate only in production).
- **Discarded:** an arithmetic grid (the grid is irregular); one lattice step for both axes (0.08° skipped rows because a cell is 0.0703° tall); loading cells in the web process.
- **Not decided yet (7b):** varying the map resolution with relief (per-cell scoring at a few elevation bands and a per-pixel DEM elevation lookup). Rain and wind would not be refined, to avoid false precision.

---

## Conditions layer: an index, not a probability (2026-10-20)

**Decision:** The map layer and the thermometer show an **index of favourable conditions** (weather, altitude, forest, soil), never a probability of finding mushrooms. Abundance and mycorrhiza are not modelled.

**Details:**
- With no species chosen, the score is the **mean of the excellent species present** at that pixel (in altitude range, habitat factor ≥ `MIN_FACTOR` 0.05, in season). All species weigh equally; weighting by frequency (GBIF audit) is a future idea.
- The thermometer without species uses the same ensemble (`species=excellent`), so map and thermometer agree. Out of season or no members → 0.
- Rendering: cells scored at relief bands (300 m), client paints per pixel from the DEM with a kernel blend. Server cache keyed by `data_signature()` and the species record.

**Discarded:** best-of species (overstates conditions); the label "probability"; a grey altitude guide line (added nothing).

## Forest judged around the point (2026-10-20)

**Decision:** Forest cover is the CREAF raster mean within 500 m of the point; soil comes from the exact pixel. ICGC land cover is informative only. Author forest types of saved points stop deciding anything (removed from the save form; the backend field remains until a migration decides otherwise).

**Details:** The client smooths the forest raster on load (radius 2 px) to match the server; small differences (a few points) between map and point are expected.

**Discarded:** exact-pixel forest (a point in a field next to a forest read "no forest"); municipality radius for now.

**Update (2026-10-20):** species the forest cannot judge (meadow, garden, riparian, no forest type) are left out of the excellent mean, on the map and in the thermometer. Single-species layers and the species list are unchanged.

## Forecast on the conditions layer (2026-10-21)

**Decision:** The map layer can be asked for any day up to today + 7, using the forecast already stored per cell in `climate_cell_history` (`source='forecast'`). No `cell_forecast` table and no migration.

**Details:**
- **Why no table:** 7a already stores 16 forecast days per cell (cell load and daily refresh, same Open-Meteo request), and `/point/forecast` and `/point/calendar` read them there. A second table would have meant moving both endpoints or keeping two sources, to isolate rows that `prepare_climate` already filters by date.
- **Budget:** the daily refresh is ~3 weighted calls per cell (~1,270 a day for 423 cells, cap 1,500). Limiting the forecast to +7 saves nothing (today−7 … today+7 is 15 days, still 2 calls), so the 16 days stay. Several coordinates per call was left out: the weighted cost probably does not change (how locations count is not documented) and it needs `elevation` per coordinate and a rewrite of the budget loop; measure first (`load --limit 10`).
- **Honesty rules:** the forecast counts only if it is continuous from today and yesterday is observed; a hole is never filled (the model would invent the rain) and the cell has no score for later days. A forecast fetched before UTC midnight two days before today is not shown, by whole UTC days so the answer is stable within a day and cacheable. Consequence: if the daily refresh stops, the map shows holes rather than stale days.
- **Today counts as forecast** (`basis: "forecast"`); `last_data_date` stays the last observed day; `clamped` means beyond `max_date`.
- **The model window starts 100 days before the chosen day** (as the thermometer does for any day), so a future day can differ by 1–3 points from the point calendar, which starts it at the last observed day. Same cause as the map/thermometer differences already known.
- **Licence:** the free Open-Meteo API is for non-commercial use only (also for the forecast). Decide before any monetisation; attribution is already shown in `CreditsModal.jsx`. No warning to users: it is a constraint for the owner, not information for them.
- **Map look (dark basemaps):** `multiply` on the layer pane over the relief; opacity per basemap (satellite ×0.8, streets ×1.5, relief ×2); place names in their own pane above the layer for streets and relief (CARTO `dark_nolabels` + `dark_only_labels`). Satellite stays as it was: ICGC's hybrid tile has the names printed in it.

**Discarded:** a `cell_forecast` table; a notice for cells without forecast for now (to be decided once the daily refresh is seen at work); estimating the days after the forecast (the calendar does it, the layer stops at +7 where the forecast still says something).


## Observatory in the header and user menu (2026-10-21)

**Decision:** The header has five sections (Inicio, Zonas, Observatorio, Catálogo, Micología). Perfil leaves the row and becomes an avatar button on the right with a dropdown (Perfil, Generador de imágenes for admins, Cerrar sesión). The Público/Admin toggle, `isAdminView` and the admin header items are removed. Implements OQ-13 (2026-10-10).

**Details:**
- **Guests:** the avatar opens a menu with Perfil and Iniciar sesión (opens `AuthModal`) instead of going straight to `/perfil`. The Observatorio entry is visible without a session; the page shows its own sign-in notice.
- **Phones (< `md`):** avatar next to the hamburger; the hamburger lists only the five sections.
- **`md`–`lg`:** icons only, with `aria-label` and the native `title` as tooltip (the project has no tooltip component).
- **The generator entry opens the gallery:** `/admin/generator` is the hub (v5.4). The generator itself loads only with `?especie=…&generar=1`, from a species in the gallery. The menu has no separate Galería item; `/admin/gallery` still redirects to the hub.
- **Logout** from the menu goes to `/` when called from `/perfil` or `/admin/*`; the button in `Profile` stays for the delete-account flow.
- **Unused i18n keys** (`modoPublico`, `modoAdmin`, `adminMode`, `adminGenerator`) were deleted; `adminGallery` is kept because `AdminGallery.jsx` uses it.
- **Out of this branch:** «Ver en el Observatorio» in the zone card (the Observatory goes by coordinates since 14 Oct and `?zona=` no longer exists) and the pass on phone, languages and dark/light themes (step 10), both separate tasks.

**Discarded:** a separate Galería item in the menu (same route as the generator); hiding the Observatorio entry from guests.


## Observatory — «Mis rincones»: store only what the user writes (2026-10-22)

**Decision:** a saved point (a «rincón») stores the coordinates and what the user writes or chooses: name, notes, a manual kind, species tagged from the catalogue (on the corner and on each photo) and up to five own photos. Everything derived (toponym, land cover, forest, climate cell, composition, soil) is computed when the corner is opened. `elevation_m` stays stored until the cards can read the elevation model. **Supersedes** the 2026-10-16 provenance entry above and the 2026-10-20 note that the backend forest-types field stays until a migration decides otherwise: migration 020 drops those columns (the downgrade restores them empty).

**Why:** a stored toponym or land cover goes stale when the service or the algorithm improves, and checking whether it changed costs as much as asking again.

- **Kinds** (code → UI label): `unspecified` (default), `mushroom_site` (setal), `prospect` (paraje), `parking` (aparcamiento).
- **Species:** `species_ids` are the editable direct tags; `all_species_ids` is the deduplicated union with the photo tags.
- **Photos (branch 3):** private Supabase Storage bucket, WebP thumbnail ≈600 px and large ≈1200 px, Pillow plus `pillow-heif` for iPhone HEIC, EXIF orientation applied and EXIF/GPS stripped, signed URLs, objects deleted with the corner or the account. Free plan: 1 GB storage, 5 GB egress, 50 MB per file.
- **Abuse controls (not implemented yet):** 15 MB per upload, pixel limit, 30 photo uploads per user per day, 50 new corners per user per day; configurable, 0 = off. No cap on corners per user beyond the existing configurable one.
- Plan and branches: `memory/observatory-corners-plan.md`.

## Observatory — «Mis rincones» interface (2026-10-23)

**Decision:** the corner is one more card of the observed zone (right column, above the species panel); the map's point panel shows a compact version. A blank name is valid and becomes the nearest toponym (else the coordinates).

- **Species:** cards with 4:3 photo, edibility tag, Latin and common name; a click opens a preview over the modal (not a navigation to `/especies/…`). Five slots, free ones as dashed outlines.
- **Fullscreen:** the whole page goes fullscreen (map without padding, content scrolls below); Observar and Guardar do not leave it; Observar stays active and scrolls to the zone.
- **Species panel:** «Filtrar por seta en esta zona»; no grade text, the score is enough.
- **Leaflet** draws outside React, so pin colours are literal hex and `leaflet.markercluster` is loaded dynamically after `window.L = L`.
- **Pending for the mobile pass:** basemap switch and fullscreen button, modal after observing in fullscreen, Esc with stacked modals, ranking overlap in fullscreen.

## Observatory — interface polish (2026-10-23)

**Decision:** one front-end branch, `feat/observatory-ui-polish`, groups the small interface improvements made after the corners interface, without new features.

- **Fullscreen without the browser's API.** The Fullscreen API takes Esc for itself: the page cannot stop the browser leaving fullscreen, so closing a modal with Esc also left it. Fullscreen is now only the fixed page over the viewport (the browser's own bars stay visible); Esc is always the page's and a dialog on top (`isDialogAbove`) takes it first. Alternative discarded: Keyboard Lock (Chromium only, fragile).
- **A chart that does not rescale while panning.** The score chart always has the same number of slots: window, then the real days up to today, then the forecast. It needs the calendar loaded to reserve the forecast room (it widens once when it arrives). Discarded: leaving the forecast room empty when the window is in the past (looked cut) and shrinking the forecast gradually (its dates would not follow the window).
- **Independent columns instead of rows in a grid.** Each column stacks its own cards, so there are no gaps under the shorter one. The species panel has a fixed height (36 rem) and the events list a maximum (34 rem), both scroll inside; before they stretched to the neighbour's height. `ChartSection` hands the chart and the events list to the page through a render function so the page decides the columns.
- **Colour language.** Chart fills fade from transparent at the axis to full colour at the window's highest value; the score line and the temperature band use a vertical gradient anchored to the axis values (not to the shape). Corner-related surfaces use the `coffee` token with the `ring-bar` outline; no new colours were added to the palette.
- **Open for the mobile pass:** the new column order on phones (chart before corner card), the data modal, the 100 px «Volver al mapa» band and the forecast cards at medium widths.

## Observatory — score breakdown and corner score (2026-10-24)

**Decision:** the score stays a product of factors (a mushroom needs all conditions at once; a mean would let a good factor hide a zero). What changes is how it is shown: each row of «Ver por qué» carries the points it takes from 100, split in proportion to the logarithm of its multiplier so the column adds up to the distance to the score; the frost factor and the temperature-drop bonus (×1.1) get their own rows. **Discarded:** a plain or geometric mean (needs recalibrating the map, calendar and backend tests; a mean hides limiting factors).

- **Ensemble caveat:** with several species the score is the mean of each species' product, and the rows are the means of their factors; the product of the means is not the mean of the products. The points are rescaled to the real score and the footnote says so.
- **Corner cards:** a corner with exactly one tagged mushroom is scored as that mushroom; with none or several it shows the excellent-edibles mean as «Condiciones ahora». `/point/snapshot` scores one species per request; several tagged species would need the endpoint to accept a list (not done).

## Observatory — corner photos, first iteration (2026-10-24)

- **The server makes the images.** Whatever the user uploads is decoded, rotated by its EXIF orientation and re-encoded as two WebP copies with no metadata; the original is never kept. Dropping the EXIF is the point: a photo of a mushroom spot must not carry where it was taken. HEIC is accepted through `pillow-heif`, so the client does no conversion.
- **Private bucket, signed URLs, no keys in the API.** The client receives short-lived (1 h) signed URLs and never the object keys. An image that fails to load asks for fresh URLs once. The service key lives only in Render and in a local `.env`, never in the front end.
- **Daily limits count events, not rows.** `corner_usage_events` records each upload and each new corner, so deleting something does not give the slot back (counting `created_at` would have been easy to dodge). Check-then-record is atomic per process only, like the cell limits; with several workers a user can pass the limit by a few.
- **Deleting goes storage first.** A photo, a corner or an account removes its objects before the rows; if the storage fails nothing else is deleted and the call can be repeated. An orphan object is invisible, a row pointing to a missing object is a broken image.
- **Photos act at once, not with «Guardar cambios».** They are a section of the edit dialog, but upload, tagging and delete are immediate. The create dialog has no uploader: photos need the corner's id, so they come after saving. Staging files to upload right after creating is possible later.
- **A dev bucket for local runs** (the local `.env` points at production). The same code runs against any bucket; only the name changes.
- **Open for the iteration:** several species per photo vs the corner score (`/point/snapshot` scores one species per request), the photo count in the saved list, the mobile pass, and the weight of `photo_url` in the species list.

## Rules proposed after the `seed_catalog` incident (2026-10-24) — not applied yet

On 2026-10-24 `seed_catalog.py` ran against production because the terminal had no `DATABASE_URL` and `backend/.env` points there. There are no backups on the free plan. Proposed, in order of value: (1) keep the production URL out of `backend/.env` (a local default there, production in Render and in a separate file loaded on purpose); (2) give every script that writes (`ingest_cells`, `backfill`, `zone_relocate`, `zone_elevation_ranges`, `fix_species_colors`, `make_admin`, `seed_visual_prompts`, `generate_visual_dna`) the same `check_target` guard; (3) a backup routine (Supabase Pro, or a periodic `pg_dump` of `zones`, `species`, `users`, `saved_points`) and a dump of the table before any data migration; (4) a read-only role for everyday local use. Every data change goes into `migrations/` before it is run: the Supabase SQL editor keeps no usable history.

## Observatory — forest affinity per species (2026-10-26)

**Decision:** the forest factor of a species comes from `species.extra_data.forest_affinity` (weight 0-1 per forest class of the raster) when it exists, and from `forest_types` (every fitted class weighs 1) when it does not. The weighted share goes through the same ramp as before (10 % → 0, 40 % → 1).

**Why:** `forest_types` was all-or-nothing, so *B. aereus* scored 0 in a beech forest and *B. edulis* was penalised on soils its range left out. A single weight per class also lets "otro" be split later (chestnut, birch, hazel...) by adding keys, without touching the model.

**What the weight means:** how well the species fruits under that class, not competition with other trees. With the ramp, a pure stand of a class weighing 0.6 still gives factor 1 (0.6 > 0.4); the weight only costs where the class is a minority. A weight under 0.4 does penalise a pure stand.

**Stored in `extra_data`**, like the pH range and the humidity limits, so no Alembic migration. `forest_types` stays as the list of main hosts for zone filters and v1.

**Honest status:** the weights are estimates from host lists (IUCN, Bioimages, fungi.fr, Van der Linde, ...), "several sources agree" only on the hosts, never on the numbers. GBIF cannot measure them (too few precise records; minority classes such as beech, 2.5 % of the forest, have almost no records) and the probe failed its own control (*L. deliciosus* came out with beech at 1.0). Do not apply weights from a single source. `043` had a mistake (*B. edulis* pinar 0.8 against the Iberian evidence), corrected in `044`: review every weight against field knowledge before trusting it.

**Related, not done:** the soil factor takes the class of the ICGC lithology (carbonated = calcareous, pH 7.0–8.3), but under forest the topsoil on limestone is often decarbonated and acid; the map can say «calcáreo» where the layer the mushroom grows in is acid. The pH ranges of the catalogue come from generated text and need an audit (draft in the Project; only *B. edulis* applied).


## Observatory — forest type layer (2026-10-27)

**Decision:** the layer paints the dominant class of the CREAF forest raster that the conditions layer already loads; no endpoint and no new data. The legend is the filter: a type switched off disappears and the colour is chosen among the types still on.

**Why this raster and not the zones' `forest_type`:** the map shows what is around each point (the same 500 m mean the model judges), so the user sees why a species scores as it does. The raster is the client-smoothed one, so small patches blur; the dominant class is only an overview.

**Limits worth knowing:** five classes only («otro» still mixes chestnut, birch, hazel, riparian trees); a ~250 m pixel from a 2009 map; no composition on click (that is `feat/observatory-composition`). Colours were chosen to tell the five apart over satellite imagery and have to be checked on the other basemaps and the light theme.

## Observatory — corner species mirror the photo tags (2026-10-27)

**Decision:** a corner's tagged species and its photos' tags are kept in step by the API. Tagging a photo adds the species to the corner; removing it from a photo removes it from the corner unless another photo of the corner still has it; removing it from the corner removes it from all its photos (the photos stay). Deleting a photo does not touch the corner's tags.

**Why:** the user sees one list of mushrooms (the pills) and the photos' own tags; letting them drift apart (a pill with no photo behind it, or a photo tagged with something the corner does not list) was confusing, and saving the edit form would have silently stripped photo-only tags. `all_species_ids` (the union) stays in the answers, now equal to `species_ids` for new data.

**Where it lives:** in the routers, over the store protocols (so the fakes test it), not in SQL: `_sync_corner` in `corner_photos.py`, the dropped species in `update_point`, one new `PhotoStore.remove_species`. The steps are separate commits, not one transaction; a failure between them leaves a tag the next edit repairs.

**Left open:** a manual tag on no photo disappears when a photo that carried the same species is untagged and no other photo has it (the rule cannot tell them apart); deleting a photo is left alone on purpose.

## Corners and photos are never cached (2026-10-27)

`Cache-Control: private, no-store` on `/observatory/saved-points…` through a router dependency (the middleware does not override a header a route set). The global `public, max-age=3600` made the browser serve the corner as it was before a tag was added, and these answers are the user's own. The rest of `/observatory/` keeps the hour; `fix/observatory-cache-control` (`private, max-age=60`) is still open for it.

## The lightbox's history entry keeps the query (2026-10-27)

`ModalRenderer` pushes a history entry when the lightbox opens so Back closes it. It used the bare pathname, which dropped the query string; the Observatory keeps its view state in the URL (`?lat=…&lon=…`), so the zone being observed, and the edit dialog open over it, closed. The entry now carries pathname, search and hash.

## Observatory — closing the clicked point's card closes the zone (2026-10-27)

Closing the point panel on the map (× or Esc outside fullscreen) also clears the observed zone and scrolls to the top, the same as «Eliminar rincón» already did. The panel and the zone below it are one reading of the same place; leaving the zone open after the card is gone left a page with no way back except the strip of map. Known edge: with zone A observed, clicking point B and closing B's card also closes A. A «Ver zona» button at the bottom of the map (a way down to the zone) was tried and dropped the same day.

## Observatory — corner dialogs (2026-10-27)

«Eliminar rincón» lives in the edit dialog's footer, not on the card (a destructive action out of the way), and the form has no «Cancelar»: the dialog's × already closes it. Closing it by the × or Esc asks nothing even with unsaved changes (it never did). The remove dialog is reached from the edit dialog by switching mode, so edits not saved are lost.

## Observatory — one corners list for the dialog and the profile (2026-10-29)

**Decision:** the «Mis rincones» dialog is a single component (`SavedPointsList`) used by the Observatory and by the profile; a click calls `onSelect`. The profile has no tab: a card in «Siguiendo» (count, three latest, «Ver todas →») opens the dialog. Editing and removing happen only in the Observatory. This replaces decision 6's «tab in the profile» in `observatory-corners-plan.md`.

**Why:** two near-identical lists (the Observatory's card and a profile row) meant two filters to keep in step; a tab that only opened a dialog added nothing, and four tabs do not fit a phone.

**Filters from the browser, not the back end:** comarca, toponym, forest and score are not stored with a corner (plan decision 1) and the API gives them one point at a time, so `useCornerInsights` asks `/point/forest` and `/point/snapshot` of each corner, four at a time, with a ten-minute session cache. Chosen over a new endpoint because a person has tens of corners, not thousands, and it needs no API change. Cost: the filters fill in as answers arrive, and each snapshot of a corner in a cell not loaded yet counts against the per-user new-cell limit. If that bites, the endpoint is the next step.

**Forest filter is «any»:** a corner passes if any of its forest classes (5 % or more of the pixel, the same cut as the card) is ticked, so a mixed place shows under each of its types. Kind and forest are checkboxes, order is a radio, comarca a select; they combine with and.

**Card:** name, kind, place, altitude, two main forests, score bar and the main forest's picture behind. The mushroom count, notes and last night's minimum and soil water are left to the corner (opening it is the way to more detail).

**Filter panel in line:** not the zones' `FilterPanel`: its phone sheet is under the dialog (z-index) and would be a sheet in a sheet.

**`ObsModal` header:** a row with the title, a slot (`ObsModalHeaderSlot`) and the ×, in three columns from 1024px so a search in the slot is centred on the dialog. Every desktop `ObsModal` has it; those with nothing in the slot look as before.

## Observatory — phone layout (2026-10-30)

**Decision:** under 640px the Observatory page has no map on it. «Ver mapa» opens the map as a full screen and an observed zone is a full screen of its own; both are portals on `document.body`, not fixed children of the page. On a phone the map has one floating layers panel (view + layers) and a non-modal bottom sheet for the clicked point; only one of them is open at a time.

**Why:** the map took most of a small screen and left the zone below it out of reach; the desktop's fullscreen button, view tabs and corner panel did not fit. A non-modal sheet (as in a maps app) lets the person tap another point without closing it; the map re-centres the point in the strip above the sheet, which can be up to 80% of the screen.

**Rules that came out of it:**
- Opening the layers closes the point's sheet but does not clear an observed zone (closing the card on the desktop does); a tap on the map while the layers are open only closes them.
- «Observar» closes the map and shows the zone; the zone's «Volver al mapa» reopens the map on that point; × leaves the zone. Browser Back is the URL's (the point is in it).
- Page layout below `lg` is one column, so the corner's card goes first and the species filter is a button with a dropdown above the thermometer; from `lg` the right-hand column is as before. The two layouts are drawn, not hidden with CSS (`useMediaQuery`).
- «Guardar rincón» is the title row's `action` at every width (heart only on a phone), `items-center`.
- The chart on a phone drops the timeline (dragging the chart moves the window) and its tabs become a select; the Open-Meteo pills of the forecast and calendar cards are gone because the credit is in the credits modal (`CreditsModal.jsx`, CC BY 4.0) and the forecast card names its source in a note.
- Cards with several parts that slide (thermometer tiles, forecast days) are horizontal snap rows under `sm`.

## Observatory — forest raster in 11 classes, `pinar` and `otro` as groups (2026-10-31)

**Decision:** the CREAF forest raster has 11 classes: five pine woods (carrasco, silvestre, pinassa, negro, otros), `encinar`, `hayedo`, `robledal`, and three other broadleaves (`castanar`, `ribera`, `caducifolio_otro`). `pinar` and `otro` remain as groups: a `forest_affinity` or `forest_types` that names them applies to all their classes, and a class with its own weight beats its group's.

**Why:** the pine woods were 58 % of the classified forest and one class, so *B. edulis* (a Scots and mountain pine host) scored the same under Aleppo pine, where it is not documented, as under Scots pine; the same for the milk caps. «Otro» (4.7 %) mixed chestnut, birch, ash, hazel and riparian trees with very different weights per species. The 25 m grid keeps the full MCSC-4 code, so it needed no new data, only a regrouping and a new raster, and the rasters were not in production yet.

**Choices:** pinassa is its own class from Scots pine (it grows lower and on limestone; 9 % of the forest) and starts with Scots pine's weights except for *B. edulis*; birch stays in `caducifolio_otro` (0.4 % of the forest, high Pyrenees); the corners' forest filter keeps the two groups instead of 11 options. In the weights, altitude and soil acidity are left to their own factors (pinassa 0.7 for *edulis*, not lower), so a pine class is not penalised twice.

**Limits worth knowing:** the weights are estimates, not measured. For *B. edulis* the literature found documents Scots pine (the production studies of Pinar Grande and the north-east of the peninsula); nothing was found for Aleppo pine, and the pinassa and mountain-pine values come from field knowledge and tables with no sources. Stand age and density matter (maximum yields at 51–70 years in Scots pine, basal area about 40 m²/ha in Pinar Grande), and MCSC-4 has neither; mycorrhizae cannot be mapped at this scale (the only map, Barceló et al. 2023, is by ecoregion and land cover and does not tell fungal species apart). `bqp` and `bqr` lie in the Pyrenees and in the Val d'Aran, which suggests `bqp` is *Q. petraea* and `bqr` *Q. robur*, the other way round from the legend notes; both are `robledal`, so it does not matter until that class is split.

## Soil pH and forest weights of the excellent mycorrhizal species (2026-11-03)

**Decision:** `047` widens the soil pH range of *B. aereus* (4.5–7.0), *L. deliciosus* (5.0–7.5), *L. sanguifluus* (5.0–8.0), *C. cibarius* (4.0–6.5) and *C. cornucopioides* (4.5–7.5); *B. pinophilus* stays at 5.0–6.0. `048` gives *R. virescens*, *R. cyanoxantha* and *C. cibarius* their `forest_affinity` over the 11 classes (*cibarius*: Scots pine 1.0, Aleppo pine 0.3, the other pines 0.6, holm oak 0.4; *cyanoxantha*: beech 1.0, oak 0.8; *virescens*: oak 1.0, beech 0.4).

**Why:** each range was checked against the substrate and forest rasters, not only against the sources: with the old ranges the soil factor contradicted the forest weights (*aereus* in chestnut woods, 84 % acid substrate, 0.54; *deliciosus* under Aleppo pine, 54 % calcareous, half of the pixels under 0.15; *cornucopioides* in beech woods, 0.51). The weights follow the host ranking of the sources: Martínez-Peña et al. 2012 (Scots pine) and Kirov for *cibarius*; Bioimages and JGI for the two *Russula*.

**Discarded:** *pinophilus* 4.5–6.5 (its only field value, a strain soil of pH 5.2 from a chestnut stand, is already inside the range; the rest is in vitro); *sanguifluus* minimum 5.5 (no source; it lowers the soil factor of mountain-pine woods, 50 % acid, from 0.82 to 0.73); a higher *cibarius* weight in Mediterranean oak woods (chanterelles of evergreen oak woods were lumped under *cibarius* before *C. ilicis* was described in 2008).

**Limits worth knowing:** the pH ranges are in vitro or single-site values, and the *deliciosus* and *sanguifluus* strains of Olaizola et al. 2023 come from the same soil, so they are one datum. The weights are estimates, like those of `046`; the Aleppo-pine 0.3 of *cibarius* is consistency with *pinophilus* and *I. badia*, not evidence. *reticulatus* and *caesarea* have the chestnut/pH mismatch *aereus* had and are not audited yet.

## Production: rasters in a private bucket, MCSC-4 credited and asked about (2026-11-03)

**Decision:** the forest and substrate rasters (17 MB together) go to a private Supabase Storage bucket and the back end downloads them at start-up (`feat/observatory-raster-storage`); the MCSC-4 credit is shown in the app (`feat/observatory-attributions`); CREAF was asked on 2026-11-03 about the licence, the credit, the derived raster and commercial use, and its answer is a requirement before any monetisation, not before the first deploy.

**Why:** the back end reads the rasters from a folder outside git (`FOREST_RASTER_DIR`, `SUBSTRATE_RASTER_DIR`) and a missing folder silently drops forest and soil from every score. The CREAF pages say the MCSC is free to use as part of the Generalitat's cartography but give no licence, credit, commercial or redistribution terms; the derived raster is served to any registered user, which is redistributing a derived file.

**Discarded:** a paid Render disk (a monthly cost for 17 MB); the files in git or in `public/` (licence unconfirmed); holding the deploy until CREAF answers (the use is non-commercial and credited).

**Limits worth knowing:** the served raster is ~250 m (the 25 m grid is an internal intermediate). Render's free instance has an ephemeral disk, so the download repeats at every start. `JWT_SECRET_KEY` has to be checked in Render before anything else (see `pending.md` 6g).

## Production refuses to start with a public or weak JWT secret (2026-11-03)

**Decision:** with `ENVIRONMENT=production`, the back end raises at the start of the lifespan if `JWT_SECRET_KEY` is the default or shorter than 32 characters (`Settings.check_production_secrets()`), instead of starting with it.

**Why:** the default is a public string and a missing variable gave no error, so production signed its sessions with a key anyone could read until 2026-11-03; the tokens carry only the user id, so a forged one impersonates any user, an admin included. A failed start-up fails Render's health check and the previous version keeps serving, which is safer than serving unprotected.

**Discarded:** a log warning (nobody reads the logs of a free instance); validating when the settings are built (it would also block local runs and the tests, which use the default on purpose); guarding `SECRET_KEY` too (legacy, nothing signs with it); an entropy check (a long key chosen by hand is the owner's call).

**Limits worth knowing:** the guard depends on `ENVIRONMENT=production` being set in Render. A long but weak key passes. It cannot tell whether a token was forged before the rotation; on 2026-11-03 the users table showed only Marcos's admin account and no account in the previous 60 days. Rotating the key logs everybody out.

## Production rasters: how the start-up download works (2026-11-04)

**Decision:** the bucket is its own, `geo-rasters`, private, with the layout of `local-data/` (`forest/forest-catalonia.{bin,json}`, `substrate/substrate-catalonia.{bin,json}`). With `RASTERS_BUCKET` set, the lifespan downloads them before serving, validates them and points the two raster dirs at a temp folder. If a download fails (3 attempts, 60 s together) the API starts without that raster, says so at ERROR level and in `/health` (`rasters: degraded`), and retries every 5 minutes; `RASTERS_REQUIRED=true` aborts the start-up instead. Integrity is structural (`classes x width x height` bytes and `Content-Length`), without a hash. The Supabase client reuses `SUPABASE_URL` / `SUPABASE_SERVICE_KEY` and gains `get`.

**Why:** a separate bucket keeps user photos and the MCSC-4 derived files apart (access, clean-up, and the licence may force pulling the rasters). Aborting on a Storage failure would take the whole API down, login included, and Render's free instance cold-starts often; but serving without the rasters gives wrong scores unnoticed, hence degraded mode with an ERROR, `/health` and the retry. Waiting for the download before serving avoids requests seeing a half-loaded state (and the `lru_cache` of `point_habitat` keeping a "not there"). The structural check already catches truncation and a `.bin` that does not match its `.json`; the bucket is private and only the owner writes to it, so a hash adds little. An empty `RASTERS_BUCKET` by default keeps local runs untouched even when `SUPABASE_URL` is set.

**Discarded:** the photos bucket with a prefix; a status of `degraded` in `/health` (it would trip monitors that look for `ok`; the new fields carry it); downloading in the background (requests before it finishes would score without forest); a SHA-256 manifest or a hash in an environment variable; a version prefix in the keys (the `.json` carries `version`, and the download repeats at every start).

**Limits worth knowing:** the real download time from Render, the temp dir being writable there and the health check tolerating a longer start were not measured before the deploy. The browser still downloads the rasters uncompressed (a separate branch, `feat/observatory-raster-gzip`; they compress ~15 times). Render had no `SUPABASE_SERVICE_KEY` (checked 2026-11-04; `SUPABASE_URL` not checked), so photo uploads in production cannot work until it is set; the key to use is the secret key created that day.

## Raster compression: wait for the real transfer size before building it (2026-11-04)

**Decision:** `feat/observatory-raster-gzip` is not built yet. After the epic is deployed, open the Observatory in DevTools (Network, cache disabled) and compare "transferred" with "size" for `forest-raster` and `substrate-raster`. About 1 MB transferred: Render's proxy already compresses them and the branch is dropped. About 13 MB: build option C below.

**Why:** the 13.4 + 3.7 MB were measured on the local files, not in a browser against Render, because the endpoints are not deployed yet. Render's proxy does compress: a request to `/api/v1/zones` with `Accept-Encoding: gzip, br` answered `content-encoding: br`, and the API has no `GZipMiddleware`, so the proxy did it. Whether it also compresses `application/octet-stream` is not known. If the origin sets `Content-Encoding: gzip`, the proxy may stop applying its own brotli (not checked); a stronger compressor gains ~13% (`xz -6` on the forest raster: 685 KB against 791 KB for gzip level 6).

**Design on hold (option C, not approved row by row):** compress on the first request and keep the result in memory, for the two `.bin` only (the `/meta` files are 466 and 338 bytes). A new `services/raster_gzip.py` reads the file in a thread, runs `gzip.compress` at level 6 with `mtime=0`, and keeps it in a dict keyed by `(path, mtime, size)` (a raster replaced by the loader is recompressed by itself), with a lock so concurrent first requests compress once. `_raster_file` returns the compressed bytes with `Content-Encoding: gzip` only when the client accepts gzip, and the `FileResponse` as today otherwise; both carry `Vary: Accept-Encoding` and the same private `Cache-Control`. No new variable, no change in the client (the browser decodes and `classRaster.js` still checks the decoded length) and none in `main.py`.

**Discarded (for now):** `GZipMiddleware` for these routes (level 9 by default: about 0.9 s of CPU per client here against 82 ms at level 6 for 2% more bytes; it compresses on every request); compressing at download time (it would exist only with `RASTERS_BUCKET`, so local runs would need a separate path, and it touches the loader that was just verified); compressing the whole API (the JSON sizes were not measured).

**Cache (read from the code):** the client's `request()` calls `fetch` without a `cache` option, so the browser's HTTP cache applies, and the server sends `private, max-age=86400`, which `add_cache_control` keeps. `classRaster.js` also keeps the promise in memory for the visit. Not shown by the code: that Chrome stores a cross-origin response to a request with `Authorization` (check "(disk cache)" on a second visit). Starlette's `FileResponse` sends `ETag` but does not answer `If-None-Match`, so after 24 h the file is downloaded again whole.

**Limits worth knowing:** the CPU figures for Render's free instance (512 MB, 0.1 CPU) are estimates, not measurements. Not testable without the real network: the transfer size in the browser, that Chrome reuses the response, whether the proxy alters `Content-Encoding`, and the latency of the first request after a cold start.

## Credits: one modal, linked from as few places as possible (2026-11-04)

**Decision:** all the credits live in one modal (`CreditsModal.jsx`, reached from a footer link on every page and from the map's «Fuentes» link). The map itself shows, directly, only what has to be seen there: the basemap's tile credits and, while a data layer is on, the short credit of that data (`Datos: Open-Meteo` for «Condiciones», `Datos: CREAF` for «Tipo de bosque»). The CREAF wording is unchanged and does not wait for its answer. On a phone the point's sheet may cover the map's credits (it is a floating element; closing it shows them) and the zone view gets no extra link.

**Why:** the credits were scattered (a footer only on the Observatory page, hidden under the full-screen overlays on a phone, none outside the Observatory although Open-Meteo data is shown there) and each new source meant another place. CC BY 4.0 §3(a)(2) lets the attribution be given "in any reasonable manner based on the medium, means, and context", and OSM's guideline allows a collapsed credit if the licence information stays findable (the «Fuentes» link). The tile credits (ICGC; OpenStreetMap and CARTO) are the ones whose terms ask for them on the map, and Open-Meteo asks for a visible link next to its data. Copernicus DEM, ICGC lithology, Photon and CREAF stay in the modal only. Not legal advice.

**Discarded:** a `/credits` route (the modal needs no page and no history entry); a line with every source on the map whenever any layer is on (it stayed on screen and filled the corner on a phone); lifting the map's attribution corner above the phone point sheet (tried; Marcos preferred that the sheet covers it).

**Limits worth knowing:** the CREAF terms are still unknown (enquiry of 2026-11-03), so its mention is a courtesy for now. The «Fuentes» link goes last by deleting a slot of Leaflet's private `_attributions`; revisit it if Leaflet is upgraded.

## Close `epic/observatory` as v7.2.0 and give the remaining layers their own epic (2026-11-05)

**Decision:** the epic is closed with this deployment (retrospective, merge commit, tag `v7.2.0`). The layers still open (7c rain, 7d temperature, 7e wind, 7f Top 10) go to a small `epic/observatory-layers` with its own PRD, after the product epic of the PRD «Observatorio y zonas — mapa base». The retrospective added to `system/workflows.spec.md`: a «Deployment readiness» section in the PRD, Conventional Commit titles for squashed PRs, merging into `main` at least every two to three weeks, and how to sync an epic with `main`.

**Why:** what goes to production is a coherent delivery (free map, corners, photos, rasters, credits); the tag is a point to go back to before the manual migrations and the cell load; the epic had run 25 days without a deployment, so the first one had to carry five migrations, a new bucket and a set of variables at once; licences and the deployment plan were looked at only at the end.

**Discarded:** keeping the epic open and merging without a tag, as `epic/v8-android` did (a long branch, no delivery marker, hotfixes on `main` to bring back by hand); integrating continuously and directly into `main` (it changes the flow of feature branches; the cadence rule solves the same problem inside the existing flow).

## Claude's git scope and production kept out of the local environment (2026-11-05)

**Decision:** `CLAUDE.md` lets Claude run `fetch`, `pull --ff-only` and, when asked or on «integra», `add <explicit paths>` and `commit` on `feat/*`, `fix/*`, `chore/*` and `docs/*`; the human keeps `push`, merges, tags and anything on `epic/*` or `main`. The documentation checklist also runs when a branch is declared finished. The local `backend/.env` points at the disposable database (`fungus-ingest-test`) and, in a task from `main`, gets a development Supabase project, a shared guard for writing scripts, a read-only production role, a weekly dump and a frontend job in CI (see `pending.md`).

**Why:** copying messages and forgetting the documentation cost time, and the incident of 2026-10-24 came from a `.env` that pointed at production. Guards that the database or a test enforce do not depend on remembering.

**Discarded:** giving the linked device a GitHub token to push (a secret in the sandbox; pushing is one command for the human); granting folder-wide delete permission to make git's lock files work (the folder holds `local-data/` with the original field photos and the dumps); backups as GitHub Actions artifacts (the repository is public); running `vite build` on the linked device (36 MB of free disk) instead of a CI job.

## The observed zone is a layer driven by the URL, not a page section (2026-11-06)

**Decision:** in `epic/observatory-map` the map is the page and the observed zone is a full-viewport layer (a portal) that is open exactly while `?lat&lon` is in the URL. Its × closes the layer and keeps the point's card on the map; the point's button always says «Observar»; the layer's header is as tall as the site's and carries the zone's title; the facts of the point are a row of cards (`PointFacts`) and the save control is a card shaped like «Mi rincón». The sources of the forest and the soil moved to the credits modal.

**Why:** the zone is the part of the product that is read, the map is where it is chosen; with the URL as the only state, back, reload and sharing work with no extra logic, and closing the layer does not lose the place on the map.

**Discarded:** keeping the zone under the map and scrolling to it (the map could not be the page); a «Volver al mapa» button (the × is the same action); anchoring the point's card to the point on the map (it hides the surroundings; T3 zooms in instead); showing «Ver zona» for the point already observed (two states of one button for no gain).

## Open-Meteo 429: never retried, a process-wide pause, failures remembered per point (2026-11-11)

**Decision:** the Open-Meteo connector never retries a quota 429 (`Minutely / Hourly / Daily API request limit exceeded`): it raises `ProviderRateLimited` (a `ProviderUnavailable`) with a `retry_after` taken from the reason (next minute, next hour, next UTC midnight; else the `Retry-After` header; else 60 s), logs the reason (`Open-Meteo rate limit (HTTP 429) for …`) and pauses every Open-Meteo call of the process until then. Only the 429 "Too many concurrent requests", 5xx and network errors are retried (3 attempts), and when they run out they also come out as `ProviderUnavailable`, never as a raw `httpx` error. `CellProvider` remembers a failed resolve (per 500 m bucket) or load (per cell) for the 429's `retry_after`, or 60 s for any other failure, and answers it again with no network. The point endpoints answer 503 with `Retry-After` (the 429's own wait, 60 s otherwise); a stored cell never calls Open-Meteo, so it keeps answering.

**Why:** on 2026-11-11 a local backend sent the same one-day archive request (`resolve_grid` of a click whose 500 m bucket was not stored, `elevation=nan` on purpose) 85 times in a minute: five point endpoints per page, each one a new resolve after the previous one failed, three tenacity attempts each. The 429 left the connector as `httpx.HTTPStatusError`, which the router did not catch, so every endpoint answered 500. Production's `/health` showed no ingest since 2026-11-09 and the 190 zones stale.

**Discarded:** serving a guessed nearest stored cell when the resolve fails (worth it later if 503s on new points are frequent; it needs a new store query); a shared pause between processes (the local backend and Render have different IPs and quotas).

**Render's logs, 2026-11-08 to 11-11:** every day the 00:30 and 03:30 weather refreshes work (~407 calls), the 05:00 ingest mostly works (~380), and by 05:45 (06:30 on the 11th) Open-Meteo answers `Daily API request limit exceeded` for the rest of the UTC day: `cell_refresh` stops on its first cell (`calls~3 … stopped=rate-limit`, 423 cells pending, so the cells have not been refreshed since at least the 8th) and every later weather refresh stores nothing. Our own spend when the limit hits is ~800–1,000 weighted calls of 10,000, so the rest is spent by others on Render's shared egress IP. The code cannot fix that: the options are a paid Open-Meteo plan with an API key (Professional, the only one with the historical API; quota per key, not per IP) or moving the heavy jobs right after 00:00 UTC, when the quota is still free that day.

**Decided (Marcos, 2026-11-11):** move the jobs. The daily ingest runs at 00:05 UTC (`INGEST_CRON_HOUR=0`, `INGEST_CRON_MINUTE=5`) and `cell_refresh` at 00:40 UTC (`CELL_REFRESH_CRON_MINUTE`), after the 00:30 weather refresh and never during the ingest; the scores cache holds until an hour after the next ingest. The 00:30 and 03:30 weather refreshes keep working as before; the ones from ~06:30 still fail while the IP is over its quota. Trade-off: at 00:05 the last hours of yesterday may still come from a forecast run; the 7-day lookback of the next run replaces them. A paid plan with an API key stays the clean fix (see `pending.md`).

**Also decided (Marcos, 2026-11-11):** the legacy zones' current weather is refreshed once a day (00:30 UTC) instead of every 3 h, and served for 26 h: it was ~1,600 calls a day, half of our spend, for a zone list that is being retired. The zone ingest (~380 calls) stays while the dashboard reads `scores_cache`. **Discarded for this branch:** switching the zone ingest off and replacing the dashboard with the Observatory as the home page; that is front-end routing and belongs with `epic/observatory-navigation` (see `pending.md`). Switching the ingest off alone would not break the dashboard: it would show scores frozen at the last run, and the stale-zone alert email would go out every day.

## Open-Meteo 429, second round: resolve a point against the stored cells, recover the cell refresh at start-up (2026-11-20)

**Decision:** (A) `CellProvider._resolve_uncached` looks for the point in the stored cells (`find_stored_cell`: footprint of every cell from `build_grid` of `cell_discovery`, a height per row and a width per row, the nearest centre wins) before calling `resolve_grid`; the lookup is saved and no limit applies (the cell exists). Open-Meteo is asked only when no stored cell contains the point or there are too few cells to tell the grid; a new cell still goes through the per-user and global limits. `list_cells` joins the `CellStore` protocol. (B) `_startup_cell_refresh` (background, no blocking) runs `refresh_all` with the job's budget when the 00:40 slot of today (UTC) has passed and some loaded cell has `refreshed_at` before today's midnight; it does nothing before the slot (the job will run), with `observatory_cell_refresh_budget` 0, or while `rate_limit_pause()` is above 0. A process-wide lock stops it and the job from running together.

**Why:** the shared egress IP of Render spends Open-Meteo's daily quota by mid-morning, and with the quota gone a point in a bucket not yet in `cell_lookup` answered 503 even though its cell was stored with its data (17 Nov: 503 on `point/species`, `series`, `snapshot`, `calendar`). `cell_refresh` of the 17th did not run because Render restarted at 00:45, after its slot, and a missed cron is not recovered until the next day. 423 of 423 cells were loaded in production, so the local resolution covers the whole region.

**Discarded:** «some stale cell» replaced by «the newest forecast is not from today» (a click loading one new cell would hide 422 stale ones); running the recovery before the slot (the budget would be spent twice); a fixed 0.1° grid (the cells are ~0.07° × ~0.127° and the width changes per row); picking the nearest cell when none contains the point (a wrong cell is worse than a 503).

**Limits:** a point in the footprint of a stored cell is assigned to it even where the real Open-Meteo boundary may differ by a few hundred metres (the footprint is inferred); the 500 m bucket was already approximate. A paid plan with an API key stays the clean fix (`pending.md`).

## Observatory navigation, T5: contrast by darkening the token, and a quiet end to the old shell (2026-11-12)

**Decision:** light `--nav-active` goes from `#758847` to `#667739` (white text 3.91:1 → 4.93:1) and only that token: `--color-bar` is used across the whole app and `--switch-on` is a graphic component (3:1 is enough). Small texts of the map panels use `cream/80` (on the dark surface `cream/70` was 4.33:1). The Bosque colour swatches get a 1 px light border instead of changing «Otros caducifolios» (`#475569`): the colour is the map's, in `forestLayer.js`. The orphan-key sweep covers every unused `obs*` key (16), not just the old shell's; `obsHabSource` stays because `PointHabitat` is still used.

**Discarded:** icon-only active fills (white text sits on them in Vista, rain presets and the Meteo segment); `#6b7d40` (4.53:1, no margin); changing the forest colour (touches the Leaflet layer and its distance to the score bands); sweeping only the old shell's keys.

**Why:** the contrast failures were the same family everywhere (alpha on cream over a translucent surface); one value per role is easier to keep than per-component fixes. Disabled items («Pronto») are exempt from 4.5:1 (WCAG 1.4.3, inactive components).

**Retro note:** the squash of #174 entered `epic/observatory-navigation` as a merge commit (two parents, default title). Use *Squash and merge* on each PR, or allow only squash with the PR title as commit title (the `--no-ff` of the epic into `main` is done locally, so it does not need the button).

## Roadmap after v7.4.0: species filter, rain, zones of interest (2026-11-12)

**Decision (Marcos):** the order is the species filter → rain (`epic/observatory-meteo`) → zones of interest. The species filter is a small front-end epic, `epic/observatory-species-filter`, in tasks: T1 shared state and the species field as the second half of the search bar (50 / 50, the focused one takes the whole width; no sheet), T2 Bosque dimmed for the chosen species, T3 species sheet and fixed bar only if the species field falls short. The species belongs to the whole map: `seta` is no longer a Meteo-only URL parameter, which **supersedes Q6 of `epic/observatory-navigation`**. Zones of interest are drawn as **pins** (a correction to rule 5 of the navigation PRD, which said dashed outlines) and the epic is cut in two: visibility, permissions, endpoint, admin and pins first; photos, species filter and clustering second.

**Why:** the species filter is front end only (no migration, no deploy risk), removes the filter from inside Meteo and is a prerequisite for the Top 10 and the zones' filter. Rain is small (no migration, no new ingest) and its rows already show «Pronto» in production. Zones of interest are the biggest (migration, permissions, content that Marcos supplies) and are cut in two to merge into `main` on the cadence.

**Discarded:** zones before rain (defensible for the empty-map problem of a new user, but larger and dependent on content; the content work can run in parallel); the species sheet and the fixed bar in the first task (the species field with its × is enough to read and clear the filter, and the sheet depends on the point-card work); hiding classes in Bosque with a species (the forest weights are estimates reviewed for few species).

**To check:** the zones' dynamic filter may need no endpoint (`pixelScore` works at any latitude and longitude from the layer's data); and the cells' load in production before the zones epic.

## Species filter: a lens, not a filter, and the Hábitat tab (2026-11-13)

**Decision (Marcos):** the species chosen for the map is a **lens**: it changes what the layers that answer a question about the species paint or rank (Meteo · Condiciones, the species' habitat map, later the Top 10) and **never hides or dims** what exists (forest classes, Mis rincones, Zonas de interés). This reverses part of the 2026-11-12 decision («with a species, every layer adapts to it»): Bosque dimmed (T2) and the corners filter are gone. The search bar keeps its two halves (place, species) as agreed. The Bosque tab is renamed **Hábitat** and gets a second segment, **De la seta**: a map of where the chosen species can grow from its altitude range, forest weights and soil pH fit, with no weather, no date and no season. While it is shown, Condiciones and the forest classes are not drawn (exclusion), and Meteo's panel says why.

**Why:** hiding a forest class or a pin because a species is chosen limits exploring; the Top 10 is the one place where ranking by species is the point. Condiciones already says «how likely it is fruiting now», but out of season it turns grey, so nothing answers «where could it grow». That is a land question (what does not change with time), which does not belong in Meteo but fits next to the forest classes. The name: «Flora» is wrong (mushrooms are fungi) and «Territorio» collides with `TerritorySection`; «Hábitat» (Hàbitat / Habitat) covers forests, soil and altitude and is short.

**Discarded:** the habitat as a «without weather» switch inside Condiciones (Meteo would hold a map with no weather); a new «Setas» tab (rail and phone bar are full; forests would not fit under it); drawing habitat and Condiciones together on the same scale (they would read as one map; revisit with a scale of its own); keeping `fungus-obs-forest*` storage keys renamed (the keys keep their names so past choices hold).

**Also found:** the «Mis rincones» list has no species filter today (it filters by text, comarca, forest and kind), contrary to what the PRD assumed; a local species filter in that dialog is a possible follow-up. `seta` leaves the Meteo-only URL rule (supersedes Q6 of `epic/observatory-navigation`); a link with only `seta` does not turn Meteo on. The habitat is drawn from the species block of the layer answer (`forest_classes`, `forest_class_weights`, `substrate_factors`, altitude range), so it needs no back-end change; the factor-to-colour mapping is calibrated live in T3.

**Species list in the search bar (2026-11-13, Marcos):** the species dropdown copies the observed zone's panel (edibility selector above the list; cards with photo, common and scientific name, edibility tag and a button to the species' sheet; no score). The selector is **only for exploring**: with text typed the search covers the whole catalogue and the selector is disabled, because with «Excelente» fixed a toxic species would look missing (in the zone the list is already limited to what fits the point). **Discarded:** always «Todas» (no way to browse ~200 species); the corners picker's compact rows (no edibility, smaller photo); a cap of 30 rows (the zone's panel does without it).

## Species filter T1: how the active filter looks and is removed (2026-11-15)

**Decision (Marcos, after trying it on a phone and on desktop):** with a species on, the species half of the search bar is **filled with the buttons' ochre** (`--nav-active`, white text) and reads «FILTRADO POR» over the name, with the seta icon on the left and a **bare × on the right that removes the filter**; the place half keeps its text and its ellipsis. The half is at least 50 % of the bar and grows for a long name. The filter is also removed from the first row of the species list («Quitar filtro · {seta}», café border) and from a «Quitar ×» chip next to «Condiciones para {seta}» in Meteo. **Applying a species switches Meteo and Condiciones on** if they were off (this narrows the PRD's «the species stays with Meteo off»: it stays, but choosing it turns Meteo on; a link with only `seta` still does not). The **fullscreen** button leaves the search bar for a switch in Vista (phone and desktop), the bar's text is 16 px at every width, and the picked point on the map uses the `Crosshair` icon of the zone's «Coordenadas» fact.

**Why:** the filter was too subtle at rest. A filled half is seen at a glance, and removing it with a ×, as the filter pill of the observed zone does, needs no new state. The fullscreen button took width from the two search fields on a 390 px phone (halves went from ~155 to ~181 px). `--nav-active` and not `--color-bar` because white text on `#887b4b` is 4.2:1; `--nav-active` is that ochre darkened for 4.5:1 (5.4 dark, 4.9 light). The café (`--color-coffee`) was tried first and is the hover colour of the buttons, while their normal state is the ochre.

**Discarded:** a switch on the species half with a «paused» state (more states and a second control to remove it; the pause is not worth them); a circled × (two looks of × for two meanings is already solved by bare × to close the search and × in the filled half to remove); a «Quitar filtro de seta» link in the point card; the place half reduced to its magnifier (replaced by text with ellipsis); a pill around the name; `--color-coffee-light` fill (white on it is 2.3:1 dark); a ring-and-cross reticle for the picked point (too military; the zone's `Crosshair` icon is used instead).

**Also:** the placeholder is «Filtrar por seta» / «Filtra per bolet» / «Filter by mushroom». Over the bar's list the cards sit on a solid `modal` base (the translucent tint of the zone's panel gave the tag and the Latin name 3–3.7:1) and in light theme use the theme's text colour (the zone's `--ui-filter-pill-text` is 3.8:1 on white; the zone's own panel is untouched).

## Species filter T2: the Hábitat tab, its icon and its first heading (2026-11-15)

**Decision (Marcos):** the tab that was Bosque is **Hábitat** now, with the `Mountain` icon, and its panel opens with a plain heading «Bosques» instead of a one-segment control. T3 will turn that heading into the segmented control Bosques · De la seta.

**Why:** a lone segment, already selected, looked like a pressed button that does nothing. A heading says «this is the forest list» without promising an interaction; the real control belongs to the task that adds the second segment. The icon changes now because the name already says more than forests (altitude, soil) and T3 would have had to change it.

**Discarded:** keeping `TreePine` (reads as forests only); the one-segment control (looked clickable); renaming the layer and raster code (`forestOn`, the `forest` raster kind) along with the tab id, because they name the layer, which is still the forest classes; renaming the `fungus-obs-forest*` storage keys (a choice made before would be lost).

## Species filter T3: Hábitat · De la seta, how it reads and what it hides (2026-11-15)

**Decision (Marcos, table of options):** the habitat of the chosen species is painted with the five bands of Condiciones on `factor × 100` (0.5 reads «Regular»), calibrated live afterwards; the second segment is «De la seta» / «Del bolet» / «By mushroom» with the title «Hábitat de {name}» («Hàbitat: {name}», «Habitat of {name}»); the legend is a visible bar with «Poco adecuado» → «Muy adecuado» and a visible note «No depende de la fecha ni del clima»; the map waits for the species block, the elevation and the forest raster (a failed soil raster paints without it and says so); Meteo's «Condiciones queda oculto mientras Hábitat muestra la seta» shows only with Meteo on.

**Why:** the five bands already mean red-to-green fit for the user, so the habitat reads without a second legend to learn. The note is what tells it apart from Condiciones, so it is not hidden in a tip. With Meteo off nothing is hidden, so a notice would be false. Built by hand, `habitatFactors` is the existing bulk version of `factorAt`.

**Discarded:** bands of its own or a single hue with opacity (revisit after the field comparison); painting altitude first and refining (a flicker with a wrong first picture); dimming Condiciones' controls under the notice (lowers text contrast); the note in an `InfoTip`; «Hàbitat d'{name}» (elision).

**Known:** `forestFactor` is 1 from 40 % forest, so most good forest reads «Excelente» and the altitude range is a hard cut ± 150 m: a nearly two-colour map is possible for species with weights near 1. To compare with field notes before judging the mapping.

**Amended the same day (Marcos, after trying it):** switching Meteo on while Hábitat · De la seta is shown turns Hábitat off instead of showing a notice; applying a species while «De la seta» is shown does not turn Meteo on. Then the same the other way (Marcos): picking «De la seta» turns Meteo off, and so does switching Hábitat back on with it chosen. The notice stays only as a fallback for a page opened with both on. **Why:** the exclusion is the same, but the action the user just took wins and nothing is left hidden behind a message. **Discarded:** the notice in both directions; the notice in both directions.

## Species filter T4: the species' sheet, one stack of bottom sheets and an accordion (2026-11-15)

**Decision (Marcos, table of options, then live):** the active species gets a **sheet** (a bar that opens into a card) and the phone's bottom sheets become **one stack in the page's flow**: from the bottom, tab bar → species' sheet → point's sheet, in that fixed order. Only one is unfolded: the others fold to their title bar and unfold only when touched. Hiding the point's sheet **folds** it (it never removes the point; only its × does). Every bottom sheet drags from anywhere except clickable things, and its handle shows or hides it. The sheet is an experiment that can be removed (a folder and one line, or `localStorage` `fungus-obs-species-sheet` = `off`). With the sheet in place the search's species half is plain, and the old territory ranking under the map is gone.

**Why:** a lens that can be seen and removed in one place is clearer than a coloured half of a search bar; the stack removes the ordering bugs of sheets positioned one by one (a gap showing the map when the one below folded, a sheet hidden behind another). Folding instead of removing keeps what the user picked.

**Discarded:** the other two orders of the stack (tab bar → point → species; natural order of opening), kept as a one-line change; the sheet only on tap with no peek bar; absolute positions computed from measured heights (they lagged one frame and left gaps); the card sliding down onto the bar (replaced by both trading height); an «open» (third) state; keeping the filtered half of the search in ochre; closing the point's sheet with its handle.

**Known:** the point's sheet height is measured and set as `max-height` in px (the transition needs a number); the alignment of the two × in the phone's stack depends on the point's sheet having no scroll bar.


## Epic → main goes by PR with a merge commit, never a local push (2026-11-17, close of `epic/observatory-species-filter`)

**Decision:** an epic enters `main` through a PR from `epic/<name>`, integrated on GitHub with *Create a merge commit*; the release tag is created afterwards, by the human, on the merge commit's explicit hash, once `origin/main` has it. `system/workflows.spec.md` (Epic → main, invariable rules, cheatsheet) says so.

**Why:** the first plan was the documented one (`git merge --no-ff` locally, then `git push origin main --tags`). The `main` ruleset rejected the push (GH013: PR required, with the checks Unit tests, Lint (ruff) and Integration tests), the local merge was discarded (`git reset --hard origin/main`) and the same merge was made as PR #186 (merge commit `c4e8f13`, two parents). The rule existed already («`main` has branch protection»), but the epic merge section still described a direct push.

**Discarded:** switching the `main` ruleset off for the push (it is the safety net for production deploys: Vercel deploys on every merge to `main`); *Squash and merge* for the epic (one commit for the whole epic, the per-task history of the epic is lost and the boundary in the graph disappears); *Rebase and merge* (same flattening and it rewrites hashes).

**Known:** the tag is pushed alone (`git push origin vX.Y.0`, no `--tags`) and a later docs PR does not move it; the merge commit's title is the PR's title, so the PR is titled as the Conventional Commit of the merge.


## The observed zone's species filter: one bottom sheet with a switch (2026-11-19)

**Decision (Marcos, live, with side-by-side proposals):** the zone's species filter is one **bottom sheet at every width**, built on the map's `SpeciesSlot` (a `zone` mode), and it is the only place to choose the species: the right-column card and the one-column dropdown go. With no species the bar is the way in (text + a button in «Mi rincón»'s button colour); with one it reads «Filtrado por» and carries a **switch**; switched off the sheet stays with the species dimmed, so one tap filters again, and the zone goes back to the excellent edibles together. Unfolded, the species' header is on top (ficha and save as icon buttons) and the list below, so another can be picked without taking the filter off first; picking folds the sheet. The score, the season strip and the species' conditions (the old details arrow of each list card) are not in the sheet: the thermometer's card says them.

**Why:** an × reads as «close the sheet» but it took the filter off; a switch says what it does, and keeping the sheet when it is off makes it a real toggle. One entry point removes two copies of the same list with the same state, and a persistent bar answers «which species is this zone showing?» at a glance.

**Discarded:** keeping the card and the dropdown beside the sheet (two lists, one state); an × or a «Quitar filtro» pill (the pill was tried first; the switch won because the sheet can stay when it is off); a «Cambiar de seta» button that swapped the header for the list (the list is always under the header instead); showing nothing when no species is chosen (the bar is the discoverable entry); the sheet's own olive in the light theme (it became the «Mi rincón» surface in both themes); the score in the bar.

**Known:** `SpeciesSlot` now serves two sheets, so the map's removal recipe changed (`memory/pending.md`, 7a); the surface is the card's translucent colour laid over `--gradient-b`, so it can differ a little from the card depending on where the card sits on the page's gradient; `--shadow-bottom` is shared by three sheets (0.15 now).

---

## Observatory: the zone's filters, the map's cards and the light theme's surface (2026-11-25, `ccr-11b63324-2lx2eg`)

**Decisions** (taken with Marcos, in this order):

- **The zone's species filter is a pill of the fixed bar**, next to the time window (the same pill, with the species' photo); the species card is a list to choose from, not a filter's home. **Why:** the species changes the thermometer, the chart, the calendar and the events as the window does, and a card that scrolls away cannot say which species the page shows; the list is also content in itself («what fruits here»), so it is not folded away. **Discarded:** keeping the pill inside the card (two homes for one filter); folding the card into a bar (it would lose the importance of the list); a bottom sheet on the phone (it hid half the page and duplicated the fixed bar), so on the phone the list is a card of the flow and the bar carries the pill.
- **The species card sticks, the corner's card does not.** Sticky under the layer's header (not under the bar of filters, which only holds pills on the left), 1 rem below it; not on screens shorter than 48 rem. The events list went behind a foldable row of the chart's card to free the right column; the forecast and the calendar are stacked, not side by side, in the narrower left column.
- **One active species for the map and the zone**, written in `seta`; the map's layer holds the species it had while the zone is open and takes the final one on closing (`useHeldWhile` keyed on the zone being open). **Discarded:** a local state in the zone (a silent fork; lost on reload or when sharing the link); a draft committed on closing (every way of closing the zone had to be covered, and the URL still lied); live sharing without holding (the map would refetch and repaint under the zone for every change). Choosing a species in the zone does not switch Meteo on at the end (it was tried and removed): the species is only a lens there.
- **The time filter is not shared the other way.** The map's `dia` is one day of a layer; the zone's `hasta` / `dias` is a window that is dragged over the chart. The map's day reaches the zone when it opens (`handleObserve`, while Condiciones is on); the zone does not write to the map. The map shows its day as a pill in a strip under the search, only when Meteo is on and the day is not today.
- **«Tendencia» replaces «Estado de la zona».** The old tile was `warm`: the activation by rain (not by temperature, season or altitude) reached 35 in the last 21 days; it said «ha producido hace poco», which the model does not know, and showed a green arrow with a score of 3. It only chooses the rain-response curve, so it stays in the breakdown (reworded as «ha llovido bastante…»). The tile is the score's change in 7 days, ±8 points; the back end computes it from the same series.
- **Both map cards carry the same bare cross** (plus the chevron on desktop), folded or open; the cross takes the point or the filter off. **Discarded:** copy pills («Quitar punto», «Eliminar filtro») in every state (they were built and looked better on desktop, but with long place names the phone's title took three lines); a cross only when open; no cross when folded. Accessible labels and tooltips say what the cross does.
- **Light theme:** the map's surfaces take the header's cream (`--map-surface: #f8f6f0`, opaque, because the satellite shows through a translucent one) instead of white; the texts of the zone's cards use the theme's ink, not olive (3.8:1). The species' sheet there is a pale green, not a negative. The double search has one `drop-shadow` for both halves.
- **Names:** «Condiciones» in the plural everywhere (the map's layer, the zone's card, the chart's tab), as the English already had.
- **`ObsModal` is a bottom sheet on the phone by default**; a modal that must stay centred says `sheet={false}`.

**Known:** the `.obs-btn` rule of the light theme now sets the ink for four buttons; the dark theme is unchanged everywhere; `SpeciesSlot` is the map's sheet only again.


---

## No header in the installed app and in fullscreen; the PWA stays `standalone` (2026-11-25, `feat/floating-menu-immersive`)

**Decision:** where the browser's chrome is gone (installed app, browser fullscreen, the map's own fullscreen) the site's header goes too and a floating menu button takes its place. The manifest stays `display: standalone`. In the phone's map fullscreen the button is 36 px at 8 px from the top, above the search, which starts at 52 px or more (Marcos chose it among four positions).

**Why:** inside the installed app there is no need to repeat the logo, and the header took height from the map. `display: fullscreen` (#193, reverted in #194) hides the clock and the system icons, too intrusive. What Marcos wants (the whole height with the system icons on top) is edge-to-edge: on iPhone it comes with `black-translucent` + `viewport-fit=cover` + safe-area margins; for Android installed apps it was not found in Chrome stable (sources of July–August 2026: a Chromium issue in progress and a third-party test build; the issue itself could not be read).

**Discarded:** going back to `display: fullscreen`; asking for the browser's fullscreen on the app's start (it needs a tap); a reduced header holding only the menu button (it takes more height than a floating one); keeping the avatar on mobile beside the hamburger. For the button in the strip: 36 px at 12 px from the top (4 px to the search), 52 px with the search pushed to 72 px, and level with a shortened search.

---

## The installed PWA opens in fullscreen (2026-11-25, `fix/fullscreen-menu-button`)

**Decision:** the manifest goes back to `display: fullscreen`. Replaces «the PWA stays `standalone`» of the entry above; the rest of that entry (no header, floating button) stands. In the phone's map fullscreen the button keeps its 52 px, at 16 px from the top, and the search starts at 76 px or more (replaces the 36 px button at 8 px).

**Why:** seen on a phone, the 36 px button was too small for the room there is. Marcos chose fullscreen for the installed app knowing that on Android it hides the clock and the system icons, the reason it was set aside earlier that day. What made #194 revert #193 (too close to the top and bottom edges) is only partly addressed by the safe-area margins: to be checked on the phone. To revert: the two manifest lines.

**Discarded:** keeping `standalone` and only starting the map in its fullscreen layout (the system bar stays, so it only adds empty room above the search).

---

## `feat/android-twa` went into `main` after T3, not at the end of stage 3 (2026-12-13, Marcos)

**Decision:** the branch is squashed into `main` with T2, T3 and the visual round that grew on it; T6, T7, T5 and T4 go on `feat/android-twa-app`.

**Why:** the visual changes were ready and would have waited for the ownership file (T4). **Discarded:** keeping them on the epic branch until T4; moving only the design to a new branch, which meant splitting by hand files that T3 also changes.

---

## Controls and surfaces after the visual round (2026-12-13, Marcos, `feat/android-twa`)

**Decisions:**
- Every title in the serif is bold; `h1`–`h6` by one rule in `base.css`, the rest by class.
- A choice in a filter panel is a pill (`.filter-chip`): off, the secondary veil; on, olive with white text. So it does not read as the panel's submit button.
- Tabs that head a card are underlined (`Tabs variant="underline"`), so they do not compete with the buttons inside.
- Counts and dots are orange (`--tab-dot`) with dark ink, in both places in the light theme.
- Lists in dialogs sit on `--modal-surface-list`; the data table's header on `--table-head`.
- Photo viewers are black in both themes: `.on-black` puts the light theme's ink and veils back to the dark values, and `lockFullScreen()` gives them the whole width.

**Why:** choices made on screen, one by one. **Discarded:** a hairline border to separate dialogs from the backdrop (Marcos: the shadow alone).

---

## The olive ramp's light steps are warmer (2026-12-13, `feat/android-twa`)

**Decision (Marcos):** steps 50–400 turn toward yellow in OKLCH (from 14° at 50 to 4° at 400); 500–900 are unchanged. New half steps `--olive-150` (light theme's zone filters and species' sheet) and `--ground-75` (light theme's page).

**Why:** the ramp kept one hue (about 117°), so the pale, low-chroma greens read colder than the 500, more so beside the warm cream.

**Discarded:** a smaller turn (8° at 50); turning the whole ramp alike, which also browns the buttons' green.

---

## One flat colour per theme for the page and every bar (2026-12-12, `feat/android-twa`)

**Decision (Marcos):** `--color-page`, `#ebe6dd` (`--ground-75`, a new half step) in light and `#2b2a26` (`--stone-800`) in dark, for the page's background, the map's bars (`--map-surface`), the status bar and the navigation bar. The page's gradient is gone. The web manifest holds one value, the dark one.

**Why:** an installed app has one colour for the strip under it, so anything above it must be that colour. Since the dark theme lost its olive, the gradient was barely visible and only made the bars differ from the page. The strip cannot follow the theme chosen inside the app: in the app from Chrome it is the manifest's value, and in the Play app it follows the phone's theme.

**Also (same day):** the glass surfaces (header, sticky bars, menus) are `--color-page` at an alpha. In light, dialogs and detail sheets (`--modal-surface`) are `--stone-50`, a very pale stone (the page's own cream looked bad on the sign-in dialog; chosen over `--ground-50`, Marcos); so are cards, the search field and the filters' panel, opaque, and the selected menu item is `--nav-active` with white text, as the map's open tab. In dark the sheets keep `--stone-900`, to stand out from the backdrop.

**Discarded:** keeping the gradient; the old gradient middle `#e8e2d4` (in no ramp), `--ground-50` (too near white) and `--ground-100` (muted text under 4.5:1); the map's cream `#f8f6f0` in light (too light a page); `#f0ede6`; the middle of the dark gradient `#252622` (two near-identical greys); white, the earth and the brand olive for the bars.

---

## The installed app shows the status bar again (2026-12-12, `feat/android-twa`)

**Decision (Marcos, in the PRD of 2026-12-09; built 2026-12-12):** the manifest says `display: standalone`, with no `display_override`. Replaces «The installed PWA opens in fullscreen» (2026-11-25). The header stays hidden in the installed app, and the map's fullscreen switch (in «Vista») comes back there: it is off by default, and whoever wants the whole screen turns it on.

**Why:** he now prefers the clock and the battery visible, coloured per theme (the page's `theme-color`; the pair of colours is T3), over the extra height. It is also how the Play app opens. An app already installed from Chrome stays in fullscreen until Chrome updates it, so the layout for an unrequested fullscreen is kept.

**Discarded:** keeping `fullscreen` (hides the system icons); removing the fullscreen switch in the app (nothing gained).

---

## One-branch epic: its branch goes straight into `main` (2026-11-30, `epic/observatory-zone-time`)

**Decision (Marcos):** the epic lived on one branch, `feat/observatory-zone-time`. After the retrospective and the release commits, that branch gets the PR into `main`, with *Create a merge commit*. There is no `epic/observatory-zone-time` branch; the name stays as the epic's.

**Why:** the same commits reach `main` either way, and `main`'s ruleset asks for a PR and its checks, not for an `epic/*` branch. The branch was already pushed with those checks green.

**Discarded:** cutting an epic branch from `main` and squash-merging into it (the PRD's first plan, 2026-11-29); renaming the branch to `epic/observatory-zone-time` before the PR (agreed on 2026-11-30 and dropped the same day: more steps, and whether the `epic/*` ruleset lets a push create the branch was not verified).

**Effect:** `main` keeps the epic's commits one by one (code and docs per task) under the merge commit, instead of a single squashed commit.

---

## Dark score colours: white ink, a darker set for small pills, a lighter yellow for the map (2026-12-02, `feat/design-system`)

**Decision (Marcos, with side-by-side options):** in dark the five bands take a white ink. Large text (24 px and up) needs 3:1, so the fills sit at 3.05:1 (`#4fa07c`, `#889b4d`, `#ab9202`, `#cc824b`, `#f5645d`); the 12 px pills need 4.5:1 and use `--ui-score-*-fill-sm` (the same hues, darker). The yellow is the most vivid that holds 3:1 with white (OKLCH hue 97, chroma at the gamut's limit); the red has its chroma raised to 0.18. The map's heat layer keeps a lighter yellow (`MAP_HEX.ok`, `#e0c11a`) and the legends show the layer's colours.

**Why:** a yellow bright enough to look yellow cannot hold white (`#e0c11a` is 1.8:1), so with white it always drifts to ochre. Marcos accepted that for the pills but not for the map: `hard-light` over dark forest multiplied the dark yellow into a brown, and the layer carries no text.

**Discarded:** a dark ink on the yellow only (tried; Marcos wants white everywhere); 14 px bold for `sm` (it is not WCAG large text: that is 18.66 px bold); a yellow below 3:1 (fails AA even for large text); changing the satellite's blend mode (it would change every colour).

**Effect:** the pill's «Aceptable» and the map's differ in tone. `BAND_HEX` must follow the fills, `MAP_HEX` is theirs plus the yellow.

---

## Edibility badges: 42 % tint and solid badges in the score tones (2026-12-02, `feat/design-system`)

**Decision (Marcos, with a four-strength comparison):** the tinted badges (dot) take 42 % of their band's colour, not 16 %; the solid ones (over photos) use the small-pill score fills as literals with white ink.

**Why:** at 16 % «Comestible», «Precaución» and «Tóxica» hardly differed on the dark card, and the old solid set (emerald, teal, amber, orange, red) had two near-identical oranges and no link to the scores.

**Discarded:** 30 % (still close between neighbours) and 55 % (heavy); a dark ink on the yellow solid badge (kept as an option if «Precaución» and «Comestible», both dark olives in white ink, are still too alike).

**Unverified:** the 42 % tint in light, with the dark ink.

---

## Rain chart in the map's colours; the timeline's window in cream (2026-12-02, `feat/design-system`)

**Decision (Marcos, tried live):** the accumulated rain's line and fill use the map's 21-day scale as opaque colours with the fill at 32 %; the timeline window's grips and frame are `cream` at 80 % with triangular glyphs.

**Why:** a fill that goes from transparent to blue blends with the card and looked washed out; the score chart already works as opaque colours under a low fill opacity. Olive and then gold grips added colour to a control that should read as one white-ish window.

**Discarded:** the scale's translucent stops for the fill; gold grips (they competed with the day marker); pure white (heavier than any text).

**Unverified:** both in light, and the rain tab with a very low and a very high peak in the window.

---

## Light theme: the three sheets tinted at 38 %, as in dark (2026-12-03, `feat/design-system`)

**Decision (Marcos, with a 20/30/38/46 % comparison):** in light the species' sheet and the zone's filters are the green, the point's sheet and the saved-corner card the earth, both at 38 % over the cream; the bar stays cream. Months of fruiting in earth; «Ver ficha» icon an edible-versus-toxic scene; save buttons as `btn-secondary` under the call to action.

**Why:** dark has three surfaces (stone, olive, ground) and light had one cream with a 20 % green that read too pale. 46 % was heavy for the muted text; 38 % keeps the dark ink and its 50 % tone legible.

**Discarded:** an earth call to action in place of the stone block (Marcos dropped it); the other icon sketches (lens, section with ruler, microscope, spore print: they did not match the set's flat plates); a white arrow on the light card (it vanished on the earth).

**Unverified:** the chip «Boleto» (olive) over the olive filters, the desktop filters panel now opaque, `.glass` blocks inside the corner card, and the olive «Observar zona» button over the earth sheet.


---

## Observatory colour literals: tokens only where the colour follows the design (2026-12-03, `feat/design-system`)

**Decision (Marcos):** a literal becomes a token when it is a UI or data colour; it stays literal, with a comment, when it is black at an alpha (shadows, scrims), a Leaflet vector or marker colour (Leaflet cannot read CSS variables), interpolated channels, or an illustration's palette (`BigCtaScenes.jsx`). A literal that matches no token gets a new token with its exact value, never a rounded one. `--surface-filters` and `--map-bar-surface` (pure aliases) are removed; `--color-search-bg` and `--map-surface` stay because in light they differ from `--surface-olive` and `--surface-stone`.

**Why:** the epic's goal for T3 was no pixel moved; rounding would have mixed refactor and palette decisions, which are T4's. The map is dark in both themes, so its ink and controls need fixed tokens (`--map-ink`…), not `--color-cream`.

**Discarded:** tokens for black shadows (one value, no theme, no role to retune); the five score colours of the big call to action's scenes as `var(--ui-score-*-fill)` (in light the scene would change colour).

**Unverified:** the Observatory (map, charts, filters, calendar, big call to action) in dark and light by eye.

---

## Palette decisions: gold, ground, light olives and the positive green (2026-12-03, `feat/design-system`)

**Decision (Marcos, recommendation applied):** gold `#d4b57c` in dark and cream for text on the ground; the ground stays `ground-500`; light's `--nav-active` and `--color-bar-hover` are `olive-500` and `--color-bar` keeps `#758847` for fills without white text; light positive green `#047857`; status colours listed on the page, not changed.

**Why:** each change reaches 4.5:1 where text sits on it (gold on stone 5.3, olive with white 5.0, positive on cream 5.1). Darkening the ground to fix its muted text would have equalled `ground-600`, the saved-corner button, and lost that contrast. No gold reaches 4.5:1 on the ground (best 3.3), so text there is cream.

**Discarded:** a lighter gold `#ddc795` (too close to `--color-muted`); `olive-400` for light (4.1:1, still under); deriving the status colours from the score fills (the dark green would drop from 5.4:1 to 3.3:1 on stone).

**Unverified:** by eye, in dark and light: the lighter gold on the switch, badge and strip, the olive buttons in light, and the positive green where it is used (15 places).

---

## T5 stays in this epic; fixed tokens for the rest of the app's literals (2026-12-03, `feat/design-system`)

**Decision (Marcos):** the rest of the app (outside `articles/` and `components/admin/`) is migrated in `feat/design-system`, same method as T3; the species' icons use fixed brown and gold tokens (`--earth-rgb`, `--gold-rgb`), so light does not change.

**Why:** two of the three weeks of the window were still free, and the method was proven on the Observatory. A fixed token keeps «no pixel moves» true; following the theme would have changed the icons in light.

**Discarded:** `--color-coffee-rgb` for the icons (it is another brown in light); tokens for black and white alphas (no role to retune).

**Unverified:** by eye, the screens that use the changed literals, in dark and light.

---

## `scoring_v2` level 1 only in the map's layers; the observed zone is not a scoring problem (2026-12-05, `feat/scoring-v2-level1`)

**Decision (Marcos, recommendation applied):** T4 goes alone, in its own branch from `main` and its own deploy, apart from T2 (debounce and single-flight), so the time each one saves can be told apart. Only the layer code changes (`layer_probability`, `ClimateDay.from_row`, `correct_day`, the curve tables of `_activation`); the model, its parameters and `MODEL_VERSION` do not, and the answer is byte-identical.

**Why:** the profile of the layer put 47 % of the time in `from_row` and 28 % in `replace` / `correct_day`, both repeated for every elevation band of every cell. The same measurement on the observed zone (six calculation functions, 300 days, 202 species) gave 50 ms in all, so level 1 there would save about 35 ms (the species list calls `compute_v2_series` 202 times where `compute_v2_multi` exists) against a wait of 2.5–3.7 s per endpoint in the baseline. That wait is before the calculation: the cell and its rows read again by each of the six requests, Open-Meteo's elevation call (timeout 5 s, once per ~500 m bucket) and, for `species` and `snapshot`, the ICGC land cover.

**Discarded:** also refactoring `_series` and the zone's endpoints now (no measurable gain); `compute_v2_multi` in `species_for_point` as a task of its own (35 ms); putting T4 in T2's branch (it would stop being «T2 alone», option A, and could not be reverted by itself).

**Unverified:** equal answers on production's real data (checked with synthetic cells, 60 and 423); the time on Render's 0.1 CPU; which stage of the zone's wait weighs most, which needs `Server-Timing` per stage (cell and rows, elevation, land cover, calculation) in a deploy.

## Speed epic, cut 1 and 2: what the map's layers do and do not cache (2026-12-06, `feat/speed-requests-caches`)

**Decision:** (1) the day bar waits 300 ms before asking, and the scoring layers (`probability`, `probability-excellent`) run one at a time, the same key once, a request whose client has gone dropped (`499`): on Render's 0.1 CPU two computations at once finished later than one after the other and the browser's cancelled requests were still worked out. (2) After the nightly cell refresh and at start-up the server works out the default day of the map's layers (`layer_warmup.py`) so the first visit of the day finds them. (3) `GET /health` says when the process started. (4) `Cache-Control` of cached GETs is `private`, not `public`: the answers need a login.

**Why:** measured on production (`scripts/perf/baseline/2026-12-05/`): five dates scrubbed back cost 31–43 s each, queued; the first map load of a day, 25–37 s (empty answer cache). Render does not sleep (UptimeRobot), so none of it was a cold start.

**Discarded:** a key without `today` and the data signature for final dates (the answer carries `max_date` and `clamped`, which depend on today: it needs those two fields split from the final part; left for the next branch, with stored answers); warming every date or species (it would hold 0.1 CPU for minutes after each refresh); a keep-alive ping (it already exists).

**Decided by Marcos (2026-12-06), for the next branches (stored answers, items 6 and 13):** a date's answer is final when its climate rows say so, not after a number of days: each row has `source` (`archive` or `forecast`, and the upsert never replaces an archive row with a forecast one). Store a layer answer only when no row of date ≤ D is `forecast`, keyed by the scoring version and a fingerprint of the rows up to D (count and latest `fetched_at`), so a day filled or corrected later makes a new key by itself. Store per species, not only the excellent edibles. `max_date` / `clamped` (which depend on today) are added when reading. **Open:** how much it weighs (a species layer is ~6 KB compressed on the wire, the excellent one ~27 KB; the number of species and the database size decide if every species and day can be kept or if it is lazy with a limit), memory first or database directly.

**Unverified:** that a first visit after the refresh finds the warmed answers (keys equal by construction); what the warm-up costs while a user arrives; that Render's proxy closes the upstream when the browser aborts (the `499`).


---

## Stored layer answers: table, lazy species, memory first (2026-12-06)

**Context:** the answers of the map layers live only in the process memory, and Render restarts the instance every night after the 00:40 UTC refresh (health check timed out at 00:45:15 and 00:53:14 UTC on 2026-12-06), so the first visit of the day and every old date pay the full computation (excellent ~18 s on 0.1 CPU).

**Decision (Marcos):** store the answers in a Postgres table with a gzip `bytea` column (not Supabase Storage). The excellent edibles are precomputed; the other species are stored lazily, with a size cap and eviction of the least recently used. Lookup order: memory, then the table, then compute. A date's answer is final when no climate row of date ≤ D is `forecast`; the key carries `MODEL_VERSION`, a digest of the species records, the cells (ids and elevations, not `refreshed_at`) and the fingerprint of the rows read. `max_date`, `clamped` and `basis` (they depend on today) are added at read.

**Measured first (read-only aggregates, 2026-12-06):** 202 species; database 101 MB of the 500 MB; ~424 cells. All species for all days would be ~220 MB, so lazy with a cap.

**Where:** [`archive/stored-answers-prd.md`](archive/stored-answers-prd.md) and [`archive/stored-answers-plan.md`](archive/stored-answers-plan.md) (archived 2026-12-08, built).

---

## Stored layer answers: final-date rule and key (2026-12-06, `feat/stored-answers`, S2)

**Decision:** a date's answer is final when it is a past day, the stored rows reach it, and **no row of the window the layer reads is a `forecast`** (Marcos's rule; the window is `history_start(today, on)` to `on`, 107 days, which for a past date does not move with `today`, so a forecast row older than what the score reads cannot block). The key hash is a sha256 of: `ANSWER_VERSION`, `MODEL_VERSION`, the layer's constants (`V2_WINDOW_DAYS`, `HISTORY_MARGIN_DAYS`, `BAND_STEP_M`, `BAND_SPREAD_M`), the species records in the order the answer lists them, the loaded cells (id, position, mean elevation, in any order) and the fingerprint of the rows. Not in the key: `today` and `refreshed_at`.

**The fingerprint is a digest of the values the model reads, not `count` + `max(fetched_at)` as the plan said.** One aggregate over the loaded cells' rows in the window: count, last day, `bool_or(source = 'forecast')` and the sum of `hashtextextended` of each row's cell, date and the seven columns of `ClimateDay.from_row`. **Why:** the upsert writes `fetched_at = now()` on every conflict, and the nightly refresh rewrites the last 10 days, so `max(fetched_at)` would give every date of the last 10 days (the ones asked most) a new key each night with the same values. With the digest a re-download of the same values keeps the key and a corrected or filled day changes it. **Cost, measured on a local Postgres 16 with 424 cells × 108 days (45,792 rows):** 28–46 ms, paid on every request, a stored hit included; no index added (the primary key is `(cell_id, date)`, so it scans the table, as `data_signature` already does). To measure on Supabase after the deploy.

**Closes PRD questions 3 and 4.** (3) What else the layer reads: the cells, the species, the rows, and the code. The forest and substrate weights are applied on the client, but `forest_classes`, `forest_class_weights` and `substrate_factors` are in the answer and come from the species record plus tables in code (`forest_classes.py`, `substrate_classes.py`, `altitude_fit.py`, `elevation_correction.py`). A change there is not seen by `MODEL_VERSION`: **raise `ANSWER_VERSION`** (`layer_answer_key.py`) whenever the layer's answer changes without a new `MODEL_VERSION`. (4) Which rows: those of loaded cells (`loaded_to` not null) with date in the window; the recent days that only feed `max_date` and `clamped` are out of the key (S3 adds those when reading).

**Two guards the rule did not say:** `on < today` (a day from today on is a forecast whatever is stored) and `last_date == on` (if the data stops before `on` the layer answers for an earlier day, `clamped`; that answer is not stored as the answer of `on`).

**What the code treats as observed (found while reading, unchanged):** `_usable` takes every row with date `< today`, whatever its `source`; this is the loose end «one rule for past days that were only forecast». A final date never depends on it, because the rule excludes forecast rows from the window.

---

## Stored layer answers: read path, what is stored and what is read (2026-12-06, `feat/stored-answers`, S3)

**Decision:** for a final date (S2) the two scoring endpoints answer from memory, then the table, then the computation; the computing request writes the table **after the response** (`BackgroundTasks`, on a session of its own: the request's is closed by then). Only the stored part is kept: the answer **without** `date`, `last_data_date`, `max_date`, `forecast_from`, `basis` and `clamped`, the six fields that depend on `today` and on rows after the date. They are put back, in the place the layers put them (just before `in_season`), when the answer is read, so the JSON is the same as before.

**How those fields are read without scoring:** `reference_dates` (the same `prepare_climate` and `_reference` the layers use) over the last 30 days only, once per day and state of the data (`("window", today, data_signature)` in `layer_cache`), whatever the date or species asked. After a restart the first hit reads ~30 days of rows, not the 107 of the window. Tested equal to what the layer reports.

**Rules:** a failure of the fingerprint, the table read or the write is logged and the layer is computed as before; an answer is stored only if it is for the date asked (`date` equals `on`); the excellent set and each species are separate rows; the date by default and any date from today on never go through here (S4 and S5). Off with `LAYER_ANSWERS_ENABLED=false`. A request that waited for another one's computation takes its result from memory.

**Cost of a hit:** the cells list, the fingerprint (28–46 ms locally), the species list and `data_signature`, plus the decode. To measure on Render with the harness (`map-old-date`, `map-scrub`).

**Not solved by S3:** the first map load of the day. The default date is not final (its last days are forecast or recent), so it still goes through the old path until the latest-slot (S4, S5).

---

## Stored layer answers: slots for every date that is not final, and the cap (2026-12-06, `feat/stored-answers`, S4)

**Decision (Marcos, 2026-12-06, going further than the PRD's item 5):** not only the default date: **every date that is not final** is kept in the table: the default one, the last week (its rows stay `forecast` until the archive confirms them, ~8 days) and today up to +7. A slot keeps the **whole** answer (it has no stored/read split) under a key that holds the day and the state of the data: `slot_key` = species, `today` and `SqlCellStore.data_signature`, plus the versions and constants of the final key. It is therefore served only while neither has changed: the nightly refresh retires it by itself, a restart or a deploy does not. **Replacing:** writing a slot deletes the slots of the same layer, species and date with another key, and those nobody has read for 2 days (`STALE_SLOT_AFTER`); a final answer is never dropped that way.

**No date asked = the last day with data.** It is resolved from the recent days (`last_data_date`, cached per day and state of the data) and addressed in the table as that date: the same answer as asking for it (tested, both layers). A default date whose rows the archive has already confirmed is **final** and is stored for good: a refresh that re-downloads the same values does not retire it.

**Lazy, not precomputed:** the first one to ask for a date pays the computation and the rest read it. Precomputing the 9 dates after the refresh would be ~18 s each of throttled CPU. Only the default date is precomputed (S5, the warm start).

**Cap:** `LAYER_ANSWERS_CAP_MB` (60 by default, the open question 1 of the PRD) on the species' layer, final answers and slots together; after each species write, if it is over, the least recently used go. The excellent set is outside it (~27 KB per date). **Cost of a miss in the slot path:** `data_signature` (4 small queries) and the table lookup; when the date is in the past, also the fingerprint.

**Not covered:** from 00:00 UTC to the end of the refresh the day has changed and the data has not, so every slot misses (the key holds `today`), as before the table; the warm start fills the default date when the refresh ends.


---

## «Integra y sube»: Claude pushes, opens and squash-merges the PR after one yes (2026-12-08)

**Decision (Marcos):** for `feat/*`, `fix/*`, `chore/*` and `docs/*` branches going into `main`, Claude asks once «¿Integro y subo?»; the yes covers the doc checklist, the two commits, the push, the PR with the `fungus-branch-close` title and body, the squash merge once the checks are green and mergeable, and deleting the merged local branch. Claude stops and reports instead of merging when a check fails, there are conflicts or a review asks for changes. Written in `CLAUDE.md` (Git), `system/workflows.spec.md` (Integration, PR preparation), `system/agents.spec.md` and the `fungus-branch-close` skill (Phase B2).

**Why:** Marcos cannot validate back-end code line by line, so reviewing the PR costs his time and adds no safety; the decision he keeps is whether a branch goes in, and one click is enough for it. The CI checks (unit tests, ruff, integration) and the `main` ruleset still gate the merge.

**Still only Marcos's:** tags, checking out or pushing to `epic/*` and `main` (other than a PR), force pushes, the epic → `main` PR with a merge commit, SQL that changes production. In this repository it replaces the global rule of a separate question before `git push`; no attribution to Claude in commits or PRs still holds.

**Discarded:** keeping push and merge with Marcos (the previous rule): every small speed fix (#229–#241) cost him a round of push, PR and merge for code he could not judge.

## numpy engine of the layers: same integers, behind a setting (2026-12-09, `feat/scoring-numpy-engine`, F4a)

**Decision:** the map's scoring layers can be scored by `scoring_v2_np` (numpy, every place of a layer at once) instead of `scoring_v2`, chosen by `SCORING_ENGINE` (`python` by default). The scores are not "close": they are the same integers, because every float is worked out in `scoring_v2`'s order (sums from the left, the elevation shift before the gaps are filled, no humidity clamp at a 0 shift) and the two exponentials go through `math.exp` element by element.

**Why:** the score stage is 23–26 s on Render's 0.1 CPU and it starves the health check and the queue. Same integers mean `MODEL_VERSION` and the stored answers' keys do not change, so the stored answers stay valid and the switch is reversible with a setting, no deploy of code.

**Discarded:** `numpy.exp` for the bells (faster, but its last bit may differ between a laptop and Render: a score at a .5 boundary could change and the byte-equal guarantee would hold only where tested); a new model version with numpy's own rounding (would invalidate every stored answer and the backfill); scoring in a separate process (~100 MB more on a 512 MiB instance, spike); the engine as the only code (kept `scoring_v2` as the reference: the point endpoints, the day series and the tests still use it).

## The numpy engine reads one row of arrays per cell (2026-12-09, `feat/scoring-arrays`, F4b)

**Decision:** with `SCORING_ENGINE=numpy` the layers' cells are read with `array_agg(column ORDER BY date)` grouped by cell (`climate_arrays_statement`), the numeric columns cast to float8, and the usable days are picked over the arrays (`layer_arrays.prepare_arrays`) with the rules of `prepare_climate`. The Python engine keeps its row read, unchanged.

**Why:** after F4a building ~66,000 `ClimateDay` (and the ORM rows under them) was most of what was left; ~420 rows of arrays cost a third of the CPU. The float8 cast gives the same floats as `float(Decimal)`, so the answers stay equal and the engine stays a reversible setting.

**Discarded:** a Core `select` of the rows into arrays in Python (still one tuple per day: half the gain); `prepare_climate` kept and its output converted (keeps the cost it was meant to remove); the arrays read for both engines (the Python engine is the reference and the fallback: it keeps the path it was measured with).

---

## A darker dark theme: the stone ramp evened out, the page a step below its cards (2026-12-09, `feat/dark-bg-ramp`)

**Decision (Marcos, option B of three):** `--stone-800` moves to the ramp's even step (`#2b2a26`, L 28.6) and `--stone-900` to half a step below it (`#201f1b`, L 24); the page's gradient goes to L 26.5 with its hues; cards, the map's navigation, the body and the header's glass sit on stone-800, the dialog on stone-900. Existing tokens only, no new one. Light is untouched (it keeps stone-700 for its BigCta).

**Why:** on a phone in poor light the secondary text (cream at 50 %, 3.7:1) was hard to read; page, cards and dialogs all sat at L 34–37. B gets cream at 50 % to 4.6:1 on the page, keeps today's flat look and the rule that the dialog is a little darker than its backdrop (~2.5 of L, as before), and evens out the ramp down to 800 (stone-800 only sat 3.5 below 700 because it kept the old modal's exact colour).

**Adjusted (Marcos, same day):** stone-900 was first a full step (`#171613`, L 20.1); the jump from 800 looked too big and the dialog too dark against the observed zone, so it went to half a step.

**Discarded:** A (only pointers and the gradient, ramp untouched: 4.2:1, not AA); C (the page near stone-900 with cards and dialogs lifted above it: 4.8:1, but it changes the theme's character to a near-black ground). The coloured sheets (olive, ground) were left out: the point's sheet (`ground-500`) is still the weakest surface for secondary text (cream at 60 % 2.8:1).

---

## The ground surface a step down in dark (2026-12-09, `feat/ground-surface-step`)

**Decision (Marcos):** in dark, `--surface-ground` (the point's sheet, the saved-corner card) moves from ground-500 to ground-600, and the button on the saved corner (`--surface-featured-action`) from ground-600 to ground-700, keeping the step between card and button. Light is untouched.

**Why:** with the page at L 26.5 since `feat/dark-bg-ramp`, the khaki at L 53 looked too light, the brightest panel on the map.

**Adjusted (Marcos, same day):** at the even step (`#645639`, L 45.9) the point's sheet and the olive species' sheet under it (olive-600, L 43.6) looked too alike, so ground-600 was lifted a little to `#695a3c` (L 47.5, same hue). Cream reads 6.0:1 on it; the muted text (4.2:1) and cream at 60 % (3.3:1) stay exceptions on this surface. The ramp is a little uneven there (500 → 600 is 5.5 of L, 600 → 700 is 10).

**Discarded for now:** two steps (ground-700, L 37.5: cream at 60 % 4.5:1) would bring it close to the stone panels and lose the khaki as «what is yours»; to look at if 600 still reads too light.

---

## Out of its fruiting months a species is still scored on the map, dimmed (2026-12-09, Marcos; option A; `feat/out-of-season-map`)

**Decision:** the species layer and the curve of the day bar stop leaving a species' out-of-season dates empty. They are scored as the observed zone already scores them (the model's season factor times `OUT_OF_MONTHS_SEASON`, 0.3) and shown dimmed: the curve greyed or dashed past the last fruiting month, the map at lower opacity, with the «does not fruit at this time» text kept. The excellent mean keeps only the species in season. The backfill stays on in-season dates: stored answers are a cache, and a date not stored is computed when asked (~3 s on Render since F4) and stored then; out-of-season answers become worth storing, under the table's 60 MB cap.

**Why:** the curve stopped at its highest (Amanita phalloides, end of October) and the map went grey from one day to the next, which read as the species vanishing, not as its season ending; the observed zone went on with a lower score, so the two views disagreed. With F4 scoring those dates is cheap.

**Discarded:** scoring them without dimming (a coloured map out of season reads as an invitation to go out); keeping the gap and only explaining it on the curve (still no value, and the map and the zone still disagree); a smoother season ramp at the month boundary (a model change: a new `MODEL_VERSION` invalidates every stored answer; left for later).

**Built (same day; Marcos chose curve 3 and map a of four each, shown side by side):** the map draws the out-of-season picture at half its opacity (`OUT_OF_SEASON_ALPHA` 0.5 on the basemap's alpha scale; the cells' fallback too); the curve keeps the score's colours, stripes the months the species does not fruit and draws them at a third through a mask (`outOfSeasonSpans`). The dashed line was not used for it: on the curve it already means forecast. The per-species day series is computed again (`SERIES_VERSION` 2); the excellent mean is unchanged.

## Copying a zone of interest as your own corner keeps only the coordinates and the name (2026-12-11, `epic/observatory-zones-of-interest`, T5)

- **Decision:** «Guardar rincón» opens the usual form prefilled with the zone's name; the copy keeps `source_point_id` and nothing else of the zone (no description, photos, species or labels; kind «sin tipo»). The zone's pin carries an olive tick once copied and the copy is not drawn over it; at a spot with both, the map opens the user's corner, with a red «Ver punto de interés» button; the zone's dialog offers «Ver mi rincón».
- **Why:** a corner is what the user finds and notes; the zone's text and photos are the administrator's and copying them would duplicate his work (and species would claim the user saw them). The PRD said «name, coordinates and species».
- **Discarded:** one-tap creation with no form (he wants to see what is saved); copying everything; opening the zone first from a tick pin (users come back for their own notes); a darker heart or a tick-less pin (the badge reads on satellite).

## The administrator does not copy his own zone; the key stays (2026-12-11, `epic/observatory-zones-of-interest`, T5)

- **Decision:** the unique key `(user_id, lat, lon)` is untouched. «Guardar rincón» is hidden for administrators; for the rest it stays. To have a private corner near a zone, the administrator clicks beside the pin.
- **Why:** the zone's owner is the administrator, so a copy at the same coordinates would clash with his own row. Discarded: migration 031 (a partial unique index over private rows) with extra 409 rules for unpublishing and for the kind, which made a simple case complicated for a rare need.

## A manual copy of the database lives 30 days at most (2026-12-17, Marcos; `docs/privacy-deletion-retention`)

**Decision:** `/privacidad` says that account deletion is immediate and that any manual copy of the database, taken before a technical change, is deleted within 30 days. So: a dump in `local-data/` is deleted within 30 days of being made.

**Why:** Google Play asks what is kept after an account deletion and for how long. Supabase is on the Free plan (no backups), but a manual dump of 2026-11-04 was still on disk; it was deleted on 2026-12-17.

**Discarded:** stating «we keep no backups», which would stop being true the next time a dump is taken before a migration.
