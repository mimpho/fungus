# Plan — Zones of interest (`epic/observatory-zones-of-interest`)

> Technical plan of `memory/observatory-zones-of-interest-prd.md`. Written 2026-12-10 after Marcos accepted the PRD's proposals and added the «point of interest» kind. T1 built (see «As built — T1»).
> Two cuts, the epic into `main` with a merge commit. **Mode: express (decided 2026-12-10)**: T1 went by PR #259; from T2 each task is one commit on this branch (see `system/workflows.spec.md`, «Express epic»). **Next free migration: 031.**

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
| T1 | Migration 030, model, schemas, store (`is_public`, `source_point_id`, nullable owner), the kind admitted, tests of the constraints and of the downgrade | Done (`feat/zones-of-interest-migration`; see «As built — T1») |
| T2 | Permissions and privacy: only the administrator creates or edits public rows; public rows out of every personal query; the kind rule (leaving the kind makes it private); account deletion keeps public rows; public rows out of the per-user caps; tests with two accounts | Done (express, on the epic branch; see «As built — T2») |
| T3 | `GET /saved-points/interest?bbox`, `fetchPointsOfInterest`, tests | Done (express; see «As built — T3») |
| T4 | Front: the kind `point_of_interest` (heart pin, label, selector only for the administrator), the Private / Public switch with its notice, the button «Guardar zona de interés», the confirmation when unpublishing, the draft look of a private one | Built, to be tried by Marcos (see «As built — T4») |
| T5 | Map: the «Zonas de interés» row active, the pins layer, the point card with *Observar* and *Guardar rincón* (the copy keeps `source_point_id`; the public pin shows as saved and the copy is not drawn on top) | Done (express; see «As built — T5») |
| T6 | The list with its count in the badge (reuse `SavedPointsList`); edit and delete for the administrator | Done (express; see «As built — T6») |
| T7 | Initial data: 10–15 zones created by Marcos from the interface, all inside the loaded cells. The first one is the model corner (Artiga de Lin: template, callouts, stickers; `memory/corner-model-pirineo-draft.md` has its text, with the figures still to verify). No file of coordinates in the repo | Pending (Marcos) |
| T8 | Docs and close (CHANGELOG, decisions, specs, retro) | Done 2026-12-11 (release docs; retro with Marcos pending) |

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

## As built — T1 (migration 030 and the model)

- **Migration** `backend/migrations/versions/030_zones_of_interest.py`, as in «Stack decisions»: the kind's check admits `point_of_interest`; `is_public` (default false, so every existing row stays private); `source_point_id` (`fk_saved_points_source_point_id`, `SET NULL`); `user_id` nullable with its foreign key on `SET NULL`; checks `ck_saved_points_public_kind` and `ck_saved_points_owner`; partial index `ix_saved_points_public_lat_lon`. `saved_points` already had row level security; no new policy.
- **Downgrade:** public rows become the private rows of the first administrator (`users.role = 'admin'`, lowest id) with kind `unspecified`; private `point_of_interest` drafts keep their owner and go to `unspecified`; then index, checks and columns go and the old foreign key (`CASCADE`) and kind check come back. **It refuses, with a message and nothing changed,** when a public row exists and there is no administrator, or when the first administrator already has a corner at the same coordinates (one user cannot hold two at one place). With no public row it needs no administrator: refusing there would block going down on any database without one.
- **Code:** `KINDS` has the fifth kind and `PUBLIC_KIND`; the model, `SavedPointRecord`, the store's fields and `SavedPointOut` carry `is_public` and `source_point_id`. The create and update schemas do **not** accept `is_public` or `source_point_id` yet (T2).
- **Tests:** unit (`test_saved_points.py`: model, checks, index, migration shape) and, new, `backend/tests/integration/test_zones_of_interest_migration.py` (16 tests against a real Postgres: the rejected and valid combinations, the private default, existing rows staying private, `SET NULL` on owner and source, the downgrade and its two refusals, going up again). Each test clones a scratch database from a template at 029 and drops it; the module skips on a non-local `DATABASE_URL`. CI's integration job now runs it.
- **For T2:** the unique `(user_id, lat, lon)` does not stop two ownerless public rows at the same coordinates (nulls differ), so duplicates among zones are checked in code; and account deletion must delete the user's private rows first (today it would hit `ck_saved_points_owner`).

