# PRD — Corner content: a markdown description with photos in it, a header and 15 photos (`feat/corner-field-data`)

> Product Requirements Document. Written before the first commit.
> Once all Open questions are resolved and DoD is written, development can start.
> Last updated: 2026-12-03
>
> **One-branch epic** (`feat/corner-field-data`, from `main` at `2c1725a` / v7.10.0): commits per task, then a PR into `main` with *Create a merge commit*, as `feat/design-system` (see `system/workflows.spec.md`). The version is assigned at the merge (next free MINOR). **Two small migrations** (026: `is_header` on the photos; 027: `description` on the photos, added 2026-12-04; 028: the labels table; decided 2026-12-03; the field data stay out, see Out).
> **Why now:** it comes before `epic/observatory-zones-of-interest` (PRD: [`observatory-zones-of-interest-prd.md`](observatory-zones-of-interest-prd.md)). A zone of interest is a public corner and uses **the same form**, so what the form can say has to be good before the administrator writes 10–15 public zones with it.
> **Marked in the text:** «Decided» = said by Marcos on 2026-12-03. «Proposal» = proposed by Claude, to be confirmed.

---

## Problem / Why

The form to create or edit a corner («rincón») holds a name, a kind, tagged species, photos and **one plain-text box** of notes (up to 2,000 characters, shown as text with line breaks). That is enough for a private note to oneself. It is not enough for what a corner is about to become: a public place that other people read like an article. There is no structure (headings, lists, a link), the photos sit apart from the text in a strip, there is no front image, and five photos per corner is little to show a place.

---

## Scope

### In — must ship

| Feature | Notes |
|---|---|
| **Markdown description with a simple editor** | **Decided.** The editor writes standard markdown. Typing the syntax by hand and using the buttons give the same text. The stored text is the markdown itself. Proposal: a textarea with a button bar (bold, italic, bulleted and numbered list, link, heading) and a preview; no WYSIWYG library. |
| **Safe rendering of the markdown** | The description is read by other users once a corner is public, so it is rendered **without raw HTML**, with a closed list of elements, and links open safely. A test with hostile text. |
| **Photos placed inside the description** | **Decided.** An «Insertar foto» button in the editor opens a picker with the corner's uploaded photos and inserts `![](foto:<id>)` at the cursor; the renderer swaps it for the photo (a click opens the viewer with the whole gallery). Typing the token by hand works too. Photos not placed stay in the usual strip. No column: the position lives in the text. |
| **Alignment of a placed photo** | **Decided.** The token takes a suffix, `#izq`, `#der` or `#ancho` (none = full width). Selecting a photo (the cursor on its line, or a tap on it in the preview) offers left / right / full width / remove. |
| **A header photo, optional** | **Decided (2026-12-03, option B2).** One photo of a corner can be marked as its header (`is_header` on the photo, at most one per corner). «Usar como cabecera» (in the gallery, or in the photo's menu in the preview) marks it and unmarks the previous one; «Quitar cabecera» unmarks it. With a header the corner opens with that photo wide at the top and **the corner's title laid over its bottom edge**, as the mushroom's sheet and the old zone sheet do (`.hero-on-image` plus a darkening gradient so it reads on any photo). With none marked, or no photos, the corner looks as today. Photos are **not reordered**: the header does not move in the strip. |
| **Own labels on a corner (idea of Marcos, 2026-12-03, design to confirm)** | The user creates labels of their own and puts several on a corner («cerca de casa», «para el fin de semana», «pinar»…), to filter their places by their own criteria; later from the Zonas tab on the map. **Proposal:** free text, lower-cased and trimmed, up to 10 per corner and 30 characters each; the user's vocabulary is what they already used (an autocomplete over their own labels, no separate table to manage); stored in a small table `saved_point_labels(saved_point_id, label)` in its own migration 028 (026 is `is_header`, 027 is the photos' description; one `alembic upgrade head` applies all). Called «etiquetas» in the interface and `labels` in the code, because «tags» already means the species tagged on a corner and on a photo. In this epic: create and assign in the form, show on the card, filter the «Mis rincones» list by label. The filter in the map's Zonas tab is a follow-up (Q13–Q15). |
| **15 photos per corner** | **Decided** (was 5). The limit lives in two places that must agree: `corner_photos_max_per_corner` (back end) and `PHOTOS_MAX` (front end). |
| The existing notes keep working | `notes` stays the column and the API name; the form calls it «Descripción». Plain text already is valid markdown, so nothing is migrated (but see Q5 about line breaks). |
| ES / CA / EN | All new texts and the editor's buttons. |

