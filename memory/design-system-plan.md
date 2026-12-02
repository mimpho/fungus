# Plan — Colour palette and design system (`feat/design-system`)

> Technical plan of `memory/design-system-prd.md`. One-branch epic: commits per task, then a PR into `main` with a merge commit.
> Last updated: 2026-12-02

## Stack decisions
- Tokens stay in `src/styles/tokens.css` (the web's source of truth until `shared/colors.ts` and the generator are fixed, see `pending.md`). Ramps `--stone-*`, `--olive-*`, `--ground-*`, 50–900, with the anchors measured from the dark theme (stone `#42403a` at 700, olive `#6a7443` at 500, ground `#796a4b` at 500); semantic tokens point into them.
- Components use semantic classes (`.btn-secondary`, `.btn-card`, `.btn-card-outline`, `.field-veil`, `.surface-featured`, `.surface-nested`, `.cta-big`), never a ramp step.

## Tasks
| # | Task | State |
|---|---|---|
| — | Dark retune and the three surfaces of the map; softer scores; text cream; secondary buttons; `BigCta`; the other pages' buttons | Done 2026-12-02, before the ramps (see As built) |
| T1 | Ramps and semantic layer in `tokens.css`, same values | Done 2026-12-02 (see As built) |
| T2 | `/admin/design-system`, the Observatory's components first | Pending |
| T3 | Observatory: hardcoded colours and duplicate tokens | Pending |
| T4 | Palette decisions on the page (edibility greens, the old golds, the ground's contrast) | Pending |
| T5 | The rest of the app, or a follow-up epic | Decided at the close of T4 |
| T6 | Docs and close | Pending |

## As built (2026-12-02)
- **Surfaces:** `--surface-stone` (`--map-surface`, `--map-bar-surface`), `--surface-olive` (`--surface-filters`, the species' sheet via `TINT`), `--surface-ground` (`--surface-featured`, the point's sheet and card). Inside a ground sheet the saved corner is `.surface-nested` (the secondary veil).
- **Buttons:** `--btn-secondary` (18 %) and `-hover`; `--btn-round` (8 %) for `RoundArrow`; `--btn-card`, `-hover`, `-ink`, `-outline`, `-outline-hover` for the coloured cards (light: the olive button with white text). `.field-veil` for the species' search field.
- **Modals:** `MODAL.surface` (`src/lib/constants.js`) = `--modal-surface` (opaque stone), `--modal-shadow`, blur 16 px; `--modal-overlay` is the page's gradient at 90 %.
- **Scores (dark):** `--ui-score-*-fill`, `-bar` and `-text`; `BAND_HEX` in `src/lib/layerColors.js` is the same literals (Leaflet needs hex): change both together.
- **`BigCta`** (`src/components/observatory/BigCta.jsx`, scenes in `BigCtaScenes.jsx`, CSS in `map.css`): four scenes in a 12 s loop; the weather scene writes the day names by language.
- **Risks:** the softer heat layer on the satellite; the ground's contrast; the vivid edibility greens; `prefers-reduced-motion` is handled in CSS only.

## As built — T1 (2026-12-02)
- Ramps `--stone-*`, `--olive-*`, `--ground-*` (50–900) in the hand-authored part of `:root`; same OKLCH hue per family, lightness and chroma varied. Steps that equal a colour already in use are marked «today» in the comments: stone-800 (modal), olive-400 (hover), olive-600 (filters, search field), ground-600 (saved-corner button).
- **Check:** every custom property resolved by the browser, before and after, in dark and light: 220 tokens, zero differences (30 new ones are the steps). Screenshots of the Zonas tab before and after look the same; the other Observatory states and light were not captured.
- **Left as literals (decided 2026-12-02, option A):** light's olives `#758847` and `#667739` (more chroma than olive-500) and light's `--map-surface` `#f8f6f0`; `--color-bar-rgb` (channels for Tailwind opacity). Status hues (score fills, edibility, star) are not ramps yet: T4.
- Some lines changed sit inside `[generated:css-vars]`; the generator is stale and does not write the file today.
