# PRD — Colour palette and design system (`feat/design-system`, name to confirm)

> Product Requirements Document. Written before the first feature branch.
> Once all Open questions are resolved and DoD is written, development can start.
> Last updated: 2026-12-01 (Claude with Marcos, from the dark-mode colour change of the same day)

---

## Problem / Why

On 2026-12-01 Marcos retuned the dark theme in devtools (page gradient, header glass, modal, the olive of the active tab, the filter chip and the «Desa el racó» button, and the greenish block behind «Desa el racó»). Applying it showed that the colour system does not hold a change like that:

- **Names that no longer mean what they hold.** `bg-coffee/40` ended up an opaque green-grey; `--color-bar` was a gold and is now an olive; `--color-search-bg`, `--map-surface` and the «Desa el racó» block were the same colour under three names (`#4c5240`, `#51553d`, `#51543d`). Today's change already fixed these by hand: `--color-bar`, `--nav-active`, `--color-search-bg`, the new `--surface-featured` and `--color-bar-hover`.
- **Colours with no home.** Outside `tokens.css` there are **324** hex or `rgb()` values in `src` (157 outside `admin/` and `articles/`). Nine buttons carried the same hardcoded hover (`#a0834d`) that stopped matching its base colour as soon as the base changed.
- **Three layers, no palette.** `tokens.css` has 242 variables (142 in the dark block): raw colours, glass layers, `--ui-*` roles and page-specific tokens (`--map-*`, `--meteo-*`) side by side. Nothing says «this is the primary colour and these are its steps», so every retune means finding each place by hand.
- **No place to see it.** There is no screen with the components together in both themes, so a colour change is judged on one screen at a time (the screenshots of this session) and the other screens are found broken later.
- **The generator is stale.** `scripts/generate-css-vars.ts` does not write `tokens.css`; `tokens.css` is edited by hand and `shared/colors.ts` only feeds the mobile app, which did not get today's dark change (`pending.md`, «Colour tokens: the generator is stale»).

The goal: **one palette of colour ramps, semantic tokens that point into it, and a page that shows every token and component in both themes**, so the next colour decision is taken on that page and applied in one place.

---

## Scope

### In — must ship

| Feature | Notes |
|---|---|
| Palette as ramps | In `tokens.css`: a ramp of 10 steps (50–900) by lightness for each of three families, decided by Marcos on 2026-12-02 and measured from the dark theme: **piedra** (`--stone-*`: dark brownish neutral for page, modal and cards; anchor `#42403a` at 700), **olivo** (`--olive-*`: yellowish green for active states, buttons and the filter sheet; anchor `#6a7443` at 500) and **tierra** (`--ground-*`: yellowish brown, the khaki of the «Guardar rincón» block and accents; anchor `#796a4b` at 500, hue 85; option A «caqui» chosen over «humus» and «suelo» on 2026-12-02). Plus the status hues (**green, amber, orange, red**; teal and blue-grey as the edibility badges need). Named by family and step, not by what a colour looks like today. The steps are a first proposal (same hue per family, lightness and chroma varied) and are tuned on the design-system page. Anchors are today's colours, so nothing changes visually in task 1. |
| Semantic tokens over the palette | The existing `--ui-*`, `--map-*`, `--glass-*`, `--surface-*` and `--nav-active` tokens point to ramp steps. A token is kept only if it names a role (`--surface-featured`, `--action-primary`, `--action-primary-hover`, `--bg-page`, `--bg-modal`); duplicates and unused ones go. Target: no two tokens with the same value and different roles unless the role differs on purpose (written in a comment). |
| Design-system page | A route `/admin/design-system`, behind `AdminGuard` like `/admin/generator`: the ramps with their steps and hex, the semantic tokens grouped by role, and the real components (buttons, tabs, filter chips, pills of score, edibility badges, cards, featured card, glass header, modal, switch, map controls, chart bands), with the theme toggle. Built from the same classes the app uses, not copies. |
| Hardcoded colours | Observatory first (T3), then the rest of `src` (T5; outside `admin/` and `articles/`): replace every hex or `rgb()` that is a UI colour with a token. Allowed to stay as literals, each with a comment saying why: the map's raster colour scales (`rainLayer.js`, `temperatureLayer.js`, `windArrows.js`, `forestLayer.js`: painted on a canvas, paired with `--meteo-*`), and one-off illustrations. |
| Contrast check | The page lists, for each text-on-surface pair the app uses, its ratio in both themes; the 4.5:1 target of `observatory-navigation` is kept (white on `--nav-active`, cream on the surfaces, gold on the map surface). |
| Documentation | `system/project.spec.md` (palette and token rules) and `system/glossary.spec.md` updated; `memory/decisions.md` records the model; the stale-generator item in `pending.md` closed or re-scoped by this epic. |

### Out — explicitly excluded

| Feature | Reason / deferred to |
|---|---|
| `admin/ImageGenerator.jsx` (95 literals) and `articles/Micorrizas.jsx` (67) | Admin tool and content article, not the app. Follow-up task after the main migration if Marcos wants them. |
| Mobile app (`mobile/`, `shared/colors.ts`) | It keeps its own colours. Making `shared/colors.ts` the generator source of both is the epic of the shared package (`pending.md`); this epic only leaves the ramps in a shape that can be generated. |
| Fixing `scripts/generate-css-vars.ts` | Same epic. Until then `tokens.css` is the web's source of truth, as it is today. |
| New colours or a new look | Task 1 is visually neutral; changes of colour are decided on the new page afterwards (Q1), not mixed with the refactor. |
| Light-theme redesign | Light keeps its values, mapped onto its own ramp steps. Retuning it is a separate decision. |
| Public design-system page | The route is admin-only. |

