# Plan — Corner content (`feat/corner-field-data`)

> Technical plan of `memory/corner-field-data-prd.md`. One-branch epic: commits per task (code, then docs), then a PR into `main` with a merge commit. **Two migrations: 026 `is_header` on the photos, 027 the labels table.**
> Last updated: 2026-12-03

## Stack decisions (proposals, to confirm with the PRD's open questions)
- `notes` stays the column, the API field and the form key; only its label changes to «Descripción». No data migration.
- Markdown rendering with `react-markdown` (CommonMark only, no plugins except one to turn a single newline into a break), `skipHtml`, an allowed-elements list (`p`, `strong`, `em`, `ul`, `ol`, `li`, `h3`, `h4`, `a`, `br`, `img` only for `foto:<id>`) and a link component that keeps `http(s)` only. One component, `src/components/observatory/Markdown.jsx`, used by the card and the dialog.
- The editor is `src/components/observatory/MarkdownEditor.jsx`: a textarea, a button bar that wraps the selection or the current line, a «Vista previa» toggle that reuses `Markdown`. Pure helpers in `src/lib/markdownEdit.js` (wrap, prefix lines, link) so they are tested without a browser.
- Photos in the text: the markdown image syntax with the pseudo-scheme `foto:<id>`. `Markdown` takes a `photos` prop (the corner's list from `useCornerPhotos`, with its signed URLs) and renders an `img` component that resolves the id there; an `src` that is not `foto:<id>` or an id not in the list renders nothing. The picker is `PhotoPicker.jsx`; the button inserts at the cursor through `markdownEdit.js`. Clicking the image calls the viewer's `setViewing(i)`. The suffix (`#izq`, `#der`, `#ancho`) is read from the `src` and becomes a class (`float-left`, `float-right`, block) that is full width under `sm`; `markdownEdit.js` has `setImageAlign(text, cursor, align)` and `findImageAt(text, cursor)` (pure, tested). The editor bar shows the alignment buttons when the cursor is on a token; the preview shows a small menu on a tapped photo (left / right / full width / header / remove).
- **Header = a mark on a photo (B2), no reordering.** Migration 026 adds `saved_point_photos.is_header boolean NOT NULL DEFAULT false` and a partial unique index `(saved_point_id) WHERE is_header`, so a corner has at most one. The photo's update (`PATCH /{id}/photos/{photo_id}`, today the species tags) takes `is_header`: `true` unmarks the corner's other photo and marks this one in one transaction; `false` clears it. `PhotoRecord`, `PhotoOut` and the store carry the field. The first photo of a corner with none is marked by `add_photo` itself (Q12). Deleting the header just leaves none. `position` and the way photos take their place are not touched.
- `CornerHeader` at the top of the card and the dialog: the photo marked `is_header`, with the pin, kind and name (today's title block of `CornerDetails`) over its bottom edge, reusing `.hero-on-image` and the species sheet's pattern (`absolute bottom-4 left-6 right-6`) plus a gradient scrim so the text reads on any photo; with no header, `CornerDetails` keeps its current title. The place's own name (`toponym`) goes under the title in both cases. The header photo still opens the viewer.

## Tasks
| # | Task | State |
|---|---|---|
| T1 | 15 photos: `corner_photos_max_per_corner`, `PHOTOS_MAX`, tests; the layout with 15 | Done 2026-12-03 (see As built) |
| T2 | Header mark: migration 026, model, store, `is_header` in the photo's update and list, first upload marked, tests; hook action in `useCornerPhotos` and «Usar como cabecera» / «Quitar cabecera» in the gallery | Done 2026-12-03 (see As built) |
| T3 | `Markdown` renderer and its safety tests; the card and dialog use it | Pending |
| T4 | `MarkdownEditor` (buttons, preview) in the form | Pending |
| T5 | «Insertar foto»: picker, token, photos in `Markdown` (card, dialog, preview) and tests | Pending |
| T6 | Image alignment (`#izq` / `#der` / `#ancho`): menu in the bar and the preview, CSS, tests | Pending |
| T7 | `CornerHeader`: the marked photo as header with the title over it, card and dialog | Pending |
| T8 | Labels («etiquetas»): migration 027 (`saved_point_labels`), model, store, API (create, update, list, the user's vocabulary), tests; the form field with autocomplete, the card, the filter of «Mis rincones» | Pending |
| T9 | Docs and close (CHANGELOG, decisions, specs, retro, version) | Pending |

Order: T1 first (small, independent). T2 after T1. T3 before T4 (the editor's preview reuses the renderer). T5 after T4 and T1, T6 after T5. T7 after T2 (it reads what T2 marks). Marcos applies migration 026 before testing T2 and T7 against a real database.

## Where each thing lives
- Back end: `backend/app/services/corner_photo_store.py` (`add_photo`, `delete_photo`), `app/services/corner_photos.py` (`PhotoRecord`, `PhotoStore`), `app/routers/corner_photos.py`, `app/schemas` (`PhotoOut`), `app/models/saved_point.py` (`SavedPointPhoto`), `migrations/versions/026_*.py`, `app/config.py:115`, tests of the corner photos under `backend/tests/unit/`.
- Photos: `src/lib/cornerKinds.js:15`, `CornerPhotos.jsx`, `photoErrors.js`, `PhotoViewer.jsx`, `src/hooks/useCornerPhotos.js`, `src/services/observatoryService.js`.
- Form and views: `SavedPointParts.jsx` (`SavePointForm`), `CornerView.jsx` (notes at line 63), `CornerSummary.jsx` (`notesAreSpeciesNames`: check it still makes sense with markdown), `CornerCard.jsx`, `CornerModals.jsx`.
- Header look: `src/components/modals/SpeciesModal.jsx` (~line 239–256) and `src/styles/semantic.css` (`.hero-on-image`).
- Texts: `src/data/i18n.js` (ES / CA / EN).

## Risks
- **Markdown from other people.** The only new attack surface once corners are public: no raw HTML, no image or `javascript:` links; tests are part of T3.
- **Old notes.** A single newline must still break the line, or old notes change look (Q4).
- **Photo tokens.** An id that is not the corner's (typed by hand) must show nothing; the list comes only from the corner's own photos. The signed URLs expire after an hour: the existing refresh on image error applies to the inline photos too. Marking a header never changes an id, so the tokens keep working.
- **One header per corner.** Unmark and mark in one transaction; the partial unique index is the guard, and a test makes two requests race.
- **Title over a photo.** A bright photo can hide white text: the scrim must be measured on a light photo; `.hero-on-image` was made for dark sheets. A long name wraps to three lines on a phone (already seen in the species bar): the title block is capped and the scrim grows with it.
- **Existing corners have no header** until the owner chooses (Q12); nothing is marked by the migration.
- **15 photos on a phone.** The strip and the viewer were sized for 5; to check at 360 px.
- **Storage.** Triples the per-corner ceiling; check the bucket before the deploy.

## As built — T1 (2026-12-03)
- `corner_photos_max_per_corner` default 5 → 15 (`config.py`), `PHOTOS_MAX` 5 → 15 (`cornerKinds.js`). The back end already took the limit as a parameter, so no logic changed; docstrings that said «five» were updated.
- Test `test_a_corner_holds_fifteen_photos_by_default_and_the_sixteenth_is_409` (positions 0–14, the 16th is 409 with «15»); the default is asserted in the settings test. The rest of the photo tests keep their fixture at 5 on purpose (fast, the limit is a parameter).
- **Checked:** `pytest tests/unit` (1,446 passed), `ruff` on the files touched, `npm run build`. **Not seen:** the strips (card, form, dialog) and the viewer with 15 photos at 360 px and on desktop; the strips are `overflow-x-auto` rows, so a long row scrolls sideways.
- **For Marcos:** if `CORNER_PHOTOS_MAX_PER_CORNER` is set in Render it wins over the default; look for it and remove it or set it to 15.

## As built — T2 (2026-12-03)
- **Migration `026_photo_header.py`:** `saved_point_photos.is_header boolean NOT NULL DEFAULT false` and the partial unique index `uq_saved_point_photos_header` on `(saved_point_id) WHERE is_header`. Reversible; the SQL, from `alembic upgrade 025:026 --sql`, is one `ALTER TABLE … ADD COLUMN` and one `CREATE UNIQUE INDEX`. The table keeps its row level security from 020.
- **Back end:** `PhotoRecord.is_header`; `PhotoStore.set_header` (unmarks the corner's other header and marks this one in one transaction; if two requests race and the index refuses one, it tries once more); `add_photo` marks the photo when the corner has none (a corner that lost all its photos marks the next first one; one that only lost its header stays without). `PATCH /{id}/photos/{photo_id}` now takes `species_ids`, `is_header` or both (`PhotoUpdate`, at least one; the old body `{species_ids}` still works); `PhotoOut` carries `is_header`. A photo of another corner or user is a 404.
- **Front end:** `setCornerPhotoHeader` in `observatoryService.js`; `setHeader` in `useCornerPhotos` (keeps the list in step: the previous header loses its mark); in `PhotoViewer` an icon button «Usar como cabecera» / «Quitar de cabecera» (`aria-pressed`) and a «Cabecera» label next to the counter on the marked photo; texts in ES / CA / EN.
- **Tests:** 14 new in `test_corner_photos.py` (first photo marked, mark moves with no reordering, cleared, deleting the header leaves none and a new photo does not take it, a corner emptied marks the next first, species and header in one call, headers of two corners independent, other corner / other user 404, bad bodies 422, the migration's revisions and the model's index). `test_migration_025_…_is_the_head` was relaxed: it said no 026 existed. `pytest tests/unit` 1,460 passed; `ruff` clean on what was touched (three warnings exist in `test_forest_raster.py` and `test_scoring.py`, not touched); `npm run build` clean.
- **Real database (2026-12-03):** migration 026 applied to the local disposable Postgres (`fungus-ingest-test`, port 55432; it was at 025, now 026; its 10 photos stayed unmarked) and the real `SqlPhotoStore` run against it with a throwaway corner (deleted after): first photo marked, the mark moves with the order untouched, cleared, the unique index refuses two headers, five rounds of three concurrent `set_header` calls leave exactly one header with no error, a new photo after deleting the header is not marked, an emptied corner marks the next first. The check script was not added to the repo.
- **In the browser (2026-12-03, Marcos, local API and front end, bucket `corner-photos-dev`):** he marked a photo as the header from the viewer; `PATCH …/photos/12` answered 200 and the database holds one header (the corner's last photo, position 4) with the positions unchanged. A single `GET` of the photo list answered 502 once (signing the URLs in Supabase Storage failed) and the retry was 200; not from this change. Claude did not see the screen, only the requests and the database. The start-up cell refresh of the local API spent Open-Meteo calls on the way (about one pass; servers stopped after).
- **Not seen by Claude:** how the button and the «Cabecera» label look.
- **Not done here (T7):** the header at the top of the card and the dialog; the strip does not mark the header yet.
