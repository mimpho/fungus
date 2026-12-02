# Plan — Colour palette and design system (`feat/design-system`)

> Technical plan of `memory/design-system-prd.md`. One-branch epic: commits per task, then a PR into `main` with a merge commit.
> Last updated: 2026-12-03

## Stack decisions
- Tokens stay in `src/styles/tokens.css` (the web's source of truth until `shared/colors.ts` and the generator are fixed, see `pending.md`). Ramps `--stone-*`, `--olive-*`, `--ground-*`, 50–900, with the anchors measured from the dark theme (stone `#42403a` at 700, olive `#6a7443` at 500, ground `#796a4b` at 500); semantic tokens point into them.
- Components use semantic classes (`.btn-secondary`, `.btn-card`, `.btn-card-outline`, `.field-veil`, `.surface-featured`, `.surface-nested`, `.cta-big`), never a ramp step.

## Tasks
| # | Task | State |
|---|---|---|
| — | Dark retune and the three surfaces of the map; softer scores; text cream; secondary buttons; `BigCta`; the other pages' buttons | Done 2026-12-02, before the ramps (see As built) |
| T1 | Ramps and semantic layer in `tokens.css`, same values | Done 2026-12-02 (see As built) |
| T2 | `/admin/design-system`, the Observatory's components first | Done 2026-12-02 (see As built, T2) |
| T3 | Observatory: hardcoded colours and duplicate tokens | Done 2026-12-03 (see As built, T3) |
| T4 | Palette decisions on the page (edibility greens, the old golds, the ground's contrast) | Pending |
| T5 | The rest of the app, or a follow-up epic | Decided at the close of T4 |
| T6 | Docs and close | Pending |

## As built (2026-12-02)
- **Surfaces:** `--surface-stone` (`--map-surface`, `--map-bar-surface`), `--surface-olive` (`--surface-filters`, the species' sheet via `TINT`), `--surface-ground` (`--surface-featured`, the point's sheet and card). Inside a ground sheet the saved corner is `.surface-nested` (the secondary veil).
- **Buttons:** `--btn-secondary` (18 %) and `-hover`; `--btn-round` (8 %) for `RoundArrow`; `--btn-card`, `-hover`, `-ink`, `-outline`, `-outline-hover` for the coloured cards (light: the olive button with white text). `.field-veil` for the species' search field.
- **Modals:** `MODAL.surface` (`src/lib/constants.js`) = `--modal-surface` (opaque stone), `--modal-shadow`, blur 16 px; `--modal-overlay` is the page's gradient at 90 %.
- **Scores (dark):** `--ui-score-*-fill`, `-fill-sm` (12 px pills), `-bar` and `-text`; white ink; `BAND_HEX` in `src/lib/layerColors.js` is the same literals (Leaflet needs hex): change both together. `MAP_HEX` = `BAND_HEX` with a lighter yellow, for the layer and the legends.
- **`BigCta`** (`src/components/observatory/BigCta.jsx`, scenes in `BigCtaScenes.jsx`, CSS in `map.css`): four scenes in a 12 s loop; the weather scene writes the day names by language.
- **Risks:** the softer heat layer on the satellite; the ground's contrast; the vivid edibility greens; `prefers-reduced-motion` is handled in CSS only.

## As built — T1 (2026-12-02)
- Ramps `--stone-*`, `--olive-*`, `--ground-*` (50–900) in the hand-authored part of `:root`; same OKLCH hue per family, lightness and chroma varied. Steps that equal a colour already in use are marked «today» in the comments: stone-800 (modal), olive-400 (hover), olive-600 (filters, search field), ground-600 (saved-corner button).
- **Check:** every custom property resolved by the browser, before and after, in dark and light: 220 tokens, zero differences (30 new ones are the steps). Screenshots of the Zonas tab before and after look the same; the other Observatory states and light were not captured.
- **Left as literals (decided 2026-12-02, option A):** light's olives `#758847` and `#667739` (more chroma than olive-500) and light's `--map-surface` `#f8f6f0`; `--color-bar-rgb` (channels for Tailwind opacity). Status hues (score fills, edibility, star) are not ramps yet: T4.
- Some lines changed sit inside `[generated:css-vars]`; the generator is stale and does not write the file today.

## As built — T2 (2026-12-02)
- **Page:** `src/pages/AdminDesignSystem.jsx`, lazy route `admin/design-system` in `App.jsx` inside `AdminGuard` (the same guard as `admin/generator`). Helpers in `src/lib/designSystem.js` (read the CSS declarations, trace a token to its ramp step, resolve colours, WCAG ratio). Text in Spanish only.
- **Sections:** (1) the three ramps with hex and anchor; (2) semantic tokens by role (surfaces, buttons, scores, text) with dark and light values and the ramp step each points to (`literal` when none); (3) the Observatory's real components on stone, olive and ground (BigCta with its scenes, `.btn-secondary`, `.btn-card`, `.btn-card-outline`, `RoundArrow`, `.field-veil`, `ObsSelect`, `TabRail`, `NavPanel` with switch, checkboxes and `LayerLegend`, `ScorePill`, the species' sheet, the point's sheet, `.surface-featured`/`.surface-nested`); (4) the rest of the app (page buttons, `Tabs`, filter pills and chips, edibility tags, glass card, modal); (5) contrast table.
- **Both themes at once:** the page sets the app to dark while open and puts the user's choice back on leaving (checked: stored `light` is back after navigating away); the light column is a `data-theme="light"` container.
- **Derived tokens in a light container:** a token written as `var()`/`color-mix()` in `:root` and not redeclared in the light block keeps its dark value inside that container (custom properties resolve where declared). Six such tokens: `--ui-tabs-bg`, `--surface-stone`, `--meteo-bar-high`, `--meteo-bar-ok`, `--meteo-bar-mid`, `--meteo-bar-low`. Checked: `--meteo-bar-high` is `#059669` on a real light page and `#448165` in a plain light container; the page finds these from the stylesheet and redeclares them on its light containers (then `#059669`). It is only a problem of showing light inside dark: the app itself is right.
- **No server:** the point's sheet gets a `sample` prop (the only change outside the page: `PointPanel.jsx`, an answer in hand skips `fetchPointForest`); both sheets have their clicks stopped. The only requests are the app's own start-up ones and the public species catalogue.
- **Contrast, as measured (≥ 4.5:1, 3:1 for ≥ 24 px):** dark under the target: cream at 50 % on stone 3.66, gold on stone 4.24 and on ground 2.16, white on the hover of `bg-bar` 4.08, white on `.btn-card` on ground 3.87, and the edibility texts «excelente» 4.43, «neutral» 3.62, «tóxico» 3.85, «mortal» 3.61. Light under the target: cream at 50 % 2.96, white on `bg-bar` 3.91, and the edibility texts «excelente», «comestible», «precaución» and «tóxico» (3.5–3.74). Cream on ground is 4.75 (the known pair). These are decisions for T4; T2 changes none.
- **Not done (listed on the page):** the observed zone (header, day bar, chart bands) and the filters' sheet. **Not tested:** a non-admin account (the route reuses `AdminGuard` unchanged).

## As built — T3 (2026-12-03)
- **Decisions (Marcos, 2026-12-03):** classification «B» (only what follows the theme becomes a token), the three duplicates as proposed, and a new token with the exact value for any literal that matches none (no rounding, so no pixel moves).
- **New fixed tokens** (`:root` only, not redeclared in light): `--color-white`, `--map-ink-rgb`/`--map-ink` (the map is dark in both themes, so it cannot use `--color-cream`), `--map-gold-rgb`, `--map-earth-rgb`, `--map-control-bg`, `--cta-arrow-bg`, `--ink-dark`; and the chart colours `--chart-rain`, `-air`, `-soil`, `-soil-dark`, `-range-red`, `-acc-blue`, `-good`, `-warn`, `-wind`, `-wind-line`. `WeatherChart`, `Timeline`, `DayArea` and `EventsList` read them through `var()` (SVG attributes accept it); `map.css`, `BarHalf` and `SeasonStrip` use the fixed ones.
- **Merged:** `--surface-filters` removed (it was `--surface-olive`; `ZoneFilters` uses that); `--map-bar-surface` removed (`.map-bar-surface` reads `--map-surface`); `--color-search-bg` stays (light is `#e8e2d4`, not the olive) and its dark value now points to `--surface-olive`. `--map-surface` stays: in light it is the cream, and `--surface-stone` is still stone. `--nav-active`, `--switch-*` and `--count-badge-*` already pointed to ramp steps or had a documented literal: untouched.
- **Commented exceptions that remain:** black shadows and scrims (`rgba(0,0,0,…)`, same in both themes); the Leaflet vector and marker literals in `ObservatoryMap.jsx` (`#f4ebe1`, `#4a7c59`, `#2f5d3f`, `#1e2419`); `TEMP_COLORS` in `WeatherChart.jsx` (interpolated channels); `BAND_HEX`/`MAP_HEX` in `layerColors.js`; every colour of `BigCtaScenes.jsx` (a variable would follow the theme and the light score fills are other colours, so the scene would change in light).
- **Design-system page:** two token groups added («Fijos en los dos temas», «Gráficas de la zona observada»); the two removed tokens leave the list. Channel tokens (`--map-gold-rgb`, `--map-earth-rgb`, `--map-ink-rgb`) are not listed: they are not colours on their own.
- **Check:** every custom property resolved in the browser before and after, dark and light: 256 before, 272 after, zero differences, 18 new, 2 removed (the merged ones). `npm run build` clean; no console errors on the start page or on `/admin/design-system`. **Not captured:** a before/after of the Observatory components' computed colours (the token values are identical by construction, but no baseline of the components was taken); the Observatory itself (map, charts, filters, calendar) was not opened by Claude.
- **For T4:** the chart colours are literals copied as tokens, not a palette; the five scene scores in `BigCtaScenes.jsx` stay dark in light; `--count-badge-text` (`#22281d`) and `--ink-dark` (`#2b2a1f`) are two close dark inks.