---

## User flows

**Flow 1 — Marcos changes the primary colour.**
1. He opens `/admin/design-system` and switches the theme.
2. He sees the olivo ramp and, below, the buttons, tabs, chips and cards that use it.
3. He edits one ramp step in `tokens.css`; the page and the app change together, with no leftover old colour.

**Flow 2 — Marcos reviews a screen's colours.**
1. He opens a component group on the page (for example score pills or edibility badges).
2. He sees each in dark and light, with its contrast ratio.
3. He spots a pair under 4.5:1 and decides it there.

**Flow 3 — Claude adds a new component.**
1. It looks for a semantic token for the role (`--action-primary`, `--surface-featured`…) in the page or `tokens.css`.
2. It uses the token, never a hex or a ramp step directly. If none fits, it adds the role to the page first.

---

## Open questions

| # | Question | Owner | Answer |
|---|---|---|---|
| 1 | Do the ramp values start as today's colours (visually neutral refactor), with any palette change decided afterwards on the page? Recommended: yes | Marcos | ✅ 2026-12-02 (as recommended) |
| 2 | Families: three, named **piedra** (`stone`), **olivo** (`olive`) and **tierra** (`ground`), plus the status hues | Marcos | ✅ 2026-12-02 |
| 3 | Is the page admin-only (`/admin/design-system`) or a dev-only route that is not in the production build? Recommended: admin-only, it is small | Marcos | ✅ 2026-12-02: admin-only `/admin/design-system`, Observatory components first |
| 4 | Does the epic live on one branch (`feat/design-system`, commits per task, merge commit into `main`) as `epic/observatory-zone-time` did? Recommended: yes | Marcos | ✅ 2026-12-02 (as recommended) |
| 5 | Light theme: map it onto ramp steps now, or leave its values as they are and only name them? | Marcos | ✅ 2026-12-02 (as recommended) |
| 6 | Where do the metric cards, glass layers and the score fills go: ramp steps or their own tokens? (Decided task by task at the page; listed so it is not forgotten) | Claude | ✅ 2026-12-02 (as proposed) |
| 7 | T5 (rest of the app): in this epic or a follow-up epic with its own PRD? Decided when T4 closes, by the days left in the window | Marcos | ✅ 2026-12-02 (as proposed) |

---

## Tasks (outline, refined in `memory/design-system-plan.md`)

| # | Task | Notes |
|---|---|---|
**Order (Marcos, 2026-12-02): start with the Observatory (map and observed zone).** It is the most complex part of the app: 72 components, 134 uses of the colour classes and tokens that compete (`bg-bar`, `--nav-active`, `--map-surface`, `glass-*`, `bg-modal`, `bg-cream/*`, `surface-featured`), 25 literals in `components/observatory` and 13 in `styles/map.css`. If the palette holds there, the other screens are lighter. The design-system page shows the Observatory's components first.

| # | Task | Notes |
|---|---|---|
| T1 | Ramps and semantic layer in `tokens.css` | Values identical to today's; screenshots before and after of the Observatory (map with the three tabs, point panel, observed zone, filter sheet) in both themes. |
| T2 | Design-system page, Observatory section first | Route, guard, ramps, tokens by role, the Observatory's components (tabs and rail, map controls, point panel, zone modal blocks, filter sheet, day bar, chart bands, score pills), contrast table. |
| T3 | Observatory: replace hardcoded colours and merge duplicate tokens | `components/observatory`, `styles/map.css`, the map's own tokens (`--map-*`, `--nav-active`, `--switch-*`, `--count-badge-*`). The raster scales in `src/lib` stay as commented literals. The page gets each new token. |
| T4 | Palette decisions on the page | Only if Q1 leads to changes; Marcos decides with option tables (4–5 together, applying only his pick). |
| T5 | Rest of the app: home, species, zones list, auth, profile, header | The same method, screen by screen. Can be closed as a follow-up epic if T1–T4 already fill the two-to-three-week window (workflows: an epic reaches `main` at least that often). |
| T6 | Docs and close | Specs, decisions, CHANGELOG, retrospective. |

No task needs a back-end endpoint, new data or a migration: a front-end epic.

---

## Definition of Done

- [x] `tokens.css` has the palette ramps and every semantic token points to a ramp step or a documented literal; no duplicated values with different names
- [x] Zero hex or `rgb()` UI colours outside `tokens.css` in the Observatory (T3) and in the rest of `src` (T5; outside `admin/` and `articles/`), except the commented exceptions
- [x] `/admin/design-system` shows every ramp, every semantic token and the components listed above, in dark and light
- [x] Contrast table on the page: every text-on-surface pair ≥ 4.5:1 in both themes, or listed as a known exception (the exceptions are in `memory/pending.md`)
- [x] Task 1 changes no pixel: before/after screenshots compared
- [ ] `npm run build` passes; no regression in the Observatory, the zone modal, species and auth screens in both themes (Marcos checks in the browser)
- [x] `system/project.spec.md`, `system/glossary.spec.md`, `memory/decisions.md` and `CHANGELOG.md` updated; the stale-generator item in `pending.md` re-scoped
- [ ] Retrospective completed and workflow improvements applied
- [ ] `feat/design-system` merged into `main` with a merge commit (one-branch epic), tagged `vX.Y.0` once the merge is in `origin/main`

---

## Deployment readiness

- **Licence and attribution:** no external source or dataset.
- **Environment variables, buckets, services:** none.
- **Migrations:** none.
- **Quotas:** none.
- **Production checks after the deploy:** the Observatory, a zone modal and the auth screens in both themes; `/admin/design-system` answers 403/redirect for a non-admin user.
- **Mobile:** unchanged; its colours drift from the web until the shared-package epic.
