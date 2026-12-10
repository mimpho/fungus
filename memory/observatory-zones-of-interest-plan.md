# Plan — Zones of interest (`epic/observatory-zones-of-interest`)

> Technical plan of `memory/observatory-zones-of-interest-prd.md`. Written 2026-12-10 after Marcos accepted the PRD's proposals and added the «point of interest» kind. Not started: no migration, no code.
> Two cuts, one small PR into the epic branch per task (as `observatory-meteo`), the epic into `main` with a merge commit. **Next free migration: 030.**

## What was decided (2026-12-10, Marcos)

- **Proposals of the PRD accepted** (Q2, Q4, Q5, Q7, Q8, Q10): deleting an account removes only the private rows and a public zone keeps no owner; a normal user can copy a zone as their own corner in one gesture (the copy remembers its origin, so the pin is not drawn twice); one text field, no translations; clustering reuses `leaflet.markercluster`; administration is the list with edit and delete, no new view. Q3 (filter presentation): dim and sort, as proposed. Q6 and Q9 stay as written (photos for any signed-in user in cut 2; Marcos gives the places).
- **A new kind, «Punto de interés» (`point_of_interest`)**, in the list of corner kinds (sin tipo, sitio de setas, prospección, aparcamiento). **Only the administrator sees it** in the kind selector; a normal user never has it. Its pin is a **red heart** (option D of the proposals, `#c24a63`, cream outline and heart).
- **The Private / Public switch stays** (Marcos): a point of interest can be saved as private (a draft only the administrator sees) and published when it is ready. «Saved» and «visible to everyone» are two things.
- **Rules that tie both:** a row is public only if its kind is `point_of_interest`; changing the kind to another one makes it private (the server does it, the form warns first). A private point of interest is drawn for the administrator as a draft (the heart dimmed). Public rows need no owner.

## Stack decisions

- One table, `saved_points`. Migration 030: the kind's check constraint admits `point_of_interest`; `is_public boolean NOT NULL DEFAULT false`; `source_point_id integer NULL` (self reference, `ON DELETE SET NULL`: the zone a private copy comes from); `user_id` becomes nullable; checks `NOT is_public OR kind = 'point_of_interest'` and `is_public OR user_id IS NOT NULL`; a partial index on `(lat, lon) WHERE is_public` for the area query. Reversible: the downgrade makes public rows private rows of the first administrator and drops the new columns. It reaches production with the deploy (start-up `alembic upgrade head`).
- Account deletion today cascades through `user_id`. The deletion service first deletes the user's private rows, then the user; public rows stay with a null owner (the foreign key goes to `ON DELETE SET NULL`). **Test it with a real cascade.**
- Permissions in the back end, not the interface: only `users.role = 'admin'` creates, edits or deletes a row with the kind `point_of_interest` or `is_public`; a normal user asking for it gets 403, and a public row of someone else is 404 for edits. The user's own list and every query for «Mis rincones» filter by `user_id` and **never** return public rows of other people; the area endpoint returns only `is_public`. These have a test of their own (two accounts).
- Endpoint: `GET /saved-points/interest?bbox=…` (the same authentication as the rest of the Observatory), answers name, kind, notes, species ids, labels, `has_header` and coordinates; photos are cut 2. Public rows do not count in the per-user limits.
- Front end: `point_of_interest` joins `KINDS` and `KIND_META` (`src/lib/cornerKinds.js`, with its heart glyph in `GLYPH` and a label in ES/CA/EN); `CornerKindSelect` hides it unless the signed-in user is an administrator. The switch and its notice live in `SavedPointParts.jsx` and show only for an administrator with that kind chosen. The pins are a Leaflet layer in the panes the map reserved for them (370 / 380, `ObservatoryMap.jsx`), fed by `fetchPointsOfInterest(bbox)` in `observatoryService.js`. The row «Zonas de interés» of `ZonasPanel.jsx` stops being inert.
- Texts in `src/data/i18n.js`, ES / CA / EN. Colours as literals only where Leaflet draws them (as the other pins).

## Tasks, cut 1

| # | Task | State |
|---|---|---|
| T1 | Migration 030, model, schemas, store (`is_public`, `source_point_id`, nullable owner), the kind admitted, tests of the constraints and of the downgrade | Pending |
| T2 | Permissions and privacy: only the administrator creates or edits public rows; public rows out of every personal query; the kind rule (leaving the kind makes it private); account deletion keeps public rows; public rows out of the per-user caps; tests with two accounts | Pending |
| T3 | `GET /saved-points/interest?bbox`, `fetchPointsOfInterest`, tests | Pending |
| T4 | Front: the kind `point_of_interest` (heart pin, label, selector only for the administrator), the Private / Public switch with its notice, the button «Guardar zona de interés», the confirmation when unpublishing, the draft look of a private one | Pending |
| T5 | Map: the «Zonas de interés» row active, the pins layer, the point card with *Observar* and *Añadir como rincón* (the copy keeps `source_point_id`; the public pin shows as saved and the copy is not drawn on top) | Pending |
| T6 | The list with its count in the badge (reuse `SavedPointsList`); edit and delete for the administrator | Pending |
| T7 | Initial data: 10–15 zones created by Marcos from the interface, all inside the loaded cells. The first one is the model corner (Artiga de Lin: template, callouts, stickers; `memory/corner-model-pirineo-draft.md` has its text, with the figures still to verify). No file of coordinates in the repo | Pending (Marcos) |
| T8 | Docs and close (CHANGELOG, decisions, specs, retro) | Pending |

Order: T1 → T2 → T3; T4 after T2; T5 after T3 and T4; T6 after T5; T7 once T6 works; T8 last.

## Cut 2 (after cut 1 is in `main`)

- Photos and the header of a public zone, seen by any signed-in user (a signed URL), and not counted in the limits (Q6).
- The administrator's species tags, shown as «seen here» (informative, they do not filter).
- The dynamic species filter: with a species active the pins are dimmed and sorted by that species' score at the point (`pixelScore`; check first that it needs no new endpoint). Dim and sort, with a threshold to hide only if wanted.
- Clustering of the pins at low zoom (`leaflet.markercluster`).

## Left out, on purpose

- A base list of labels and an administrator's catalogue of labels (Marcos, 2026-12-10: not now). Labels stay per user; a public zone shows the labels its owner wrote.
- Field data (months, ground, aspect, access, last visit) as columns: still text in the description.
- A public row of another kind (a public car park): the point of interest is the only public kind.

## Checks after the deploy

A normal user does not see other users' private corners nor a private point of interest, and cannot create, edit or delete a public one (two accounts); an administrator's private point of interest is invisible to everyone else until published; the pins on phone and desktop; the heart readable on the three base maps; ES / CA / EN, light and dark.