### Out — explicitly excluded

| Feature | Reason / deferred to |
|---|---|
| **The field data** (months of fruiting seen, ground, aspect, access, last visit) | **Decided 2026-12-03: left for later.** They need a migration with five columns; until then they can be written in the description. They are what the zones of interest will want to filter by, so they are the first candidate for a follow-up. |
| A header that is the first photo, reordering photos | **Decided 2026-12-03:** dropped in favour of the mark on the photo (B2): no renumbering under the unique `(corner, position)`, nothing to change in how new photos or deletions take their place. |
| Public / private switch, the admin's flow, the endpoint by area, pins | `epic/observatory-zones-of-interest` (this epic only improves what the form can hold). |
| Name and description in several languages | Q7 of the zones PRD; here one text field. |
| A real WYSIWYG editor (Tiptap or similar) | Weight and dependence for something the button bar covers. Revisit only if the bar disappoints. |
| Images from a URL inside the markdown | Only the token `foto:<id>` of the corner's own photos is an image; any other image or URL is dropped, so a text cannot make the page call an arbitrary address. |
| Raw HTML, task lists, footnotes | Not needed. Tables were added in T4 at Marcos's request (GFM via `remark-gfm`). |
| Captions, a drag-and-drop reorder of the whole strip | «Usar como cabecera» and the position in the text cover the layout; revisit if not enough. |
| Using the photos' order to score or filter | The photos inform; the score stays the model's. |

---

## User flows

**Flow 1 — Writing the description.**
1. In «Guardar rincón» or «Editar», the user sees the *Descripción* with a bar of buttons above the box.
2. They select a word and press the bold button: `**word**` appears. Or they type `**word**` themselves.
3. A «Vista previa» tab shows the result as the card will show it.
4. They save; the card and the corner's dialog show the formatted text.

**Flow 2 — Placing photos in the text.**
1. Editing a corner that has photos, the user writes a paragraph and presses «Insertar foto».
2. A picker shows the thumbnails; they choose one and `![](foto:123)` appears at the cursor.
3. With the cursor on that line (or tapping the photo in the preview) they choose left, right or full width, and the text is rewritten (`#izq`, `#der`, `#ancho`). Left and right float with the text around them; on a phone they are full width.
4. The preview and the card show the photo there. Tapping it in the card opens the viewer.
5. If a photo is later deleted, its line shows nothing.