## As built — T2 (permissions and privacy)

- **Writing:** `SavedPointCreate` and `SavedPointUpdate` accept `is_public`. In `routers/saved_points.py`: the kind `point_of_interest` and `is_public` need `users.role = 'admin'` (403 otherwise, a normal user's `is_public: false` is a no-op); `is_public` with another kind is a 422; changing a public row's kind to another unpublishes it by itself. `source_point_id` is still not accepted (T5, with the copy).
- **Reading and the store:** `SavedPointStore.get`, `update` and `delete` take `public=False`; with `True` (the router passes it for an administrator) they also reach public rows, of anyone. Everything else (`list_for_user`, `count_for_user`, `find_at`, `label_vocabulary`) excludes public rows, the author's included. New: `find_public_at(lat, lon, except_point)` and `delete_private_for_user(user_id)`.
- **Duplicates:** a public zone is checked against the user's own corners and the other zones (409 with its own message); publishing a draft is checked too, without counting itself.
- **Limits:** a public zone counts in neither the per-user cap nor the daily limit and records no usage event; a private point of interest does, like any corner.
- **Account deletion** (`DELETE /me/account`): photo objects of private corners go first (`keys_for_user` skips public rows), then `delete_private_for_user`, then the user; the foreign key leaves the zones with no owner. An ownerless zone is still editable and deletable by any administrator, but cannot be made private (the database refuses it).
- **Tests:** unit (two administrators, two normal users, in `test_saved_points.py`) and `tests/integration/test_zones_of_interest_privacy.py` (real Postgres, API over the real store: account deletion with the real constraints, duplicates with a null owner, privacy between accounts).
- **For T3:** the bbox endpoint reads `is_public` rows only, with `find`-style queries of its own; it must not reuse the personal methods.

## As built — T3 (the area endpoint)

- **Endpoint:** `GET /observatory/saved-points/interest?bbox=west,south,east,north` (Leaflet's `toBBoxString()` order), declared before `/{point_id}` so it is not read as an id. Answers `SavedPointOut[]` of the rows with `is_public`, inside the box with its edges, oldest first; `SavedPointStore.list_public_in(south, west, north, east)` is its own query (it uses the partial index) and does not reuse the personal methods. No cap on the box: there are 10–15 zones.
- **Not in it:** photos (cut 2), private drafts of the administrator (they come from the personal list), any owner field.
- **Front:** `fetchPointsOfInterest({ west, south, east, north }, { signal })` in `src/services/observatoryService.js`; nothing calls it until T5. T4 still has to add `is_public` to `createSavedPoint` and `updateSavedPoint` (`updateSavedPoint` takes it already; `createSavedPoint` filters its fields).

## As built — T6 (the list)

- `SavedPointsList` (the corners' dialog) is reused with the zones as its list: new props `emptyText`, `regionLabel` and `variant="zones"` (**image-first card**, option A of three chosen by Marcos 2026-12-11: header photo with title over it, practical line under it; fallback to the forest picture; `ZoneCard` in `SavedPoints.jsx`, photos read with `useCornerPhotos`); `Observatory.jsx` builds `{ status, points, error, reload }` from `zones`. The row's badge shows `zones.length`. Choosing a card closes the dialog and does what a search result does (`handleSearchSelect`: picks the spot and flies there), so the point card of T5 is the way to view, edit, unpublish or delete (administrator) or save it as a corner.
- **Not in T6:** the species filter and clustering (cut 2). **Not seen by Marcos yet.**

## As built — T5 (the map)

- **Decisions (Marcos 2026-12-11):** the copy keeps **coordinates and name only** (the zone's description, photos, species and labels are the administrator's; the kind is «sin tipo»); the form is shown prefilled (not a one-tap save), so he sees what is saved. A zone the user already copied carries an **olive tick** on its pin; the copy is not drawn over it. At a spot with both, the map opens the user's corner, with a red **«Ver punto de interés»** button (card and dialog foot); the zone's dialog has «Ver mi rincón».
- **The administrator does not copy his own zone (Marcos 2026-12-11):** «Guardar rincón» is hidden for administrators (their zone is their own row, and the key `(user_id, lat, lon)` stays). A private corner of his at the same place is made by clicking beside the pin. Normal users keep the button (their copy has another owner).
- **Photos (Marcos 2026-12-11, option A):** reading the photos of a public zone is open to every signed-in user (a draft is not); the writes stay the administrator's. A normal user's card showed no image before this.
- **Back end:** `SavedPointCreate.source_point_id` (≥ 1) validated in the router with the new store method `get_public` (422 otherwise, and 422 with `is_public`); `NewPoint.source_point_id`. A copy counts in the user's limits like any corner.
- **Front end:** `useSavedPoints` loads `GET .../interest` once (the whole of Catalonia) and keeps `zones` in step; `ObservatoryMap` draws them in pane 380; `PointPanel` finds the zone (`findZone`) and opens a second `CornerModals` (`zone` prop; read only without `setMode`); photos of a zone are read by everyone (see above).
- **Not tried by Marcos yet:** everything of T5, including the unpublish path of T4.

## As built — T4 (the form)

- **Switch (option A of four, Marcos 2026-12-10):** a **segmented control** (`SegmentedControl.jsx`, a radio group) Privada · Pública, **not in the form but at the top right of the dialog beside the ×**. `SavePointForm` portals it into `ObsModalActionsSlot`, a slot `ObsModal` now offers before the actions (desktop and phone sheet); with no slot it falls back to the form. Shown only to an administrator (`user.role === 'admin'`) with the kind «Punto de interés» chosen. A line under the name says what it means; «Pública» is drawn in the zones' red.
- **Copy (Marcos 2026-12-11):** the submit says its action: «Publicar punto de interés» / «Despublicar punto de interés» (chosen among five: guardar como rincón, retirar de zonas de interés, hacer privado, guardar como privado) / «Guardar cambios»; the dialogs mirror it; «Eliminar punto de interés» only for a public one. **Not tried by Marcos yet** (the unpublish path cannot be reached until T5 reopens a zone).
- **Rules in the form:** the kind selector is **locked while the form is public** (Marcos 2026-12-11: changing the kind would hide the zone without saying so; the way is Privada first, then the kind), so the switch stays visible; choosing another kind sets `is_public` false (as the server does); a public zone that would stop being public (the switch to Privada, or another kind) asks «¿Hacer privada esta zona?» (`UnpublishConfirm`, after the name check) and warns when the kind changes; the button reads «Publicar punto de interés» while publishing, and «Eliminar punto de interés» replaces «Eliminar rincón» for that kind, and «Guardar cambios» when a zone is only edited.
- **Kinds:** `KINDS` has the fifth; `kindsFor(isAdmin)` hides it from the selector for everyone else. `PUBLIC_KIND`, the heart glyph and `#c24a63` in `cornerKinds.js`. `formFromSaved`, `buildCreate`, `buildChanges`, the draft comparison and `createSavedPoint` carry `is_public`.
- **Not in T4:** the draft look of a private point of interest (the dimmed heart) is a map matter (T5). The zones are not drawn or listed, and a zone leaves the personal list on reload, so an administrator cannot reopen one until T5/T6; photos of a public zone are cut 2.
- **Photos:** the photo endpoints now accept `public=` for an administrator (`corner_photos.py`), so a zone keeps and manages its pictures; reading them as a normal user is cut 2. **Checked:** `npm run build` and `vitest` (229). **Not seen in a browser:** the login and an administrator account are Marcos's.