**Flow 3 — The header.**
1. The user uploads the first photo of a corner: it is marked as the header by itself (Q12). The corner opens with it wide at the top and the pin, the kind and the name over its bottom edge.
2. In the gallery (or the photo's menu in the preview) they choose «Usar como cabecera» on another photo: the mark moves and the header changes at once. «Quitar cabecera» leaves the corner without one.
3. Deleting the header leaves the corner without a header until another is chosen.

**Flow 4 — A corner with many photos.**
1. The user adds photos up to 15 (the counter reads `n / 15`).
2. The strip and the viewer cope with 15 without breaking the layout, on a phone too.

---

## Open questions

| # | Question | Owner | Answer |
|---|---|---|---|
| 1 | **Editor.** | Marcos | ✅ Textarea + button bar, 2026-12-03. |
| 2 | **Field data and the header.** | Marcos | ✅ Field data left out; the header is a mark on the photo (`is_header`, B2), no reordering, 2026-12-03. |
| 3 | **Length of the description.** 2,000 characters (today) or more now that it is formatted? | Marcos | ✅ 10,000 (T4, 2026-12-03; 4,000 was proposed, Marcos raised it). |
| 4 | **Line breaks.** In markdown one newline does not break a line, and today's notes show each newline. | Claude | ⬜ Proposal: render a single newline as a break, so no old note changes look. |
| 5 | **Links.** Allowed? | Marcos | ⬜ Proposal: yes, `http(s)` only, opened in a new tab with `noopener nofollow`; no images, no raw HTML. |
| 6 | **Daily limits with 15 photos.** Uploads per user per day are 30 (`corner_photo_uploads_per_user_per_day`). | Marcos | ⬜ Proposal: leave it; check the storage used in Supabase first. |
| 7 | **Renderer.** `react-markdown` (builds React elements, never injects HTML) or `marked` + `DOMPurify`. | Claude | ⬜ Proposal: `react-markdown`, CommonMark only. |
| 8 | **Photos inside the text while creating.** Photos are uploaded against a saved corner, so the button only works when editing. | Marcos | ⬜ Proposal: accept it in this epic; uploading before saving is its own task («to decide» in `pending.md`). |
| 9 | **A deleted photo's line.** Ignore it silently, or have the editor warn / clean it. | Claude | ⬜ Proposal: the renderer ignores it; the editor marks the dangling token in the preview. |
| 10 | **Default width** of a photo with no suffix, and the size of left / right. | Marcos | ⬜ Proposal: full width; left and right about 40 % of the column, full width under `sm`. |
| 11 | **The header photo in the strip.** Show it in the strip too or skip it. | Marcos | ⬜ Proposal: keep it in the strip (the strip is the gallery and the viewer counts from it). |
| 12 | **Default header.** Should the first photo uploaded to a corner with none be marked automatically? And the corners that exist today. | Marcos | ⬜ Proposal: yes for the first upload; existing corners start with none (the migration marks nothing) and the owner chooses. |
| 13 | **Labels: in this epic?** And the filter in the Zonas tab of the map. | Marcos | ⬜ Proposal: create, assign, show and filter the «Mis rincones» list here; the Zonas tab filter in its own step (it touches the map layer). |
| 14 | **Several labels filter with AND or OR?** | Marcos | ⬜ Proposal: OR inside the labels («pinar» or «casa»), combined with the species filter by AND. |
| 15 | **Can the user rename or delete a label everywhere?** Public zones: whose labels. | Marcos | ⬜ Proposal: renaming and deleting later; for a zone of interest the administrator's labels are public, decided in that epic. |

---

## Deployment readiness

- **Migration 026:** `saved_point_photos.is_header boolean NOT NULL DEFAULT false` and a partial unique index on `(saved_point_id) WHERE is_header` (at most one per corner). Nothing is rewritten; every existing photo is `false`. Reversible (drop the index and the column). Per the project rule, Marcos applies it (auto-migration runs only in production at start-up): a read-only check first, one statement at a time, the final `SELECT` after.
- **Back end:** the photo's update (`PATCH /{id}/photos/{photo_id}`, which already tags species) accepts `is_header`; marking one unmarks the other of the same corner in one transaction, and a photo of another corner is refused. The list returns `is_header`. The first upload of a corner takes the mark by itself (Q12).
- **Environment:** `CORNER_PHOTOS_MAX_PER_CORNER=15` in Render if the variable is set there (the default in code changes to 15).
- **Storage:** every photo is two WebP objects in the private bucket; with 15 per corner the per-corner ceiling triples. Marcos checks the bucket's size in Supabase before the deploy.
- **New dependency:** a markdown renderer (Q7), front end only.
- **Rollback:** downgrade 026 and revert the merge. Photos beyond 5 would stay in storage and the old front end would show only five.

---

## Definition of Done

- [ ] The description is written and read as markdown; the same text comes out of the buttons and of typing the syntax.
- [ ] A test that the renderer drops raw HTML, `javascript:` links and any image that is not `foto:<id>`, and that an id of another corner or a deleted photo shows nothing.
- [ ] A photo can be inserted from the editor, shown in the preview and in the card, and opens the viewer.
- [ ] A photo can be set left, right or full width, from the text and from the preview, and a phone shows it full width.
- [ ] A corner whose photo is marked as header shows it wide with the title over its bottom edge, legible on a light and a dark photo; «Usar como cabecera» moves the mark and «Quitar cabecera» clears it; deleting the header leaves none; without a header the corner looks as before.
- [ ] Migration 026 reversible and applied; back end tests: at most one header per corner (also under a race), a photo of another corner refused, the first upload marked, and the limit of 15.
- [ ] Up to 15 photos, back end and front end agree; the layout holds with 15 (360 px and desktop).
- [ ] ES / CA / EN, dark and light; editor usable on a phone with the keyboard open.
- [ ] Old corners look the same as before (plain notes, their line breaks).
- [ ] Open questions answered or consciously deferred, and written in `memory/decisions.md`.
- [ ] `npm run build` and the back end tests pass; what Claude could not see is listed.
- [ ] Retrospective done; the PR into `main` with *Create a merge commit*, tagged.
