# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

---

## [Unreleased]

### Android app 8.0.2: same sticky fullscreen, next version code (2026-12-19, `chore/android-8-0-2`)

- **Changed:** `android/twa-manifest.json` goes to `appVersion` 8.0.2, `appVersionCode` 3, still `fullscreen-sticky`. Play already holds code 2 (an 8.0.1 built in `standalone` and tried on internal testing, discarded: the bottom bar follows the phone's day/night mode, not the theme chosen inside Fungus), and it does not accept a repeated code.
- **To do by Marcos:** build it (`bubblewrap update --skipVersionUpgrade`, then `bubblewrap build`) and upload the `.aab` to internal testing and to the closed test; the 8.0.1 is never taken to the closed test.

### The full-screen editor and the photo viewer respect the camera cut-out (2026-12-19, `fix/fullscreen-safe-areas`)

- **Fixed:** in the Android app (sticky fullscreen) the text editor's full-screen view and the photo viewer were `fixed inset-0` with no margin, so their top bar (the editor's format buttons, the viewer's close button) sat under the camera. Both now pad by `--safe-top` and `--safe-bottom`; `viewport-fit=cover` is already set in the installed app, so those values are real there and `0` in a browser tab.
- **Not seen on a device:** the cut-out cannot be emulated on a computer; to check on the phone after the deploy (the web updates by itself, no new app build is needed).

### The app installed from Play opens without the address bar (2026-12-19, `fix/assetlinks-play-signing-key`)

- **Fixed:** `public/.well-known/assetlinks.json` lacked the fingerprint of the key Play now signs the app with (Play Console → Protected with Play → App signing, «App signing key», classic SHA-256), so the app installed from the internal test showed the browser bar. It is added next to the other two, which stay (the upload key, for the `.apk` tried by hand, and the one added in #272).

### The privacy policy states the retention after deleting an account (2026-12-16, `docs/privacy-deletion-retention`)

- **Changed:** the «Delete your account» section of `/privacidad` (ES, CA, EN) now says that deletion is immediate and that a manual copy of the database, taken before a technical change, is deleted within 30 days; the policy's «last updated» date moves to 17 December 2026. Google Play's account-deletion URL (`https://fungus.cat/privacidad#eliminar-cuenta`) asks for what is kept and for how long.

### The unverified-email notice reads on the light theme and the mails wear the current colours (2026-12-16, `fix/observatory-and-email-polish`)

- **Fixed:** the «Verifica tu dirección de email» notice in the Profile used pale amber text (`amber-200/300`) that vanished on the light theme's beige; it now uses the theme's text colour, the gold of the theme for the «Reenviar» link and `--color-warning` for the icon.
- **Changed:** the verification and the password-reset emails (`backend/app/services/email.py`) use the current palette (stone ground and card, cream and gold text, olive button) instead of the old greens and brown. Mail clients cannot read CSS variables, so the hex values are copied from `tokens.css`.

### A point of interest or corner with no photo is not a bare block (2026-12-16, `fix/observatory-and-email-polish`)

- **Added:** on the map's point panel, a zone or corner with no header photo now gets a band like the one a photo gives, with the header of the old static zones (`public/assets/images/zones/`: hayedo, robledal, encinar, pinar) for the biggest forest class around the point that has one (`forestPicture` in `lib/habitat.js`; pine classes count as pinar), under a lighter dark scrim than a photo's. Forests with none (riverside, chestnut…) and corners whose forest is unknown keep the plain title. A photo, or the wait for one, always wins.
- **Changed:** while the point's data (and with it the forest) is loading, a card with no photo holds its band, pulsing with the title over it, so the card no longer grows when the forest arrives.
- **Changed:** the «Ver rincón» / «Ver mi rincón» / «Ver punto de interés» pill is dark glass everywhere (new token `--btn-glass-dark`, a 42 % black veil with blur and white text, the same in both themes), instead of white glass that vanished over a pale photo and showed as a light button on the light theme's cards.
- **Added:** two examples without a photo in the design-system page (`/admin/design-system`).
- **Added:** the same stand-in on the observed zone's card (`CornerCard`, fed by `ObservedZone` with the habitat it already reads) and at the top of the corner's and the zone's dialogs (`CornerModals` draws the bleed header; `CornerView` takes `heroShown` so its title is not repeated).

### The conditions layer no longer spills past the border while it loads (2026-12-16, `fix/observatory-and-email-polish`)

- **Fixed:** on a slow connection the conditions picture was drawn first without the forest and soil rasters, so the colour covered France, Aragón and the sea, and a moment later it was redrawn and cut. The page now holds the picture until the elevation, forest and soil rasters are in (or have failed), and the picture is always clipped to Catalonia's boundary (`clipToCatalonia`, as the rain, temperature and wind layers already did).
- **Changed:** `clipToCatalonia` moved from `rainLayer.js` to `cataloniaOutline.js` (rainLayer re-exports it) so `reliefLayer.js` and `habitatLayer.js` can use it without a circular import.
- **Not ours:** the stair along the coast belongs to ICGC's satellite tiles at low zoom (visible with every layer off).

### Final Play listing names and short descriptions (2026-12-15, `docs/play-listing-names`)

- **Changed:** `android/store/listing.md` has the names and short descriptions as pasted into Play Console: es-ES «Fungus: Observatorio de setas» / «Setas en Cataluña: seguimiento y pronóstico según el tiempo y el bosque.», ca «Fungus: Observatori de bolets» / «Bolets a Catalunya: seguiment i pronòstic segons el temps i el bosc.», en-US «Fungus: Mushroom Observatory» / «Mushrooms in Catalonia: tracking and forecast from weather and forest.». The full descriptions are unchanged.

### The version installed from Play is verified (2026-12-14, `chore/play-signing-fingerprint`)

- **Added:** Play's app signing fingerprint to `public/.well-known/assetlinks.json`, next to the upload key's, so the app installed from Google Play opens without the browser bar.
- **Changed:** the es-ES name in `android/store/listing.md` is the one the app was created with, «Fungus: Observatorio de setas».

### Play listing graphics and publishing order (2026-12-14, `docs/play-feature-graphics`)

- **Added:** the 1024 × 500 feature graphics (es-ES, ca, en-US) in `android/store/graphics/`, and `android/store/publishing.md` with the steps that follow the account's identity verification.

### No home page: the site starts at the Observatory (2026-12-14, `feat/remove-home-dashboard`)

- **Removed:** the «Inicio» dashboard and its menu entry. `/` redirects to `/observatorio` (logged out, its sign-in card); the menu is Observatorio · Catálogo · Micología. Its texts and the two heat-map legend tokens go with it.
- **Fixed:** «Los recicladores del bosque» was only registered by the dashboard's imports; Micología now imports it.

### v8.0.0: the Android app (2026-12-14)

- **Version:** `backend/pyproject.toml` goes to 8.0.0: the web ships as an Android app (Trusted Web Activity), verified against fungus.cat. The entries of `feat/android-twa-app` below go into `main` with it.

### The Android app opens in fullscreen (2026-12-14, `feat/android-twa-app`)

- **Changed:** the APK's `display` is `fullscreen-sticky` (status and gesture bars hidden, shown by swiping). The web app installed from Chrome stays `standalone`.

### «Guardar rincón» is earth again in the dark theme (2026-12-14)

- **Fixed:** in dark, the button (and the corner dialog's earth variant) goes back to `--surface-featured` with cream text; the light earth added with the light-theme pass is gone.

### Icons on the dark ground (`feat/android-twa-app`)
- **Changed:** the icons (installed app, iPhone home screen, browser tab, and with them the launch screen) go from the olive ground to the page's dark `#2b2a26`; the drawing is the same.
- **Added:** a maskable icon, so a round Android launcher does not frame ours in a white circle; and the Android project's manifest (`android/`), not yet built.

### Privacy policy (`feat/android-twa-app`)
- **Added:** a public `/privacidad` page in ES/CA/EN: what is stored, what leaves the phone with «My location», the third-party services, the rights and how to delete the account (`#eliminar-cuenta`, the address Google Play asks for). Linked from the footer, the account menu, the profile and the sign-up dialog.

### Offline page (`feat/android-twa-app`)
- **Added:** opening the app with no network shows «the mycelium is broken» (a painting in the app's style, with the app's amanitas and boletus among firs and a mountain pine: the threads of two groups reach for each other and never meet), with a retry button, in ES/CA/EN and in the app's theme, instead of the browser's error. A service worker stores only that page; everything else still goes to the network.
- **Added:** a 404 page («nothing has come up here») instead of silently going to the home page, and an error page («this one has gone bad», with reload and home) instead of a blank screen or the router's default message, over the same painted wood.

### The site vouches for the Android app, `chore/android-assetlinks` (2026-12-14, T4)

- **Added:** `public/.well-known/assetlinks.json` with the upload key's fingerprint, so the installed app opens fungus.cat without the browser bar. Play's signing fingerprint is added once the app exists in Play Console.

### The Expo app is archived, `chore/archive-mobile` (2026-12-13, T8)

- **Removed:** `mobile/`, `shared/colors.ts`, `scripts/generate-css-vars.ts` with `npm run gen:css-vars`, `docs/mobile-architecture.md` and the mobile diagrams. The tag `archive/v8-android-expo` keeps them.
- **Changed:** `memory/v8-android-plan.md` moves to `memory/archive/`; `tokens.css` loses its generator comments (no colour changes).

### Menu pinned on Especies and Zonas; header border in dark, `claude/affectionate-keller-lnw792` (2026-12-13)

- **Changed:** on `/especies` and `/zonas` (and their detail routes) the floating menu button of the installed app and fullscreen no longer leaves with the scroll: bare at the top, the round button once the page scrolls, always in place, level with the sticky search and filters. The other pages keep the leave-and-return behaviour. Front end only.
- **Changed:** the header's 1 px bottom border (`--border-default`) now shows in dark too, as in light (it was light only).
- **Not seen by Claude:** the phone in the installed app; the build passes.

### The installed app shows the status bar, `feat/android-twa` (2026-12-12, T2)

- **Changed:** the glass surfaces (header, sticky bars, menus) take the page's colour at an alpha, in light too (they were white).
- **Changed:** light theme: the dialogs and detail sheets are a very pale stone (`--stone-50`), as is the header's account dropdown (the phone's full-screen menus keep the page's colour), and the selected menu item is filled olive with white text, as the map's open tab.
- **Changed:** light theme: cards, the search field and the filters' panel are opaque `--stone-50` (they were translucent white, hard to read over photos).
- **Changed:** every heading (`h1`–`h6`) is bold, 700; DM Sans 700 is now loaded.
- **Changed:** dark theme: «Guardar rincón» is the light earth (`--ground-200`) with dark text, instead of `--surface-featured`.
- **Changed:** light theme: the zone's filters and the species' sheet are `--olive-150` (`#cdcdb6`), a new half step, instead of the green at 38 % over the cream.
- **Changed:** the olive ramp's light steps (50–400) lean warmer, more the lighter they are; 500 and darker are unchanged.
- **Changed:** light theme, the zone's chart: the timeline's window and handles are olive (arrows `--olive-100`), what is dragged is orange (`--drag-point`), and «Ver datos en tabla» is a secondary button. «Back to today» under the chart is taller.
- **Changed:** light theme: the secondary button and the fields are a 10 % black veil (was 7 %), and the selects lose their own olive tint, to match the search field.
- **Fixed:** map sheets on the phone: the space under the last button is 18 px, as at the sides (it was 37–40 under the point's and 12 under the species'); the folded point card on desktop no longer shows the top of the score.
- **Changed:** catalogue and zones filter panels: «Mostrar» and «Ordenar por» are pills (no radio dot), unchosen ones and the family select look like secondary buttons, and the «Ver N …» button is normal-sized; in zones every chosen pill is now olive.
- **Changed:** profile and tabs: the notification count is the map's orange dot colour; the chosen appearance and language buttons are the same olive as the tabs and the rest are secondary buttons; «Editar perfil» is a secondary button.
- **Fixed:** light theme: the calendar icon of date fields was white on the light field.
- **Fixed:** light theme: the «Mis rincones» and «Zonas de interés» lists have a cream (`--ground-75`) surface, so the cards and the search field stand out.
- **Changed:** «Datos diarios» table: stone header with white text in the light theme, 6 px corners, and the day column stays in view when scrolling sideways.
- **Changed:** profile: classic underlined tabs (as in the sign-in dialog) head one card with their content; the blocks of «Siguiendo» are sections of it, split by a hairline.
- **Changed:** catalogue and zones: the active filter chips are olive with white text and a larger ×, and the count next to «Filtrar» is a round orange dot.
- **Changed:** light theme, species sheet: the other names are dark grey on the secondary veil, and the photo is no longer washed out; a dark gradient at its foot keeps the name readable.
- **Fixed:** species sheet: the filled heart over the photo has the same dark backing as the empty one, instead of a faint red one.
- **Changed:** light theme: the dimmed text in every dialog is darker.
- **Fixed:** catalogue and zones: the filter dropdown of the sticky bar is opaque.
- **Fixed:** dark theme: bottom sheets and dialogs blended into their backdrop; the filter sheet (it had the page's colour) now has the dialogs' surface, and dialogs cast a stronger shadow.
- **Fixed:** light theme, full-screen photos: the arrows were white discs and the close button and counter were invisible on the black screen.
- **Fixed:** full-screen photos take the whole width: the page's scrollbar column no longer shows beside them, and the page stays where it was on closing.
- **Fixed:** light theme: «Ver rincón» on a corner with no photo had white text on a pale pill; it is now dark ink on the same pale pill.
- **Changed:** map search bar: more room around the two icons, and «Filtrar por seta» has the filter icon used elsewhere (was a mushroom).
- **Changed:** light theme: the «Ver listado» counts in the Zonas panel are the orange of the other dots.
- **Changed:** the user's initials (header and profile) are bold.
- **Changed:** every title in the serif is bold, also those that are not headings (scientific names in dialogs and lists, profile and dashboard cards, the big call-to-action).
- **Changed:** design system page brought up to date: real saved-corner cards, current filter chips, underline tabs, bold titles, new tokens. The unused `.filter-pill-inactive` class is gone.
- **Fixed:** light theme, sign-in dialog: the logo was invisible and Google's own button text showed through ours.
- **Changed:** the map's tab bar: the open tab is filled whole (icon and name, which sit closer), and in the light theme the «layer on» dot is orange (`--tab-dot`, `#da9037`).
- **Changed:** one flat colour per theme (`#ebe6dd` light, `#2b2a26` dark) for the page, the map's bars and the status bar; the page's gradient is gone and the manifest's colours go from the old green to `#2b2a26` (T3).
- **Changed:** the installed app opens in `standalone` instead of `fullscreen`, so the phone's clock and battery stay visible; the header stays hidden. The map's fullscreen switch («Vista») is available there again. An app already installed changes when Chrome updates it.
- **Docs:** the Android TWA's open questions answered (package `fungus.cat`, 14 testers, account deletion from the Profile only, listing in es/ca/en, v8.0.0 when the Android app goes into `main`); T1 (test app) skipped, its checks move to T4.

### Own domain `fungus.cat`, `chore/own-domain` (2026-12-12)

- **Changed:** `fungus.cat` is the main address of the web, the sender of the emails (`no-reply@fungus.cat`) and the base of their links; `fungus-ashen.vercel.app` still answers. The README, `system/project.spec.md`, the deploy and environment docs, `backend/.env.example` (full `CORS_ORIGINS`, with `localhost`), the perf harness and the admin placeholder image point to it.
- **Docs:** `docs/domain-setup.md` corrected after following it for real: Cloudflare's onboarding (not «Registrations»), Vercel's apex `CNAME` and the two boxes to untick, Google adding the authorised domain by itself, Resend's new records (`send`, `rsend`), adding to `CORS_ORIGINS` instead of replacing it, `hola@fungus.cat` and the domains table. T0 of the Android plan is done.

### Google Play developer account and `hola@fungus.cat` (2026-12-12, docs)

- **Docs:** the Play developer account exists (personal, «Fungus App»; Q5 of the Android TWA PRD) and the public contact is `hola@fungus.cat`, a Cloudflare Email Routing forward to Marcos's Gmail that coexists with Resend (Q7). `pending.md` records what is left: Google's identity check and the contact phone, and steps 7–8 of `docs/domain-setup.md`.

### Epic summary — zones of interest, `epic/observatory-zones-of-interest` (2026-12-11, v7.12.0)

- **A zone of interest is a public corner.** The administrator publishes a corner of the new kind «Punto de interés» (red heart pin) with a Privado / Público switch; every signed-in user sees it on the map («Zonas de interés» row of the Zonas tab) and in a list with image-first cards and a count in the badge. A normal user keeps one as their own corner with «Guardar rincón» (coordinates and name only; the copy remembers its origin and the zone's pin carries an olive tick instead of drawing both); the administrator edits, unpublishes and deletes from the map. Photos of a zone are read by everyone; writing them is the administrator's.
- **Back end:** migration `030` (`is_public`, `source_point_id`, nullable owner with `ON DELETE SET NULL`, checks `ck_saved_points_public_kind` and `ck_saved_points_owner`, partial index on the public rows), applied by the deploy. `GET /observatory/saved-points/interest?bbox=west,south,east,north`; `is_public` and `source_point_id` on create, `is_public` on update; the kind and publishing are the administrator's (403 otherwise); public rows count in no per-user or daily limit; deleting an account deletes the private rows and leaves the zones ownerless. No new variable or service; scoring unchanged.
- **Front end:** `usePointsOfInterest` lives in `useSavedPoints` (`zones`, `findZone`), a pin pane for the zones, `ZoneModals` (shared by the map's card and the observed zone's card), `SegmentedControl`, a slot beside the dialog's ×, `ZoneCard` in the list, a one-row footer for the dialog's buttons (`.cta-foot`).
- **Process:** the first **express epic** (tasks committed straight on the epic branch after one question each, no task PR); the epic's ruleset needed the human on its bypass list.
- **Decisions:** `decisions.md` (kind and switch; express epics; the copy keeps coordinates and name; the administrator does not copy his own zone, the key stays).
- **Left for later (cut 2):** the dynamic species filter on the pins (dim, sort, optional hide) and clustering the pins at a far zoom. **Left for the human:** T7, creating the first 10–15 zones from the interface after the deploy.

### Zones of interest: the list, on `epic/observatory-zones-of-interest` (2026-12-11, T6, express)

- **Added:** «Ver listado» on the «Zonas de interés» row, with the count of published points in its badge. It opens a dialog with the same search and filters as «Mis rincones» (`SavedPointsList` takes the zones as its list, with its own empty text), but with **image-first cards** (`variant="zones"`, option A of three, Marcos 2026-12-11): the header photo bleeds across the top with the heart pin, «Punto de interés» and the name over it, and under it altitude, forest and the day's conditions; with no photo, the title over the picture of its main forest; choosing a card closes the dialog and picks that spot on the map (the map flies to it), where its card offers «Guardar rincón», and, to an administrator, view, edit, unpublish and delete.
- **Added:** an administrator also sees in that list his unpublished points of interest (drafts), faded like their pin on the map and tagged «Privado»; the badge still counts the published ones. Nobody else can have a draft.
- **Added:** when an administrator opens one of his points of interest, a **status tag** («Publicado» in olive, «Privado» dark) sits at the top left of the dialog, over the header photo or above the title.
- **Changed:** the edit dialog of a point of interest is titled «Editar punto de interés» (not «Editar rincón»), and the visibility control reads «Privado / Público» (masculine, like «punto»; «Privat / Públic» in Catalan).
- **Fixed:** publishing a point of interest that had been unpublished closed the dialog and left nothing on the observed zone (the row had moved from the corners to the zones while the dialog was still tied to the corner). Now a publish goes on as the zone's dialog and an unpublish as the corner's (`ZoneModals`, shared by the map's card and the observed zone's card; the forms hand back the row they saved). The **observed zone's card** now shows the point of interest at its spot too: its brief («Ver punto de interés») and, for anyone but an administrator, «Guardar rincón» under it; and with a corner of the user's there, the two are **separate blocks** (Marcos 2026-12-11): the point of interest first, then «Ver mi rincón», in the same look on the ground surface. The same on the map's card, where the red button of the card is gone; it stays at the foot of the corner's dialog.
- **Changed (Marcos 2026-12-11, reverting an earlier decision):** the corner's dialog opened from the observed zone also has «Observar zona» (it only closes the dialog, the zone being open under it) and, when there is a point of interest at the spot, «Ver punto de interés» (on the ground surface, as the rest); the three buttons share the one-row footer.
- **Changed:** `useSavedPoints` also returns `zonesError`.

### Zones of interest: the map, on `epic/observatory-zones-of-interest` (2026-12-11, T5, express)

- **Added:** the **«Zonas de interés» row** of the Zonas tab is active (checkbox remembered in `fungus-obs-zones-interest`; its «Ver listado» is T6). The public zones are loaded once for the whole of Catalonia (`useSavedPoints` now returns `zones`, `zonesStatus` and `findZone`, and moves a row between `points` and `zones` when it is published or unpublished) and drawn as red heart pins in their own pane (380), not clustered.
- **Added:** the point card of a zone: its brief, **«Guardar rincón»** and *Observar zona*; its dialog is read only for everyone but an administrator, who can edit, unpublish and delete it from the map (this is where the unpublish path of T4 can be tried). A corner with a zone at the same spot gets a red **«Ver punto de interés»** button, in the card and at the foot of its dialog; the zone's dialog has «Ver mi rincón» once the user has one.
- **Changed:** the photos of a public zone are **read** by every signed-in user (`GET /saved-points/{id}/photos`; a draft stays private); uploading, tagging and deleting remain the administrator's. This brings forward the photo reading of cut 2.
- **Added:** `POST /saved-points` accepts `source_point_id` (the public zone a private corner is copied from; 422 if it is not a public zone, or if the row is itself public). The form of the copy is prefilled with the zone's name only: description, photos, species and labels are not copied.
- **Changed:** one button for one action (Marcos 2026-12-11): the zone's «Añadir como rincón» is now the existing **«Guardar rincón»**, and the one in the observed zone's card also keeps the link to a point of interest at that spot (`source_point_id`, name prefilled), so the pin gets its tick there too. The footer of a corner's dialog puts its buttons in one row while they fit (container query, `.cta-foot`), «Ver mis rincones» always last; «Guardar rincón» and «Ver mi rincón» sit on the ground (earth) surface. A zone's photos are readable by every signed-in user (`GET .../photos`; writes stay the administrator's).
- **Changed:** «Guardar rincón» is not offered to an administrator: the zone is his own row, and one owner cannot have two corners at the same coordinates (the key stays as it was). A corner beside it is one click away on the map.
- **Changed:** a corner copied from a zone is not drawn over it; the zone's pin carries an olive tick instead. An administrator's private point of interest is drawn faded (a draft).

### Zones of interest: the form, on `epic/observatory-zones-of-interest` (2026-12-10, T4, express)

- **Added:** the kind «Punto de interés» (red heart pin) in the corner forms, offered in the kind selector only to an administrator. When it is chosen, the administrator gets a **Privada / Pública** segmented control at the top right of the dialog, beside the ×, and a line under the name that says what the choice means («Visible para todos como zona de interés» or «Es un borrador: solo lo ves tú»). Publishing turns the button into «Publicar punto de interés» (an edit of a zone already public keeps «Guardar cambios»); deleting one reads «Eliminar punto de interés», with its own confirmation («Dejará de verse para todos los usuarios» when it is public).
- **Added:** making a public zone private (the switch, or changing its kind) asks first («¿Hacer privada esta zona?»); changing the kind of a public zone warns in the form.
- **Changed (copy, one verb per action):** the submit button says what it will do: «Publicar punto de interés» (new, or a draft going public), «Despublicar punto de interés» (a public one going private, by the switch) and «Guardar cambios» (a public one edited as it is); the two double-check dialogs say the same («¿Publicar este punto de interés?» / «Publicar» / «Seguir en privado»; «¿Despublicar este punto de interés?» / «Despublicar» / «Mantener público»). «Eliminar punto de interés» appears only while the form is public; a private one, draft or not, keeps «Eliminar rincón». Everything reads «punto de interés», no longer «zona».
- **Added:** the same double check when a private zone is published («¿Publicar esta zona?»). The selected option of the control is the site's olive (`bg-bar`), whichever it is.
- **Fixed (back end):** an administrator manages the photos of a public zone (list, upload, tag, delete); they gave 404 and the zone's pictures vanished on publishing. Other users' reading of them stays cut 2.
- **Changed:** while a zone is public its kind selector is locked (a public row can only be a point of interest), and the line under the name says so: «Para cambiar el tipo, hazla privada antes». The Privada / Pública control therefore never disappears under a public zone. The warning about changing the kind remains only for a recovered local draft.
- **Added:** `SegmentedControl` (a radio group drawn as joined buttons) and, in `ObsModal`, a slot beside the × that content can portal a control into.
- **Changed:** the form, its draft and the requests carry `is_public`; the draft of before it counts as private.
- **Texts:** ES / CA / EN.
- **Known, until T5/T6 (epic branch only):** the zones are not drawn on the map nor listed; the personal list (which never holds a public row) forgets a zone after a reload, so an administrator cannot reopen one yet. Other users reading a public zone's photos belongs to cut 2.
- **Tests:** `zonesOfInterest.test.js` and `SegmentedControl.test.jsx`.

### Zones of interest: the area endpoint, on `epic/observatory-zones-of-interest` (2026-12-10, T3, express)

- **Added:** `GET /observatory/saved-points/interest?bbox=west,south,east,north`: the public zones of interest inside the box (edges included, oldest first), for any signed-in user, in the same shape as a saved point (name, kind, notes, species, labels, `has_header`, coordinates; no owner). Only `is_public` rows: no one's private corner and no administrator's draft ever comes out of it. A malformed box (not four finite numbers, or west > east, south > north) is a 422. Never cached (`private, no-store`).
- **Added (front end):** `fetchPointsOfInterest({ west, south, east, north })` in `observatoryService.js`, not used by any view yet (T5).
- **Tests:** seven unit tests and two against a real Postgres (box, privacy, a zone with no owner still served).

### Zones of interest: permissions and privacy, on `epic/observatory-zones-of-interest` (2026-12-10, T2, express)

- **Added:** `POST` and `PATCH /observatory/saved-points` accept `is_public`. Only an administrator can create or edit a corner of the kind `point_of_interest` or make one public (403 for anyone else); a public row needs that kind (422); a kind other than that one makes the corner private by itself. Two public zones cannot share a place, whoever wrote them (409; the database's unique key does not see rows without an owner, so it is checked in code).
- **Added:** an administrator reaches the public zones of anyone through `GET`, `PATCH` and `DELETE /{id}`, to read, edit and delete them. For everyone else a zone is a 404, and the author's own list never holds it.
- **Changed:** a public row is no one's corner: it is out of the user's list, count, label vocabulary, duplicate check, per-user limit and daily limit.
- **Fixed (T1's known risk):** deleting an account removes the user's private rows first (and their photo objects) and keeps the public zones they wrote, with no owner; before, it failed on the owner check.
- **Tests:** unit (`test_saved_points.py`: two administrators and two normal users) and `tests/integration/test_zones_of_interest_privacy.py` (10 tests against a real Postgres: the account deletion with its real foreign keys and checks, privacy between accounts).
### Zones of interest: migration 030 and the model, `feat/zones-of-interest-migration` (2026-12-10, T1 of `epic/observatory-zones-of-interest`)

- **Added, migration 030:** `saved_points` can hold a public zone. The kind's check admits `point_of_interest`; `is_public` (default false: every existing corner stays private); `source_point_id` (the zone a private copy comes from, `ON DELETE SET NULL`); `user_id` is nullable and its foreign key goes to `ON DELETE SET NULL`; checks «public only if `point_of_interest`» and «private always has an owner»; a partial index on `(lat, lon) WHERE is_public`.
- **Downgrade:** public rows become the first administrator's private corners (kind `unspecified`) and the new columns and checks go. It refuses, with a message and nothing changed, if a public row exists and there is no administrator, or if the first administrator already has a corner at the same place.
- **Changed:** `KINDS` has the fifth kind; the model, the store and the API's corner answer carry `is_public` and `source_point_id`. Create and update do not accept them yet (permissions are T2).
- **Known, until T2 (epic branch only):** deleting an account with private corners fails on the owner check; any user can set the new kind on a private corner.
- **Tests:** `test_saved_points.py` updated; new `tests/integration/test_zones_of_interest_migration.py` (16 tests against a real Postgres, scratch databases, local server only).

### The map's point card takes less room, and the corner's dialog reads better, `feat/map-point-card-compact` (2026-12-11)

- **Changed, Meteo headline of the point card:** Lluvia, Temp. and Viento show their figure in one 40 px row, like Condiciones (the figure, then two small lines with the date or range and the «previsión» tag). «Estimado con celdas vecinas» moves to an (i). New short window text `obsPointRainWindow` / `obsPointRainOneDay`.
- **Changed, saved corner on the map's panel (`CornerBrief compact`):** no tags, no description, no thumbnails. With a header photo the title and the place are at the top, on a scrim that fades downwards, and the «Ver rincón» pill (glass, white, no border, arrow inside) is at the bottom right; without one, a row with the title and the pill. Title and button can no longer overlap. `CornerHeader` takes `overlay`, `square` and `titleTop`; the title's line height is tighter (`CornerTitle`).
- **Changed, saved corner in the observed zone's card:** the photos are 48 px squares in one row with the pill («Ver mi rincón»); how many of the three fit beside it is measured (`ResizeObserver`, plus a check that nothing is clipped), and the last one shown carries «+N» over it. A container query was tried first and dropped: its thresholds were guesses and the pill ended up clipped.
- **Changed, corner's dialog:** the user's labels (olive) go under the title; the mushrooms are a block of their own, «Setas que podemos encontrar» (title styled as «Fotos»), with the species' card for each (`SpeciesCard`, now with `center`; it opens the catalogue sheet). The foot has two half-width buttons: «Observar zona» (olive, only when opened from the map; from the observed zone it is left out because the zone is right under the window) and «Ver mis rincones» (still, a drawn map with three pins; `CornersMapScene`). The map's panel now hands the dialog `onOpenList`, which it lacked. `BigCta` takes `still`, no scenes and no subtitle; `cta-big--olive`, `cta-big--still` and `cta-big--plain` in `map.css`.
- **Texts:** `obsCornerOpenShort`, `obsCornerSpeciesFound`, `obsSavedListOpen`, `obsPointRainWindow`, `obsPointRainOneDay` in ES/CA/EN.
- **Tests:** `CornerBrief.test.jsx` (compact variant, no thumbnails, «+N»).
- **Not seen by Claude on screen:** the final look of each case was checked by Marcos in the browser while building; the light theme and ES/CA/EN were not gone through.

### Express epics: tasks committed straight on the epic branch, `docs/express-epic-mode` (2026-12-10)

- **Changed (process):** an epic whose plan says `Mode: express` takes its tasks as one commit each directly on the epic branch, with no task branch, PR or squash. Claude may switch to that branch, commit after one «¿Integro?» and push it (never forced), after running locally the backend suite, `ruff check app/` and, when the front end changed, `npm run build`. Tags, rebase, reset, force pushes, the epic → `main` PR and production SQL stay Marcos's. In `CLAUDE.md` and `system/workflows.spec.md` («Express epic»); `ci.yml` is unchanged, so each push to `epic/**` still starts a run that blocks nothing.

### The nightly jobs no longer run Render out of memory, `fix/nightly-memory` (2026-12-10)

- **Fixed:** the Open-Meteo connector opened an HTTP client per request, and on Render's Python 3.14.3 each one left its TLS certificates in memory for a long time; the cell refresh (850 requests) went over the 512 MB and Render killed the instance (2026-12-10, 01:14 UTC). It now shares one client. In a test of a whole refresh, 42 → 251 MB before and 41 → 71 MB now.
- **Added:** the memory that is free inside the process is given back to the system (`malloc_trim`) after each nightly job, each scored layer and each species' curve computed when asked.
- **Added:** a `Job memory: …` log line per nightly job, with the memory before, after and once released.
- **Added, safety net:** in production, if the process is above 400 MB (`CELL_REFRESH_RESTART_ABOVE_MB`, 0 = off) right before the night's cell refresh, it restarts first and the start-up recovery runs the refresh. Meant to be removed once a night shows it is not needed.
- **Tests:** `test_memory.py`.

### A template, typed notes and stickers for the corner's description, `feat/corner-template-callouts` (2026-12-10)

- **Added, typed notes:** a quote whose first line is `[!CONSEJO]`, `[!AVISO]` or `[!PELIGRO]` (GitHub's `TIP`, `WARNING`, `DANGER` also work) is drawn as a note with its icon, title and colour (green, amber, red; `--positive-rgb` and `--danger-rgb` join `--warning-rgb` in `tokens.css`). Three buttons in the editor's bar write them (`callout` in `src/lib/markdownEdit.js`, `parseCallout` in `markdownSafe.js`). A plain quote looks as before.
- **Added, template:** a «Insertar plantilla de rincón» button writes at the cursor the sections to fill in (how to get there, the route with its table, when to go, with children, which mushrooms, where to eat, precautions) with a summary tip, a warning and a danger note. Texts in ES/CA/EN (`obsMdTemplateBody`).
- **Added, stickers:** 19 small static illustrations (4 are the existing icons: map, compass, mountain, caution; 15 are new SVG drawings in `Stickers.jsx`: route, elevation, the four seasons, children, mushroom with lens, bus, parking, water, backpack, where to eat, permits, traffic light). Written `![](sticker:<id>)`, with a closed list of ids in `src/lib/cornerStickers.js`; anything else is still dropped. A picker (`StickerPicker.jsx`) inserts one at the cursor (`insertInline`); the template uses them in its titles.
- **Changed:** the description's spacing is wider (titles 36 px above and 12 below, lists, notes, photos and rules breathe), also in the map's small panel.
- **Docs:** `memory/corner-model-pirineo-draft.md` (a model corner of Artiga de Lin, figures still to verify), and the plan of `epic/observatory-zones-of-interest` with its PRD answers (a «Punto de interés» kind with a red heart pin next to the Private / Public switch; `decisions.md`, 2026-12-10). Nothing of the epic is built.
- **Tests:** `markdownEdit`, `markdownSafe` and `Markdown` (typed notes, stickers, hostile sources). Not seen by Claude: the light theme, the editor's bar on a phone and the whole editor in the browser (it needs a session).

### The plan of the Google Play app, `docs/android-twa-plan` (2026-12-10)

- **Added:** `memory/android-twa-plan.md`, the technical plan of the Trusted Web Activity (tasks T0–T10 in four stages, risks, questions left), with the own domain as T0. The PRD records Q8, Q9, Q10 and Q13.

### A guide to put Fungus on its own domain, `docs/domain-guide` (2026-12-10)

- **Added:** `docs/domain-setup.md`, step by step and reusable: buy a domain, move its DNS to Cloudflare, connect Vercel, Google login, the CARTO key, Resend and Render, with a check per step; also how to change the main domain or add one that only redirects. Linked from `docs/environments.md`, the Google Play PRD and `pending.md`.

### A saved corner sits above «Observar zona», `feat/point-corner-above-observe` (2026-12-09)

- **Changed:** in the map point's card a saved corner's brief takes the place of «Guardar rincón», right above «Observar zona», instead of under the title and subtitle; the score, forest and soil now stay in the same place under the title whether the point is a corner or not.
- **Changed:** the secondary button's dark veil goes from 18 % to 25 % (hover 28 % → 35 %) in the dark theme, and the round ‹ › arrows (day bar, forecast, calendar) take that same veil instead of their own 8 % (hover 14 %); the light theme keeps its values (7 % and 8 %). What shares the token goes darker with it: fields, the filter pills and selects, and the nested surface of a corner's brief.
- **Why:** the secondary button and the arrows were too faint on the dark surfaces (Marcos, 2026-12-09).

### A species out of season stays on the map, dimmed, `feat/out-of-season-map` (2026-12-09)

- **Changed:** out of a species' fruiting months the species layer scores every cell as before its months ended, lowered by the model's season factor (×0.3, as the observed zone already did), instead of leaving them empty; `in_season` stays false. The map draws that picture at half its opacity, and the day bar's curve keeps going: the months it does not fruit are striped and drawn at a third. The legend says «Fuera de temporada… El mapa se ve atenuado y las condiciones, rebajadas»; the curve's help explains the stripes (ES/CA/EN).
- **Day series:** a species' curve, computed when asked or stored for the excellent ones one by one, has its out-of-season days (`SERIES_VERSION` 2: every stored day is computed again by the next run). The excellent mean still counts only the species in season.
- **Why:** the curve stopped at its highest (Amanita phalloides, end of October) and the map went grey from one day to the next, which read as the species vanishing; the observed zone went on with a lower score (decided by Marcos 2026-12-09, option A; curve 3 and map a).
- **Tests:** `test_layer_probability.py` and `test_day_series.py` (out of season: scored lower, bands too, the excellent mean unchanged); `src/lib/dayBar.test.js` (`outOfSeasonSpans`).

### The day bar's curve on the numpy engine, `feat/day-series-numpy` (2026-12-09)

- **Changed:** with `SCORING_ENGINE=numpy`, the curve of the day bar of a species computed when asked (`species_daily`) and the nightly day series job (`update_day_series`) read the cells as arrays and score them with the numpy engine: `scoring_v2_np.score_series` (`compute_v2_series` for many places at once, every day of the bar) and `layer_probability.mean_scores_np` (each cell at its mean elevation on a day). The same figures; with `python` nothing changes.
- **Why:** on Render the curve of a species not precomputed took ~26 s with `scoring_v2`, and a species layer computed at the same time went from ~3 s to 19 s. On a laptop: the curve 1.9–2.0 s → 0.37–0.43 s, the job 7 days × 36 species 2.2 s → 0.21 s.
- **Tests:** `test_day_series.py` (a species' curve and the job's figures through both engines); `scripts/perf/compare_engines.py` also compares the curve.

### The ground surface a step down, `feat/ground-surface-step` (2026-12-09)

- **Changed (dark):** the point's sheet and the saved-corner card (`--surface-ground`, and `--surface-featured` through it) go from ground-500 `#796a4b` to ground-600, itself lifted a little (`#645639` → `#695a3c`, L 47.5) so the ground stands apart from the olive species' sheet beside it; the button on the saved corner (`--surface-featured-action`) from ground-600 to ground-700 `#4a4029`, so it stays a step below its card. Light is unchanged (its sheet mixes ground-500 into the cream; its button stays ground-600).
- **Why:** after the darker page (`feat/dark-bg-ramp`) the khaki read too light beside it. Cream on it goes from 4.8:1 to 6.0:1, the muted text from 3.3:1 to 4.2:1, cream at 60 % from 2.8:1 to 3.3:1 (the last two still under 4.5:1). White on the light theme's saved-corner button (ground-600) is 6.7:1.

### A darker dark theme, `feat/dark-bg-ramp` (2026-12-09)

- **Changed:** the dark theme goes a step down, by changing existing tokens only (no new one). `--stone-800` `#383731` → `#2b2a26` the ramp's even step below 700 (≈8.5 of OKLCH L, as from 50 to 700), and `--stone-900` `#1b1b18` → `#201f1b` (L 24, half a step: a full one, `#171613`, made the dialog too dark against the observed zone). The page's gradient (`--gradient-a/b/c`) drops from L ≈ 36 to 26.5 with the same hues; the map's navigation and cards (`--surface-stone`), the body and `bg-modal` (`--color-modal`, `--color-modal-rgb`) and the header's glass (`--glass-olive*`) sit on stone-800; the dialog (`--modal-surface`) on stone-900, still darker than its backdrop. The installed app's status bar (`theme-color` in `index.html` and `AppContext`) follows: `#2b2a26`. Light keeps stone-700 for its BigCta (`--surface-stone` overridden there) and changes no pixel.
- **Why:** page, cards and dialogs all sat between L 34 and 37, and the secondary text (cream at 50 %, ~300 uses of `text-cream/40…60`) read 3.7:1, too little on a phone in poor light. Now cream at 50 % reads 4.6:1 on the page and 4.4:1 on a card; cream 13.7:1. The comparison of today against three proposals (A, a step; B, this one; C, a near-black page with lifted cards) was a private artifact with a slider of ambient light.

### The numpy engine reads the cells as arrays, `feat/scoring-arrays` (2026-12-09)

- **Changed:** with `SCORING_ENGINE=numpy` the probability layers read each cell's days as one row of arrays (`SqlCellStore.loaded_cells_climate_arrays`, `array_agg` ordered by date, numbers cast to float8) and pick the usable days over them (`services/layer_arrays.py`, `prepare_arrays`: the rules of `prepare_climate`, forecast chain included). No ORM row or `ClimateDay` is built. With `python` nothing changes.
- **Why:** after F4a most of what was left was building ~66,000 objects from the rows. On a laptop (426 cells): the excellent layer 0.36 s → 0.11–0.17 s, a species 0.34 s → 0.10 s, every answer equal to the Python engine's.
- **Tests:** `test_layer_arrays.py` (random cells with holes, incomplete and stale forecast days against `prepare_climate`; both layers from arrays against Python from rows; the statement's SQL). `scripts/perf/compare_engines.py` reads as each engine does and prints both reads' time.

### numpy engine for the map's scoring layers, `feat/scoring-numpy-engine` (2026-12-09)

- **Added:** `services/scoring_v2_np.py`, the v2 index over arrays: every (cell, elevation) of a layer and every species scored in one pass, the same integers as `scoring_v2` (same order of every float operation; the exponentials through `math.exp`). `excellent_layer` and `species_layer` take `engine=`; the setting `SCORING_ENGINE` (`python` by default, or `numpy`) picks it and the `layer … computed` line says which. `numpy>=2.0` is now a dependency.
- **Why:** the score stage of a date not stored takes 23–26 s on Render's 0.1 CPU. On a laptop, with the local database's 426 cells: the excellent layer 1.0–1.8 s → 0.36 s, a species 0.7 s → 0.34 s, every answer equal. What remains is mostly building the climate objects from the rows (F4b).
- **Tests:** `test_scoring_v2_np.py` (random places with gaps, short history and shifted elevations, the four golden zones over a season, frost/heat/shock, humidity out of range, the generic model, both layers' whole answers over stored days and the forecast). `scripts/perf/compare_engines.py` compares both engines on a real database.
- **To flip:** `SCORING_ENGINE=numpy` in Render after the deploy (saving redeploys); back to `python` the same way.

### The default map keeps its last day with data, `fix/layer-window-key` (2026-12-08)

- **Fixed:** the last day with data and the last day that can be asked (`_recent_reference`, a read of the last 30 days of every cell) now live in `layer_cache.keys` instead of the 64-answer cache. A run of other dates (the species backfill) pushed it out, and the default excellent map paid that read again: `key=1.1–2.6 s` of 1.6–3.1 s in Render's `layer excellent served` lines after F2's deploy. Test: `test_a_run_of_other_answers_does_not_push_out_the_last_day_with_data`.
- **Docs:** F1 and F2 move to «Done» in [`observatory-free-speed-plan.md`](memory/observatory-free-speed-plan.md) with F2's figures from Render's log (a species from memory 0.13–0.14 s); local sessions read Render's events and logs with a read-only key (`pending.md`).

### Backfill script logs in again after a 401, `fix/backfill-relogin` (2026-12-08)

- **`scripts/perf/backfill-answers.mjs` logs in again, once, when a request answers 401.** The token lasts about an hour and a species run takes longer: on 2026-12-08 74 requests were answered 401 and not stored until the run was repeated. Documented in `scripts/perf/README.md`; `memory/pending.md` records the final state of the species backfill (469 final species rows, 4.2 MB, and 168 excellent rows, 5.6 MB, against the 60 MB cap).

### Lighter hits of the map layers, `feat/layer-light-hits` (2026-12-08)

- **Changed:** an answer of the map already in memory no longer queries the climate tables. `data_signature` (two full scans of the history table, ~2 s on Render) and the excellent species list are remembered per process for 60 s; the signature is forgotten when this process writes rows or marks a cell loaded. The loaded cells and the rows' fingerprint that make the key of a stored answer are remembered under the signature (`layer_cache.keys`, apart from the answers).
- **Changed:** the probability, excellent, rain, temperature and wind layers return their JSON directly, skipping FastAPI's `jsonable_encoder` walk (6–7× less time writing a large answer on a laptop). Same body.
- **Added:** a `layer <x> served: …` log line with the stages and the total of an answer that was not computed, next to the `computed` one.
- **Why:** the default map took ~6 s from memory in production (F2 of [`observatory-free-speed-plan.md`](memory/observatory-free-speed-plan.md)). A write from outside the server (a script from the Mac) now shows on the map within a minute.

### Liveness probe for Render's health check, `fix/render-liveness-check` (2026-12-08)

- **Added:** `GET`/`HEAD /api/v1/live`, which answers `{"status": "ok"}` with no database and no dependencies (`no-store`). Render's health check moves to it; `/api/v1/health` keeps its checks for UptimeRobot and the status indicator.
- **Why:** Render restarted the instance when `/health`'s five-plus queries missed its 5 s check during a map-layer scoring on the 0.1 CPU instance (2026-12-06 00:45 and 00:53 UTC, 2026-12-07 09:28 UTC), losing the in-memory answers and the request in flight (502).
- **Docs:** spike [`observatory-speed-spike.md`](memory/archive/observatory-speed-spike.md) (a numpy port of the scoring, same scores, 21× faster on a laptop) and plan [`observatory-free-speed-plan.md`](memory/observatory-free-speed-plan.md) (tasks F1–F10, free only; this is F1). The closed speed documents (layer-speed PRD, stored-answers PRD and plan, speed roadmap, the spike) move to `memory/archive/`, so `memory/` holds only what is to do or in progress.
- **Workflow:** «Integra y sube» — after one yes to «¿Integro y subo?», Claude commits, pushes, opens the PR into `main` and squash-merges it once its checks are green; it stops on a failed check, a conflict or a review asking for changes (`CLAUDE.md`, `system/workflows.spec.md`, `system/agents.spec.md`, `fungus-branch-close`).

### Backfill script pause, `chore/backfill-pause` (2026-12-08)

- **`scripts/perf/backfill-answers.mjs --pause S`** waits S seconds after every date the server had to compute (> 2 s), so the 0.1 CPU Render instance can answer its health check between two scorings: the species run of 2026-12-07 ended in a 502 when the health check timed out (5 s) and Render restarted the instance. Documented in `scripts/perf/README.md`; `memory/pending.md` records the state of the backfills (excellent set done to 2026-10-28, species partial) and what is open.

### Cell refresh heals days stuck as provisional, `fix/cell-stale-forecast-rows` (2026-12-07)

- **`refresh_recent` goes back to the cell's oldest `forecast` row older than its window** (`SqlCellStore.oldest_forecast_date`, up to `MAX_HEAL_DAYS` = 60 days), instead of only the last 10 days. A cell that missed the refreshes after a day kept it as `forecast` for ever, and then no later date could be a final stored answer (86 rows from 29 Oct, 2 Nov and 7 Nov did exactly that). They heal at the next refresh, with no SQL.
- Cost: one archive request of a few weeks for the cells that have such rows, once.
- Tests: `TestStaleForecastRows` and `TestOldestForecastDateSql` in `test_cell_provider.py`.

### Memory in the layer log, `fix/layer-memory` (2026-12-08)

- **The line `layer ... computed` carries `rss_mb` and `peak_mb`** (`layer_timing.memory_mb`: `VmRSS` of `/proc/self/status` and `ru_maxrss`). On 2026-12-08, after 26 excellent layers in a row, Render killed the instance for memory (`oomKilled`, 512 MiB). An excellent answer is ~454 KB of JSON and ~1.4 MB as Python objects (measured with `tracemalloc`), so the cache of 64 entries alone is at most ~90 MB: the log tells how much each computation leaves behind before the cache or the allocator is changed.

### Cell refresh: own hour and retry after Open-Meteo's limit, `fix/cell-refresh-retry` (2026-12-07)

- **The night of 2026-12-07 the cell refresh did nothing:** at 00:40 UTC Open-Meteo answered «Hourly API request limit exceeded» to the first call (`pending=424 stopped=rate-limit`) and nothing tried again until the next night. Our own calls that hour were ~250 (~500 weighted) against a limit of 5,000, so the hour was spent by others on the shared egress IP.
- **The cell refresh moves to 01:10 UTC** (`CELL_REFRESH_CRON_HOUR` 1, `CELL_REFRESH_CRON_MINUTE` 10): ingest (00:05) and weather refresh (00:30) keep the first hour, the cells get their own. The start-up recovery uses the same slot.
- **Retry:** a run stopped by the limit is tried again five minutes into the next hour (`next_retry_at`), up to `CELL_REFRESH_MAX_ATTEMPTS` (3), and only on the cells not refreshed today (`refresh_all(since=...)`). The day series and the warm-up are skipped when a limited run refreshed nothing.
- **Backfill rule:** `backfill-answers.mjs` now refuses to run between 00:00 and 02:00 UTC (was 00:00–01:00).
- Tests: `test_layer_weeks_router.py` (retry), `test_cell_ingest.py` (`since`, `next_retry_at`), `test_ingest.py` (schedule).

### Stored layer answers, species of the season, `feat/stored-answers-species` (2026-12-07)

- **Precomputed species** (`services/layer_precompute.py`, list in `app/data/precomputed_species.json`): sep, the two rovellons, rossinyol, two cantharelles and the fredolic de pi, each only in its strong months (at most four). The start-up and post-refresh warm-up asks their default date through the table when its month is in the window (not with the table off); `backfill-answers.mjs --popular [--only ids]` fills the past. About 11 KB a date, ~1.3 MB a species and year.
- **These species are outside the cap** (`LayerAnswers(protected=...)`: the 60 MB neither counts nor evicts them).
- Why: filtering by species in production took ~49 s (35 s queued behind other computations, ~9 s scoring); only the excellent set was precomputed.
- Tests: `test_layer_precompute.py`, `test_layer_warmup.py`.

### Stored layer answers, S1 — the table and its store, `feat/stored-answers` (2026-12-06)

- **Migration 029, table `layer_answers`:** one row per layer (`excellent` or `species`), species id (null for the excellent set), date scored and key hash, with the answer's JSON gzip-compressed in a `bytea` column, its size, `final`, `created_at` and `last_used_at`. Unique on the four key columns with `NULLS NOT DISTINCT` (the excellent set has no species id), a check that only the excellent set has a null species, an index on `last_used_at`, row level security on. A cache: it starts empty and can be emptied. Applied by the deploy at start-up, no manual SQL.
- **`services/layer_answer_store.py`:** `get`, `put` (insert or replace), `total_bytes`, `evict_to` (deletes the least recently used rows of the species layer until it fits; the excellent set is outside the cap) and a `last_used_at` written at most once a day per row. The gzip header is pinned, so the same answer is always the same bytes; a NaN is refused; an unreadable row reads as a miss.
- Nothing reads or writes the table yet: the read path is S3. No endpoint, no behaviour change.
- Tests: `test_layer_answer_store.py` (codec, touch rule, model, migration, SQL). Also run against a throwaway local Postgres 16 (migration up and down, one row for the excellent set, the check, touch after exactly a day, eviction order), which caught a boundary slip in the touch guard (`<` against `<=`).

### Stored layer answers, S2 — final-date rule and key, `feat/stored-answers` (2026-12-06)

- **`services/layer_answer_key.py`:** `is_final` (a past day, the data reaches it, no row of the window the layer reads is a forecast), `fingerprint_window` and `answer_key`, a hash of the scoring version, the layer's constants, the species records, the loaded cells and the fingerprint of the rows. `ANSWER_VERSION` is raised when the layer's answer changes with no new `MODEL_VERSION`.
- **`SqlCellStore.rows_fingerprint`:** one aggregate over the loaded cells' rows of the window (count, last day, any forecast, digest of the values the model reads). A download of the same values does not change it (the nightly refresh rewrites the last 10 days); a filled or corrected day does. 28–46 ms for 45,792 rows on a local Postgres.
- Still not read by any endpoint (S3). No migration, no behaviour change.
- Tests: `test_layer_answer_key.py`.

### Stored layer answers, S3 — the read path, `feat/stored-answers` (2026-12-06)

- **`/probability` and `/probability-excellent` answer a final date from memory, then the table, then the computation.** The computing request writes the table after the response. What is stored is the answer without `date`, `last_data_date`, `max_date`, `forecast_from`, `basis` and `clamped`: they are worked out when it is read (from the last 30 days, once per day and state of the data), so the JSON is the same as before.
- A failure of the table or of the fingerprint is logged and the layer is computed as before. The default date and any date from today on are not stored (S4, S5). `LAYER_ANSWERS_ENABLED=false` turns it off.
- No migration beyond 029, no new endpoint, no change in the answer. The first map load of the day is not improved yet.
- Tests: `test_layer_answer_path.py` (the split and the reference dates; first ask, restart, memory, a corrected day, a forecast row, a failing table, another day's fields; the excellent set and a species apart).

### Stored layer answers, S4 — slots for the dates that are not final, and the cap, `feat/stored-answers` (2026-12-06)

- **Every date that is not final is kept in the table as well:** the default one (the last day with data), the last week and today up to +7. Each is a slot with the whole answer, under a key that holds the day and the state of the data, so it is served only while neither changes: the nightly refresh retires it, a restart or a deploy does not. Writing a slot replaces the older ones of the same layer, species and date and drops those not read for 2 days. The first to ask pays the computation and the rest read it.
- **No date asked is the last day with data** and shares its answer with asking for that date.
- **Cap:** `LAYER_ANSWERS_CAP_MB` (60 by default) on the species' layer, final answers and slots together; over it the least recently used go. The excellent set is outside it.
- Tests: slots, purge and cap in `test_layer_answer_store.py`; `slot_key` in `test_layer_answer_key.py`; the default date, a day ahead, new data, the next day and equality with the answer without the table in `test_layer_answer_path.py`.

### Stored layer answers, S5 — the warm start goes through the table, `feat/stored-answers` (2026-12-06)

- **The warm start stores the default date's excellent layer** (the write is awaited there, since no response is sent), and at every start-up it first looks for it in the table: after a restart, with the day and the data unchanged, it reads it and computes nothing.
- The log says where an answer came from: `read from the table` or `computed (slot|final, to be stored)`.
- Tests: `test_layer_warmup.py` (the table handed in, the write awaited, the table off, a failing write).


### Stored layer answers, S6 — backfill script and docs, `feat/stored-answers` (2026-12-06)

- **`scripts/perf/backfill-answers.mjs`:** asks `/probability-excellent?date=` for each date from 2025-01-01 (newest first by default) so the API stores the final answers; it writes nothing itself. `--from`, `--to`, `--order`, `--stop-after-empty`, `--dry-run`; stops at the first 5xx; refuses to run between 00:00 and 01:00 UTC. See `scripts/perf/README.md`.
- **An answer with no scored cell is no longer stored** (dates before the data starts): nothing worth keeping, and cheap to compute again. Test in `test_layer_answer_path.py`.
- Docs: `docs/backend_architecture.md` (table, read path, slots, `LAYER_ANSWERS_ENABLED`, `LAYER_ANSWERS_CAP_MB`), roadmap section 11.
### Faster map layers, cut 1 — requests and caches, `feat/speed-requests-caches` (2026-12-05)

- **Day bar:** the four map layers (Condiciones, rain, temperature, wind) wait 300 ms after a day change before asking, so a scrub asks only where it stops (`useDebouncedValue`, `LAYER_DATE_DEBOUNCE_MS`). The layer reads «loading» during the wait.
- **Scoring layers one at a time:** `probability` and `probability-excellent` go through `layer_cache.compute_once`: one computation at a time, the same date asked twice is worked out once (the second finds it remembered), and a request whose client has already gone (the browser aborted) is dropped when its turn comes (`499`). Measured before (`scripts/perf/baseline/2026-12-05/`): five dates scrubbed back cost 31–43 s each, queued, on Render.
- **`Cache-Control: private, max-age=3600`** instead of `public` on cached GETs: the answers need a login.
- **`GET /health` says when the process started** (`started_at`, `uptime_s`): a change between two probes is a restart, after which the answer cache is empty and the first map load is slow. The perf harness prints it before each cold run.
- Tests: `test_health_started_at.py`; `test_layer_cache_once.py` (once per key, one at a time, a gone client dropped, a failure not remembered).
- **Why it matters, seen in production on 2026-12-05:** moving the day bar asked three dates in a few seconds; the server worked all of them out at once, the scoring of one starved the reading of rows of the next (`load` 3 s → 24 s) and the last answer took 52 s against ~30 s of a date asked alone. The log line of each computation now also says `queue=`, the time spent waiting for its turn.

### Faster map layers, cut 2 — warm start, `feat/speed-requests-caches` (2026-12-06, T3 of the speed epic)

- **The map's default layers are worked out right after the nightly cell refresh and after a start-up** (`services/layer_warmup.py`, called at the end of `_scheduled_cell_refresh` and `_startup_cell_refresh`): the excellent edibles, rain (7 d), temperature and wind, for the day the page asks when it sends no date. They use the endpoints' own functions, so the keys are the same and the first visit finds them in the answer cache. Measured before: the first map load of a day cost 25–37 s (`scripts/perf/baseline/2026-12-05/cold-real-report.md`).
- One layer at a time, each on its own (a failure is only logged); off with `OBSERVATORY_LAYER_WARMUP=false`. No migration, no new endpoint.
- Not covered: a date other than the default one (the day bar still computes it the first time), and the hours between 00:00 UTC (the day changes, so the key changes) and the end of the refresh.
- Tests: `test_layer_warmup.py`.

### Added — stage timing of the scoring layers (2026-12-05, `chore/layer-timing`, #230)

- `probability-excellent` and `probability` write one log line per real computation (none for an answer from the cache): `layer excellent computed: species=… signature=… load=… score=… total=… cells=… rows=…`. Production's first lines: score 23 s, load 3.5 s alone.

### Changed — faster `scoring_v2` for the map's layers (2026-12-05, `feat/scoring-v2-level1`, T4 of the speed epic)

- **Same model, same numbers, about 2.8× less time per layer.** A cell's days are read and windowed once per layer and only shifted (temperatures and humidity) for each elevation band, instead of being read from the stored rows again for every band. `ClimateDay.from_row` has no generator, `correct_day` builds the day directly instead of `dataclasses.replace`, and `_activation` reads the fruiting curve from two tables computed once.
- **Measured on 2026-12-05** (Claude's machine, synthetic cells with gaps and forecast, 5 species, 3 dates): 423 cells 7.04 s → 2.54 s; 60 cells 0.98 s → 0.36 s; the answers are byte-identical to `HEAD`'s. Render's 0.1 CPU is not measured: to check after the deploy with `map-old-date` on dates the server does not have in memory.
- **Not touched:** the observed zone. Its six endpoints use 50 ms of calculation together (44 ms the species list), so its 2.5–3.7 s are waiting (cell and rows, elevation, land cover), not scoring: see `decisions.md`, same date.
- **Tests:** 27 new ones (prepared window against preparing every band, past, today and forecast dates; `correct_day` against `replace`; curve tables; `from_row`). No migration, no endpoint change, no new setting.

### Epic summary — corner content, `feat/corner-field-data` (2026-12-04, v7.11.0)

- **A corner is now written like a short article:** a markdown description (10,000 characters; titles, lists, tables, links, a highlighted «Bloque»), up to 15 photos, a description on each photo, photos placed inside the text (full width, left or right), a header photo with the title over it, and its own labels («etiquetas»).
- **Summary views and the corner's own view:** the zone's card and the map's panel show a summary (header or name, species, labels, two lines of the description) that is one call to action to the corner's dialog; «Editar» lives only inside it. The dialog has an address of its own (`?rincon=<id>`, `&editar=1`), so a refresh, a link and Back work. Choosing a corner in «Mis rincones» opens its zone with the dialog over it.
- **The form:** name and kind on one row, the editor first, then photos, species and labels, a sticky footer, a local draft that survives a refresh.
- **Back end:** migrations `026` (`is_header`), `027` (photo `description`) and `028` (`saved_point_labels`), all applied by the deploy; `GET /observatory/saved-points/labels`; `labels` on create and update; `has_header` on the corner. No new variable or service; scoring unchanged. `corner_photos_max_per_corner` defaults to 15.
- **Front end:** `Markdown` renderer with safety tests (the first front-end tests: `npm test`, vitest), `MarkdownEditor`, `PhotoPicker`, `CornerHeader`, `CornerBrief`, `CornerLabelPicker`, `LabelTags`; new dependencies `react-markdown`, `remark-gfm`, `vitest`. New tokens `--ui-pill-*`, `--label-tag-*`, `--btn-on-card*`, all on `/admin/design-system`.
- **Left for later:** renaming or deleting a label everywhere, the label filter in the Zonas tab, uploading photos before saving a new corner, the field data (months, ground, aspect, access, last visit), the photos placed in the text on the map's small panel.

### Changed — the edit-corner form as a whole (2026-12-04, `feat/corner-field-data`, T8b)

- **Name and kind on one row** (the kind is a select with its pin; it drops to its own line on a phone), the description editor taller (10 rows), the full-screen button to the left of the write/preview switch, and the species picker showing the mushrooms' photos.
- **Sticky footer** fixed at the bottom at any scroll on desktop and on the phone's sheet (two CSS variables from `ObsModal`); **no field takes the focus on opening** and the dialog is not scrolled down.
- **Labels lose the «#»** (`--label-tag-mark` removed). **The corner's preview** has no pin or kind over the title and no «Mis rincones» link (it lives at the foot of the dialog); «Ver datos en tabla» and the zone card's buttons use `--btn-on-card`, lighter than `--btn-secondary`.
- **A corner chosen in «Mis rincones»** opens its zone with the corner's dialog over it.
- **The corner's summary card changes by its own width** (a container query, not the page's layout): from 500 px with a header photo the photo is a column on the left, rounded on its right side, and the text goes beside it; narrower, the band is on top and rounded below. It fixes the tall card on a tablet's one column.
- **The header can be changed from the form:** a tile above the photos shows it (a press opens the viewer) with «Cambiar», or offers «Elegir cabecera» when there is none; both open a strip with the corner's photos to choose from.
- **Tried by Marcos in the browser.**

### Added — own labels on a corner (2026-12-04, `feat/corner-field-data`, T8)

- **Labels («etiquetas»):** up to 10 per corner, 30 characters, 200 distinct per user; kept as written, compared without case or accents. A field with suggestions from the user's own labels in the form, tag-shaped pills on the dialog, the summary and the list's cards, a filter group in «Mis rincones» (OR inside, AND with the rest) and a click on a label that opens the list filtered.
- **Back end:** migration `028` (`saved_point_labels`, RLS on), `labels` on create and update, `GET /observatory/saved-points/labels` (the vocabulary; not used by the front end yet).
- **Tried by Marcos in the browser,** dark and light.

### Added — local draft of the edit form (2026-12-04, `feat/corner-field-data`, T4b)

- **The form's unsaved state is kept in `localStorage`** (per user and corner) and comes back after a refresh with a «Recuperado» line and «Descartar borrador»; `beforeunload` warns; cleared on save, discard and logout. Photos are not part of it. No server autosave.

### Added — the corner's summary views and its own address (2026-12-04, `feat/corner-field-data`, T7b)

- **The zone's card and the map's panel show a summary** that opens the corner's dialog; «Editar» is only inside it. The dialog is `?rincon=<id>` (`&editar=1` for the form), read once when a page opens on a link; a corner that is not the user's loses the parameters.
- **Tried by Marcos in the browser:** open, refresh, edit, refresh, Back.

### Added — «Bloque» and a description on each photo (2026-12-04, `feat/corner-field-data`, T7c, T7d)

- **«Bloque»:** a button that writes a markdown quote, drawn as a highlighted card (`corner-note`).
- **A description per photo** (migration `027`, 300 characters, `PATCH` photo): shown under the picture in the viewer, editable in place and in the photo picker, and used as the caption where the photo is placed in the text.
- **Tried by Marcos in the browser.**

### Added — a header photo band and photos inside the description (2026-12-03, `feat/corner-field-data`, T5, T6, T7)

- **«Insertar foto»** in the editor (picker with full width, left, right; «Aplicar» on a photo already placed; separator and «Seguir debajo de la foto»), photos drawn in the card, the dialog and the preview.
- **The photo marked as header** becomes a band with the pin, kind and name over it; `has_header` in the corner's answer reserves the band so nothing jumps. No migration (it reads 026).
- **Tried by Marcos in the browser.**

### Added — an editor for the corner's description (2026-12-03, `feat/corner-field-data`, T4)

- **The «Notas» field of «Guardar rincón» / «Editar» is now «Descripción», with a bar of buttons** (bold, italic, titles 1, 2 and 3, bulleted list, numbered list, link, table), a «Escribir» / «Vista previa» switch (the app's own `Tabs`) and a **full screen** mode. The buttons write standard markdown, so typing `**negrita**` gives the same; Ctrl/Cmd+B, I and K work too.
- **Limit raised from 2,000 to 10,000 characters** (back end and front end): a description is written like a short article. At the limit a **warning (amber) notice appears under the text for a few seconds** (typing, pasting or a button that would add marks); the buttons that take marks off still work.
- **Undo and redo** in the editor (own history: buttons, Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z), and **a question before closing the form with unsaved changes** (×, Esc, outside, the phone's handle): «¿Descartar los cambios?».
- **Tables** in the description (GFM, `remark-gfm`, new dependency), drawn in the card; `#` and `##` have their own sizes.
- **Not seen by Claude:** the editor in a browser (clicks, selection, the bar at 360 px, the light theme).

### Added — a corner's description is read as markdown (2026-12-03, `feat/corner-field-data`, T3)

- **The description of a corner («notas») is rendered as markdown** in the corner's card, its dialog and the map's small panel: bold, italic, bulleted and numbered lists, titles and links. It is what other users will read once a corner is public, so it is **safe by construction**: no raw HTML, links only `http(s)` and opened in a new tab, no images from a URL; the only image is the corner's own photo, written `![](foto:<id>)` (shown from T5 on). Notes written before keep their look (a single newline is a line break).
- **Front-end tests for the first time:** `npm test` (vitest) with 52 tests on the renderer and its safety, including hostile text. New dependencies: `react-markdown` and, for development, `vitest`.
- **Not seen by Claude:** the card, dialog and panel with a formatted text; the editor that writes it comes in T4.

### Added — a corner's header photo, in the gallery (2026-12-03, `feat/corner-field-data`, T2)

- **A photo can be marked as the corner's header** from the photo viewer («Usar como cabecera» / «Quitar de cabecera»; a «Cabecera» label shows on the marked one). At most one per corner; marking another moves the mark; the order of the photos does not change. The first photo of a corner without photos is marked by itself; deleting the header leaves the corner without one. The header is shown on the card in a later step (T7).
- **Back end:** migration `026` (`saved_point_photos.is_header`, a partial unique index so two headers cannot exist), `PATCH /saved-points/{id}/photos/{photo_id}` accepts `is_header` (alone or with `species_ids`), the photo list returns it.
- **Migration 026 goes with the deploy** (applied at start-up).
- **Checked against a real Postgres (local):** migration 026, the header marks and a race of three concurrent requests (always exactly one header).
- **Tried by Marcos in the browser** (local): the header was set from the viewer and stored. **Not seen by Claude:** how the button and the label look.

### Changed — a corner holds up to 15 photos (2026-12-03, `feat/corner-field-data`, T1)

- **15 photos per corner** (was 5): `corner_photos_max_per_corner` defaults to 15 and the front end's `PHOTOS_MAX` is 15, so the counter reads `n / 15`, the «add» slot and the overflow messages follow. The strips already scroll sideways, so the layout is unchanged. The daily limit of 30 uploads per user is unchanged.
- **Back end:** a test fixes the default (15 photos in, the 16th answers 409 and the positions are 0–14). No migration. If `CORNER_PHOTOS_MAX_PER_CORNER` is set in Render it overrides the default: remove it or set it to 15.
- **Not seen by Claude:** the corner's card, form and viewer with 15 photos, on a phone and on desktop.

### Epic summary — colour palette and design system, `feat/design-system` (2026-12-03, v7.10.0)

- **A palette instead of loose colours:** three ramps (`--stone-*`, `--olive-*`, `--ground-*`), semantic tokens that point into them, and fixed tokens for what must not follow the theme. Every UI colour of the app (outside `articles/` and `components/admin/`) is a token or a literal with a comment saying why (Leaflet, raster scales, black and white alphas, illustrations). The rules are in `system/project.spec.md`, «Design system».
- **`/admin/design-system`** (admin only): the ramps, the tokens by role in dark and light, the Observatory's real components, the rest of the app's and a live contrast table.
- **Look, in dark:** the retune (olive, page gradient, glass, modal), three surfaces (stone, olive, ground), the secondary-button system, `BigCta` for «Observar zona» and «Ver ficha», score colours with a white ink and a darker set for small pills, edibility badges in the score tones, the rain chart in the map's colours, a lighter gold.
- **Look, in light:** tinted sheets (green and earth at 38 % over the cream), earth-toned months, olive buttons from the ramp, a darker positive green.
- **Cleaned up:** `--surface-filters` and `--map-bar-surface` removed (aliases); `--map-gold-rgb` and `--map-earth-rgb` renamed `--gold-rgb` and `--earth-rgb`.
- **Front end only:** no back-end change, no migration, no new data, variable or service. Scoring unchanged. The stale colour generator is not fixed (it stays in the shared-package epic).
- **Known and listed on the page:** contrast under 4.5:1 for gold and muted text on the ground and for some light texts; status colours are tokens, not a ramp. Not migrated: `articles/Micorrizas.jsx`, `components/admin/` and the mobile app.

### Changed — the rest of the app's colour literals as tokens (2026-12-03, `feat/design-system`)

- **No visual change.** The greens (`#4a7c59`) and ambers (`#d97706`) of the spinners, success and warning icons, borders and notices use `--color-green-f` and `--color-warning`; the species' icons, the placeholders, the gallery and the infographic use fixed tokens (`--earth-rgb`, `--gold-rgb`, `--ink-warm-rgb`, `--sand-rgb`, `--infographic-bg`, `--select-option-bg`, `--heatmap-*`). Black and white alphas, the Google logo and the Leaflet hex stay literal, each with a note.
- `--map-gold-rgb` and `--map-earth-rgb` are now `--gold-rgb` and `--earth-rgb`.

### Changed — palette decisions: lighter gold, light olives on the ramp, a darker positive green (2026-12-03, `feat/design-system`)

- **Dark:** the accent gold `--color-coffee-light` is `#d4b57c` (was `#c4a06b`; 5.3:1 on stone). The switch «on», the count badge and every gold text follow. `--ui-nav-active-text` is `--color-muted`.
- **Light:** `--nav-active` and `--color-bar-hover` are the ramp's `olive-500` (`#6a7443`, was `#667739`), and the olive buttons on cards follow. `--ui-accent-positive` is `#047857` (5.1:1 on the cream, was 3.5:1).
- The kind label of a saved corner in the point's sheet is cream, not gold (gold does not reach 4.5:1 on the ground).
- `/admin/design-system` lists the status colours as a group.

### Changed — Observatory colours as tokens, duplicate tokens merged (2026-12-03, `feat/design-system`)

- **No visual change.** The hex and `rgb()` literals of `components/observatory` and `styles/map.css` that follow the design are tokens: the chart colours (`--chart-*`), the map's fixed ink, gold and controls (`--map-ink`, `--map-gold-rgb`, `--map-earth-rgb`, `--map-control-bg`), `--color-white`, `--cta-arrow-bg` and `--ink-dark`. Black shadows, the Leaflet markers, the temperature scale's channels and the big call to action's scenes stay literal, each with a comment.
- **Merged:** `--surface-filters` (use `--surface-olive`) and `--map-bar-surface` (use `--map-surface`) are gone. Every custom property resolves to the same value as before in dark and light.
- `/admin/design-system` lists the new tokens.

### Changed — light theme: three coloured sheets, earth-toned months, a new «Ver ficha» icon and the save buttons (2026-12-03, `feat/design-system`)

- **Light surfaces, as in dark:** `--surface-olive` (the species' sheet and the zone's filters, now also `--surface-filters`) is the green at 38 % over the cream; `--surface-ground` (the point's sheet) is the earth (`--ground-500`) at 38 % over the cream; `--surface-featured` (the saved-corner card) is that earth, with `--ground-600` for its button. Opaque, the bar stays cream. The design page's contrast rows follow.
- **Card arrow:** on the saved-corner card (`.cta-big--card`) the arrow button is the theme's own ink at 15 % (cream in dark, dark in light), not white. The stone call to action keeps white.
- **Season strip:** the fruiting months are earth (`bg-coffee-light`, dark ink; white in light), the others a much more transparent veil. The carousel's season scene lights its tiles in the same earth.
- **«Ver ficha» icon:** the shield is replaced by a scene of an edible and a toxic mushroom, a tick on a green tile and a cross on a red one (`EdibleScene`).
- **Save buttons** («Guardar rincón», «Seta guardada») are `btn-secondary` (a translucent veil) instead of the bordered `btn-card-outline` (no longer used), and sit above the call to action in the point's sheet and the species' sheet.

### Changed — the rain chart wears the map's colours, and the timeline's window is cream (2026-12-02, `feat/design-system`)

- **Accumulated rain** (the rain tab of the weather chart): the line and its fill take the colour the map's 21-day rain scale gives that many mm (blue up to 40 mm, violet at 60, garnet from 120), as opaque colours; the fill is drawn at 32 % like the score's. The scale's light blue is left out: it reads white on the dark card. The legend's swatch stays plain blue.
- **Timeline window** (`Timeline.jsx`, the strip under the weather chart): the two grips are now filled triangles instead of the ‹ › text, and the grips and the frame above and below are `cream` at 80 % (the legends' text tone; dark ink in light), so the window reads as one control apart from the gold day marker.

### Changed — edibility badges: stronger tint and solid badges in the score tones (2026-12-02, `feat/design-system`)

- The tinted badge's background is 42 % of its band's colour (was 16 %; the neutral «No comestible» 30 %), so «Comestible», «Precaución» and «Tóxica» tell apart. The cream (dark) or dark (light) ink stays above 5:1 in dark.
- `--ui-edib-*-solid` (the badges over photos in `/especies` and the Dashboard) are now the small-pill score fills (`#318462`, `#6b7d2e`, `#897501`, `#ab642c`, `#d2433f`), literals with white ink in both themes; «Precaución» and «Tóxica» are no longer two oranges. `components/observatory/SpeciesCard.jsx` still uses the solid variant but nothing imports it.

### Changed — score colours in dark: white ink, a set for small pills and a lighter map yellow (2026-12-02, `feat/design-system`)

- **Dark scores take a white ink on all five bands** (replaces the dark ink of the entry below). The fills reach 3:1 with white (WCAG large text: `md`, `lg`, `xl`, the calendar, the figures): `#4fa07c`, `#889b4d`, `#ab9202`, `#cc824b`, `#f5645d`; `--ui-score-*-bar` are the same.
- **New `--ui-score-*-fill-sm`** for the 12 px pills (`score-pill-sm`, the thermometer's ± circle), 4.5:1 with white: `#318462`, `#6b7d2e`, `#897501`, `#ab642c`, `#d2433f`. `.score-fill-sm` (in `semantic.css`) applies them; `ScorePill size="sm"` adds it. In light they equal the fills (the dark ink already passes).
- **The map's layer has its own yellow** (`MAP_HEX` in `layerColors.js`, `#e0c11a`): under the satellite's `hard-light` a dark yellow turns into a brown ochre over forest. The legends (layer picker, species sheet, habitat panel, the design page) read `MAP_HEX` in both themes.
- `/admin/design-system` lists the `-fill-sm` tokens and measures the ink on them; the save-corner call to action's scenes use the new colours.

### Changed — the light theme's orange and red of the score, and a typography section (2026-12-02, `feat/design-system`)

- `--ui-score-mid-fill` `#ed9b62` → `#ee8f4f` and `--ui-score-low-fill` `#e67c74` → `#e46a62` in light (pills, thermometer, calendar and bars follow; the dark ink keeps 6.0:1 and 4.5:1). Dark is unchanged.
- **Dark, «Excelente» and «Malo» no longer need a white ink:** the green `#448165` → `#4fa07c` and the red `#a0514b` → `#db726a` (same hue, chroma +25 %, lighter), all five bands now under the dark ink `#2b2a1f` (4.58:1 and 4.56:1). `--ui-score-*-bar` and `BAND_HEX` (the heat layer and its legend) follow; the illustrations of the call-to-action buttons too. The light theme is unchanged.
- `/admin/design-system` opens with a «Tipografía» section (the two families and the twelve real uses with their measured size and weight); the others are renumbered.

### Changed — the saved-corner call to action, the active species' border and the map's ground (2026-12-02, `feat/design-system`)

- **«Guardar rincón» in the observed zone** is now a `BigCta` (the whole card on the ground surface, with a five-scene loop: the pin alone, the species tagged, a note with a pencil, photos, and the place stamped with a heart; the line reads «Recuerda el punto, etiqueta setas, añade notas y fotos») instead of a title, a paragraph and a button. `BigCta` loops 4 or 5 scenes (`cta-big--n5`, 15 s). New string `obsCtaSaveSub` (ES, CA, EN); `obsSaveCardBody` is removed. `BigCta` takes `buttonRef` and `haspopup`. The point's sheet keeps its outline button.
- **The active species' card** (the zone's filters) is outlined in the gold `--color-coffee-light` instead of the olive, which hardly stood out on the olive sheet. The dashed line that marks the forecast on the day bar is now the track's own grey (cream at 25 %): the dashes already say «future».
- **The map's ground** while its tiles load (`--color-bg-deep`) and the unused `--color-bg` point to `--stone-800` instead of two bottle greens.

### Changed — edibility badges follow the score bands (2026-12-02, `feat/design-system`)

- `--ui-edib-*-bg/-dot` are the matching score band's fill (16 % tint, full colour dot), the badge's text is cream (`--ui-edib-ink`, 7.2–10.5:1), and `--ui-edib-*-text` is the band's text tone (the species' name). `EdibilityTag` and the Observatory's species rows now draw the dot. The solid over-photo variant is unchanged. The admin menu gets an entry to `/admin/design-system`.

### Added — `/admin/design-system`, the palette and the real components in dark and light (2026-12-02, `feat/design-system`, T2)

- Admin-only page (lazy route inside `AdminGuard`, as `admin/generator`): the three ramps, the semantic tokens by role with the ramp step each points to, the Observatory's real components on stone, olive and ground, the rest of the app's components, and a contrast table measured live from the browser's computed values (red under 4.5:1, 3:1 for large text). Both themes side by side; the page sets the app to dark while open and restores the user's choice.
- `PointPanel` takes an optional `sample` (an answer in hand, no request to the server) so the page can show it with example data. No colour changes.

### Changed — the palette as three ramps, same pixels (2026-12-02, `feat/design-system`, T1)

- `src/styles/tokens.css` gets `--stone-*`, `--olive-*` and `--ground-*` (steps 50–900), with the anchors measured from the dark theme: stone `#42403a` at 700, olive `#6a7443` at 500, ground `#796a4b` at 500. Colours the app already used keep their step (stone-800 `#383731`, olive-400 `#78834c`, olive-600 `#51543d`, ground-600 `#645639`); the other steps are a first proposal (same OKLCH hue per family), tuned on the design-system page.
- `--surface-stone/olive/ground`, `--surface-featured-action`, `--color-bar`, `--color-bar-hover`, `--color-search-bg` and `--modal-surface` point to ramp steps (`--map-surface`, `--nav-active`, `--surface-filters` and `--surface-featured` follow). No visual change: all 220 existing tokens resolve to the same colour in both themes, checked in the browser before and after.
- Light keeps its own olives (`#758847`, `#667739`) as commented literals until the palette decision (T4).

### Changed — a palette of three families and one look for the map's cards and buttons (2026-12-02, `feat/design-system`)

- **Dark theme retuned:** page gradient, header glass and modal take warm neutral greys; the active tab, the filter chip and the primary buttons are the olive `#6a7443` (`--color-bar`, and `--nav-active` follows it in dark). Buttons on `bg-bar` hover with the new `--color-bar-hover`, not a hardcoded gold.
- **Three families, as in the observed zone:** *stone* `#42403a` (the map's navigation and its cards: rail, tabs, panels, Vista, zoom, search, the phone's bar; `--map-surface`, `--map-bar-surface`), *olive* `#51543d` (the active species' sheet and the zone's filters; `--surface-olive`, `--surface-filters`) and *ground* `#796a4b` (the point's sheet and the saved corner; `--surface-ground`, `--surface-featured`). Light keeps one surface for the map's cards.
- **Modals:** the dialog is opaque stone `#383731` with a soft shadow, over the page's gradient at 90 % (`--modal-surface`, `--modal-shadow`, `--modal-overlay`; shared through `MODAL.surface`).
- **Buttons, one system:** `.btn-secondary` (a dark veil, 18 %, 44 px, `0.5rem`) for the secondary actions and selects; `.field-veil` for the search field (no border at rest, 2 px ring on focus); `.btn-card` / `.btn-card-outline` (translucent white, 15 %) for the buttons on the point's and the species' cards; the round ‹ › arrows are one component (`RoundArrow`, black at 8 %, a sharper chevron). The `rounded-xl` buttons, fields and selects of the other pages and modals take `0.5rem` too, and the translucent-white `glass` buttons the veil.
- **Scores softer in dark:** the five band colours at 80 % of their chroma (`#448165`, `#9eb263`, `#ccab54`, `#d58b54`, `#a0514b`); «Regular» takes the dark ink. The chart's lines and band names, the day selector's bars, the map's heat layer and its legend use the same hues (`layerColors.js` `BAND_HEX` changes together with the tokens).
- **Text cream a little lighter in dark:** `#f4ebe1` → `#f8f2ec` (contrast on the ground card 4.48 → 4.75).

### Added — a call to action with its own look: «Observar zona» and «Ver ficha» (2026-12-02, `feat/design-system`)

- `BigCta` (a stone block with a small illustration, the title in the display face, a line and an arrow) replaces the plain buttons in the point's card and the species' sheet. The illustration is a loop of four scenes (the map, the score, the calendar and two weather day-cards for «Observar zona»; the mushroom, a species' card, the season and the edibility shield for «Ver ficha»): each card falls in from above with a fade, stays in the middle and keeps falling out. On entry the text rises and then the arrow slides in. With «reduce motion» the first scene is drawn still.
- New strings `obsCtaObserveSub` and `obsCtaFichaSub` (ES, CA, EN). The secondary button («Guardar rincón», «Seta guardada») is full width under it.
- PRD of the epic: `memory/design-system-prd.md` (ramps `stone`, `olive`, `ground`, an admin page `/admin/design-system`; not started).

### Added — the forecast's chance of rain on the point's forecast card (2026-12-01, `feat/observatory-precip-probability`)

- **Stored:** Open-Meteo's `precipitation_probability_max` was already requested for the forecast and thrown away for cells. Now `climate_cell_history.precip_prob_pct` (nullable integer, migration 025) keeps it for forecast days; archive days and days stored before the migration stay null. No new Open-Meteo request or variable.
- **Shown:** each forecast day on the point's forecast card writes `· 70 %` (muted) next to the millimetres, and the day's spoken label adds «probabilidad de lluvia 70 %» (ES, CA, EN). Past days show nothing; a 0 % is shown. `/point/forecast` returns `precip_prob_pct` per day (not altitude-corrected).
- **Not used by** the layers or the scoring (`climate_statement` and the layer queries do not read it).

### Changed — the observed zone's readability: score pills, header, filters and chart timeline (2026-11-30, `fix/observatory-zone-readability`)

- **Every score is a pill:** the figure on its band's solid colour (`ScorePill`, tokens `--ui-score-*-fill` / `-ink`): the soft tones the thermometer's scale showed, a set per theme (the theme's ink in light; in dark, white except on «Buena» and «Muy buena»), with a clearer yellow for «Buena» and a lime «Muy buena» in both; the light ones are lighter tones of the dark ones. Thermometer and its factors, species list, point card, chart tooltip and table, saved corners, zone card and zone modal, Dashboard. In light, figures written in the band's colour were hard to tell apart.
- **Calendar:** a day is filled with its pill's colour; estimates and the days of other months take a tint of it. A score no longer changes the strength of the fill.
- **Observed zone, from 1024 px:** the layer's header stays put, and once the thermometer's card has scrolled away it shows the score, the band and the day; tapping it goes back to the top. Under 1024 px the header behaves as before.
- **«Zona filtrada por»** is a heading drawn like the zone's name in the header (title font, bold, 22 px) wherever the filters are (right column, bottom sheet, floating button and side panel), so that they read as a block, with 8 px down to a filter's pill. To make room: the sheet's closed bar goes from 76 to 96 px, the floating button from 56 to 80 px and the side panel's head from 56 to 76 px.
- **Searching a species in the bottom sheet:** with the focus on the field, the middle height (58 % of the screen, at least 440 px) grows to the fully open one; it goes back when a species is chosen or the field loses the focus. Fully open it stays as it is. Clearing the text keeps the focus on the field.
- **The chart's timeline also shows under 640 px** (the zone time epic had left it out on phones), and on every size the window's dates and «Volver a hoy» sit under it. The strip is as wide as the chart's plot (the window's handles stick 14 px out of it).
- **The chart's marker stays inside the timeline's frame:** the frame covers every day the chart draws (the chosen window and the days after it, up to the strip's end), and the line under the strip says those dates, as «20 días + 21 por delante» when some are past the last day with data. Shortening the window never leaves the marker before it.
- The thermometer's scale takes its own line when it would be narrower than 22rem.
- **Score bars** (thermometer scale and factors, zone cards, saved corners) take the pill's colours. The chart's lines and the map's colours are unchanged. Front end only.

### Epic summary — one date for the whole observed zone, `epic/observatory-zone-time` (2026-11-30, v7.9.0)

- **One date for the observed zone:** a slider that stays in sight (right column, bottom sheet or side panel, with the species), from about 165 days back to a week ahead. The thermometer, the species list, the weather card, the calendar, the chart and the URL read it.
- **The weather card** shows seven days around the date, past and forecast; **the calendar** a month at a time; **the chart** has a marker for the day, and its five tabs draw the same days.
- **The corner** is a card that opens to be read, with «Editar» inside; the browser's Back closes dialogs, sheet and panel one step at a time.
- Back end: a point's snapshot and species up to today + 7 from the stored forecast; point forecast and calendar use only a recent forecast with no gaps. **No migration, no new data, variable or service, no new Open-Meteo calls.** Scoring unchanged. Backend 7.9.0.
- **Released with known failures** (contrast and 44 px targets): most of Claude's browser checks ran against a fake API, and Marcos tested the open points of T2 and T5; the point-by-point record is in `memory/observatory-zone-time-plan.md` («Release»).

### Added — `ingest_cells.py backfill`: history back to 2025 and the wind detail of past days (2026-11-30, branch `feat/observatory-history-backfill`)

- **A script step for a one-off gather of history** for the loaded Catalonia cells: `python -m scripts.ingest_cells backfill [--from 2025-01-01] [--to <day>] [--limit N] [--max-calls N]`. It asks the archive API for the whole range of each cell (requests of up to 280 days, ~50 weighted calls per cell for 688 days, so ~21,000 for 423 cells, 2–3 days of the free quota) and stores it with the wind detail, so it also fills the mean wind, gust and direction of the days stored before 2026-11-29. `--to` defaults to the day before the daily refresh's window, which already writes those days with the wind detail.
- **Resumable by cell:** a cell is done when its `loaded_from` reaches `--from`; it moves back only after every request of the cell is stored. Same budget, pace (70 calls/min) and stop on a 429 or 5 failures in a row as `load`. A backfill does not change `refreshed_at`, so it does not count as a daily refresh. `status` shows how many cells reach 2025-01-01.
- Days stored as forecast that the archive already has (71 cells on 2026-11-07 were seen so) are replaced by their final values. Nothing in the app reads before the 180-day window yet; no migration, no new variable.
- Tests: 6 for the provider, 10 for the step and its cost; 1,422 unit tests pass.

### Changed — the observed zone's calendar, by months (2026-11-30, branch `feat/observatory-zone-time`, T4)

- **«¿Cuándo me conviene ir?» shows a month at a time**, back to where the zone's data starts and ahead to five weeks, with arrows that change only the month shown. A new date takes the calendar to its month and marks it.
- **Tapping a day** that can be chosen sets the zone's date; any other shows its score and what it comes from, and from or up to which day one can choose.
- Past days show what happened with the stored data; forecast ones a dashed border and estimates a dotted one with «≈».
- The sentence above speaks of the month shown: its best day and how many reach 55.
- «Today» is the same day as in the rest of the zone. ES / CA / EN.
- Checked in the browser against a fake API.

### Added — click a day on the observed zone's chart (2026-11-29, branch `feat/observatory-zone-time`)

- **A click or a tap on the chart** makes that day the zone's date, on any tab; the chart stays and its box stays open.
- **The chart's five tabs work alike:** they draw the same days, so the marked day stays put when changing tab, and the weather ones show the forecast ahead, dotted.
- **The chart shows how far a day can be picked:** a gold rail on its axis, and a notice with the limit and why on trying to pass it.
- **The chart's numbered circles** open «Detonantes y frenos» on their event, and say what happened on hover.
- **The zone's day is marked** like the date slider's cursor, with the date under it. **Its handle can be dragged** to any day in view, the days ahead included (up to a week).
- **Dragging the chart or the timeline** moves the days under the marker; a small mark on the timeline shows the day when the window does not end on it.
- Checked in the browser against a fake API; not yet on a real phone.

### Changed — the observed zone's weather by weeks, past and forecast (2026-11-29, branch `feat/observatory-zone-time`, T3)

- **«El tiempo en…»** replaces «Previsión en…»: one row of 7 days that follows the zone's date. On «Hoy» today is in the middle, marked; a past or future date is shown and marked.
- **Arrows** move the days (3 at a time, 2 or 1 where fewer cards fit, so that one in view stays), back to the oldest day that can be chosen and forward to where the forecast ends, without changing the date. **Tapping a day** makes it the zone's date.
- Days from today on have a dashed border and no fill; a day without data keeps its place with dashes. The wind is labelled as the day's maximum. The strip of days 8 to 16 is gone: those days are read with the arrows.
- The summary speaks of the 7 days shown and says how many are missing.
- Changing species no longer reloads the weather's past days.
- Contrast: the weather tags and the secondary text of the cards reach 4.5:1 in dark. ES / CA / EN.
- Checked in the browser against a fake API; not yet on a real phone nor against the real API.

### Changed — one date for the observed zone, its slider and filters (2026-11-29, branch `feat/observatory-zone-time`, T2)

- **A date slider for the zone**, from about 165 days back to the forecast's reach (up to a week ahead, dashed). «Hoy» means «now» (the last day with data); yesterday is a day of its own. The thermometer, the species list, the chart and the URL follow it; the weather card and the calendar do not yet (T3, T4).
- **Filters always in sight:** the right column from 1024 px (also on short desktop screens), a bottom sheet under that (closed bar, middle and tall heights) and a side panel on a short landscape screen. Esc and Back close them one step at a time. The species list leaves the page's flow, and the filter pills and their bar are gone.
- **«Zona filtrada por»:** date and species are one card, headed by what filters the zone, with the filter's icon; the same head on desktop, in the sheet and in the side panel. A species or a date in force is a pill there, with its ×. The search and the edibility share a line, and the chosen species stays at the top of the list, outlined; choosing it again takes it off.
- **The app's filter icon** is now two sliders instead of a funnel, in the zone and in the lists' search bar (catalogue, zones, «Mis rincones»).
- **A search in the zone also finds species that do not fit the point,** under «No encaja en esta zona», with a note that it is not for identifying a mushroom. They can be chosen, and the chosen one stays at the top with its label.
- **The chart** shares the date: its window ends on it and is drawn shorter near the start of the series without changing its length; a future date is marked among the days ahead.
- **«Observar» keeps a future map day.** The map's default day, its last day with data and today open the zone on «now».
- Figures of a day that is not «now» say so, with no «now», «last night» or «recent» (ES / CA / EN); future ones say they come from the forecast.
- The point's score, simplified, behind the zone's slider (`localStorage` `fungus-zone-curve` = `off` hides it). Built as an experiment, kept on 2026-11-30.
- Fixed: with a species chosen on the map, Esc closed neither the zone nor its dialogs (the folded species card counted as an open one).
- Checked in the browser against a fake API; not yet on a real phone nor against the real API.

### Changed — the observed zone's corner, its dialog and Back (2026-11-29, branch `feat/observatory-zone-time`)

- **The corner's card** is first on the page on a phone and on top of the right column on desktop; it scrolls away and the species filter stays. A saved corner offers **«Ver mi rincón»**: it opens to be read, with «Editar», which turns the same window into the form. While the saved points load the card only holds its place; if they fail, it offers «Reintentar». ES / CA / EN.
- **The zone's header** hides on scroll and comes back on the way up, like the site's. The site's header now runs on the same hook (`useRevealHeader`).
- **Browser Back** closes the corner's dialogs one step at a time, with the photo viewer and species card over them (`useBackClose`). Closing by ×, Esc or Back returns the focus to what opened the dialog; every Observatory dialog now takes and returns the focus.
- Choosing another saved point from inside a zone keeps the zone's date and chart length.
- Fixed: the «Añadir foto» slot made the corner dialog scroll sideways on a phone; a photo changed in the corner's form did not change in its card.
- Not yet checked on a real phone.

### Changed — a point's dates up to a week ahead, back end (2026-11-29, branch `feat/observatory-zone-time`)

- **`/observatory/point/snapshot`, `/point/species` and `/saved-points/{id}/species`** take a date up to today + 7, scored from the cell's stored forecast, and add `max_date`, `forecast_from` and `basis`; `last_data_date` is still the last observed day. Without a date or with a past one the figures do not change.
- **`/point/forecast` and `/point/calendar`** use only a recent forecast with no gaps from today and with yesterday observed, as the map does: when the cell refresh has not run, the forecast gets shorter or empty and the calendar falls back to its estimate.
- No migration, no new data, no extra Open-Meteo calls, scoring unchanged. The front end does not offer future dates yet.

### Epic summary — Meteo layers, wind, and close of `epic/observatory-meteo` (2026-11-29, v7.8.0)

- **Viento in the map's Meteo tab:** the day's mean wind or maximum gust in colour with a grid of direction arrows, the three figures in the point card, a weekly band in the day selector, and «Observar» on that day. The four Meteo layers are now on.
- Back end: `/observatory/layer/wind`, `layer=wind` in `/observatory/layer/weeks`, and the capture of three more figures per cell. **Migration 024** (three nullable columns), applied by Render at start-up. No new variables or services. Backend 7.8.0.
- **The layer starts incomplete:** the new figures are stored from the deploy on; the history of past days stays in the backlog. Merged by day, knowing it shows empty until a cell refresh runs.
- **Retrospective:** the workflow now asks to check the stored data at kick-off, to say what happens if a deployment constraint is not met, to check processes and quota before local loads, to commit the version before the PR, and to record checks point by point.
- **Noted for calibration, nothing changed:** the scoring reads the day's maximum wind, not its mean (`memory/pending.md`, «Scoring v2»).
- **The epic delivered its three layers:** rain (v7.6.0), temperature (v7.7.0) and wind (v7.8.0). Top 10 stays out.

### Added — wind layer on the map (2026-11-29, branch `feat/observatory-meteo-wind`)

- **Viento in the Meteo tab:** a selector Average · Gust, one fixed scale for each, arrows fixed to the screen that point where the wind goes (dark on the relief base map, light on the others), and hatching where a cell has no data. Own painter, `src/lib/windLayer.js`, and arrows layer, `src/lib/windArrows.js`.
- **Point card:** the painted value large, the other and the direction beside it; says when it is estimated, forecast or without data. The link carries `capa=viento`, `dia` and `viento`. ES / CA / EN, light and dark.
- **Fixed:** the observed zone's chart, timeline and table no longer call the stored daily maximum «medio».
- Turned on after QA; the development-only placeholder panels and their flag are removed.

### Added — wind layer, back end (2026-11-29, branch `feat/observatory-meteo-wind`)

- **`GET /observatory/layer/wind`:** the day's mean wind, maximum gust and dominant direction of every stored cell (up to a week ahead), with the first day that has them (`data_from`). A gap is estimated from the cells around it.
- **`/observatory/layer/weeks?layer=wind`:** per week, the mean wind and the highest gust.

### Added — wind capture, back end (2026-11-29, branch `feat/observatory-meteo-wind`)

- **Cells store three more figures:** the day's mean wind, maximum gust and dominant direction (**migration 024**, three nullable columns). A value Open-Meteo does not send stays null. The stored maximum, the scoring, the zones' ingest and what the other layers read do not change.

### Docs — Meteo wind specified and planned (2026-11-28, branch `feat/observatory-meteo-wind`)

- **Cut 3 of the Meteo PRD, wind:** daily mean, maximum gust and dominant direction, captured from the deploy on (migration 024); on the map, Average · Gust with a dense grid of arrows; the plan, with the scale cuts, was approved on 2026-11-29.
- **Backlog:** the history of the three new figures for past days.
- **Temperature delivery recorded:** PRs #214–#217 and tag `v7.7.0`; the checks after the deploy are not recorded yet.

### Epic summary — Meteo layers, temperature (2026-11-28, `epic/observatory-meteo`, v7.7.0; the layer reached `main` in PR #215, before the version number, and the version in PR #217, tagged `v7.7.0`)

- **Temp. in the map's Meteo tab:** the day's maximum, mean or minimum air temperature, from about six months back to a week ahead, corrected by altitude with the relief; the point card shows the three, a weekly band draws the season in the day selector, and «Observar» opens the zone on that day.
- Back end: `/observatory/layer/temperature` and `layer=temperature` in `/observatory/layer/weeks`. **No migration**, no new variables or services; the layers read stored data only. Backend 7.7.0.
- Wind stays in the epic, for a later delivery.

### Added — temperature layer on the map (2026-11-28, branch `feat/observatory-meteo-temperature`)

- **Temp. in the Meteo tab:** the day's maximum, mean or minimum, corrected by altitude with the relief, on one −10 to 40+ °C scale; a selector Máx · Media · Mín, and in the day selector a weekly band from the coldest to the warmest day.
- **Point card:** minimum and maximum on two lines and the average large beside them.
- «Observar» opens the zone on the selected day; the link carries `capa=temperatura`, `dia` and `temp`. ES / CA / EN, light and dark.
- Turned on after QA: the segment no longer says «Pronto».

### Added — temperature layer, back end (2026-11-28, branch `feat/observatory-meteo-temperature`)

- **`GET /observatory/layer/temperature`:** minimum, average and maximum air temperature of every stored cell on a day (up to a week ahead), at the cell's mean elevation, with the rate to correct them by altitude. Gaps are estimated from the neighbouring cells, adjusted by altitude. No migration and no Open-Meteo calls.
- **`/observatory/layer/weeks?layer=temperature`:** per week, from the coldest day's minimum to the warmest day's maximum, with the mean.
- The rules for past days and neighbours moved to a module shared with rain, with no change of behaviour.

### Docs — Meteo temperature specified and planned (2026-11-28, branch `feat/observatory-meteo-temperature`)

- **Cut 2 of the Meteo PRD, temperature:** the day's maximum, average or minimum on one map, corrected by altitude with the relief, on one −10 to 40+ °C scale; the three values in the point card; a weekly band from the coldest to the warmest day in the day selector; gaps as in rain. Its plan is approved (new endpoint and `layer=temperature` in `/layer/weeks`; no migration, new data or Open-Meteo calls). No code yet.
- **v7.6.0 deploy recorded:** migration 023 applied by Render at start-up and the day series filled in 1062 s; the checks made after it and those not named are in the plan and `memory/pending.md`.
- **Way of working:** temperature is one task in one branch, from these docs to its integration into `main`, with commits per stage.

### Epic summary — Meteo layers, rain (2026-11-27, `epic/observatory-meteo`, to be released as v7.6.0 when merged into `main`)

- **Lluvia in the map's Meteo tab:** accumulated rain over 24 h, 7 d, 14 d and 21 d ending on any day from about six months back to a week ahead, smoothed between cells and cut along Catalonia's boundary; the point card shows the mm, and «Observar» opens the zone on that day.
- **One day selector** for Lluvia and Condiciones, with the season drawn behind it (weekly figures of all Catalonia).
- **Phone layout under 1024 px**, and the map keeps all of Catalonia clear of the interface.
- Back end: `/observatory/layer/rain` and `/observatory/layer/weeks`, table `meteo_day_series` (**migration 023**). No new variables or services; the layers read stored data only.
- Temperature and wind stay in the epic, for later deliveries.

### Changed — rain release preparation (2026-11-27, branch `feat/observatory-meteo-rain-release`)

- **The day selector's weekly figures are a filled line** (rain in blue, conditions in the five score-band colours, dashed over the forecast; a lone week is a dot). It was an experiment; the weekly bars and its `localStorage` switch are removed.
- **Help texts (ES / CA / EN):** Condiciones' ⓘ is two short paragraphs, map and chart, without the CREAF and ICGC citations (they stay in the sources dialog); Lluvia's speaks of the chart's line.
- **Short landscape layout (Marcos's QA):** with the site's header, a phone held sideways did not show the map's bottom bar, «My location» or the credits (the map's minimum height of 420 px left over the room under the header). In landscape, up to 500 px high and from 640 px wide, the map now keeps the side panels, all 360 px wide, instead of the bottom bar: a rail of icons with Vista as its fourth button, a round «My location» under it, the search and the cards at the left, and zoom buttons only where the pointer is not a finger. There the unfolded card (point or species), one at a time, takes the whole left column, and with both folded each is one line. In fullscreen or the installed app, the floating menu button is centred over that rail.
- **Fixed:** `GET /observatory/layer/weeks` answers `Cache-Control: private, no-cache`, so the browser does not keep for an hour a chart received while the series was still being computed.

### Added — day selector, rain in the point card and the phone map layout (2026-11-27, branch `feat/observatory-meteo-day-selector-rain-card`)

- **One day bar for Lluvia and Condiciones** over about six months (from the Monday 26 weeks before the current week up to a week ahead), with the months marked and weekly figures for all of Catalonia; dragging shows a ±5 day magnifier and asks for the layer when it rests. The forecast is drawn four times wider. A link's `dia` is limited to the same range (it was 30 days back).
- **`GET /observatory/layer/weeks`** and table `meteo_day_series` (**migration 023**), filled by the API after the cell refresh and at start-up from stored data only: no Open-Meteo calls. For dates older than 30 days the layer endpoints read the history only up to them.
- **Lluvia is on** (no «Pronto»), with a new **14 d** window (`window=14d`), the accumulation window highlighted on the bar, outlined preset pills and a more compact panel.
- **Point card with Lluvia:** «≈ N mm» at the point, the window's dates, «estimado con celdas vecinas» and «incluye previsión» when they apply, in place of the conditions figure. «Observar» opens the zone on the Meteo day with Lluvia too, and the link keeps the window in `acum`.
- **Experiment, not decided:** a filled line instead of the weekly bars (`components/observatory/dayArea/`, on by default; `localStorage['fungus-exp-day-area']='off'` shows the bars). The bar's help texts still speak of bars.

### Changed — Observatory map layout (same branch)

- **Under 1024 px** the map has the phone's layout, with the bar, the sheets and the search in a 450 px column at the left; on desktop Meteo's panel is 450 px wide.
- **The whole of Catalonia is kept clear** of panels, cards and sheets while it is in view; zoomed in on a place the map is not moved. The zoom now goes by quarter levels with the wheel and pinch.
- **«My location» and the credits** are placed by the room beside the column; up to 767 px the credits are at the left, on top of the sheets.
- **Sheets:** the tab sheets' handle is at the same height as the others'; folded sheets halve (one line) while another is unfolded; choosing a species in the search unfolds its sheet.

### Added — rain layer on the map (2026-11-27, branch `feat/observatory-meteo-rain-map`)

- **Lluvia in Meteo** (development builds only: `ready` stays `false`): accumulated rain smoothed between cells, 24 h · 7 d (default) · 21 d, the window's dates, the «incluye previsión» tag, the shared day slider, loading bar and error notice with retry. Own painter, `src/lib/rainLayer.js`, with plain alpha on the three base maps; cells without data are hatched. Texts in ES / CA / EN.
- **Colour scale without white** (changes R2, chosen in QA): transparent at the first mark, light blue at 60 % at the second, then blue → violet → garnet → dark garnet. The marks did not move.
- **21 d legend:** the 60–120 mm band is a green line under the numbers, «favorable para setas», instead of a framed stretch of the bar.
- **Clipped to Catalonia's boundary**, coast included, from ICGC «Divisions administratives» 1:50,000 (CC BY 4.0, simplified to ~120 m, `src/lib/cataloniaOutline.js`), credited in the sources dialog. The rain layer does not use the elevation raster. Strips along the border held by no cell take the blend of the cells in reach.
- Docs: the PRD, plan, decisions and gotchas record these changes and the day selector chosen as the next piece of work.

### Added — rain layer endpoint (2026-11-27, branch `feat/observatory-meteo-rain-api`)

- **`GET /observatory/layer/rain`:** the accumulated rain of every stored cell over 24 h, 7 d or 21 d ending on the asked day, up to a week ahead from the stored forecast. Reads only what is stored: no Open-Meteo calls, no migration.
- **Missing days:** a cell never shows a partial sum. It is estimated from at least 3 neighbouring cells with the whole window (weight 1 / distance²; estimates never feed others), or comes as `no_data`.
- **Past days** stored from the forecast count when downloaded up to 2 days before the day or later; if downloaded before it ended (UTC), the answer says the window includes forecast (`includes_forecast`). Older ones are missing.
- **Fixed:** a rain value Open-Meteo does not send is no longer stored as 0 mm for cells (the day is not written, and a stored row stays). The zones' ingest is unchanged.

### Docs — the rain layer's open questions and its plan (2026-11-27)

- **R1 and R2 answered** in the Meteo PRD and `memory/decisions.md`: smoothed gradient, «≈ N mm» in the card, six-colour scales, and cells with missing days estimated from their neighbours.
- **New `memory/observatory-meteo-plan.md`** (rain only), approved the same day.
- **Roadmap order** in `system/project.spec.md` aligned with `memory/pending.md`: Meteo before the zones of interest.
- No code.

### Docs — backlog review and the PRD of the Meteo layers (2026-11-26, branch `docs/observatory-meteo-prd`)

- **`memory/pending.md` reviewed:** the v7.2.0 deployment block is down to two checks not recorded anywhere (rasters' transfer size; login and photo upload). The fullscreen checks are done except the iPhone's (Marcos has none). The open items of the Observatory's phase 1 and of scoring v2 are summarised. Added: the long zone name in the home page's «Mejor zona hoy».
- **Migrations `046` and `048`** marked as applied: their weights are in the production API (checked on *B. edulis*, the two *Russula* and *C. cibarius*).
- **New `memory/observatory-meteo-prd.md`:** one epic for rain, temperature and wind, merged into `main` layer by layer. Only rain is specified; its look on the map and the 24 h and 7 d cuts are open.
- **Production climate data** read with a `SELECT` run by Marcos: 423 cells on every date from 2026-11-05 to 2026-12-03.
- No code.

### Changed — the phone map's bottom bar takes the header's green (2026-11-26, branch `fix/map-bar-colour`)

- In the dark theme the bar (and the Meteo, Zonas, Hábitat and Vista sheets that grow from it) goes from the map's surface (`#4c5240`) to `#394235`, the header's colour: its glass over the page's gradient, taken at its middle and made opaque so the satellite does not show through. New token `--map-bar-surface`.
- The search, the floating buttons and the point's and species' sheets keep `--map-surface`. The light theme does not change (its map surface already is the header's colour).
- `npm run build` passes. Seen in the built-in browser at phone size, in a normal tab; the light theme's value was read, not looked at. **Not seen:** the sheets open, fullscreen, a real device.

### Fixed — the observed zone's header in a phone's fullscreen (2026-11-26, branch `fix/zone-filter-offset`)

- **Bar of filters:** on Android without a header it sat as far below the zone's header as the safe area is tall, over the cards: it added `--safe-top` while the strip it made room for is only the iPhone app's. Both now use `--strip-h`.
- **Title under the camera:** in a phone's fullscreen (not the iPhone app) the zone's header comes down 8 px, or more when the safe area is taller than 52 px; the bar of filters follows.
- **Look:** the zone's header takes the site header's glass (`glass-olive`) instead of the near-opaque modal colour, at every width and in both themes.
- `npm run build` passes. Checked in the built-in browser at phone size with the fullscreen and the safe area **simulated** (the glass in dark and light). **Not seen:** a real camera, the iPhone's app scrolled, desktop and a normal tab with the new glass.

### Changed — the floating menu button follows the scroll, and the phone's menu takes the whole screen (2026-11-26, branch `fix/floating-menu-scroll`)

- **Where there is no header, outside the map:** the menu button behaves like the header: it leaves with the page on the way down and comes back, fixed, on the way up. In its own place at the top it is a bare icon; the round button with its shadow is for when it lies over content. On the Observatory it stays put and round, as before.
- **Phone (under 640 px):** the menu is no longer a floating card: it covers the whole screen, as under the header, with the sections and the account's entries below the button, which turns into a bare cross. The page behind does not scroll. Wider screens keep the card.
- `npm run build` passes. Checked in the built-in browser with the fullscreen **simulated** (phone: scroll on Inicio and Catálogo, menu on Catálogo and the map; desktop: scroll and the card). **Not seen:** the gesture with a finger (the pane does not show the animations), Esc on the new menu, the iPhone's app, a real device.

### Fixed — Lactarius deliciosus showed the photos of Boletus aereus (2026-11-26, branch `fix/species-photos`)

- esp-035 pointed at the main and gallery photos of esp-002, in `src/data/species.js` and in the database seeded from it; its own files were already in `public/assets/images/content/species/`. The six references in the catalogue are fixed, and `migrations/049_lactarius_deliciosus_photos.sql` fixes the row (it only touches it while it still points at esp-002).
- **`049` applied** by Marcos in Supabase (2026-11-26): the production API answers each of esp-002 and esp-035 with its own photos, in the list and in the detail.
- **Likely cause, not proven:** in an early version of the catalogue (`micomapa-latest.html`) *L. deliciosus* was esp-002; when the photo paths were added (`0ee75be`) it was already esp-035 and got the paths of 002.
- With the fix, the 202 species of the catalogue have 6 references to their own id. In production, galleries included, esp-035 was the only one pointing at another species.
- Found on the way and noted in `memory/pending.md`, not fixed: 148 referenced files that do not exist (26 species) and one image shared by esp-070 and esp-073.
- `npm run build` passes. The three esp-035 images were looked at and the six files answer as images in production. The page was not checked in a browser.

### Fixed — the sticky search under the camera, and pages starting too low in a phone's fullscreen (2026-11-26, branch `fix/headerless-sticky-search`)

- **Only a phone's fullscreen** (under 640 px; the installed app or the browser's, on any page; not the iPhone's app): the sticky search of Catálogo and Zonas sits at the height of the map's search (`max(safe area + 12 px, 76 px)`), below the menu button and with the whole width. It was 16 px from the top, under the camera and shortened.
- There the pages start `max(safe area + 8 px, 28 px)` from the top, instead of the safe area plus the margin meant to go under the header.
- In the browser's fullscreen, the other pages now put the menu button 16 px from the top too (only the map and the installed app did).
- The sticky search takes over when the page's own one reaches the height it sits at, with or without a header.
- Everywhere else nothing changes.
- `npm run build` passes. Measured in the built-in browser on Catálogo with the fullscreen **simulated** (phone and desktop, in and out); Inicio, Micología and Perfil were seen before the margin was limited to phones. **Not seen:** Zonas, the family pages, standalone without fullscreen, a real device.

### Fixed — the page stuck without scroll, and a dark strip in the Android app (2026-11-25, branch `fix/fullscreen-status-strip`)

- **Scroll:** choosing a section in the mobile menu while on the Observatory left every page unable to scroll until a reload: the map and the menu each saved and restored `body.style.overflow`, and the menu put back the map's `hidden`. Both now go through `src/lib/scrollLock.js`, which frees the page when the last holder lets go.
- **Android installed app:** the strip behind the status bar is now only for the iPhone's installed app. On the fullscreen Android app it looked like the system bar was still there.
- **No jump on opening:** in the installed app `index.html` sets `viewport-fit=cover` before the first paint (in a browser tab `Layout` still adds it where needed). On a phone in the fullscreen app the menu button sits 16 px from the top on every page, as on the map.
- `npm run build` passes. The scroll bug was reproduced and its fix checked in the built-in browser at phone size; the fullscreen app was **simulated** on the home page. **Not seen on a real device**, nor the jump on opening.

### Changed — the installed PWA opens in fullscreen again, and a bigger menu button there (2026-11-25, branch `fix/fullscreen-menu-button`)

- `public/manifest.webmanifest`: `display` goes back to `fullscreen`, with `display_override: ["fullscreen", "standalone"]`. On Android the installed app hides the system bars; iPhone ignores it and stays as before.
- Where the page is already in fullscreen without the Fullscreen API (the installed app, F11), the Observatory's map is laid out as fullscreen from the start: Vista has no «Pantalla completa» switch and Esc does not change it (`useAppFullscreen` in `hooks/useImmersive.js`).
- Phone, map fullscreen: the menu button is 52 px, as everywhere else (it was 36 px), at 16 px from the top (it was 8); the search starts at 76 px or more (it was 52).
- `npm run build` passes. Checked in the built-in browser with the display mode **simulated**. **Not seen on a real device**, nor that the manifest hides the system bars.

### Changed — no header in the installed app and in fullscreen; new mobile menu (2026-11-25, branch `feat/floating-menu-immersive`)

- **No header** in the installed app, in the browser's fullscreen and in the map's «Pantalla completa»: only a floating menu button at the top right, with the sections and the account's entries (`FloatingMenu.jsx`, `hooks/useImmersive.js`). In a normal tab the header stays.
- **Where the button goes:** on the Observatory the phone's search stops before it and the desktop tabs start under it; the sticky search of Catálogo and Zonas leaves it room. In the phone's map fullscreen it is a 36 px button (44 px press area) at 8 px from the top, above a full-width search, whose minimum distance from the top goes from 40 to 52 px. It hides under the observed zone's layer opened in the map's fullscreen. Opening the Observatory with the browser already in fullscreen starts the map in fullscreen.
- **Mobile menu:** the avatar is gone under 768 px; its entries go under the sections, after a 1 px line, in rows laid out like theirs (the floating menu too; the desktop avatar dropdown keeps its compact look). The entry of the current page is marked. The menu is now a fixed panel from under the header to the bottom: it no longer pushes the page, which does not scroll meanwhile, and it fades in.
- **Safe areas (iPhone):** `--safe-top` / `--safe-bottom`; the map runs under the status bar with its controls below it, scrolling pages get a dark strip behind it, and the species, zone and article dialogs, the photo viewer, the observed zone's header and the footer keep clear of it. `viewport-fit=cover` is now set only by `Layout` (the Observatory, and wherever there is no header). In the iPhone's installed app the map's fullscreen keeps the button level with the search.
- `npm run build` passes. Checked in the built-in browser with the fullscreen, the iPhone's flag and the safe areas **simulated**. **Not seen on a real device**, nor: the photo viewer, the observed zone, the zone and article dialogs, the Observatory's own dialogs (not adjusted), landscape, the light theme.

### Fixed — the password reset page and a session already open (2026-11-25, branch `fix/password-reset-session`)

- After choosing a new password, a session left open in that browser (one restored from the refresh cookie, or Google's) is closed, as after any password change; the success screen then offers «Iniciar sesión» and it is a real login. Before, the person was still signed in, the login modal signed them in again and closed, and they stayed on «Contraseña actualizada» as if nothing had happened. Once signed in from that screen, the page takes them to the home page (`pages/ResetPassword.jsx`).

### Added — password recovery by email (2026-11-25, branch `feat/password-reset`)

- **Back end.** `POST /auth/forgot-password` (always 202 with the same message, whether or not the email is registered; the email goes out after the response; a Google-only account gets the link too and can set a password: it then signs in with Google or with email and password; a second request within 60 s keeps the first link) and `POST /auth/reset-password` (400 for an invalid, expired or used token; it also clears the browser's refresh cookie). The token is single-use and valid for 1 hour; the database keeps only its SHA-256 (`password_reset_token_hash`, `password_reset_expires_at`; Alembic `022`, applied on the back end's start-up). Opening the link marks the email as verified. New email template in `services/email.py`.
- **Front end.** «¿Has olvidado tu contraseña?» in the login of `AuthModal` opens a view with only the email field; `/restablecer-contrasena?token=…` (`pages/ResetPassword.jsx`) asks for the new password twice and sends the person to the login. ES / CA / EN.
- **Tests.** `tests/unit/test_password_reset.py` (16): hashed token, one hour, 60 s cooldown, single use, expiry, Google-only account, a Google-only account sets a password and keeps Google, same answer for an unknown email.
- **Limits.** The email only reaches users once Resend has a verified domain (see `memory/pending.md`). The refresh tokens already issued stay valid until they expire (30 days): they are JWTs with no server-side list.

### Changed — the observed zone and the map's filters, cards and controls (2026-11-24/25, branch `ccr-11b63324-2lx2eg`)

**Back end**
- `species_for_point` now lists the species outside their fruiting months, with the season condition `not_met` and never among the excellent ones, so the zone's «Fuera de temporada» divider shows (`point_species.py`, tests).
- `/point/snapshot` carries `trend`: `{ days: 7, from_score, delta }`, the score of the day against the one 7 days earlier (`null` if the series does not reach back). The scored window starts 7 days earlier for it (`point_series.py`, test).

**Observed zone**
- **The species filter is a pill of the fixed bar** (`FilterPills`, with the species' photo) from lg up, next to the time window, because it changes the thermometer, the chart and the calendar as the window does. The species card keeps only the list and the search, with the active row outlined. On the phone the zone's bottom sheet is gone: the list is a card of the flow, after the thermometer (46 rem tall, so that six cards show whole), and the pill is in the same bar. `SpeciesSlot` lost its `zone` mode and `SpeciesPanel` its `embedded` one.
- **Right column:** the corner's card scrolls with the page and the species card sticks under the layer's header (1 rem below it, as tall as the screen shows) on screens at least 48 rem tall; on a shorter one it goes with the page (28 rem tall). The forecast and the calendar are stacked in the left column.
- **«Detonantes y frenos»** is a foldable row at the foot of the chart's card (count in its summary, the frost line inside); the data-table button moved to the card's header (icon only on a phone).
- **Thermometer:** titled «Condiciones de fructificación» (plural, like the map's «Condiciones»; also the chart's tab and the old zone modal). The «Estado de la zona» tile («En marcha», which only said it had rained enough lately) is replaced by **«Tendencia»** (rising / steady / falling over the last 7 days, ±8 points, `TREND_STEP` in `lib/thermometer.js`); the score breakdown is a foldable row. The texts that said «la zona está en marcha / en frío» now say it has or has not rained enough in the last 3 weeks.
- **Shared species:** the zone reads and writes the page's active species (`seta` in the URL) instead of keeping its own; the map keeps the species it had while the zone is open and takes the final one when it closes (`useHeldWhile`), so it is not repainted for every change; Meteo is not touched.
- A saved corner's card hides the photos block while it has none (the first one is added in the edit dialog).
- The zone's data cards (comarca, coordinates, altitude, forest, soil) are at least 100 px wide on a phone (the comarca's was 83 and the altitude's 68).
- `ObsModal` is a bottom sheet on the phone by default (`sheet={false}` keeps the centred one).

**Map**
- **Cards:** the point's and the species' cards have the same bare cross (and, on desktop, the chevron that folds them) folded or open, aligned between them (45–46 px under the sheet's edge on the phone); the species' folded bar shows «Mapa filtrado por» and the name in the title face, the photo fills the visible bar; the open sheet's header sits 6 px higher and its bottom margin is 12 px instead of 21. In the light theme the species' sheet is a pale green (the theme's green at 20 % over the map surface) with the theme's ink.
- **Filter strip** (`MapFilterStrip`) under the search, 14 px below it as the search is under the header: «Mapa del 15 nov ✕» while Meteo is on and its day is not today; the text opens the Meteo panel, the cross takes the day back to today.
- **Double search:** one `drop-shadow` for the whole bar (the half on top no longer shadows the other) and the opaque `map-surface` instead of the translucent white of `glass-search`.
- **Controls at the bottom right (desktop):** «Mi ubicación» is 76 × 76 with Vista's radius, above Vista (one `CONTROL_RADIUS` for the three); on the phone it is 52 px, 32 px above what covers the bottom, with the 24 px overlap of the species' bar and the point's sheet accounted for (`locateBottom`). It answers in development too (a `StrictMode` double mount had left its `alive` flag false), tells apart a blocked location, an unanswered browser question, an unavailable position and a timeout, and asks for GPS accuracy only on touch screens.
- **Opening a panel no longer slides the map** sideways when all Catalonia is in view: the drag limits only grow for the panel when the map is wider than the screen (`fitDragBounds`).
- **Light theme:** `--map-surface` is `#f8f6f0`, the header's cream, so every map surface (search, cards, panels, buttons, tab bar) takes it; the zone's selectors, species names, search field, icons and secondary buttons (`.obs-btn`) use the theme's ink instead of olive.

**Texts:** new ES / CA / EN keys `obsPointRemove`, `obsMapDay*`, `obsThTileTrend`, `obsThTrend*`, `obsThWhySub`, `obsChEv*`, `obsLocate*`; removed `obsSpSheetFiltering`, `obsSpSheetRemoveFilter`, `obsThTileState`, `obsThState*`, `obsThHideBtn`.
**Verified:** `npm run build`, the back end's 1,116 unit tests, ruff on the touched files, and each change in the built-in browser at 1280 and 375 px (the light theme where it matters). **Not verified:** a real phone, iOS Safari, 1024 px, a species name or place title that wraps to three lines, the light theme on the desktop species card.

### Added — «Mi ubicación» button on the Observatory map (2026-11-22, branch `ccr-b38a831c-b5hpwb`)

- New `LocateButton` (`nav/ViewControls.jsx`): a 44 px round `map-surface` button at the bottom right of the map. It asks the browser for the position (`navigator.geolocation`, high accuracy, 15 s timeout) and hands it to `handleLocate` in `pages/Observatory.jsx`, which picks that point (opens the point's card) and flies the map to it.
- **Desktop:** under the zoom buttons in the bottom-right stack, centred under them. **Phone:** floating at the right, 12 px above what covers the bottom (tab bar + species bar + point sheet, the same sum `centerAbove` uses), so it rises with the sheets.
- **Failures:** while waiting, a spinner; on a refused permission, timeout or no `geolocation`, the icon turns amber and a 4 s bubble says «No se pudo obtener tu ubicación»; outside Catalonia nothing is picked and the bubble says so.
- New texts in ES / CA / EN (`obsLocate`, `obsLocateError`, `obsLocateOutside`).
- `npm run build` passes. **Not tried in a browser or on a device.**

### Changed — the installed PWA goes back to standalone, with the Observatory bars' colour (2026-11-21, `fix/pwa-standalone-bar-colour`)

- Tried on a phone, `display: fullscreen` (#193) left the app too close to the top and bottom edges. `public/manifest.webmanifest` goes back to `display: standalone` (no `display_override`).
- **Bar colour:** `theme_color`, `background_color` and the initial `<meta name="theme-color">` are `#4c5240` (`--color-search-bg`, the dark `--map-surface` of the Observatory's tab bar and search), instead of `#2b3529`. `AppContext` sets that meta to `#4c5240` in the dark theme and `#ffffff` in the light one (`--map-surface`) whenever `data-theme` is applied, so the status bar follows the app's own theme, not only the OS's. The manifest is static: the splash colour stays the dark one.
- **To check after the deploy** (uninstall and reinstall the PWA): that the status bar matches the Observatory's bars in both themes. If Android's bottom navigation bar still shows another colour, it takes the page background, not `theme-color`: the next step would be to give `body` that colour. Not verified: `vite build` (no dependencies in the cloud sandbox) nor any real device.

### Changed — the installed PWA opens in fullscreen (2026-11-20, `fix/pwa-fullscreen`)

- `public/manifest.webmanifest`: `display` goes from `standalone` to `fullscreen`, with `display_override: ["fullscreen", "standalone"]` so a device that cannot do fullscreen falls back to the old mode. On Android the installed app no longer leaves the system status bar at the top and the navigation bar at the bottom.
- **Not changed:** iOS ignores `display: fullscreen`; there the app only reaches under the status bar with `viewport-fit=cover`, which is still set by the map page alone (the other pages would need `env(safe-area-inset-*)` first).
- **To check after the deploy:** uninstall and reinstall the PWA (an installed one keeps the old manifest until Chrome refreshes it) and check on Android that both system bars are gone, that the map's top bar and the tab bar are not cut by the camera hole or the gesture area, and that Google sign-in still works inside the app. Not verified: `vite build` (no dependencies in the cloud sandbox) nor any real device.

### Fixed — points in stored cells no longer need Open-Meteo, and the cell refresh recovers at start-up (2026-11-20, `fix/open-meteo-local-cell-resolve`)

- **Point resolution:** a point whose 500 m bucket was not stored is looked up in the stored cells first (`find_stored_cell`, footprint per row from `build_grid`); Open-Meteo's `resolve_grid` is the last resort. With the daily quota gone, points inside any stored cell answer 200 instead of 503. The per-user and global limits still apply to new cells. `CellStore` gains `list_cells`.
- **Cell refresh:** at start-up, if the 00:40 UTC slot has passed and some loaded cell was not refreshed today, `cell_refresh` runs in the background within its budget (not before the slot, not while Open-Meteo is paused, not together with the job). A restart after the slot (Render, 17 Nov 00:45) no longer leaves the map without its forecast for a day.
- Tests in `test_cell_provider.py` and `test_cell_ingest.py`. Not verified against the real Open-Meteo or Render.

### Changed — the observed zone's species filter is a bottom sheet (2026-11-19, `feat/observatory-zone-species-sheet-1`)

- **One bottom sheet at every width** (`SpeciesSlot` in its new `zone` mode, the map's species sheet generalised) replaces the «Filtrar por seta en esta zona» card of the right column and the one-column dropdown. It is the only way to choose the zone's species.
  - **No species:** a bar with «Estás observando la zona para todas las setas comestibles» and a «Filtrar por seta» button (the colour of «Mi rincón»'s «Editar»). Unfolded it is the list: search with a magnifier, edibility selector and the species' cards (score, tag, ficha icon). The cards lose the arrow that opened the conditions and the window (that is in the thermometer's card).
  - **With a species:** «Filtrado por» + the species' name and photo + a **switch**. Off, the sheet stays (photo in greys, name dimmed, «Filtro desactivado») and the zone goes back to the excellent edibles together; on, it filters by that species again. Unfolded: the species' header (ficha and save as icon buttons beside the edibility tag; dimmed and out of reach while the switch is off) and, under it, the list to pick another. Picking one folds the sheet so the thermometer is seen changing. The score is not in the sheet (the thermometer says it); the season strip and «Guardar seta» button are gone from it.
  - The filter pill of the zone's filter bar is gone (the sheet is the one representation of the active species).
- **Looks:** the same surface as the «Mi rincón» card in both themes (coffee 40 % in the dark one, the buttons' green 20 % in the light one, laid over `--gradient-b` so it is opaque). Light theme: white fields and cards at 65 %, the header's tag and icon buttons at 35 %. Switch: green track (`#667739` light, `bg-bar` dark) when on, grey when off, white thumb. Touch screens keep the drag handle; the others get a chevron.
- **Zone facts** (comarca, coordinates, altitude, forest, soil): same background as the thermometer's card (`glass`) without its shadow. The **coordinates card is a button**: it copies them to the clipboard and a toast («Coordenadas copiadas», 2.5 s) says so; if the browser refuses, the toast says it could not.
- `--shadow-bottom` 0.45 → 0.15 opacity (it is shared by the point's sheet, the zone's sheet and the phone's tab bar).
- **«Detonantes y frenos» card:** the fixed 34 rem cap on desktop is gone: the right column never makes the row taller (`h-0` + `min-h-full`) and the card is as tall as its events but shrinks to what the corner's card leaves, so it is never taller than the chart's column beside it, with the list scrolling inside; on a phone the list's cap goes from 350 to 450 px.
- New texts in ES / CA / EN (`obsSpSheetIdle*`, `obsSpSheetZone*`, `obsSpSheetSwitch`, `obsFactCoordsCopy*`); `obsSpFilterBtn`, `obsSpDetails` and `obsSpHide` removed.

### Added — installable PWA (2026-11-17)

- `public/manifest.webmanifest` (name, `start_url`, `display: standalone`, dark theme colours, the 192 and 512 px icons) linked from `index.html`, with `theme-color` and the `apple-mobile-web-app-*` tags: installed from the home screen the app opens without the browser's bars. The old `site.webmanifest` (empty names, wrong icon paths, shadowed by the SPA rewrite) is removed. No service worker.
- **To check after the deploy:** `/manifest.webmanifest` answers JSON, Chrome on Android offers «Instalar app», Google sign-in inside the installed app, and on iOS that the login page is not under the status bar (`viewport-fit=cover` is only set by the map page).

### Changed — «Mi rincón» cards and the point sheet's drag up (2026-11-17)

- The «Mi rincón» cards (the observed zone's and the point sheet's) lose their green ring: a lighter green background in the light theme, the coffee/earth colour in the dark one (the `.glass` pieces inside turn translucent white in light so they do not blend with it).
- **Point sheet, drag up:** once unfolded, dragging it up makes it grow with the finger, its rounded top flattens and its handle fades as it rises, and when its top reaches the map's top bar (`OPEN_TOP_PX`) the observed zone opens, the same as «Observar». Content that can still scroll down scrolls first. `useSheetDrag` takes `direction: 'both'`.

### Fixed — observed zone background and map page scroll (2026-11-17)

- The observed zone's full-screen layer takes the page's background (the gradient of `body::after`, now shared as `.page-gradient`) instead of the modal's colour, which is white in the light theme.
- The map page no longer scrolls (`body` overflow hidden while signed in, plus `overscroll-behavior: none` on `html`): a drag from the header moved the page up on a phone and broke the layout. The login card still scrolls.

### Docs — epic → `main` goes by PR (2026-11-17)

- `system/workflows.spec.md`, `system/agents.spec.md` and the `fungus-branch-close` skill: the epic's merge into `main` is a PR integrated with *Create a merge commit* (a local merge pushed to `main` is rejected by the ruleset, GH013), then the tag on the merge hash; decision recorded in `memory/decisions.md`.

### Epic summary — Observatory species filter (2026-11-13 → 2026-11-15, `epic/observatory-species-filter`, to be released as v7.5.0 when merged into `main`)

Front end only (no migration, no new variable, no dependency; `backend/pyproject.toml` 7.4.0 → 7.5.0 only for the version). One species chosen for the whole map, as a **lens** (it changes what answers a question about the species; it never hides what exists). What it delivers:

- **Search bar in two halves** (T1): place and species, the focused one takes the whole width; the species list with an edibility selector, photos and the species' card; `seta` in the URL whatever Meteo does, handed to the observed zone and the point's card; «Filtrar por seta» left the Meteo panel. One shared state (`useActiveSpecies`) ready for the Top 10 and the zones of interest.
- **Hábitat tab** (T2, T3): the Bosque tab renamed Hábitat (stored choices kept), with **De la seta**, the map of where the chosen species can grow (altitude × forest × soil, no weather, no date).
- **Species' sheet and a stack of bottom sheets** (T4, an experiment that can be removed): a bar that opens into the species' card with «Ver ficha» and «Guardar seta»; the phone's sheets in one column above the tab bar working as an accordion, every sheet draggable from anywhere with a tappable handle; the same two cards stacked on desktop; the old territory ranking removed.
- **Retro:** rules for stacked components, gesture testing on a real device, experiments with a removal recipe and pixel alignment (`system/workflows.spec.md`); the commit step of the branch-close skill (`git commit -- <paths>`).
- **After the deploy:** check on iOS Safari and Android Chrome (drags with a real finger, the stack with the keyboard open), light theme and contrast of the new buttons, ES / CA / EN; decide whether the species' sheet stays; compare the habitat colours with field notes (*deliciosus*, *cibarius*, *cornucopioides*).

### Added — Observatory: the active species' sheet and the stack of bottom sheets (2026-11-15, `feat/observatory-species-filter-sheet`, T4 of `epic/observatory-species-filter`, an experiment)

Front end only (no migration, no variable, no dependency, no back-end change). Plan, states and as-built notes: `memory/observatory-species-filter-plan.md`, «T4 · as built». It can be switched off with `localStorage` `fungus-obs-species-sheet` = `off`, or removed by deleting `src/components/observatory/speciesSheet/` and its line in `pages/Observatory.jsx`.

- **Species' sheet** (`speciesSheet/`): while a species is active, a bar (square photo to the edge, «Mapa filtrado por», name in serif, a single ×) that opens into a card: photo, names, edibility, the season in words and a 12-month strip, the legend of the layer in view, the safety line for toxic and deadly species, «Ver ficha» and «Guardar seta» (favourites). The × takes the filter off and does not move between the folded and the open state. Folding the card never clears the filter. On the phone it is a bottom sheet (the bar and the card trade height; a drag follows the finger, up from the bar opens, down from the card folds); on desktop, the same block as a card of the bottom-left column (a chevron folds it).
- **The stack:** one column in the page's flow above the tab bar (from the bottom: tab bar, species, point), so folding or unfolding one moves the others with it and no gap shows the map. On desktop the point's card and the species' card are the same column at the bottom left (396 px at every width above the phone). The search's dropdown is above both.
- **Accordion on the phone:** only one sheet is unfolded. A tab's sheet or the species' card fold the point's sheet (it keeps its title bar); the point's sheet only unfolds when it is tapped or dragged up, or a new point is picked. The point's sheet folds by its handle or a drag down and only its × removes the point.
- **Every bottom sheet is a drag handle** (`useSheetDrag`): a touch that moves in the sheet's direction drags it, except when it starts on something clickable (buttons, links, fields, sliders, switches; the Zonas / Hábitat checkbox rows and the wake-up overlay of an off layer still drag) or on content scrolled down. The handle (`SheetHandle`) is also a button: a tap shows or hides the sheet. Closing slides the sheet out from where the finger left it.
- **Point card:** a fold chevron and a × (same place and size as the species' card), fold to the title bar (83 px); on the phone the sheet height is measured (no scroll bar, 2 px of slack) and a clear space is kept under it. «Observar zona» (white, ochre text in the light theme) and «Guardar rincón» (border) as the species' «Ver ficha» and «Guardar seta».
- **Search bar:** with a species chosen, its half is plain (no ochre fill, no «FILTRADO POR», no bold): the species is now said by the sheet.
- **i18n:** `obsSpSheet*` keys (ES / CA / EN) and `obsSheetHandle`.

### Changed — Observatory: tab sheets on the phone

- The tab bar's sheet has a handle and drags (its height follows the finger and closes past a third of it); the tab bar keeps its rounded corners with a point on the map and the point's sheet goes 24 px under it.

### Removed — Observatory: the old territory ranking under the map

- `TerritorySection` and `ZoneRanking` (the «¿A dónde voy este fin de semana?» block that showed when the point's sheet was dragged) and their `obsRank*` / `obsTer*` / `obsMapSpFiltered` keys. It is information that will go on the map.

### Added — Observatory: Hábitat · De la seta, where the chosen species can grow (2026-11-15, `feat/observatory-species-filter-habitat`, T3 of `epic/observatory-species-filter`)

Front end only (no migration, no variable, no dependency, no back-end change). Plan and as-built notes: `memory/observatory-species-filter-plan.md`.

- **Segments:** the heading «Bosques» of the Hábitat panel is now the control **Bosques · De la seta** (as Meteo's, `aria-pressed`). Without an active species the second segment is `aria-disabled` and says «Elige una seta» (CA «Tria un bolet», EN «Pick a mushroom»). Names: «De la seta» / «Del bolet» / «By mushroom»; title «Hábitat de {name}» / «Hàbitat: {name}» / «Habitat of {name}». The choice is stored in `fungus-obs-habitat-view` (`forest` | `species`); a stored `species` with no active species behaves as `forest`.
- **Map:** per pixel of the elevation grid, nothing outside the species' altitude range ± 150 m; inside it the habitat factor (forest share × weights through `forestFactor`, times the soil pH fit), coloured with the five bands of Condiciones on `factor × 100` (0.5 reads «Regular»); under 0.05 nothing. No cells, no weather, no day, no season: out of season it still paints. New `src/lib/habitatLayer.js`; `reliefLayer.js` exports `habitatFactors`, `matchClasses`, `RANGE_MARGIN_M` and `MIN_FACTOR`. Same pane (350), blend and opacity per base map as Condiciones (`ObservatoryMap` takes `habitatMap`).
- **Data:** the species block of the layer answer (`useProbabilityLayer`), also asked while «De la seta» is shown with Meteo off, plus the elevation, forest and substrate rasters. It paints when the block, the elevation and the forest raster are ready; if the soil raster fails it paints altitude and forest and says so.
- **Legend:** five-block bar «Poco adecuado» → «Muy adecuado», the note «No depende de la fecha ni del clima» (visible, not in a tip), «Calculando el hábitat…» while it loads, «Sin datos de bosque para esta seta…» when `forest_classes` is null and a line when the species gives nothing to judge by.
- **Exclusion:** while «De la seta» is shown (tab switch on) the Condiciones picture and the forest classes are not drawn; **The two never show together:** switching Meteo on while «De la seta» is shown turns Hábitat off; picking «De la seta» (or switching Hábitat back on with it chosen) turns Meteo off; applying a species while it is shown does not turn Meteo on. Only a page opened with both stored on (or a link with `capa` and the stored «De la seta») can still have both: Meteo's panel then says so («Condiciones queda oculto mientras Hábitat muestra la seta»). Going back to Bosques, switching Hábitat off or clearing the species brings back what was there. The credit «Open-Meteo» on the map follows Meteo or a picked point, not the habitat.
- **Contrast (DOM, 375 px phone and desktop pane, dark / light):** selected segment 5.4:1 / 4.9:1; unselected segment 5.7:1 / 12.4:1 (it was 4.33:1 with `cream/80`, now `text-cream`); title 6.9:1 / 14.5:1; legend ends and note 5.1:1 / 7.5:1; Meteo's notice 5.7:1 / 12.4:1.
- **Not measured / not seen:** exactly 390 and 1280 px (the pane is 800 px and the emulator 375 px), keyboard and screen reader, a real device, the field calibration with *deliciosus*, *cibarius* and *cornucopioides* (only *Boleto* was looked at), the habitat with forecast data (the local database has none).

### Changed — Observatory: the Bosque tab is now Hábitat (2026-11-15, `chore/observatory-species-filter-habitat-tab`, T2 of `epic/observatory-species-filter`)

Front end only. A rename with no new logic; T3 gives the tab its second map (where the chosen species can grow).

- **Tab:** «Bosque» / «Bosc» / «Forest» become **Hábitat / Hàbitat / Habitat**, with the `Mountain` icon (the tab will also hold altitude and soil, not only forests). Code id `forest` → `habitat`; `obsTabForest` → `obsTabHabitat`; `BosquePanel.jsx` → `HabitatPanel.jsx`.
- **Panel:** same content (Todos / Ninguno, counter, eleven classes) under a small heading «Bosques» / «Boscos» / «Forests». T3 turns the heading into a two-segment control (Bosques · De la seta). A one-segment control was tried and looked like a pressed button.
- **Kept:** the `localStorage` keys `fungus-obs-forest` and `fungus-obs-forest-classes` keep their names, so a choice made before still holds (checked: Bosque on with only «Hayedo» came back as it was). No URL change. The layer and raster code (`forestOn`, `forestShown`, the `forest` raster kind) is not renamed.
- **Contrast (DOM, 390 and 1280 px, dark / light):** heading 5.1:1 / 7.5:1; tab label 6.9:1 / 14.5:1. No text left under 4.5:1.
- **Not seen:** real iOS Safari and Android Chrome; CA and EN on screen (read in code only).

### Added — Observatory species filter: shared species and the search bar in two halves (2026-11-15, `feat/observatory-species-filter-bar`, T1 of `epic/observatory-species-filter`)

Front end only (no migration, no variable, no dependency). The species is now the map's, not Meteo's. Plan and as-built notes: `memory/observatory-species-filter-plan.md`.

- **Shared species:** hook `useActiveSpecies` (id or none; a species the catalogue does not have is dropped without a notice). `seta` in the URL is independent of `capa`: it stays with Meteo off and a link with only `seta` does not turn Meteo on; old `capa=…&seta=…&dia=…` links keep working. The observed zone (`initialSpecies`) and the point card get the species with Meteo off too. The day of the slider is kept when the species changes.
- **Meteo:** «Filtrar por seta» leaves the panel. A line «Condiciones para {seta}» says which species the colours are for, with a «Quitar ×» chip that takes the filter off. **Applying a species switches Meteo and its Condiciones segment on** if they were off.
- **Search bar in two halves** (`MapSearchBar`, `MapSearch`, `MapSpeciesSearch`, `BarHalf`): place (left) and mushroom (right), 52 px high, a 4 px gap between them. The focused half takes the whole width and the other folds away but stays focusable (Tab goes from one to the other; with place results open Tab goes to them first); a bare × closes the search, Esc and focus out close it and drop what was typed. 16 px text at every width.
- **Species list in the bar:** the cards of the observed zone's panel (new shared `SpeciesRow`: photo, common and Latin name, edibility tag, button that opens the species' sheet without closing the dropdown), an edibility selector that only works while exploring (with text typed the whole catalogue is searched and the selector reads «Todas las setas»), and a first row «Quitar filtro · {seta}» with a café border when a species is on. `SpeciesPanel` keeps its look; it now draws its rows with `SpeciesRow`.
- **Active filter look:** the species half is filled with the buttons' ochre (`--nav-active`, white text 5.4:1 dark / 4.9:1 light by token) and reads «FILTRADO POR» over the name, the seta icon and a bare × at the right (44 px touch target) that removes the filter. It is at least half of the bar and grows for a long name (up to leaving 56 px to the place half, whose text then ends in an ellipsis). The width goes through `min-width`, never `auto` or a swap of `flex-grow`, so the 50 / 50 case does not move.
- **Fullscreen moved into Vista:** the round button next to the search is gone (it took width from the two fields). Vista's panel has a «Pantalla completa» switch, on phone and on desktop (fullscreen now also exists on desktop; Esc leaves it). On the phone the bar and the hint start below the safe area, at least 40 px from the top edge, so the camera hole does not cover them.
- **Point picked on the map:** the dashed circle is now the `Crosshair` icon of the zone's «Coordenadas» fact (same geometry), cream over a dark halo.
- **Contrast (DOM, 390 px):** placeholders 5.1:1 dark / 7.5:1 light (the global `search-light-input` 0.55 opacity was 3.3:1; raised to 0.8 here), chosen text 6.9:1 / 14.5:1, edibility tag and Latin name in the bar's list ≥ 4.5:1 (the cards sit on a solid `modal` base there; in light theme they use the theme's text colour instead of `--ui-filter-pill-text`, which was 3.8:1).
- **Not measured / not seen:** real iOS Safari and Android Chrome (keyboard open, camera hole), the bar's animation in motion (the QA pane does not paint frames), the filled half in light theme and CA / EN at 390 px.

### Changed — Observatory on a phone: adjustments from real devices (2026-11-13, `chore/observatory-mobile-adjustments`, outside any epic)

Seven adjustments seen on Android Chrome and desktop Chrome with v7.4.0 in production. Front end only.

- **Hint as a toast:** «Haz clic en el mapa…» no longer sits on the tab bar. It is a coffee-coloured toast under the search (phone and desktop), stays 6 s and fades out in 1.5 s (no transition under `prefers-reduced-motion`); it also goes as soon as the map is used or a tab opens, and does not come back during the visit. `role="status"`.
- **Map credits:** cream text (`#f4ebe1`, the dark theme's `--color-cream` as a literal, because the map is dark in both themes), no background, dark `text-shadow` halo, 5 px higher.
- **The strip under the phone's tab bar:** the page now declares `viewport-fit=cover` while the Observatory is open (the `<meta viewport>` is put back when leaving), so `env(safe-area-inset-bottom)` is real and the bar's surface runs down to the edge instead of leaving the page background in the gesture area. **Hypothesis, to confirm on an Android device after the deploy.**
- **Cards of the observed zone, in px:** the summary row (place, coordinates, altitude, forest, soil) has content-width cards with smaller icon and text on a phone, and **bleeds to the viewport edges while the page is one column** (under `lg`): it starts with the page's margin and, scrolling, reaches both edges; the thermometer's tiles («En marcha», «51,2 mm») have a 22 px serif value on a phone and 24 px from `sm` up (was 33.75 px); the forecast's day cards are 136 px on a phone and 156 px on desktop, with smaller icon, date and temperature.
- **Forecast on desktop:** the seven days are a row that slides sideways with fixed-width cards, like on a phone, instead of a squeezed seven-column grid.

### Epic summary — Observatory map navigation (2026-11-10 → 2026-11-12, `epic/observatory-navigation`, to be released as v7.4.0 when merged into `main`)

Front end only (no migration, no new variable, no dependency; `backend/pyproject.toml` 7.3.0 → 7.4.0 only for the version). One navigation model for the map on desktop and phone, in place of the layer pills, the layers card and the view dropdown. What it delivers:

- **Shell:** tabs Meteo / Zonas / Bosque, each with a switch and a dot, and a separate Vista button; desktop rail with panels of at most 400 px, phone bar with a sheet that grows out of it. Layers accumulate on one map; first-visit defaults (Meteo on, Zonas on with saved corners); loading bar and failure notice on the map's top edge (T1, T2).
- **Meteo:** conditions with species filter, day slider with forecast and URL state (`capa`, `seta`, `dia`), day hand-off to the observed zone; rain, temperature and wind as inert rows until `epic/observatory-meteo` (T3).
- **Zonas and Bosque:** «Mis rincones» with its list, inert «Zonas de interés» and Top 10, one checkbox per forest class (11), forest drawn over the conditions as a translucent fill (T4).
- **Retired:** `MapPills`, `ViewPill`, `MapLayersBox`, `ForestTypeLegend`, `SavedPointsToggle` and 16 orphan i18n keys; contrast pass ≥ 4.5:1 (T5).
- **Retro:** squash-only PRs into `epic/*`, sync with `main` done locally, rules for control placement, transitions vs heavy work and contrast per task (`system/workflows.spec.md`); CI waits noted in `memory/pending.md`.
- **After the deploy:** check on iOS Safari and Android Chrome (including fullscreen and the browser bars), real keyboard and screen reader.

### Changed — Observatory map navigation: old shell retired and final pass (2026-11-12, `chore/observatory-navigation-retire-old`, T5 of `epic/observatory-navigation`)

- **Old shell deleted:** `MapPills.jsx` (with `ViewPill`), `MapLayersBox.jsx`, `ForestTypeLegend.jsx` and `SavedPointsToggle`; also `holding` and `LayerLoadingPlaceholder` of `SpeciesLayerPicker`. No reference to any of them is left in `src/`, `README.md` or `system/`.
- **16 orphan i18n keys removed** in ES, CA and EN (`obsChLayers`, `obsCornerSpeciesChosen`, `obsForestHint`, `obsLayerForest`, `obsLayersClose`, `obsLayersCollapse`, `obsLayersExpand`, `obsPhotoNoSpecies`, `obsPhotoUploading`, `obsPillOptions`, `obsPointLayer`, `obsPointLayerFor`, `obsPointLayerMean`, `obsPointObserve`, `obsSaveCancel`, `obsSavedBadge`). The dynamic families `obsChTitle_*`, `obsThC_*`, `obsThE_*`, `obsThH_*` stay. `obsHabSource` stays: `PointPanel` still uses `PointHabitat`.
- **Contrast pass (≥ 4.5:1):** light `--nav-active` `#758847` → `#667739` (4.93:1 with white text; was 3.91:1); small texts of the panels, legend, day slider and tab labels `cream/50–70` → `cream/80` (on the dark surface `cream/70` was 4.33:1, tab labels included); the colour swatches of Bosque have a 1 px light border («Otros caducifolios» `#475569` was 1.07:1 against the panel). Disabled «Pronto» items are exempt.
- **Vista: no mid-transition colours.** `transition-colors` removed from the elements that swap fill and text colour (Vista button, tab pills, Meteo segment, rain presets): in the light theme the text went white-on-white while the thread was busy loading the new base map.
- **Phone: the Vista sheet folds before the base map changes** (`chooseBasemapAfterFold`, `SHEET_MS + 40` ms). Changing the base map held the thread while the sheet folded, leaving it half-folded with the labels and the check cut off.
- Roadmap rows of `system/project.spec.md` and `README.md` brought up to date (v7.3 ✅, `epic/observatory-navigation` 🚧, `epic/observatory-zones-of-interest` Next; the «Product epic» row is gone, it was delivered by `epic/observatory-map`).

### Changed — Branch close skill moved into the repo (2026-11-11, `chore/claude-branch-close-skill`, outside any epic)

- The `fungus-branch-close` skill now lives in `.claude/skills/fungus-branch-close/SKILL.md`, versioned with the code, instead of being synced from claude.ai: an edit reaches the next Claude Code session without waiting for the app's sync, and goes through a PR like `system/`.
- New phase: after the commits, the session stops the local services it started (`api` on 8000, `dev` on 5173), checks the ports are free (a process it did not start is reported, not killed), resets the browser pane's viewport and confirms the `localStorage` keys are restored. The next task's session starts its own services.
- The next-task prompt no longer says the local back end shares the production database (it depends on `backend/.env`, which may point to a local database without fresh forecast); it adds `git pull --ff-only` to the branch command, the «as built» sections of done tasks, and the px/token rule.
- Closing commands go one per single-line `bash` block (the desktop app's Run button).

### Fixed — Open-Meteo quota and the Observatory's 500s (2026-11-11, `fix/open-meteo-429`)

- **No 500 on a 429.** `/api/v1/observatory/point/*` answered 500 when Open-Meteo refused a call for quota: the connector retried the 429 three times and then let `httpx.HTTPStatusError` out, which the router did not catch. They now answer 503 with `Retry-After` (the 429's own wait, 60 s for other provider failures). Stored cells never call Open-Meteo and keep answering.
- **A quota 429 is never retried.** `OpenMeteoConnector` and `resolve_grid_batch` raise `ProviderRateLimited` (a `ProviderUnavailable`) with the wait read from Open-Meteo's reason (next minute, next hour, next UTC midnight), log the reason, and pause every Open-Meteo call of the process until then. Only the "too many concurrent requests" 429, 5xx and network errors are retried; when they run out they also come out as `ProviderUnavailable`.
- **Failures remembered per point.** `CellProvider` does not ask again, for that wait (60 s otherwise), a 500 m bucket whose resolve failed or a cell whose load failed. Before, the five endpoints of one page re-sent the same request: 85 identical calls in a minute were seen locally.
- **Daily jobs moved to just after midnight UTC.** Render's egress IP is shared and other tenants spend Open-Meteo's free daily quota by ~05:45 UTC: from 2026-11-08 `cell_refresh` stopped on its first cell every day and the weather refreshes stored nothing from 06:30. The ingest runs at 00:05 UTC and `cell_refresh` at 00:40 UTC (new settings `INGEST_CRON_MINUTE`, `CELL_REFRESH_CRON_MINUTE`; `INGEST_CRON_HOUR` defaults to 0). Scores hold until an hour after the next ingest.
- **Zone weather refreshed once a day.** The `weather_cache` job of the legacy zones ran every 3 h (~1,600 of our ~3,300 daily Open-Meteo calls) for a zone list that is being retired. It now runs at 00:30 UTC (`WEATHER_REFRESH_CRON_HOUR`, default `0`) and rows are served for 26 h (`WEATHER_MAX_AGE_HOURS`, was 6).
- **Point elevation spends less.** `point_elevation` shares one Open-Meteo elevation call among the endpoints that ask for the same point at once, does not ask a failed point again for 60 s, sends nothing while the 429 pause is on, and starts that pause on a quota 429.
- `elevation=nan` in the one-day archive request is `resolve_grid` asking for the cell's mean elevation, not a bug.

### Epic summary — Observatory (web) (2026-10-10 → 2026-11-05, `epic/observatory`, to be released as v7.2.0 when merged into `main`)

The epic gathers the PRs #124–#158. What it delivers:

- **Scoring:** Outbreak Index v2 as the zone score (five bands, zone altitude as a range), v1 kept in `score_detail.v1`; a 16-day forecast stored per zone by the daily ingest.
- **Free map by coordinates:** the Open-Meteo cells that touch Catalonia are ingested on the server (423 cells, with a daily refresh job) and new cells have a per-user daily limit; point API (`/observatory/point/*`: forest, series, snapshot, species, calendar); forest context from the ICGC land cover 2024 and the CREAF MCSC-4 grid.
- **Observatory page:** map, thermometer, charts, calendar and forecast, with its state in the URL; entry in the header and in the avatar menu; full-screen view on phones with one layers panel.
- **Layers:** conditions layer with species selector and forecast up to today + 7, relief bands and per-pixel altitude, forest and soil factors; «Tipo de bosque» layer in 11 classes; satellite, street and relief basemaps.
- **«Mis rincones»:** saved points with a kind and species tags from the catalogue, up to five photos each in a private bucket, a browser with search, filters and order, and a tab in the profile.
- **Species data:** soil pH ranges and forest weights per species for the excellent mycorrhizal species (migrations `042`–`048`).
- **Production readiness:** class rasters downloaded at start-up from the private bucket `geo-rasters`; the API refuses to start in production with a weak JWT secret; one credits modal.
- **Removed on the way:** the fixed-grid territory rain map, the Público/Admin toggle and the stored provenance of saved points.

**Manual steps at release:** Alembic `017`–`021` apply on Render's start-up (production is at `016`); `046` and `048` by hand in Supabase once the back end is up (`047` is already applied); load of the 423 cells in about two days with `ingest_cells.py load`, run by Marcos against production with `DATABASE_URL` in front of the command; private buckets `geo-rasters` and `corner-photos`; variables in Render (`ENVIRONMENT`, `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `RASTERS_BUCKET`, `CORNER_PHOTOS_BUCKET`, `FRONTEND_URL`, `CORS_ORIGINS`, `GOOGLE_CLIENT_ID`, `RESEND_API_KEY`, `EMAIL_FROM`, `ALERT_EMAIL`, `STALE_ZONE_DAYS`) and in Vercel (`VITE_CARTO_KEY`, `VITE_GOOGLE_CLIENT_ID`, `VITE_API_BASE`).

**Not verified:** no deployment against production has run yet; migrations `017`–`021` were exercised only on the disposable database `fungus-ingest-test`.

### Epic summary — Observatory map (2026-11-05 → 2026-11-06, `epic/observatory-map`, to be released as v7.3.0 when merged into `main`)

Front end only (PRD «Observatorio y zonas — mapa base»). What it delivers:

- **Map as the page:** the Observatory map fills the viewport under the header at every width; «Zonas» leaves the header (its page, `/zonas`, stays deprecated and linked from the dashboard).
- **Observed zone as a layer:** full-screen, driven by `?lat&lon`, with its facts cards, thermometer icons and active filters fixed under the header on scroll; picking a point zooms the map to it.
- **Layer pills:** on desktop the layers are opaque pills with a shadow (Mis rincones, Condiciones, Tipo de bosque; Lluvia, Temperatura, Viento and Top 10 disabled for the alpha) with accordion panels and a loading placeholder; on a phone the layers card stays.
- **Left out of the epic:** «Zonas de interés» (needs back end and data: its own epic) and the removal of the old zones page and its components.

**Manual steps at release:** none (no migration, no new variable). **Not verified:** a real phone, ES/CA/EN texts and light/dark on the new pills and cards.

### Documentation — PRD for `epic/observatory-navigation` (2026-11-10, docs only)

- `memory/observatory-navigation-prd.md`: one navigation model for the Observatory map on desktop and phone (tabs Datos / Zonas / Bosque with a switch each, a separate Vista button, accumulating layers), taken from proposal C of the design canvas. Scope, flows, nine open questions, deployment readiness (front end only), suggested branches and DoD.
- `memory/pending.md`: the epic goes first among the next epics, ahead of the phone improvements, `observatory-zones-of-interest` and `observatory-layers`, which build on it.

### Documentation — `epic/observatory-navigation`: open questions answered and task plan (2026-11-10, docs only)

- `memory/observatory-navigation-prd.md`: the nine open questions answered. The first tab is «Meteo» (was «Datos»); rain is accumulated over a window that ends on the shared day slider, with presets 24 h · 7 d · 21 d and one fixed scale per preset; three base maps; the point card and the panel coexist on desktop (≥ 1024 px) and take turns on the phone; the URL holds `capa`, `seta` and `dia`; on a first visit Meteo is on and Zonas too when the user has corners; inert rows show «Pronto»; the desktop panel stays at the right, ≤ 400 px. Adds a loading bar on the map and Top 10 as a row of the Zonas tab.
- `memory/observatory-navigation-plan.md` (new): tasks T1–T5 with files, spec and Gherkin scenarios, and what the current code changes (draw order, blocking first computation, phone top-right corner).
- `memory/decisions.md`: one entry with every answer and its discarded alternatives.
- `memory/pending.md`, `system/project.spec.md`, `README.md`: `epic/observatory-layers` becomes `epic/observatory-meteo` (rain, temperature, wind; full stack, rain first); Top 10 leaves it for the Zonas tab; new follow-up item: the point card as a sheet on phone and desktop.

### Added — Observatory map navigation, desktop shell (2026-11-11, `feat/observatory-navigation-shell`, T1 of `epic/observatory-navigation`)

Front end only; no migration, no new variable.

- **Tabs and panels (desktop):** a rail at the top right with Meteo · Zonas · Bosque, each with a switch (`role="switch"`) and a dot while its layer is on; one panel open at a time, to the left of the rail (360 px, height to its content). With the switch off the panel content is dimmed and inert under one «Activar {capa}» button; a tap there only switches the layer on, except the species field, which also takes the focus. A second tap on a tab, or Esc, closes its panel; the layer keeps its state.
- **First visit and memory:** Meteo on, Zonas on when the user has saved corners, Bosque off; each switch is then remembered per browser (`fungus-obs-data`, `fungus-obs-corners`, `fungus-obs-forest`).
- **Vista and zoom:** a Vista button and the zoom (own buttons, not Leaflet's) at the bottom right; Vista's panel shows the three base maps with a real tile as thumbnail.
- **Point card and panel:** from 1024 px they stay open together and the map keeps a picked point clear of the panel; below that, one at a time. Esc closes the panel first, then the card.
- **Loading and errors:** a thin bar on the top edge of the map while a layer that is on loads or is being drawn (after 300 ms, for at least 400 ms); a failed layer shows «No se pudo cargar {capa} · Reintentar». Layer pictures are drawn after the next paint, so a switch answers at once.
- **Look:** one surface colour for every floating control of the map (`.map-surface`, the search's); the conditions layer is blended with `hard-light` on the satellite and is much stronger there; two shadow tokens (`--shadow-float`, `--shadow-bottom`).
- **Light theme and tokens:** opaque white surfaces (search and its results list included); the active tab, open Vista and the switch use the buttons' green in the light theme and keep the gold-brown in the dark one; the active tab's label is readable in both. New tokens in `src/styles/tokens.css` (`--map-surface`, `--nav-active`, `--switch-*`, `--shadow-float`, `--shadow-bottom`); the light `--color-bar-rgb` typo fixed (one green, `#758847`) and `--color-bar` set for the light theme.
- **ⓘ in the Meteo panel:** its text floats over the page (`InfoTip` `floating`), so the panel no longer cuts it or scrolls.
- The phone keeps the old layers card until T2; the old desktop pills are no longer rendered (removed in T5).

### Added — Observatory map navigation, phone shell (2026-11-11, `feat/observatory-navigation-phone`, T2 of `epic/observatory-navigation`)

Front end only; no migration, no new variable.

- **Tab bar (phone):** a full-width bar fixed to the bottom of the map with Meteo · Zonas · Bosque and, after a thin line, Vista (no switch, no dot); rounded top corners, no drag handle, `--shadow-bottom`. Opening a tab or Vista grows a sheet upward out of the bar (at most 80 % of the map, scrolling inside); the icons never move. The sheet does not scroll while it grows or folds, so no scroll bar flashes.
- **Same panels as desktop:** the tabs' panels and Vista's base maps are the T1 components (`NavPanel`, `ViewPanel`), drawn flat inside the sheet. «Ver listado» in Zonas replaces the compact «Mis rincones» button under the search; the old layers card (`MapLayersBox`) is no longer rendered (removed in T5).
- **One sheet at a time:** a tab or Vista closes the point's sheet and drops the picked point; a picked point or a search result closes the tab's sheet; with a sheet open, the first map tap only closes it. Esc closes an open panel before the point's card.
- **Point's sheet:** rises from the top of the tab bar, on `.map-surface` with `--shadow-bottom` (was `glass-olive-80`); its drag down to close stays.
- **Top of the map:** the search and the fullscreen button (44 px). No zoom buttons on the phone: the map is zoomed with a pinch. Leaflet's credits sit above the bar.
- **Centring:** the map keeps a picked point clear of the bar or of the bar plus the point's sheet; a search result is kept clear once its flight ends (before, the point could land under the sheet).

### Added — Observatory map navigation, Zonas and Bosque panels (2026-11-12, `feat/observatory-navigation-zonas-bosque`, T4 of `epic/observatory-navigation`)

Front end only; no migration, no new variable.

- **Zonas:** three rows, each a checkbox and «Ver listado». «Mis rincones» works (its checkbox is remembered in this browser; «Ver listado» opens the list of corners, with the count in a badge that now has a fill); «Zonas de interés» and «Top 10» are shown with «Pronto» and cannot be checked.
- **Bosque:** one checkbox per forest class with its colour, in two columns; «Todos» / «Ninguno» and the counter «{n} de 11». The checked classes are remembered in this browser. Replaces the old legend.
- **Draw order:** the forest is now drawn over the conditions colours (it was under them); the corners stay over both.
- **Forest look:** a lighter, translucent fill, so the conditions and the ground read through it; also lighter on the street and relief maps than before.
- New tokens `--count-badge-bg` and `--count-badge-text`; ES / CA / EN strings for the new controls.

**Not verified:** the relief basemap; real iOS Safari and Android Chrome (Marcos).

### Added — Observatory map navigation, Meteo panel (2026-11-11, `feat/observatory-navigation-meteo`, T3 of `epic/observatory-navigation`)

Front end only; no migration, no new variable.

- **Segmented control:** Condiciones · Lluvia · Temp. · Viento. Only Condiciones works; the other three carry «Pronto» and `aria-disabled`. Their placeholder panels open only in development builds (`import.meta.env.DEV`); one list in `src/lib/meteoLayers.js` says which layers are built (`ready`), so `epic/observatory-meteo` turns one on with a single flag.
- **Condiciones:** species field, day slider and legend in the Meteo panel on both devices. With Meteo off the slider and the legend are shown dimmed too (before, only the species field). The legend says when the reference day is out of season (none, or fewer than a third, of the excellent species in season), so a grey map does not read as broken.
- **Day slider, shared by every segment:** 44 px step buttons, the day with a «previsión» tag, and under the slider «−30 d · Hoy · +N d»; «Hoy» goes back to today. The range is now counted from today (−30 … the last day that can be scored), the same as a link's `dia`.
- **Lluvia placeholder:** presets 24 h · 7 d · 21 d (7 d by default), «Acumulado {desde}–{hasta} · {n} días» ending on the slider's day, «incluye previsión» on a forecast day, and a `LayerLegend` in mm with the scale as a prop (placeholder cuts; 21 d marks the 60–120 mm good band of the zone's rain chart). Temperatura and Viento: slider and legend. New tokens `--meteo-rain-*`, `--meteo-temp-*`, `--meteo-wind-*`.
- **URL:** while Meteo is on, `capa`, `seta` and `dia` (left out when it is the default day), written with history replace. A link with `capa` turns Meteo on without storing it; a broken `capa` drops the three; an unknown `seta` is dropped once the catalogue loads; `dia` is clamped to −30…+7 days from today.
- **Hand-off to the observed zone:** with a day chosen, the zone opens with its window ending on that day (`hasta`), or on the last day with real data when the day is a forecast one; the species goes as before.
- **Map drag limits (shell fix):** the limits grow by what the interface covers (search at the top, the phone's bar or sheet at the bottom, the desktop panel at the right), so a part of Catalonia under a sheet can be dragged up into view; when the sheet closes the map settles back inside the normal limits.

**Not verified:** forecast days (the forecast stretch, «incluye previsión», a forecast day handed to the zone) — the local database has no fresh forecast; real iOS Safari and Android Chrome (Marcos).

### Documentation — status documents retired (2026-11-11, docs only)

- `CLAUDE.md`: sessions start from `memory/pending.md`, the active epic's PRD and plan, the branch and `git log`, and close through the branch close checklist; the Spanish `estado-fungus-*` documents of the Claude Project are no longer written (they repeated the repo docs). The few working notes they alone held move to a «How we work» paragraph.
- `memory/pending.md`: new «Loose ends» block with the non-sensitive items that only lived in those documents.

### Changed — Observatory map as the page; the observed zone as a full-screen layer (2026-11-06, `feat/map-fullscreen-observe`, T1 + T2 + T3 + T4 of `epic/observatory-map`)

Front end only; no migration, no new variable. T1 (`1f3cbc6`), T2, T3 and T4 are separate commits of the same branch.

- **Map as the page (T1):** the map fills the viewport under the header at every width, without the page title, the site wrapper or the footer; «Zonas» leaves the header row (its page stays at `/zonas`); the header spans the full width on this route. On a phone the map is the page and its close button becomes a fullscreen toggle (Fullscreen API where the browser has it; iPhone Safari only hides the header). The page no longer carries `anim-up`: its opacity animation left a stacking context that trapped the fullscreen map under the header.
- **Observed zone as a layer (T2):** it covers the viewport (header included) while `?lat&lon` is in the URL; its × closes the layer and keeps the point's card on the map, and Esc closes fullscreen, then the layer, then the card. The layer's header is as tall as the site's (`--header-h`, published by `Layout`) and holds «Zona observada» with the zone's title. The point's card always says «Observar» (there is no «Ver zona» or «Volver al mapa»), and the map keeps its view: it only recentres when the point is outside the bounds.
- **Facts row (`PointFacts`):** comarca, coordinates, altitude, forest and soil as cards (icon, label, value; at least 170 px wide, one line per forest class, the row scrolls sideways), with a skeleton while the point loads. New soil icon. The sources of the forest and the soil stay in the credits modal, which now also says that the soil pH is the typical value of each lithology, not a measurement.
- **Save card:** a point that is not saved shows a card «Guardar rincón» (same shape as «Mi rincón») that opens the save modal; deleting a corner from the zone no longer closes the zone. The titles of the corner modals no longer wrap.
- **Thermometer tiles:** icon beside the value (state: green zigzag arrow when «En marcha», blue when «En frío»; soil water; soil temperature).
- **Zoom to the picked point (T3):** picking a point with the map zoomed out further than 11 flies to it at zoom 11 (`PICK_ZOOM`) so its surroundings are in view; closer than that the zoom is left alone. The point's card does not move; on a phone the point is then kept clear of the bottom sheet (`keepClear`). The × of the zone's layer is aligned with the page's content.
- **Layer pills (T4):** on desktop the layers are opaque pills with a shadow under the «Vista» pill, at the top right (`MapPills`): «Mis rincones» (opens the saved-points modal, with the count), «Condiciones» and «Tipo de bosque» (checkbox icon; they toggle the layer and open their panel as an accordion that pushes the pills below it down), and «Lluvia», «Temperatura», «Viento» and «Top 10» disabled for the alpha. «Condiciones» opens at once with a placeholder of the final height while the heat map is computed (the layer is switched on after the slide, so the heavy work does not freeze the animation). On a phone the layers card from a round button stays. The search box has the same shadow. The notice «The Observatory only covers Catalonia» is gone: a pick outside it is ignored.
- **Active filters of the zone:** they keep their place under the header and stay fixed there when the zone scrolls up to them; the pills (`bg-bar`, white text, no bar background) have a shadow only while fixed.
- **Removed:** `SavePointControls` is no longer used (delete the file), and the keys `obsViewMap`, `obsMapClose`, `obsBackToMap` and `obsPointObservingShort` of `data/i18n.js`.
- **Verified:** `vite build` in a clean clone (cloud) and the grammar of the changed files. **Not verified:** a real phone (fullscreen, iPhone Safari without the API), Esc order with a modal over the layer, ES/CA/EN texts and light/dark theme on the new cards. Also not verified on screen: the pills (accordion, placeholder timing) and the sticky filters.

### Changed — Workflow: retrospective of `epic/observatory` (2026-11-05, `chore/observatory-epic-close-docs`)

Docs and version only.

- **`system/workflows.spec.md`:** new PRD section «Deployment readiness» (licences, variables, buckets, migration order, quota plan), part of the kick-off gate; the title of a squashed PR must be a Conventional Commit; epics are merged into `main` at least every two to three weeks; how to sync an epic with `main` (merge, never rebase); the documentation checklist also runs when a branch is declared finished, not only on the keyword «integra».
- **`CLAUDE.md` and `system/agents.spec.md`:** Claude may run `fetch`, `pull --ff-only` and, when asked, `add <explicit paths>` and `commit` on `feat/*`, `fix/*`, `chore/*` and `docs/*`; `push`, merges, tags and anything on `epic/*` or `main` stay with the human.
- **Version:** `backend/pyproject.toml` 7.1.0 → 7.2.0 (the API reports it in `/health`).
- **Docs of the deployment:** `docs/environments.md` lists the Render and Vercel variables as they are set for the first deployment of the epic.

### Added — Unified credits modal and map attribution (2026-11-04, `feat/observatory-attributions`)

Front end only; no migration, no new variable.

- **One credits modal** (`components/CreditsModal.jsx`, formerly `observatory/Attribution.jsx`; the credit texts `obsAttr*` are unchanged, MCSC-4 / CREAF included), on `ObsModal`, rendered by `Layout` and opened with `creditsOpen` / `setCreditsOpen` from `AppContext`. A bottom sheet without backdrop on a phone, the usual centred modal otherwise.
- **Links to it, in as few places as possible:** a footer in `Layout` with one «Fuentes y créditos» link on every page (this also credits Open-Meteo outside the Observatory), and the «Fuentes» link of the map. The Observatory page keeps only the disclaimer line; the phone zone view gets no extra link (it already has the `obsHabSource` line).
- **Map credits** (`ObservatoryMap`): the basemap's tile credits, `Datos: Open-Meteo` while «Condiciones» is on, `Datos: CREAF` while «Tipo de bosque» is on, and the «Fuentes» link always last. Olive background with white text (`styles/map.css`, literal colours). On a phone the point's sheet may cover the corner; closing it shows it again (a lift with `sheetH` was tried and dropped).
- **`ObsModal`:** new props `sheetBackdrop` (default `true`; `false` = no dimming and the map behind stays tappable) and `titleNowrap` (the title was split in three lines by the 32 rem middle column of the `lg` grid).
- **Texts:** `creditsTitle`, `creditsLink`, `creditsLinkShort`, `creditsMapData` in es / ca / en.
- **Verified:** syntax of the changed files only. **Not verified:** `vite build` (the sandbox has the macOS rollup), a real phone (sheet without backdrop, drag to close, the credits line with both layers on), Esc / Back with the modal over the fullscreen map, the order of the credits when switching basemap, light and dark theme.

### Documentation — Raster compression: findings and decision to wait (2026-11-04, docs only)

No code, no migration. `feat/observatory-raster-gzip` was cut and left empty: the design was drawn up and the decision is to see the real transfer size after the deploy before building anything.

- **Findings:** the client's `request()` uses the browser's HTTP cache (no `cache` option) and the rasters carry `private, max-age=86400`; Render's proxy compresses JSON with brotli (checked with `curl` on `/api/v1/zones`), and whether it does the same with the `.bin` is unknown; zlib on the real files gives 0.79 MB + 0.29 MB at level 6 (82 ms of CPU for both) and 0.78 MB + 0.27 MB at level 9 (~0.9 s); Starlette's `GZipMiddleware` defaults to level 9.
- **Decision and design on hold:** see `memory/decisions.md` ("Raster compression: wait for the real transfer size before building it") and item 6g of `memory/pending.md`.

### Added — Class rasters from a private Supabase bucket, downloaded at start-up (2026-11-04, `feat/observatory-raster-storage`)

Back end and docs; no migration. Production has no `local-data/`, and a missing raster folder silently leaves forest and soil out of every score.

- **Loader** (`services/raster_loader.py`, called from the lifespan after the migrations and before serving): with `RASTERS_BUCKET` set it downloads `forest/forest-catalonia.{bin,json}` and `substrate/substrate-catalonia.{bin,json}` into `RASTERS_CACHE_DIR` (default `<system temp dir>/fungus-rasters`) and points `forest_raster_dir` / `substrate_raster_dir` at it, so `point_habitat` and the layer router keep reading plain folders. With the bucket empty (the default) nothing happens, even if `SUPABASE_URL` and the key are set: local runs read `local-data/` as before.
- **Checks:** a raster is used only if its description parses and its `.bin` has exactly `classes x width x height` bytes (the same test `point_habitat` applies when reading; it also catches a `.bin` that was not rebuilt after the classes changed) and, when the answer carries no transcoding, the body matches `Content-Length`. Files are written as `.part` and renamed, the `.json` last. No hash: the bucket is private and only the owner writes it.
- **When a download fails:** 3 attempts with a doubling pause, 60 s for all downloads together. Then the API starts without that raster, logs `RASTERS MISSING` at ERROR, `/health` reports `rasters: degraded` and `rasters_missing` (`status` is not changed), and a scheduler job retries every 5 minutes until it recovers. `RASTERS_REQUIRED=true` aborts the start-up instead. A raster that loads late clears `point_habitat`'s cache, which also kept a cached "not there".
- **Storage:** `PhotoStorage` gains `get` (`GET /storage/v1/object/authenticated/{bucket}/{key}`, 60 s read timeout instead of 20 s, truncation check); the loader uses a second `SupabasePhotoStorage` on the raster bucket with the same `SUPABASE_URL` / `SUPABASE_SERVICE_KEY` as the photos.
- **New variables:** `RASTERS_BUCKET` (empty = off), `RASTERS_REQUIRED` (default `false`), `RASTERS_CACHE_DIR`; documented in `.env.example`, `docs/environments.md` and `docs/deploy.md`.
- **Bucket (done 2026-11-04):** private bucket `geo-rasters` in the production Supabase project, with `forest/` and `substrate/` uploaded from `local-data/`. Checked with the service key: the four objects answer 200 with 13,443,100, 466, 3,666,300 and 338 bytes, equal to the local files; without a key, the public URL answers 400.
- **Verified:** 31 new tests (`test_raster_loader.py`: validation, atomic write, retries, degraded mode, `RASTERS_REQUIRED`, late recovery, the retry job, `/health` state and the REST `get` on a mocked transport); full unit suite 1058 passed, 4 skipped; a start-up against a local HTTP server with real-size files (ok in 0.2 s; a wrong key degrades without failing); the real private bucket answers the same authenticated GET the loader uses. **Not verified:** a deploy: the download time from Render, a writable temp dir there and that the health check tolerates the longer start-up. Ruff reports three problems in `test_scoring.py` and `test_point_forecast.py`, which this branch does not touch.
- **Not done:** the browser still downloads the rasters uncompressed (13.4 + 3.7 MB; gzip would make them ~1.1 MB). Planned as `feat/observatory-raster-gzip`.

### Security — Production refuses to start with a public or weak JWT secret (2026-11-03, `fix/observatory-jwt-secret-guard`)

Back end and docs; no migration.

- **What was wrong:** production did not have `JWT_SECRET_KEY` set, so the back end signed the sessions with the public default (`dev-jwt-secret-change-in-production`, which is in the repo) and a token could be forged for any user id (the tokens carry only the id; the role is read from the database). Nothing failed or warned. Checked on 2026-11-03: the only admin account is Marcos's and no account had been created in the previous 60 days. The key was set in Render the same day (every session was invalidated; Google login works).
- **Guard:** `Settings.check_production_secrets()` (`config.py`), called first in the lifespan (`main.py`): with `ENVIRONMENT=production` it raises when the key is the default or shorter than 32 characters (`MIN_JWT_SECRET_LENGTH`; `openssl rand -hex 32` gives 64), which also catches the placeholder of `.env.example`. The message never includes the key. Nothing changes outside production. On Render a failed start-up fails the health check, so the previous version keeps serving.
- **Docs:** `docs/deploy.md` and `docs/environments.md` described only `SECRET_KEY`, which is legacy and unused; they now describe `JWT_SECRET_KEY`.
- **Verified:** 12 new tests (`test_config_secrets.py`); full unit suite 1027 passed, 4 skipped; ruff clean on the changed files; a real `uvicorn` start-up in production without the variable exits with code 3 and the error. **Not verified:** a deploy of this branch (the guard acts only with `ENVIRONMENT=production`, which still has to be checked in Render).

### Changed — Soil pH ranges and forest weights for seven excellent species (2026-11-03, `feat/observatory-species-data`)

Data only: two migrations (`047`, `048`; run status in `migrations/README.md`) and the mock catalogue; no application code.

- **Migration `047_ph_ranges_excellent.sql`** (can be run at any time): soil pH ranges of *B. aereus* 5.5–7.0 → 4.5–7.0, *L. deliciosus* 5.0–6.5 → 5.0–7.5, *L. sanguifluus* 5.0–7.0 → 5.0–8.0, *C. cibarius* 5.0–6.5 → 4.0–6.5 and *C. cornucopioides* 5.0–6.5 → 4.5–7.5. *B. pinophilus* is left at 5.0–6.0 (its only field value, a strain soil of pH 5.2 from a chestnut stand, is already inside the range) and the audit's minimum of 5.5 for *sanguifluus* is not applied (no source; it would lower the soil factor of mountain-pine woods from 0.82 to 0.73). Each range was checked against the substrate and forest rasters: *aereus* in chestnut woods (84 % acid substrate) 0.54 → 0.99, *deliciosus* under Aleppo pine 0.34 → 0.78 (half of its pixels were under 0.15), *cornucopioides* in beech woods 0.51 → 0.87.
- **Migration `048_forest_affinity_russula_chanterelle.sql`** (**run with `046`, after the back end and the rasters are deployed**): base `forest_affinity` and its split over the 11 classes for *R. virescens* (oak 1.0, beech 0.4, holm oak 0.6, chestnut 0.8, other broadleaves 0.5, riparian 0.2), *R. cyanoxantha* (beech 1.0, oak 0.8, chestnut 0.5, other broadleaves 0.5, riparian 0.2) and *C. cibarius* (Scots pine 1.0, *P. nigra* and mountain and other pines 0.6, Aleppo pine 0.3, holm oak 0.4, beech 1.0, oak 1.0, chestnut 0.9, other broadleaves 0.8, riparian 0.2). `forest_types` is not touched. Evidence per weight is in the migration header.
- **Mock catalogue** (`src/data/species.js`) synced with `046`, `047` and `048` (14 species: `forest_affinity` and pH): `seed_catalog.py` merges the mock over the database and the mock's keys win, so a re-run would have undone the migrations. Checked by code: the mock equals the previous mock plus what the three migrations do, and nothing else changed (202 species).
- **Safety:** both migrations match species by id, name and current value, raise an error that changes nothing if the catalogue differs from the audit, can be re-run and carry a commented rollback.
- **Not measured:** the weights are estimates (the Aleppo-pine 0.3 of *cibarius* is consistency with *pinophilus* and *I. badia*, not evidence) and the pH ranges are in vitro or single-site values. Not audited yet: *reticulatus* and *caesarea* (`castanar` 0.9 with a range that leaves acid soil at 0.46).
- **Verified:** both migrations on a disposable Postgres 16 (first run, re-run, abort on a catalogue that differs, rollback); every `048` class key accepted by `clean_affinity`. Not applied to any database.
- **Asked:** CREAF, about the licence, the credit, the derived raster and commercial use of MCSC-4 (2026-11-03; see `decisions.md`).

### Changed — Forest raster split into 11 classes: five pine woods and three other broadleaves (2026-10-31, `feat/observatory-forest-split`)

Back end, front end, data and one migration (`046`, **not run yet**).

- **Classes** (`forest_classes.py`, `CLASSES`): `pinar` is now `pinar_carrasco` (`bph`, Aleppo pine), `pinar_silvestre` (`bps` Scots pine), `pinar_pinassa` (`bpn`, *P. nigra*), `pinar_negro` (`bpu`, *P. uncinata*) and `pinar_otros` (`bpp` stone pine, `bpm` maritime pine, `baa` fir, `bcon` other conifers); `otro` is now `castanar` (`bcs`), `ribera` (`bribc`) and `caducifolio_otro` (`bcad`, `bfe` ash, `bbp` birch, `bca` hazel). `encinar`, `hayedo` and `robledal` are as before. The code meanings were checked against CREAF's category list by elimination and by where each code lies (median altitude and zone); CREAF does not publish the codes.
- **Groups:** `pinar` and `otro` stay as *groups* (`GROUPS`, `GROUP_OF`). In a `forest_affinity`, a weight on a group counts for each of its classes that has none of its own; a class with its own weight (even 0) wins. So every species without a per-class weight behaves exactly as before. `forest_types` `pinar` fits the five pine classes; `otro` still fits the other broadleaves for `robledal`, `hayedo` and `mixto`.
- **Raster:** `build_forest_raster.py` writes 11 classes (13.4 MB, was 6.1). Checked against the old one: `encinar`, `hayedo` and `robledal` identical; the sum of the pines and the sum of the three others equal the old `pinar` and `otro` to within 1 (rounding). Production does not have the rasters yet, so only this one needs uploading.
- **Migration `046_forest_affinity_split.sql`** (**to run after the back end and the raster are deployed**): per-class weights for 11 species (*edulis*, *aereus*, *pinophilus*, *reticulatus*, *Imleria badia*, *deliciosus*, *sanguifluus*, *cornucopioides*, *caesarea*, *melanosporum*, *regius*). The values are estimates, not measured. *B. edulis*: Aleppo pine 0.1, pinassa 0.7, Scots and mountain pine 1. Others adjusted from field knowledge and two AI-written tables with no sources (taken as hypotheses): *pinophilus* Aleppo 0.3; *deliciosus* Aleppo 0.8 and other pines 1; *sanguifluus* Aleppo 1 and mountain pine 0.5. Not included: *R. virescens*, *R. cyanoxantha* and *C. cibarius* (their base `forest_affinity` was never applied). Table in the Project: `claude/propuesta-clases-bosque.md`.
- **Front end:** `FOREST_TYPES` (`forestLayer.js`) has 11 entries with their colours (to check on every base map and in the light theme); `habitat.js` has the labels, `FOREST_GROUPS`, `forestGroup` and `forestIcon` (the pine classes share the pine icon), and `forestClassNames` names a group when all its classes are present; the corners' forest filter still offers `pinar` and `otro` as groups (`cornerFilters.js`, `forestOf`). New i18n `obsFtPinarCarrasco`, `obsFtPinarSilvestre`, `obsFtPinarPinassa`, `obsFtPinarNegro`, `obsFtPinarOtros`, `obsFtCastanar`, `obsFtRibera`, `obsFtCaducifolioOtro` in ES/CA/EN.
- **Verified:** 993 back-end unit tests pass (3 of `test_forecast` fail on fixed dates, not related; `test_cors`, `test_docs_theme` and `test_startup_migrations` could not be collected where it ran) and `vite build`; the layer and the legend were tried locally by Marcos. **Not verified:** the 11 colours on satellite, streets and relief and in the light theme; the migration (not run).

### Changed — Observatory on a phone: full-screen map, one layers panel, point sheet and slider cards (2026-10-30, `feat/observatory-mobile-map`)

Front end only (no back end, no migration). Everything below applies under 640px (`useIsPhone`); the desktop keeps its layout except where it says so.

- **Map as a screen of its own:** the page has no map; «Ver mapa» (beside «Mis rincones») opens it full screen, drawn in a portal on `document.body` (the page is wrapped in the animated `anim-up`, which would offset a `fixed` child). It has the search and a round × to close it; there is no fullscreen button. Closing goes back to where it was opened from (the page, or the zone being read). The map remembers its last view while the page lives (`viewRef`, `startAt.zoom`, `onViewChange`).
- **One layers panel** (`MapLayersBox`, `mobile`): a layers button that opens a panel with «Vista» (satellite / street / relief as a segmented control) and, under «Capas del mapa», the layers; closed with a ×. The view tabs and the fullscreen button of the desktop are not drawn on a phone. The panel is controlled by the page (`open`, `onOpenChange`).
- **Point panel as a bottom sheet** (`PointPanel`, `sheet`): no backdrop, the map stays usable above it; handle to drag it down (closes), at most 80% of the screen (`80dvh`), scrolls inside. The sheet reports its height (ResizeObserver, `onSheetHeight`) and the map keeps the picked point in the strip above it (`centerAbove`, `keepClear` in `ObservatoryMap.jsx`), also when the sheet grows as its data arrives.
- **One panel at a time:** opening the layers closes the point's sheet (without clearing an observed zone) and picking a point or a search result closes the layers; a tap on the map while the layers are open only closes them.
- **«Observar» on a phone:** closes the map and the zone takes the screen (a portal as well), with «Volver al mapa» (reopens the map) and a × to leave the zone. A URL with a point opens straight on the zone. The «go to the zone» scroll and the peeking band are desktop only.
- **No jumps while loading:** the corner's photo strip on the map panel reserves its row from `photo_count` (empty pulsing slots until the thumbnails arrive; `CornerPhotos`, `strip`), and the habitat block of the point panel draws its two rows empty while the point loads (`PointHabitat`, `loading`).
- **Zone, one column** (under `lg`, any tablet in portrait included; `useMediaQuery`): «Mi rincón» goes first, above the filter pills; the species filter is a «Filtrar por seta» button with the panel as its dropdown above the thermometer (it closes when a mushroom is chosen). From `lg` it is the card of the right column, drawn only there (a CSS-hidden first child gave the thermometer a margin: see `gotchas.md`). `SpeciesPanel` ids are per instance (`useId`).
- **Save button in the title row, at every width:** «Guardar rincón» is the `action` that `SavePointControls` hands to `lead` (now a function) and sits to the right of the title in an `items-center` flex; heart only (`aria-label`, tooltip) on a phone.
- **Chart card on a phone:** a select (`ObsSelect`) instead of tabs, no timeline (dragging the chart moves the window), smaller padding and a plot that runs out into it; axis numbers inside the plot at the left and the band names at the right (`Chart`, `compact`), the «Desde hoy» label one line lower, the first and last dates leaning inwards. Thermometer tiles (state, soil water, temperature) and the forecast days (next 7 and days 8–16) are horizontal sliders with snap, bleeding to the card's edges; from `sm` they are the grids again.
- **Thermometer button:** «Desglose de puntuación» (was «Ver por qué: desglose de la puntuación»), transparent with a border, on every width.
- **Removed:** the «previsión Open-Meteo» pill of the forecast card and the «Con previsión de Open-Meteo / Estimación sin previsión» pill of the calendar card (the credit is `Attribution.jsx`; the forecast card keeps its «Fuente: Open-Meteo…» note and the «Días 8 a 16 · tendencia, menos fiable» label). i18n: removed `obsFcBadge`, `obsFcBadgeTitle`, `obsCalBadgeForecast`, `obsCalBadgeNoForecast`; changed `obsThWhyBtn`; added `obsViewMap`, `obsMapClose`, `obsZoneClose`, `obsLayersView`, `obsLayersClose`, `obsSpFilterBtn` in ES/CA/EN.
- New hooks: `useIsPhone` (under 640px) and `useMediaQuery(query)`.
- **Verified:** `vite build`. **Not verified on screen:** anything above, on a phone, in dark or light theme; the sheet's re-centring of the point; the 80% sheet with a long corner block; the chart's compact axis (the «Desde hoy» label against the band names). **Known, not done:** the zone screen and the map screen on a phone do not show `Attribution` (the page's footer is under them; the forecast card's note names the source without a link); `PhotoViewer` uses the cream text token on a near-black backdrop, unreadable in the light theme; the corners list/dialog, the photos and the profile card are still to pass on a phone.

### Added — Corners browser: search, filters and order; «Mis rincones» in the profile (2026-10-29, `feat/profile-corners-tab`)

Front end only (no back end, no migration). The «Mis rincones» dialog of the Observatory and the profile now share one list.

- **One list, two entrances** (`SavedPoints.jsx`, `SavedPointsList`): search, filters, chips, count and cards are the dialog's content, in the Observatory and in the profile. `onSelect(corner)` is what a click does: the Observatory observes the point and closes the dialog; the profile goes to `/observatorio?lat=&lon=`. Editing and removing stay in the Observatory.
- **Profile** (`components/profile/ProfileCorners.jsx`): a «Mis rincones (N)» card in the «Siguiendo» tab with the three latest corners and «Ver todas →», which opens the dialog. No new tab (the plan said a tab; see `observatory-corners-plan.md`). `Profile.jsx` loads the corners with `useSavedPoints`.
- **Search and filters, no «apply»** (every change shows at once): a search over the corner's name and the toponym (name, label, municipality), accent and case insensitive; filters by kind (checkboxes), comarca (select) and forest (checkboxes, a corner passes if ANY of its forest classes is ticked); order by best conditions (default), alphabetical, altitude and most recent (radios, the unknown last). Active filters show as removable chips and the dialog says «N de M rincones». Pure logic in `lib/cornerFilters.js`.
- **Data from the browser** (`hooks/useCornerInsights.js`): toponym, forest shares and score are not stored with the corner, so each one's `/point/forest` and `/point/snapshot` are asked four at a time and kept ten minutes in the session (a failure is tried again after one minute); the filters fill in as the answers arrive («Calculando… n/m»), and a corner whose place or forest is still unknown cannot pass a filter that needs it. The score is the tagged mushroom's own when exactly one is tagged, else the mean of the excellent ones (as before). `forestKeys` added to `lib/habitat.js`.
- **One card** (replaces the Observatory's own card and the profile's): name, pin with kind, toponym and comarca (coordinates until they arrive), altitude, the two main forest classes, the score bar and the picture of the main forest behind (`forest-type/<class>.webp`, as the zones' card). The mushroom count, notes, last night's minimum and soil water left the card: they are in the corner.
- **Dialog layout** (`ObsModal.jsx`): `wide` is now `max-w-7xl`; on desktop the header is a row with the title, a slot and the ×, and from 1024px the slot is centred on the dialog (it holds the search). The slot is `ObsModalHeaderSlot` (a context the content portals into); on a phone sheet there is no slot and the search sits under the title. The filter panel is in line, not the zones' bottom sheet, which would hide under the dialog (z-index) and be a sheet inside a sheet. Cards in 1/2/3/4 columns (`md`/`lg`/`xl`); the filter options in 2 columns, 4 when the panel is wide (container query, see `gotchas.md`).
- i18n: `obsCorner*` (search, kind title, most recent, computing, results, no match, clear) and `profileCornersEmpty/Go` in ES/CA/EN; removed `obsCornerCount`, `obsSavedNightMin`, `obsSavedSoilWater`.
- **Verified:** `vite build`; the filter and sort logic with a throwaway script (not in the repo). **Not verified on screen:** any of the above, on desktop or phone, in dark or light theme, nor against a real database. Every corner's snapshot is asked when the dialog opens; one in a cell not loaded yet counts against the per-user new-cell limit (429: it stays without a score).

### Changed — Corner card on the map, collapsible layers box and light theme (2026-10-28, `feat/observatory-ui-polish-3`, #149)

Front end only.

- **Map panel:** the saved corner uses the «Mi rincón» card style, with smaller pills in one scrolling line, a pencil icon to edit and no pin shadow; the photo viewer opened from the map's strip has the tag and delete actions.
- **«Mi rincón» card and edit dialog:** primary edit button; kind icons without shadow; the remove button is plain text with hover only.
- **Layers box** collapses into a layers button (it starts expanded). Habitat pills (forest, soil) in two columns. The «otro» colour of the forest layer is darker so it reads on the relief basemap.
- **Light theme:** lighter corner card with olive pills, olive secondary buttons (`obs-btn`), olive search, select and rows in the species filter card, grey tabs switch in the chart card, no shadow on the species rows.
- **Not verified:** `vite build` and the visual check on desktop and phone, dark and light.

### Changed — Corner photos, second iteration (2026-10-27, `feat/observatory-corners-photos`)

Back end (no migration), front end and three fixes to shared dialogs.

- **Species follow the photos** (`routers/corner_photos.py`, `saved_points.py`; `PhotoStore.remove_species`): tagging a mushroom on a photo (upload or `PATCH`) tags it on the corner too; taking it off a photo takes it off the corner unless another photo of the corner still has it; taking it off the corner (`PATCH /saved-points/{id}` with `species_ids`) takes it off every photo of the corner (the photos stay). Tags set by hand on no photo are not touched by photo changes; deleting a whole photo does not change the corner's tags. Eight scenarios in `TestCornerSpeciesFollowPhotos`.
- **No cache for corners:** `/observatory/saved-points…` (corners and photos) answer `Cache-Control: private, no-store` (`no_store` dependency on both routers). The middleware's public hour made the page read the corner as it was before a tag was added. The rest of `/observatory/` keeps the hour (see `pending.md`).
- **Several photos at once, drag and drop** (`CornerPhotos.jsx`): the file chooser and a drop on the photos section take up to the free places, one after another, with «Subiendo n de m…»; when more are chosen than fit, a notice says how many went up and how many were left out (`obsPhotoOverflow`). A file the server cannot take (too large, unreadable) does not stop the others; a full corner, the daily limit, storage or the network does.
- **Photo viewer in full screen** (`PhotoViewer.jsx`, rewritten): black backdrop like the species' photo viewer, arrows, swipe, Esc; the tag and delete actions are icons at the top right and the tagged mushroom's name is centred under the picture (nothing when there is none). Tagging and deleting are black translucent overlays over the whole viewport (title on the counter's line, content a third of the way down, transparent buttons with a white border). Without `onTag`/`onDelete` it is read only (the map's panel).
- **Tag pills instead of cards** (`SpeciesPills.jsx`): the species of a corner are pills (name, and a × in the edit dialog; the name opens the species' sheet) in the edit dialog, the «Mi rincón» card and the map panel's block. The picker lost its five dashed places (`slots`); `withPhotos` gives each match of its list a small photo (used in the photo viewer). The map panel's block now shows the corner's photos as read-only thumbnails (`CornerPhotos variant="strip"`).
- **Edge-to-edge thumbnails** in the edit dialog and the map panel, like the card's: the row bleeds to the container's edges and the first one starts at the content's left margin.
- **Edit, create and «Mis rincones» dialogs as a bottom sheet on phones** (`ObsModal sheet`): under 640px it rises from the bottom, full width, with a handle to drag it down (max height screen − 50px, like the lists' filters) and the × on the title's line; from 640px up it is the usual centred modal. The edit form takes in the species that appear while it is open (tagged from a photo) so saving does not take them off again; the card's photos are read again after the corner changes. The form has no «Cancelar» (the × closes it); «Eliminar rincón» moved from the card to the edit dialog's footer, on the left (`SavePointForm onRemove`, `CornerModals setMode`).
- **«Mi rincón» card:** the title «Mi rincón» (`obsCornerCardTitle`) on top, then the pin with the kind above the name (not drawn for «sin especificar») and the toponym muted (60 %); only «Editar» is left at the bottom right. «Mi rincón» and «Qué ha pasado» titles at 27px.
- **Map:** closing the clicked point's card (× or Esc) also closes the observed zone below and scrolls back to the top (`closePanel`); the point panel's button reads «Observar zona» (`obsPointObserveShort`).
- **Fixes:** the × of a species' sheet no longer opens its photo viewer (the click reached the hero photo); Esc over a dialog no longer closes the Observatory dialog under it (`useDialogAboveObsModal` gives the slot back a tick later, and the lightbox counts too); opening the lightbox no longer drops the URL's query (`ModalRenderer` pushed the bare path and the Observatory, whose view state lives in `?lat=…`, closed the zone and its open dialog).
- **Local databases need migration 021** (`corner_usage_events`): without it an upload answers 500. `fungus-ingest-test` was at 020.
- **Verified:** corner and photo unit tests (158 in the two files, the two migration-chain ones need `migrations/`), ruff, `vite build`. **Not verified on screen:** everything above in the front end, HEIC with real GPS, account deletion and the 429 limits against a real database, the phone layout.

### Added — «Tipo de bosque» map layer (2026-10-27, `feat/observatory-layer-forest`)

Front end only (no API, no migration): it paints the forest raster the page already loads for the conditions layer.

- **Layer:** a new checkbox in the layers box paints every pixel with the colour of its **dominant forest class** (pinar, encinar, hayedo, robledal, otro). Pixels with less than 10 % forest of the classes shown stay transparent, and the colour fades in until 50 % (`paintForestTypes` / `forestTypeOverlay` in `src/lib/forestLayer.js`, pure functions, rows resampled to Web Mercator like `reliefLayer.js`).
- **Legend as filter** (`ForestTypeLegend.jsx`): one toggle button per type (`aria-pressed`); switching one off removes it from the map and the dominant class is taken among the types still on.
- **Own pane** (`obsForest`, z-index 340) under the conditions layer (350), so both can be on at once; strength scaled per basemap with `ALPHA_SCALE_BY_BASEMAP`. Colours are literal hex (Leaflet rule). The forest raster is loaded when either layer needs it (`useClassRaster('forest', …)`).
- **Texts** `obsLayerForest`, `obsForestLegend`, `obsForestHint`, `obsForestLoading` in es / ca / en. The hint names the source (CREAF MCSC-4) and the ~250 m pixel.
- **Not checked on screen yet:** the colours on the three basemaps (satellite, streets, relief), in the light theme and on a phone.

### Changed — Forest weights per species and data corrections (2026-10-26, `feat/observatory-forest-affinity`)

The forest factor of a species is no longer all-or-nothing by forest type. No API route changes; the layer's `species` block gains a field. Four data migrations (`042`–`045`), no Alembic migration.

- **`species.extra_data.forest_affinity`** (`{ pinar | encinar | hayedo | robledal | otro: 0-1 }`): how well the species fruits under each class of the CREAF raster. When present it replaces what `forest_types` says; without it every class the types fit weighs 1, as before (`forest_classes.class_weights_for`, `clean_affinity`).
- **Weighted share:** the share of fitting forest around a point is `Σ share × weight` per class, through the same 10 %–40 % ramp (`point_habitat.forest_fit`, which also returns `weights`). A lesser host still gives full factor where it is most of the forest and counts for less where it is a minority. Applies to the point's species list, thermometer, chart and calendar, and to the ensemble of excellent edibles (`counts_in_ensemble` takes the affinity).
- **Layer:** `species` carries `forest_class_weights` (per species in the ensemble answer); `reliefLayer.js` uses it in the three places that sum the forest share (per pixel, ensemble, point value). `forest_classes` stays and is derived from the weights.
- **`SpeciesRecord.forest_affinity`** (pairs, keeps the record hashable, so the layer cache key changes when it changes) read from `extra_data`.
- **Data (`migrations/`):** `042` *B. aereus* (adds `hayedo` to `forest_types` and its weights), `043` seven species with several sources agreeing on their hosts, `044` *B. edulis* pinar 0.8 → 1.0 (a mistake of `043`: it penalised pine sites), `045` *B. edulis* soil pH 5.5–6.5 → 4.5–6.5 (acid substrates scored 0.46). `species.js` and `seed_catalog.py` carry the same fields.
- **Not measured:** the weights are a split made from host information in the literature, not data. A GBIF probe (`backend/scripts/gbif_forest_affinity.py`) found too few precise records in Catalonia to measure them (394 for *B. edulis* in all, 90 at 1 km). The audit of the pH ranges lives in the Project (`claude/auditoria-ph-excelentes.md`) and the weights in `claude/pesos-bosque-excelentes.md`; see the 2026-11-03 entry for what was applied.

### Added — Corner photos, first iteration (2026-10-24, `feat/observatory-corners-photos`)

Back end, migration 021 and front end. Photos are the last piece of «Mis rincones»; this is a first iteration, to be refined on screen.

- **API** (login; someone else's corner is a 404): `GET /observatory/saved-points/{id}/photos` (list, with signed URLs), `POST …/photos` (multipart `file` + repeated `species_ids`), `PATCH …/photos/{photo_id}` (replaces the species tagged on the photo) and `DELETE …/photos/{photo_id}`. A corner now carries `photo_count`.
- **Images** (`photo_images.py`, Pillow + `pillow-heif`): any format in, HEIC included. EXIF orientation is applied and all metadata (GPS included) is dropped; two WebP copies come out, thumbnail ≈600 px and large ≈1200 px on the long side, never enlarged; the original is discarded. A file over 15 MB or over 60 Mpx (read from the header, before decoding) is a 413, and one that is not an image a 415.
- **Storage** (`photo_storage.py`): a `PhotoStorage` protocol. `SupabasePhotoStorage` uses a private Supabase Storage bucket through its REST API with the service key (sent as `apikey` and `Authorization`), never overwrites (`x-upsert: false`) and signs URLs in one batch (1 h). The storage keys never leave the server. Tests use an in-memory fake (`tests/unit/fakes.py`). Without `SUPABASE_URL` and `SUPABASE_SERVICE_KEY` an upload answers 503.
- **Limits** (all configurable, 0 = off): 5 photos per corner (409); 30 photo uploads and 50 new corners per user and UTC day (429 with `Retry-After` until midnight UTC). They are counted in the new table `corner_usage_events` (migration 021), so deleting a photo or a corner gives no slot back; rows older than a week are pruned when a new one is written.
- **Cleanup:** deleting a photo, a corner or the account removes the objects first. If the storage fails the call answers 502 and nothing else is deleted, so it can be repeated (deleting a missing object is not an error).
- **Front end:** a «Fotos» section (`n / 5`) in the edit dialog, between the species and the notes, and in the corner card: thumbnails in a row, a dashed «Añadir foto» slot (several files at once, uploaded one after another), a viewer with arrows and keyboard, species tagging with the same search as the corner's, and delete with confirmation. The create dialog says photos are added from «Editar». In `ObsModal` only the topmost dialog answers Esc.
- **Scripts:** `check_photo_storage.py` (smoke test against a real bucket) and `qa_corner_photos.py` (end to end against a running backend).
- **Verified:** 948 unit tests; QA against a disposable Postgres (migrations 001→021 and back one step, upload, list, signed URLs, tag, delete, delete corner) and a dev bucket. **Not verified:** a HEIC photo with real GPS, the account-deletion path and the 429 limits against a real database, the front end on a phone.

### Security — `seed_catalog.py` guard rails (2026-10-24)

A run from a terminal without `DATABASE_URL` read `backend/.env`, which points at production, and overwrote the curated zones and replaced every species' `extra_data`. The data was restored from the SQL files of `migrations/` and checked against the saved Supabase snippets (see `memory/gotchas.md`). Now the script writes only to a local database (`localhost`, `127.0.0.1`, `::1`) unless `--allow-remote` is given, and always names the host and database it is about to write (never the user or the password). Zones are insert-only unless `--overwrite-zones`, and a species' `extra_data` is merged over the stored one instead of replaced. `tests/unit/test_seed_catalog.py`.

### Changed — Observatory interface polish, second round (2026-10-24, `feat/observatory-ui-polish-2`)

Front end only (no API, no migration).

- **Score breakdown** («Ver por qué»): the score is a product of factors, so the rows are multipliers, not shares. Each row now shows the points it takes from 100 (or adds), split in proportion to the logarithm of its multiplier so they add up to exactly the distance to the score. New rows: **Helada** (was hidden inside «Calor y secado») and **Bajada de temperatura ×1,10** (the bonus was applied but never shown). The mean-of-species footnote says the rows are not multiplied together.
- **«Mis rincones» cards:** the score bar is the tagged mushroom's own when exactly one is tagged (labelled with its name), else the mean of the excellent edibles labelled «Condiciones ahora» (was «Cond. de recolección»). Two-line header (kind and «Mis rincones» link; pin, name and toponym), horizontal species scroll bleeding to the edge, coordinates with the kind, altitude and forest icons, one line with the notes.
- **Observed zone:** the right column is `clamp(20rem, 30%, 30rem)`. The subtitle reads Lugar · Coordenadas (crosshair) · Altura · Tipo de terreno, each with an icon (`FOREST_ICONS` moved to `habitat.js`). «Quitar rincón» is now «Eliminar rincón».

### Changed — Observatory interface polish (2026-10-23, `feat/observatory-ui-polish`)

Front end only (no API, no migration).

- **Charts** (`WeatherChart`): lines are smooth (monotone Bézier, `smoothPath` / `smoothPoints` / `smoothArea` in `chartData`), no per-day dots. **Condición:** vertical red→green gradient by score (stops at the middle of each band, from the `--ui-score-*` tokens), with a translucent fill down to the axis. **Temperatura:** the max–min band is a gradient by temperature (blue cold, red hot), mean in the theme's cream, soil in dark brown, the species' min/opt/max as red dotted lines. **Lluvia / Humedad / Viento:** accumulated rain, humidity and wind are a smooth line with a fill that goes from transparent at the X axis to full colour at the highest value of the window (recomputed when the timeline moves); wind is light grey and no longer bars.
- **Condición keeps its width while panning:** the chart has a fixed number of slots after the window: the real days between the window and today, then the forecast, so dragging back no longer rescales it (the real days after the window sit in a lighter band).
- **Data table** opens in a modal (zebra rows, ochre header, score in its band colour).
- **Timeline:** the dates and «Volver a hoy» (right) are one line of fixed height, the hint is always the second line.
- **Layout of the observed zone:** two independent columns (left: thermometer and chart; right: corner card, species filter, «Detonantes y frenos»), so a card never waits for the height of its neighbour. The right column is `clamp(22rem, 38%, 34.5rem)`. Forecast and calendar sit side by side from 1440 px, with smaller text and icons in the forecast cards. On phones the chart now comes before the corner card.
- **Species filter:** a card icon next to the edibility tag opens the species' catalogue preview; choosing (or unchoosing) a species scrolls smoothly to the top of the zone. The map layer's search says «Filtrar por seta…».
- **Corner card and buttons:** the saved corner card has an ochre-brown background (`coffee`) and the `ring-2 ring-bar` outline, with a «Mis rincones» link (opens the list modal) at its top right; «Mis rincones» and both «Guardar rincón» buttons share that look.
- **«Volver al mapa»:** a chevron over small uppercase text on a 100 px gradient of the page's green that ends where the zone starts (replaces the pill button).
- **Fullscreen** no longer uses the browser's Fullscreen API (it takes Esc for itself and left fullscreen when a modal was closed with Esc): the page just covers the viewport, so Esc is always the page's. A dialog on top (`isDialogAbove`) takes the Esc before the page.

### Added — «Mis rincones», interface (2026-10-23, `feat/observatory-corners-ui`)

- **Corner card** in the observed zone (right column, above the species panel) and a compact block in the map's point panel: pin by kind, name, notes, species as cards (page) or 4:3 photos with a thin horizontal scroll (panel), «Editar» and «Quitar rincón» in dialogs. Notes that only repeat the species' scientific names are hidden.
- **Create/edit dialog:** kind selector (radio cards), species picker with a search box and an overlay list (up to 5 slots, dashed placeholders), a soft kind suggestion. A species opens its catalogue preview over the dialog.
- **«Mis rincones» map layer** with `leaflet.markercluster` (pins per kind, first row of the layers box) and a fullscreen mode for the whole page (Fullscreen API, CSS fallback): Observar and Guardar keep it and scroll to the zone.
- **Species panel** renamed «Filtrar por seta en esta zona» (was «¿Qué seta buscas?»): catalogue photo to the card's edge, edibility tag, score at the right next to the details arrow, themed clear button for the search.
- **Backend:** a blank name (on create or PATCH) is stored as the nearest toponym, else the coordinates; `name: null` stays a 422.
- **Dependency:** `leaflet.markercluster` ^1.5.3 (run `npm install`).

### Removed
- The species rows' grade text (Favorable, Posible…) and the `obsSpGrade_*` keys: the score already says it.

### Added — «Mis rincones», data model (2026-10-22, `feat/observatory-corners-model`)

- **Migration 020:** `saved_points.kind` (`unspecified` default, `mushroom_site`, `prospect`, `parking`; check constraint) and three tables with RLS on and cascade deletes: `saved_point_species` (species tagged on the corner), `saved_point_photos` (up to five per corner, only the storage keys of the thumbnail and the large version) and `saved_point_photo_species` (species tagged on a photo).
- **API:** `POST` and `PATCH /observatory/saved-points` accept `kind` and `species_ids` (`[]` clears them); unknown species answer 422. Responses carry `kind`, `species_ids` (direct, editable) and `all_species_ids` (direct plus photo tags, deduplicated).
- **Rule:** only what the user writes plus the coordinates is stored; everything derived is computed when the corner is opened. `elevation_m` stays until the cards can read the elevation model.

### Removed — stored provenance of saved points (2026-10-22, `feat/observatory-corners-model`)

- Migration 020 drops `forest_types`, `cell_id`, `land_cover_layer/code/name/retrieved_at`, `toponym_name`, `toponym_label` and `composition`. The downgrade brings the columns back empty (the data is not recoverable).
- Service and router code that wrote or read them is gone (`author_forest_types`, `composition_json`, `stored_cover`, author types in `build_species_response`).

### Changed — saved points read their context live (2026-10-22, `feat/observatory-corners-model`)

- `GET /observatory/saved-points/{id}/species` asks land cover and forest live instead of using stored values.
- The saved-point card shows the coordinates as its label (the toponym is no longer stored).

### Added — Observatory in the header and user menu (2026-10-21, `feat/observatory-header-menu`, step 9 of `feat/observatory-page`)

- **Header with five sections:** Inicio, Zonas, Observatorio (`/observatorio`), Catálogo, Micología. Between `md` and `lg` the items are icons only, with `aria-label` and `title`; from `lg` they show icon and text.
- **`UserMenu.jsx`:** avatar button on the right (initials, or the user icon) with a dropdown. Signed in: Perfil, Generador de imágenes (admins only, `/admin/generator`) and Cerrar sesión (goes to `/` when it is called from `/perfil` or `/admin/*`). Guest: Perfil and Iniciar sesión (opens `AuthModal`). Closes on Esc, outside press and navigation; arrow keys move between items. On phones the avatar sits next to the hamburger, which now lists only the five sections (with `aria-label`).
- **`glass-olive-92`** (`glass.css`, `--glass-olive-92` in `tokens.css`): near-opaque variant for the dropdown (0.92 dark, 0.95 light).
- Icons `IC.observatory`, `IC.logout`, `IC.login`; i18n keys `imageGenerator`, `userMenu`, `menuOpen`, `menuClose` (es, ca, en).

### Removed — Público/Admin toggle (2026-10-21)

- `isAdminView` / `setIsAdminView` (`AppContext`), the toggle in `Profile.jsx`, the `useEffect` in `ImageGenerator.jsx` that forced it, and the admin items of the header (Generador, Galería). Admins reach the generator from the user menu; `AdminGuard` stays.
- i18n keys `modoPublico`, `modoAdmin`, `adminMode` and `adminGenerator` (replaced by `imageGenerator`). `adminGallery` stays: `AdminGallery.jsx` uses it as its title.

### Added — forecast on the conditions layer (2026-10-21, `feat/observatory-layer-forecast`, 7b-bis)

- **Reference day up to today + 7** (`FORECAST_LAYER_DAYS`) in `GET /observatory/layer/probability` and `/probability-excellent`. From today on the days are the cell's stored forecast, scored with the same v2 model and the same relief bands as the observed days. **No new table and no migration:** the 16 forecast days were already stored per cell in `climate_cell_history` (`source='forecast'`) by the cell load and the daily refresh (7a), in the same Open-Meteo request, so the call budget does not change.
- **`prepare_climate(..., forecast_until, fresh_since)`** (`services/point_series.py`): continues the observed days with the forecast from today, only if yesterday is observed. The forecast must be continuous: a missing or incomplete day ends it (never filled, the model would invent that day's rain) and the cell has no score for later days. A forecast row fetched before `forecast_fresh_since(today)` (UTC midnight, `FORECAST_MAX_AGE_DAYS` = 2 days before today) does not count.
- **New answer fields:** `max_date` (last day that can be asked), `forecast_from` (today) and `basis` (`real` | `forecast`; today already counts as forecast). `clamped` now means the date asked is beyond `max_date`. `last_data_date` is still the last observed day.
- **Slider** (`LayerDayControl.jsx`): reaches `max_date`, a strip under it marks the forecast stretch and the label says «previsión».
- **Cache signature** (`SqlCellStore.data_signature()`) adds the latest download of forecast rows (`forecast_signature_statement`); `layer_cache` LRU goes from 24 to 64 entries (a day slider fills 24 for one species).
- **`scripts/ingest_cells.py`:** new `refresh --max-calls` (what the server's daily job does, ~3 weighted calls per cell) and `status` now prints the forecast rows by the UTC day they were downloaded, marking the cells too old for the layer.
- Tests: `tests/unit/test_layer_forecast.py` (reference day, week limit, holes, freshness, closeness to the calendar, same model over its own window, signature) and two endpoint tests in `test_layer_probability.py`.

### Changed — map look on the dark basemaps (2026-10-21, 7b-bis)

- **Relief basemap:** the conditions layer pane is blended with `mix-blend-mode: multiply`, so the black-and-white shading shows through the colour.
- **Opacity per basemap** (`ALPHA_SCALE_BY_BASEMAP` in `lib/layerColors.js`, applied in `reliefOverlay`): satellite ×0.8, streets ×1.5, relief ×2 over the band alphas (a pixel's alpha tops out at 1).
- **Place names above the layer:** streets and relief draw CARTO without labels and the labels in their own pane (`obsLabels`, z-index 360, over the layer at 350 and under the markers). Satellite keeps ICGC's hybrid tile, with the names printed in it. Streets now makes two tile requests per view (relief already did).

### Added — conditions layer on the interactive map (2026-10-20, `feat/observatory-layer-probability`, 7b)

- **Conditions layer** (`GET /observatory/layer/probability`, `routers/observatory_layer.py`, `services/layer_probability.py`): cells are scored at relief bands (every 300 m, spread 900 m) with the species' v2 model; the client paints every pixel from the elevation raster (`lib/reliefLayer.js`, kernel blend of neighbouring cells) so the map gains detail where the relief changes. Species selector over the full catalogue (`SpeciesLayerPicker.jsx`); species range ±150 m around its altitude window.
- **Mean of excellent species** (`GET /observatory/layer/probability-excellent`, `excellent_layer` + `compute_v2_multi`): with no species chosen the layer shows the mean score of the excellent species present at each pixel (in range, habitat factor ≥ 0.05, in season). Shared computation: 37 species ≈ 3 s on the real database.
- **Habitat factors per pixel:** forest ramp (0 below 10 % cover, 1 at 40 %) × soil pH factor, from two private rasters (`/observatory/layer/forest-raster[/meta]`, `/substrate-raster[/meta]`) built by `scripts/build_forest_raster.py`, `build_substrate_raster.py`, `build_elevation_raster.py` (raw `.bin` + `.json` in `frontend/public/data/` for elevation; forest and substrate stay in `local-data/`).
- **Layers box** (`MapLayersBox.jsx`) under the view switch, relief basemap (ICGC), day control (`LayerDayControl.jsx`), value of the clicked point as a big coloured score in the point panel, attributions (Copernicus DEM GLO-30, ICGC lithology CC BY 4.0, CREAF MCSC-4).
- **Layer cache** (`services/layer_cache.py`, LRU 24): key = kind, day, `SqlCellStore.data_signature()` (cell count, max refreshed/loaded/climate timestamps) and the species record(s). Own `Cache-Control` of a route is now kept by the middleware.
- **Check script** `scripts/check_layer_probability.py` for the real database (history query 145–263 ms, one species ≈ 1.5 s, 37 excellent ≈ 3 s).
- `species=excellent` accepted by `/point/snapshot`, `/point/series` and `/point/calendar` (`services/point_ensemble.py`).

### Changed — conditions layer (2026-10-20, 7b)

- **Wording:** the score is an *index of favourable conditions* (weather, altitude, forest, soil), **not** a probability of finding mushrooms; abundance and mycorrhiza are not modelled. UI texts say "conditions".
- **Forest is judged around the point:** CREAF raster mean within 500 m (`HABITAT_RADIUS_M`), soil from the exact pixel; the ICGC land cover is informative only ("Bajo el punto"). Author forest types of saved points no longer decide anything and were removed from the save form.
- **Thermometer without species = ensemble:** per-day mean of v2 scores of the excellent species present, the same number the map shows; out of season → 0, conditions list empty; snapshot returns `ensemble:{count}`.
- Saved points use the same sources as the interactive map, not the points of interest of the zones section.
- **Thermometer with no excellent species fitting the place** (no forest, altitude or soil out of range): reads the general climate score instead of 0 (`ensemble.climate_only`); the count in the note only includes species in season that day.
- **The mean of excellent species only includes forest species** (`counts_in_ensemble`): meadow, garden, riparian or untyped species count nothing, so a town lawn does not paint a place green. Applies to the map layer, the thermometer, the chart and the calendar.
- The point panel stays on the map after «Observe this zone» and when the page opens on a point's URL; it shows the height from the relief raster when the elevation service gives none, and hides the score caption when the layer paints nothing.
- **Thermometer breakdown now explains the score:** the factors `needs` (what the species asks of frost, drop and humidity) and `fit` (altitude × forest × soil) are returned and shown as rows and in the formula; with no species the formula says it is the mean of N species.
- Explanations moved into ⓘ tooltips (`InfoTip`): thermometer note, layers box, point panel. Point panel shows a dots loader while the score is calculated and the caption reads «Índice de condiciones» (not «favorables»). Display font uses lining figures; thermometer shows «/ 100».
- Without a forest around, the species list shows the species the forest cannot judge (meadow, garden, riparian); the thermometer starts on the species chosen on the map.
- Observatory score bands read as conditions in es/ca («Muy buena», «Mala», «Condiciones excelentes»…); chart tab «Momento» is now «Condición». Zones keep their own labels.

### Fixed — `/point/species` (2026-10-20, 7b)

- The `excelente` edibility value was not recognised when listing compatible species.

---

### Added — server-side ingestion of the Open-Meteo cells (2026-10-18, `feat/observatory-map-ingest`, 7a, in progress)

- **Discovery by probing** (`services/cell_discovery.py`, `cell_ingest.py`, `scripts/ingest_cells.py`): the model grid is not known by arithmetic, so a lattice of 655 probe points finer than a cell (0.06° × 0.10°) is sent to the archive API in batches of 50 locations, each answer names the cell the point falls in, and the distinct answers are the cells. Cells that touch Catalonia are picked with a rectangle-against-outline test (`catalonia_outline.py`, a drawing, not a survey). `holes` / `discover --holes` find neighbours expected but not found and probe only those.
- **Subcommands:** `plan` (offline), `discover [--max-calls]`, `load [--max-calls --limit]`, `status`. Resumable: each cell is saved when done, a rerun continues with what is left. Paced at 70 calls/min, stops on budget, on a 429 or after 5 failures in a row. A friendly message (exit 2) when the tables do not exist.
- **Daily refresh job** `cell_refresh` at `ingest_cron_hour`:45 UTC in `main.py`, least recently refreshed first, within `OBSERVATORY_CELL_REFRESH_BUDGET` (default 1500 calls, 0 = off). `refresh_recent` has a caller for the first time.
- **New connector call** `OpenMeteoConnector.resolve_grid_batch`, `CellProvider.load` made public, `CellInfo.refreshed_at`, `SqlCellStore.known_lookup_keys` / `list_cells`.
- Tests: discovery geometry on a fake grid that keeps the cell width in kilometres and has an offset per row, ingestion with fake store and loader, and `resolve_grid_batch`. Checked on a disposable Postgres against real Open-Meteo: 444 cells stored, 423 touch Catalonia, all 423 loaded in three runs (cells that failed with a transient 503 loaded on the rerun). Not checked yet: the real cost per cell (the script's `calls~` is an estimate, 21 per cell) and the daily job in `main.py`.

### Removed — fixed-grid territory rain map (2026-10-18, `chore/observatory-remove-territory-rain`)

- **The rain heat map of «Área de territorio» is taken out before any deploy.** It is superseded by the interactive map with data layers (backlog item 7; the rain layer is 7c). Removed: `GET /observatory/territory/rain` and its router, `services/territory_rain.py`, `territory_rain_store.py`, `territory_grid.py`, the `TerritoryRainCache` model, **migration 020** (`territory_rain_cache`; it never reached `main` or Render, so migrations end at 019), the 05:30 UTC rebuild job and its 20 unit tests; in the front `RainHeatMap`, `RainTimeline`, `cataloniaOutline.js`, `fetchTerritoryRain`, the `obsHeat*` strings (ES/CA/EN) and the rain helpers of `territoryData.js`. The zone ranking stays until the Top 10 layer (7f). Avoids ~770 Open-Meteo calls on the first load.

### Added — Observatory page, second block (2026-10-18, `feat/observatory-page`: step 7 and extras)

- **Calendar (step 7)** from `/point/calendar`: 7 real and 35 future days in a Monday-first grid, colour by score band, and the three origins told apart (`real` dashed outline, `forecast` plain fill, `estimate` «≈»; an estimate is never presented as a forecast). Follows the species chosen in «¿Qué seta buscas?». The request is made once in `ObservedZone` and shared with the chart.
- **New `GET /observatory/point/forecast`** (`services/point_forecast.py`, 5 unit tests): the forecast stored in the point's cell from today, up to 16 days, with temperature shifted to the point's elevation (rain and wind are the cell's); `days` is empty when the cell has no forecast. Front: «Previsión en {zona}» block with seven day cards (icon, max/min, rain bar, wind, tag Helada / Calor / Lluvia útil) and a dimmed strip for days 8–16.
- **Chart «Momento» looks 21 days ahead** (dotted line, band from today; days with a forecast and days estimated without one are told apart in legend and tooltip) and **can be dragged** with the mouse or finger like the timeline. **Timeline** replaces the 7/20/60/120 selector (drag, stretch 7–180 days, keyboard, «Volver a hoy»); the window lives in the URL as `hasta` and `dias`; the thermometer and species list follow its end date. `usePointData` has a `keepPrevious` option (`stale`), so a new window dims the previous answer instead of collapsing it and shifting the page.
- **Map stays on the page** when a zone is observed: smooth scroll to the zone (instant on first load or with reduced motion) and a strip of map above it that acts as «Volver al mapa». «Zonas guardadas» is a button next to the title that opens a modal; saving, editing and removing are modals too. Vocabulary: «Guardar esta zona», «Eliminar zona» (broken-heart icon). Removing the observed zone stops showing it and scrolls to the map. Filters (species, window) are pills above the thermometer.
- **Map search lists the last 5 searches** when focused and empty (browser `localStorage`, key `fungus-obs-recent-searches`; nothing on the server).
- **«Área de territorio»** (`TerritorySection`, independent of the search; centred on the observed zone when there is one): a ranking of zones («Cerca (20)» / «Seguidas (N)», score, followed heart, lowest factor, «Observar esta zona ↑»; it reuses `/zones`). It had a rain heat map over a 55-point grid; that part was removed before shipping (see «Removed» below).
- **Fixed:** `/point/snapshot` answered 404 for a date the cell has no row for (a gap, or `hasta` before the first day); it now scores the nearest earlier day, and still answers 404 before the first day.
- About 130 new strings in ES, CA and EN (`obsCal*`, `obsFc*`, `obsRank*`, `obsTer*`, vocabulary). **Not checked against the real backend**: the heat map and the layout were reviewed with invented data in a test browser; no phone, dark-theme or real-data pass yet (step 10).

### Added — Observatory page, first steps (2026-10-17, `feat/observatory-page`, steps 1–6 and 8 of 10)

- **New route `/observatorio`** (lazy-loaded in `App.jsx`): the page of the Observatory over the free map. Not in the header yet (step 9). The page and the API calls need a session; a 401, a 422 outside Catalonia, a 429 with `Retry-After` and a 503 each have their own notice (`ObservatoryNotice`).
- **Map and view state in the URL**: Leaflet map with the ICGC orthophoto and the CARTO basemap; a click picks a point. The URL holds `lat` and `lon` (5 decimals); a broken or out-of-Catalonia link falls back to the default view and rewrites the URL, and the browser's back button round-trips. While a zone is observed the map is hidden and «Volver al mapa» brings it back at the last observed position.
- **Place search** (`geocodingService.js`): Photon (OpenStreetMap data) limited to Catalonia, because Open-Meteo's geocoder does not know passes, peaks or springs. Public instance with fair use and no SLA; the module is the one to swap for a backend endpoint if the app grows.
- **Thermometer** driven by the backend's codes (never a score without its reason), **point panel** (toponym, forest cover, macrotype), and the standing credits of **Open-Meteo, ICGC, Photon and OpenStreetMap** (`Attribution.jsx`).
- **Saved points**: save, edit and remove from the observed zone, with name, notes and the author's forest types; «Mis puntos» opens the list of cards under the buttons.
- **Species list** for the observed zone (edibility filter, chosen species drives the chart's range) from `/point/species`; the list state lives in `ObservedZone`.
- **Charts** («Qué ha pasado»): score, rain, temperature, humidity and wind over 7, 20, 60 or 120 days (the request asks for `days + 21`, capped at 180, so the 21-day accumulations are complete). Score line with a per-day gradient by band, v1 as a dashed reference, limiting-factor strip, triggers and brakes as numbered events with their list, tooltip per day, filters and legend under the chart, and a data table. Pure logic in `src/lib/chartData.js`.
- **Design**: cards use `.obs-card` (the same shadow as the zones page), borderless `ObsSelect` and inputs like the rest of the app, custom `.obs-chk` checkboxes. About 850 new strings in ES, CA and EN.
- **Backend**: `GET /point/species` now returns `synonyms` for each species (`routers/species.py`, `schemas/species.py`).
- Not in this commit series: calendar (step 7), header entry and avatar menu (step 9), mobile, language and dark-theme pass (step 10). **Not yet checked against the real backend**, only against mocks. The frontend has no automated tests; checked with `npm run build`, manual review and temporary browser scripts.

### Fixed — Retry-After readable from the browser (2026-10-17, `fix/observatory-cors-retry-after`)

- **CORS now lists `Retry-After` in `Access-Control-Expose-Headers`** (`app/main.py`). The 429 (daily limit of new cells) and 503 (provider down or daily budget spent) answers of the Observatory carry it, but a browser on another origin (Vercel to Render, or `localhost:5173` to `localhost:8000`) hides every header that is not exposed, so the page could not tell the user when to try again. New `tests/unit/test_cors.py` (588 unit tests in total).

### Fixed — UTC date in the climate export script (2026-10-17, `fix/observatory-export-climate-utc-date`)

- **`backend/scripts/export_zone_climate.py` computes "today" in UTC** (`datetime.now(UTC).date()`) instead of the local date. Open-Meteo counts days in UTC: between 00:00 and 02:00 in Madrid the local date is a day ahead and its forecast limit rejected the requested range.

### Fixed — Retry-After readable from the browser (2026-10-17, `fix/observatory-cors-retry-after`)

- **CORS now lists `Retry-After` in `Access-Control-Expose-Headers`** (`app/main.py`). The 429 (daily limit of new cells) and 503 (provider down or daily budget spent) answers of the Observatory carry it, but a browser on another origin (Vercel to Render, or `localhost:5173` to `localhost:8000`) hides every header that is not exposed, so the page could not tell the user when to try again. New `tests/unit/test_cors.py` (588 unit tests in total).

### Fixed — UTC date in the climate export script (2026-10-17, `fix/observatory-export-climate-utc-date`)

- **`backend/scripts/export_zone_climate.py` computes "today" in UTC** (`datetime.now(UTC).date()`) instead of the local date. Open-Meteo counts days in UTC: between 00:00 and 02:00 in Madrid the local date is a day ahead and its forecast limit rejected the requested range.

### Added — MCSC-4 grid preprocessing and pure composition (2026-10-17, `feat/observatory-mcsc-grid`)

- **New `app/services/mcsc_grid.py` (pure, stdlib only)**: the tile format of the CREAF MCSC-4 land cover as a 25 m grid, a `Grid` reader over any tile loader and `composition()` / `composition_at()`. Each cell holds the class (`C_SIMPLE` code) of the polygon at its centre as an index into a code table (0 = no data), 1 byte per cell (2 bytes automatically beyond 255 codes), in tiles of 1024×1024 cells (25,600 m) anchored at the UTM 31N origin, compressed with `lzma` and named `{tx}_{ty}.lzma`, next to a `manifest.json` (cell and tile size, CRS `EPSG:25831`, bytes per cell, code table with `confirmed`, sheets). `bqs` and `bqp` carry `confirmed: false`.
- **`composition(grid, x, y, radius_m)`** returns the share (%) of each code among the cells with data whose centre is within the radius (inclusive), biggest first and ties by code. Cells without data (outside the sheets, a missing tile) are not counted, so a window crossing the grid's edge neither invents forest nor invents «no forest»; no data at all gives `[]`. Its output feeds `composition_json` (saved points). Not wired to any endpoint yet: `/point/forest` still returns `composition: null`.
- **New `scripts/mcsc_preprocess.py`** (`cd backend && python -m scripts.mcsc_preprocess --dirs <sheets> --out <grid>`): every `.shp` under the folders (UTM 31N required, else an error) becomes tiles with one code table shared by all sheets; where sheets overlap the first one in name order keeps the cell; null shapes and empty codes are skipped and counted. The output is deterministic and an existing grid is only replaced with `--overwrite` (stale tiles are removed). Never commit the sheets or the tiles (CREAF licence unconfirmed).
- Measured on sheet 36321: 8,628 polygons, 82 codes, one tile of 43,472 bytes. 38 new unit tests (586 in total): synthetic sheets written on the fly run everywhere; those using the real sheet are skipped without `local-data/` (or `MCSC_FIXTURE_DIR`) and compare 300 cells and three compositions against the polygon lookup of `mcsc_lookup.py`.

### Added — saved points (2026-10-16, `feat/observatory-saved-points`)

- **New endpoints under `/api/v1/observatory/saved-points`** (login required; someone else's point, or a missing one, is a 404): `GET` (mine, newest first), `POST` (201), `GET /{id}`, `PATCH /{id}` (only `name`, `notes` and `forest_types`; coordinates cannot change, a moved point is a new point; `forest_types: null` goes back to the derived types), `DELETE /{id}` (204) and `GET /{id}/species` (same answer as `/point/species` for the saved coordinates).
- **Migration 019** (applies on Render's startup): table `saved_points` with the user's choices (`name` 1–80 characters, `notes` up to 2000, `forest_types` as a list) and the provenance of the derived data: land cover `layer`, class `code`, `name` and retrieval date; toponym `name` and `label`; MCSC-4 `composition` (`{"radius_m": 300, "items": [{"code": "bfs20", "pct": 95.0}]}`, null until the grid exists); `elevation_m`; `cell_id`. Unique `(user_id, lat, lon)` (coordinates rounded to 5 decimals), index `(user_id, created_at)`, RLS on, `ON DELETE CASCADE` from `users`. **No raw texts from the services and no derived macrotype are stored**: the macrotype is derived again from the stored class, so a change in the mapping applies to old points without asking the ICGC again. `cell_id` has no foreign key because cells are a rebuildable cache.
- **The server records the provenance**, never the client: a body with land cover, toponym, elevation, cell or composition is a 422. Land cover, toponym, elevation and cell are looked up when saving; a failing service leaves its fields null and never blocks the save. Saving never creates a cell nor spends the new-cell budget (`cell_id` comes from `cell_lookup`, or null). The name defaults to the nearest toponym, then to the coordinates.
- **The author's forest types win** (decided with Marcos: one point can have several): `forest_types` takes `pinar`, `hayedo`, `robledal`, `encinar` (1–4, no repeats). In `/{id}/species` they win over the land cover, even over «no forest»; the catalogue's `mixto` species always fit. Without them, the stored class is read again with the current mapping, and the ICGC is asked only if it had failed when saving.
- **Setting `OBSERVATORY_MAX_SAVED_POINTS_PER_USER`** (default `0` = no limit, like the per-user cell limit; the Observatory is not born limited). Over it, and for a point already saved at those coordinates, the answer is 409 before any service is asked.
- **`/point/species` now returns `forest_source`** (`author`, `land_cover` or `null`: which one decided the forest types). Additive.
- Refactors: `build_species_response` (shared by both species endpoints), `cover_from_class` in `point_forest.py` (also used to read a stored class again), Catalonia's bounding box moved to `services/geo_bounds.py`. 548 unit tests pass.
- Not in this branch: the composition (MCSC-4 grid), following saved points or notifications, and featured (curated) points: `user_id` is NOT NULL for now.

### Added — per-user daily limit of new cells (2026-10-16, `feat/observatory-user-limit`)

- **A user can open at most 10 new Open-Meteo cells per UTC day.** Beyond that, a point whose cell is not stored yet answers **429** with `Retry-After` (seconds until midnight UTC); points in stored cells keep working, for that user and everybody else. Applies to `/point/series`, `/snapshot`, `/species` and `/calendar`. Configurable with `OBSERVATORY_MAX_NEW_CELLS_PER_USER_PER_DAY` (default 10, `0` disables it); the global `OBSERVATORY_MAX_NEW_CELLS_PER_DAY` (503) still applies, and when both are spent the user's 429 wins. Both caps are ours, not Open-Meteo's: with the Professional plan they are raised or removed.
- **Migration 018** (applies on Render's startup): `cells.created_by` (nullable FK to `users.id`, `ON DELETE SET NULL`) and index `ix_cells_created_by_created_at`. Existing cells have no creator and cost nobody anything.
- Only the user whose click creates the cell pays for it. A retry after a provider outage is not a second new cell, and one user's refusal is not shared with another user asking for the same new point at the same time. `CellProvider.get(..., user_id=None)` (jobs) is never limited per user. 476 unit tests pass.

### Added — `/point/forest`, forest-aware species and snapshot (2026-10-15, `feat/observatory-forest`)

- **New `GET /api/v1/observatory/point/forest?lat=&lon=&radius=300`** (login required, Catalonia only). Returns the nearest toponym (ICGC reverse geocoder), the point's elevation, and the forest from the ICGC land cover 2024 (`cobertes_2024`, point query): `forest` true/false (null if the service did not answer), `macrotype` (`conifera`, `esclerofilo`, `caducifolio`, `bosque_otro`), the land-cover class, and `composition: null` until the MCSC-4 grid exists. `radius` accepts 100–1000 m (422 outside) and is echoed; it will size the composition. It never loads a climate cell. A failing ICGC service gives `toponym: null` / `forest: null`, never an error.
- **`/point/species` with no forest** returns empty `species` and `excellent` with `reason: "no_forest"` and `forest_known: true`; the cell still loads, so the climate endpoints keep answering. In a forest, species are filtered by the land cover's macrotype through the catalogue's forest types (`conifera` → `pinar`, `esclerofilo` → `encinar`, `caducifolio` → `robledal`/`hayedo`; `mixto` fits any); with the forest unknown nobody is excluded and the forest condition stays `pending`.
- **`/point/snapshot` stays one thermometer per point** (decided 2026-10-15: the climate does not change with the forest around the point; where several forest types are present, the species list is what is split by type). The flat response replaces the temporary `entries` list of `feat/observatory-api` and carries `forest`.
- **Source data and provenance travel with the answer.** `land_cover` (in `/point/forest`, `/point/species` and `/point/snapshot`) carries the ICGC's class `code` and `name` as received, plus `provider`, `service`, `layer` (`cobertes_2024`), `licence` (CC BY 4.0) and `retrieved_at`, next to the macrotype we derive. The toponym carries the same provenance (its licence is `null`: the geocoder declares none). `/point/forest?raw=true` also returns `raw`: the land-cover text answer and the geocoder feature exactly as the services sent them (debugging and audits; off by default, it adds ~1 KB per call and nothing a client needs).
- New `services/point_forest.py` (parsing separated from HTTP, ~10 m LRU cache for the land cover, failures not cached). Tests with real ICGC answers recorded on 2026-10-15; 435 unit tests pass.
- Findings from the ICGC probe: the geocoder lists `topo1` before `topo2`, so the nearest is chosen by `distancia` across both; buildings, historic buildings and facilities (`Edificació`, `Edificació Històrica`, `Equipament`) are skipped so in a town the name is the town's; the WMS answers only `text/plain` (`application/json` is a ServiceException); outside Catalonia the geocoder returns an empty collection and the WMS "no results"; the sea is class 0 "Sense dades" (forest null, not false).

### Added — Observatory API by coordinates (2026-10-15, `feat/observatory-api`)

- **New endpoints under `/api/v1/observatory/point`, login required (401 without a token), lat/lon limited to Catalonia (422 outside)**: `series` (7–180 days; climate, v1, v2 and factors per day, plus events and the coldest night), `snapshot` (thermometer, limiting factor, key facts, every active condition with code, sign, values and hint, explanation code, v1), `species` (compatible species with score, grade, conditions and best window; followed first; excellent edibles in their own list) and `calendar` (7 real days and 35 ahead, each one `real`, `forecast` or `estimate`; best day and days at 55 or more). The backend returns codes and values, the front writes the sentences.
- **Cells are the base unit.** New tables `cells`, `cell_lookup` and `climate_cell_history` (migration 017, RLS on). A click is resolved to its Open-Meteo grid cell (memory LRU, then `cell_lookup` by ~500 m buckets, then one cheap API call); the cell's 280 days plus the 16-day forecast load on the first request (`source: live`, ~1 s) and later requests are served from the database (`source: stored`, ~30 ms). Simultaneous first requests share one load, a failed load stays retryable, an archive day is never replaced by a forecast day, and a daily budget of new cells (`OBSERVATORY_MAX_NEW_CELLS_PER_DAY`, default 60) answers 503 with `Retry-After` while cached cells keep working.
- **Altitude correction to the point** (`services/elevation_correction.py`): temperature and soil −0.65 °C per 100 m, humidity −0.13 points per 100 m; rain and wind are the cell's regional value. The point's elevation comes from the Open-Meteo elevation API; if it fails the response says `elevation_corrected: false`.
- New services `cell_provider`, `cell_store`, `point_series`, `point_events`, `point_species`, `point_calendar`, `point_elevation` and router `routers/observatory.py`; setting `observatory_max_new_cells_per_day`.
- Not in this branch yet: the per-user limit of new cells (429), `compare_years`, and saved points.

### Fixed — Forecast request past Open-Meteo's UTC limit (2026-10-15, `feat/observatory-api`)

- Open-Meteo counts the 16-day forecast limit from the UTC date. Between 00:00 and 02:00 in Madrid the local date is a day ahead, so asking for the 16th day returned HTTP 400. `OpenMeteoConnector` now stops at `min(local, UTC) + 15` and keeps the provider's reason in the error and the log. The daily ingest (05:00) was never affected.

### Added — Probes and tools for the free-map design (2026-10-14, `epic/observatory`)

- **New `memory/observatory-free-map-prd.md`**: repo copy of the free-map PRD (the Claude Doc stays the source of truth). `memory/observatory-prd.md` remains the phase-1 record and now points to it.
- **Design decisions only, no app change.** The Observatorio will work for any coordinate in Catalonia (map click, login required, cells loaded on demand, forest composition, index per forest type). The API plan is in `memory/observatory-plan.md` («Update 2026-10-14») and the backlog in `memory/pending.md`.
- **New `backend/scripts/probe_open_meteo.py` and `audit_zone_climate.py`**: grid, altitude correction, forecast/archive seam and consistency of the stored climate against the archive. Read-only.
- **New `backend/scripts/probe_geo.py`**: probes the ICGC reverse geocoder, the ICGC land-cover WMS (`cobertes_*`) and the MFE WMS (not usable: broken certificate chain and server error). `--cobertes-check` compares the land-cover macrotype with the stored forest type.
- **New `backend/scripts/suggest_forest_points.py`**: proposes corrected coordinates for zones whose point is not in a stand of the stored forest type. Writes a CSV only.
- **New `backend/scripts/mcsc_lookup.py` and `inspect_dbf.py`**: read the CREAF MCSC-4 shapefile sheets (stdlib only), decode the level-5 species code in `C_SIMPLE` and print the species composition around a point (`--radius`).

### Added — 16-day forecast stored per zone (2026-10-11, `epic/observatory`)

- **New table `zone_forecast`** (migration 016, RLS on): the Open-Meteo forecast per zone and target day (temperatures, soil, rain, max rain probability, humidity, wind). Kept apart from `climate_history`, which only holds observed days. Each daily run replaces the zone's rows; days before today are deleted.
- **No extra Open-Meteo calls**: the daily ingest already asked the forecast endpoint for the last 7 days; `OpenMeteoConnector.fetch_range_and_forecast` extends that same request to today + 15 and splits observed from forecast days. The archive API never gets the forecast variable (it rejects it) and backfills store no forecast.
- A failing forecast write is logged and never loses the observed days. New setting `forecast_days` (default 16); the ingest summary reports `forecast_rows`.
- **New `backend/app/services/forecast.py`**: `load_zone_forecast` and `build_forecast_days` (first 7 days as cards, the rest as a trend row) with warning codes `frost` (min < 0 °C), `heat` (max > 25 °C) and `useful_rain` (≥ 10 mm); the front builds the sentences. Used by the API branch.
- **New `backend/scripts/forecast_qa.py`**: runs the real ingest path on a few zones and checks what was stored (16 consecutive days from today, nothing future in `climate_history`, rain probability present).
- Also in this branch: `backend/scripts/zone_forecast.py` and `app/services/zone_projection.py` (v2 projection per zone, writes nothing) and `backend/scripts/export_zone_climate.py` (climate + forecast to JSON for the prototype).

### Changed — The zone score is now Outbreak Index v2 (2026-10-10, `epic/observatory`)

- **`score_oi` is v2** everywhere it is shown (zone list and card, dashboard, map, `min_score` filter). New `scores_cache.model_version` (migration 015) says which model it is; `score_detail` keeps every version under its own key (`{"v1": …, "v2": …}`), so a future model never renames a column.
- **New `backend/app/services/zone_scores.py`** (pure): v1 exactly as the ingest always computed it (parity with `scores_cache`: 58, 75, 76, 81), v2 on the last day with climate data — the archive runs 1–2 days behind, so the ingest's "today" usually has no row yet — and the cache row. Falls back to v1 only if v2 cannot be computed. The ingest reads 100 days instead of 21.
- **Zones API**: `model_version`, `score_v1` and `v2` (factors, limiting factor, zone state, rains on the way, scored day); old rows with flat v1 fields still read.
- **"Rain on the way"** next to a score below "Bueno" in the zone list and card: "Lluvia del 4 oct (27 mm) en camino: se notará hacia el 18 oct" (ES/CA/EN). Check of 2026-10-10: 193 of 214 zones score "Malo" right after the 3–8 Oct rains, 200 have rain on the way.
- **New `backend/scripts/compare_v1_v2.py`**: v1 and v2 per zone and day as CSV, read-only, for calibration with the field-trip log.

### Added — Five score bands and zone altitude ranges (2026-10-10, `epic/observatory`)

- **Five-band scale** everywhere a score is shown: Malo (< 30), Regular (30–54), Bueno (55–69), Muy bueno (70–84), Excelente (≥ 85). New `src/lib/scoreBands.js` is the only place with the thresholds; `getScoreColor` delegates to it, so the zone list, card, dashboard and profile follow it without changes. New `--ui-score-mid-*` tokens (orange) for Regular in both themes; the light theme gains the "good" tokens it was missing. i18n key `malo` (ES/CA/EN). Backend `score_label` returns the same five bands (adds "Fair").
- **Zone altitude as a range**: migration 014 adds nullable `zones.elevation_min_m` / `elevation_max_m` (applied to Supabase on 2026-10-10).
- **New `backend/scripts/zone_elevation_ranges.py`**: computes each zone's band from a grid of points around it, kept only where OpenStreetMap has forest (Overpass), with altitudes from the Open-Meteo Elevation API; p10–p90, capped by forest type, always containing the zone point. Dry run by default, `--apply` to save. Setcases uses a 6 km radius to reach down the valley. Checked against field knowledge: La Molina 1,500–1,850 m, Costabona 1,450–1,900 m, Setcases 1,400–2,200 m.
- **New `backend/app/services/altitude_fit.py`**: species × zone altitude fit — overlap fits (with the altitudes where to look), within 150 m "at the limit" (score × 0.85), beyond does not fit, missing data never filters.
- **Docs**: `docs/content-guide.md` lists the source of every zone value (static or dynamic, how it is obtained, how often it is refreshed) and the new-zone steps with computed altitude and climate backfill.

### Fixed — Map basemap shows "API KEY REQUIRED" (2026-10-10)

- **`src/components/map/LeafletMap.jsx`**: since 25 Sep 2026 CARTO serves basemap tiles only with an API key, so every map showed the watermark instead of the base map. Tiles now use `rastertiles/dark_all` with `?key=` from `VITE_CARTO_KEY`, and the console warns when the key is missing.
- Two keys, one per environment: production (restricted to the production domain) in Vercel, development (restricted to `localhost`) in the local `.env`. Documented in `docs/environments.md`. Free tier: 5M requests/month non-commercial; a commercial key is needed when premium launches.

### Added — Outbreak Index v2.1, scoring engine (2026-10-10, `epic/observatory`)

- **New `backend/app/services/scoring_v2.py`**: pure functions, no database access. Rain counts when it starts producing mushrooms (two-speed fruiting curve: cold zone peak on day 21, zone already producing peak on day 12), only while the shaded soil keeps moisture; two-bucket soil water balance (sunny and shaded slope); air and soil temperature against an optimum; season by altitude band; drying, heat and frost penalties; experimental bonus for a temperature drop after rain. Also returns the rains on the way (when they would start to show and peak), fills missing days and marks the score as estimated when data is short. Per-species parameters supported. `model_version` "2.1".
- Port of the Observatory prototype's `v2Series`, which stays the reference: same numbers on every day compared (1,424 days, generic model and cep, Jul–Oct 2025 and 2026).
- **Tests** (`tests/unit/test_scoring_v2.py`, 51): the design document's cases (Montseny 49, La Molina 7, Setcases 16, Costabona 20 on 2026-10-06), factor-by-factor behaviour, rains on the way, gaps and species. Fixtures in `tests/fixtures/climate/`, an export of `climate_history` for the four zones.
- A 100-day data window gives the same scores as starting the water balance on 1 April, so the ingest will read 100 days.
- Not wired yet: the zone score (`score_oi`) is still v1 until `feat/observatory-ingest-v2`.
- Docs: Observatory kick-off (`memory/observatory-prd.md`, `memory/observatory-plan.md`).

### Fixed — App logs missing on Render after startup migrations (2026-10-10)

- **`backend/migrations/env.py`**: logging is configured from `alembic.ini` only when Alembic runs from the CLI. Inside the API, `alembic.ini` reset the root logger to `WARN`, so every `app.*` INFO log (migrations complete, scheduler, ingest, weather refresh) was dropped on Render. The previous fix (`disable_existing_loggers=False`) was not enough.

### Fixed — Current weather missing in the zone list and card (2026-10-10)

- **New `backend/app/services/weather_refresh.py`**: a job refreshes `weather_cache` for all active zones every 3 h (at :30, never at the same time as the 05:00 ingest), plus at startup for the zones that lack fresh weather. Before, the cache was filled only when someone opened a zone card, so the list showed weather only for recently opened zones.
- **Guards on Open-Meteo usage** (free limit 10,000 calls/day, shared with the ingest and backfills): daily call budget `WEATHER_DAILY_CALL_BUDGET` (default 3,000; the job uses ~1,850) shared with the card's live fallback; one request at a time (Open-Meteo answers 429 "Too many concurrent requests" to parallel calls from one IP — the likely cause of the card's 502s); that 429 and network errors are retried once; one keep-alive HTTP connection per run (a new TLS connection per zone caused intermittent connect timeouts), any other 429 stops the run at once (circuit breaker); a failed zone keeps its previous row.
- **Max age**: rows are served for `WEATHER_MAX_AGE_HOURS` (default 6 h, two refresh cycles); older → no weather ("–"), never stale data shown as current.
- **Diagnosis**: failed Open-Meteo calls are now logged with status code and body (`fetch_weather_for_zone` used to swallow them, so `/weather/zones/{id}` returned 502 with no trace).
- **Alerts**: email to `ALERT_EMAIL` (at most once per day) when zones are left without current weather; `/health` gains `weather_outdated` (count).
- **`backend/migrations/env.py`**: `fileConfig(..., disable_existing_loggers=False)`. Alembic's logging setup disabled every `app.*` logger after the startup migrations, so Render logs showed nothing from the app (ingest, alerts, errors) after "Running DB migrations...".
- Removed the startup weather warm-up (it only ran when `weather_cache` was completely empty).

### Fixed — Local runs no longer migrate the production DB (2026-10-10)

- **`backend/app/main.py`**: startup migrations (`alembic upgrade head`) now run only when `RUN_MIGRATIONS_ON_STARTUP` is on. Unset, it follows `ENVIRONMENT`: on in production (Render), off locally. Before, any branch started locally applied its migrations to the shared Supabase DB before its code was deployed.
- **Unknown DB revision**: when the DB is ahead of the code (e.g. an older branch, head 011 vs DB 012), startup logs a warning and keeps serving instead of aborting with "Can't locate revision". Other migration errors still abort startup.
- **`backend/Dockerfile`**: no longer runs `alembic upgrade head` before Uvicorn (it migrated whatever DB the `.env` pointed to); the startup gate above decides.
- **New env var**: `RUN_MIGRATIONS_ON_STARTUP` (optional; unset = only in production).

### Added — Stale-zone alerts for the daily ingest (2026-10-07)

- **`backend/app/services/ingest.py`**: `get_stale_zones()` — active zones whose latest `climate_history` day is older than `STALE_ZONE_DAYS` (default 2) or with no data (correlated `max()` per zone on the `(zone_id, date)` index, ~10 ms).
- **`/health`**: new `stale_zones` list (empty when all is well), for UptimeRobot keyword monitoring.
- **Daily ingest**: if any zone is stale, emails `ALERT_EMAIL` via Resend with the zones, last data date, the run's error and the backfill command to re-run; zones stale beyond the 7-day lookback are flagged as losing days.
- **New env vars**: `ALERT_EMAIL` (empty = no email), `STALE_ZONE_DAYS`.

### Fixed — Soil temperature in the zone card (2026-10-07)

- **Alembic `013`**: `weather_cache.soil_temp` (float, nullable). Applied on Render startup.
- **`backend/app/services/weather_cache.py`**: stores the current hour's `soil_temperature_0cm` (falls back to the latest non-null value before now); returned by `/weather/zones/{id}` and in `GET /zones` (`ZoneWeather.soil_temp`).
- **`src/hooks/useWeatherConditions.js`**, **`src/services/apiService.js`**: map `soil_temp` instead of the hardcoded `null` ("T. Sòl" showed "–" since the frontend moved to the backend cache). Existing cache rows fill in as they expire (TTL 3 h).

### Fixed — Daily ingest dropping zones (2026-10-07, #112)

- **`backend/app/services/ingest.py`**: the 6 concurrent Open-Meteo fetches shared one `AsyncSession`, which does not allow overlapping operations, so ~10% of zones per day (mostly the first ones) failed silently. HTTP calls stay concurrent; DB writes are serialized with a lock and each zone commits on its own. Failed zones are logged in one warning line.
- **Lookback**: each daily run re-fetches the last 7 days (`ingest_lookback_days`), so a missed day is filled on the next run. Upserts keep it idempotent.
- **`backend/app/connectors/open_meteo.py`**: 429 and 5xx responses are now retried (they were wrapped in `ProviderUnavailable` and never reached tenacity). Days older than 8 days are requested from the archive API (`archive-api.open-meteo.com`); archive soil temperature is the 0–7 cm layer.
- **`backend/scripts/backfill.py`**: throttled to the Open-Meteo free tier (a request over 2 weeks counts as days/14 calls): batches of ~70 calls/min, refuses runs over ~9,000 calls/day, prints failed zones to re-run.

### Added — 14 zones in Catalonia (2026-10-07)

- **`migrations/039_zones_catalonia.sql`**: `zone-201`…`zone-214` (pino negro in La Molina, Costabona, Vall de Boí, Meranges; Viladrau, Collsacabra, Lluçanès, Moianès, Castellar del Riu, Cardona, Alta Garrotxa, Albera, Boumort, Coll de Nargó). Forest type = dominant one among the four the UI supports. `zone-030` (Pinar de Setcases) moved up to ~1,885 m on the Vallter road; its old-point history was cleared. Run 2026-10-07.
- **`src/data/zones.js`**: mirror updated (214 zones).

### Changed — Database (2026-10-07)

- **Alembic `012` (#111)**: RLS on all public tables recorded in Alembic (it had been enabled by hand on 2026-06-17). Applied on Render startup.
- **Climate history backfill**: `climate_history` loaded for all 214 zones from 2024-10-01 to 2026-10-06 (736 days per zone, 156,774 rows). Run locally in two passes to stay under the daily API limit:
  - `python -m scripts.backfill --from 2025-10-01 --to 2026-09-30` (2026-10-07 00:52–02:39)
  - `python -m scripts.backfill --from 2024-10-01 --to 2025-09-30` (2026-10-07 07:39–09:25; `zone-182`, `zone-183` re-run with `--zones`)

### Changed — feat/v8-1-theming visual parity pass (2026-05-05)

- **`mobile/components/ui/ZoneCard.tsx`**: emoji/SVG icons replaced with the web PNG icon set (forest type, meteo); consistent `condIcon`/`tagIcon` sizing.
- **`mobile/app/zona/[id].tsx`**: hero overlay is a fixed dark rgba gradient (theme-agnostic), stronger text shadow; hero buttons use new `components/icons/HeroIcons.tsx` (`StarIcon`/`CloseIcon`, mirroring web `IC.star`/`IC.close`).
- **`mobile/components/ui/Background.tsx`**: web target uses solid `colors.background` (gradient not viable with React Navigation inline styles); native unchanged.
- **`mobile/lib/theme.ts`**: `makeGlass` panel radius 12→16, shadow from `c.shadow` token, softer opacity (0.35→0.18).
- **`(tabs)/_layout.tsx`**, **`auth/login.tsx`**, **`auth/register.tsx`**, **`(tabs)/perfil.tsx`**: remaining hardcoded colours moved to tokens (`navActiveText`, `Fixed.*`, `textPrimary`).
- **Docs**: README mobile quick start (port, Android Studio requirement); v8.5 `shared/` package added to the roadmap; `memory/pending.md` gains the scoring v2 plan, the `chore/v8-1-shared-scoring` prerequisite, DB index and `User` rich-model backlog items.

### Added — feat/v8-1-theming 2nd pass: mobile theming + web-parity UI (2026-04-26)

- **`mobile/assets/images/icons/`**: 11 PNG icons copied from `public/assets/` — temperature, soil-moisture, accumulated-precipitation, humidity, wind, sunny, mountain, forest-type-{pinar,hayedo,robledal,encinar}.
- **`mobile/assets/images/zones/`**: zone hero WebP images (pinar, hayedo, robledal, encinar) bundled for offline use in zone detail.
- **`mobile/app/zona/[id].tsx`**: full web-parity layout — 280px hero image with `LinearGradient` overlay, zone name/badges overlaid on hero, score card (`glass.subtle`) separated from 6-cell meteo grid (each cell its own glass surface), PNG icons replace emojis, labels match web (T. Suelo / Precipit. 14d / Sin lluvia).
- **Filter chip variant system** in `index.tsx`: `default` (`colors.bar` + white), `starred` (yellow-400/20), `rain` (sky-400/20), `ccaa` (`accentPositiveSubtle`) — mirrors web `.filter-pill-inactive` CSS tokens exactly.

### Changed — feat/v8-1-theming 2nd pass: mobile theming + web-parity UI

- **`mobile/app/(tabs)/index.tsx`**: all hardcoded hex/rgba purged; `applyOpacity` helper; SVG icons accept `color` prop; `ComarcaSelect`/`Chip`/`SectionLabel` take `Palette` prop; `makeSelectStyles` factory; filter sheet — "Limpiar" as header link, single full-width apply button, `borderRadius` 24px.
- **`mobile/app/auth/login.tsx`** + **`register.tsx`**: migrated from deprecated `Typography`/`Glass` exports to `useStyles()` — all colors via `colors.*` tokens.
- **`mobile/components/ui/ZoneCard.tsx`**: `IconStar` accepts `emptyColor` prop; `followBtnActive` applied inline (intentional semantic literal `rgba(250,204,21,0.12)`).
- **`mobile/components/ui/ScoreBar.tsx`**: track background via `colors.surfaceDivider` token.

### Added — v8.1 Web theming: semantic token layer + light theme fixes (2026-04-26)

- **`src/styles/tokens.css`**: all CSS custom properties — primitive `--color-*` tokens + semantic `--ui-*` tokens for both dark (default) and `[data-theme="light"]`. Covers edibility, score, surface, accent, nav, filter, progress, search roles.
- **`src/styles/semantic.css`**: utility classes `.edib-*`, `.edib-dot-*`, `.edib-solid-*`, `.score-text-*`, `.score-bar-*`, `.surface-subtle`, `.surface-hover`, `.surface-input`, `.surface-divider`, `.calendar-inactive`, `.text-accent-positive`, `.bg-accent-positive-subtle`.
- **`src/styles/`**: `styles.css` split into 6 focused files — `tokens.css`, `base.css`, `glass.css`, `components.css`, `semantic.css`, `map.css`. Entry point is now a pure import manifest.
- **`--ui-surface-*` tokens**: resolve to `rgba(255,255,255,0.04–0.07)` in dark and `rgba(0,0,0,0.04–0.07)` in light — fixes invisible modal row backgrounds in light theme.

### Changed — v8.1 Web theming

- **`src/lib/helpers.jsx`**: `getEdibilityColor()` and `getScoreColor()` return only semantic class names — zero primitive Tailwind color refs. All Spanish docblock comments translated to English.
- **`src/components/modals/ZoneModal.jsx`**, **`SpeciesModal.jsx`**, **`FamilyModal.jsx`**, **`AuthModal.jsx`**, **`EditProfileModal.jsx`**: replaced all `bg-white/[0.03–0.07]` with `.surface-subtle`/`.surface-hover`/`.surface-input`; calendar inactive cells use `.calendar-inactive`; removed `hover-lift` from list rows in favour of background-shift only.
- **`src/pages/Dashboard.jsx`**, **`Articles.jsx`**, **`Zones.jsx`**, **`Profile.jsx`**, **`Species.jsx`**: replaced all primitive `text-emerald-*` / `bg-emerald-*` / `bg-white/[0.0x]` with semantic classes.
- **`src/components/ui/ActiveFilterChip.jsx`**, **`SearchFilterBar.jsx`**, **`Tabs.jsx`**, **`ZoneCard.jsx`**, **`Layout.jsx`**: same primitive → semantic migration; all Spanish inline comments translated to English.
- **Token refinements**: `--ui-tabs-bg: var(--glass-white)` — switch background inherits from glass token instead of hardcoded value; `--color-bar-rgb` light override set to `117, 136, 75` (olive-green variant); `--ui-nav-active-bg` light reduced from 15% to 10% opacity; Profile appearance and language switchers use `text-white` on active state for legibility in light theme.

### Added — v8.0 Android app (in progress)

- **`mobile/`**: new Expo SDK 54 app (managed workflow) alongside the web app in the same monorepo. expo-router v4, Zustand, TypeScript throughout.
- **`mobile/app/(tabs)/`**: 4-tab navigation — Zonas (home) · Mapa · Especies · Perfil.
- **`mobile/components/icons/MushroomIcon.tsx`**: SVG mushroom icon ported from web via `react-native-svg`. Outline (inactive) and filled (active) variants.
- **`mobile/lib/scoring.ts`**: port of `computeOverallScore` + `computeAdjustedScore`. Weights: seasonal 0.40 · rainfall 0.21 · temp 0.18 · humidity 0.12 · dryDays 0.09.
- **`mobile/lib/i18n.ts`**: ES/CA/EN translations (~50 keys).
- **`mobile/services/api.ts`**: fetch client with JWT (SecureStore), AsyncStorage cache (TTL 3h, CACHE_VERSION=3), auth/zones/species/weather endpoints.
- **`mobile/store/useAppStore.ts`**: Zustand store — lang, profile, follows, favorites. Hydrates from AsyncStorage on startup.
- **`mobile/lib/theme.ts`**: design system — `Font`, `Typography`, `Glass`, `Gradient`.
- **`mobile/components/ui/Background.tsx`**: `LinearGradient` wrapper matching web gradient `135deg #2b3529 → #3d4536 → #43421c`.
- **`mobile/app/_layout.tsx`**: loads Cormorant Garamond + DM Sans via `useFonts`; wraps Stack in `Background`.
- **`mobile/eas.json`**: EAS Build profiles — preview (APK), production (AAB).
- **`system/workflows.spec.md`**: branch close checklist (hard gate before every PR) + epic plan file convention.
- **`memory/v8-android-plan.md`**: full v8.0 plan — scope, decisions, structure, endpoints, risks.
- **`mobile/hooks/useZones.ts`**: `Zone` + `ZoneConditions` types, parallel fetch of zones + weather (both cached), module-level promise deduplication, `ConditionsMap` indexed by numeric zone id.
- **`mobile/components/ui/ScoreBar.tsx`**: score-colour-coded horizontal progress bar.
- **`mobile/components/ui/ZoneCard.tsx`**: list card — name, region/province, forest type, elevation, score bar, conditions summary (temp / rainfall / humidity), follow star toggle.
- **`mobile/app/(tabs)/index.tsx`**: zones list — `FlatList` with search, followed/all toggle, forest-type filter chips, sort (score / alpha / elevation), error banner, empty state.
- **`mobile/app/zona/[id].tsx`**: zone detail modal — hero block with follow button, description, meteorological conditions grid (6 cells), location coords, real-time conditions fetch (no cache). Species sections placeholder for `feat/v8-2-species`.
- **`mobile/lib/i18n.ts`**: 18 new keys for zones list and zone detail in ES/CA/EN.

### Changed — v8.0 Zones screen + tab bar UI QA (2026-04-20)

- **`mobile/app/(tabs)/_layout.tsx`**: floating glass tab bar — `position:absolute`, glass-olive bg (`glassOlive80` native / `glassOlive + blur(16px)` web), height 59px. Inactive tint `#f4ebe1` (cream), active `rgb(217,206,161)` with `rgba(217,206,161,0.10)` pill bg via `tabBarButton` covering icon + label.
- **`mobile/app/(tabs)/index.tsx`**: native header hidden; title row scrolls away; search/filter bar sticky via `stickyHeaderIndices[1]`. Pill bg `#4c5240` (matches web `--color-search-bg`), shadow applied only when sticky (scroll offset > title height). Filter sheet: `#232522d9` backdrop + `blur(8px)` web, `#30372a` modal bg (`--color-modal`), `maxHeight = windowHeight - 50`. Comarca always visible as custom `ComarcaSelect` (trigger + inline dropdown). Chips: no border. Sheet footer clears floating tab bar via dynamic `paddingBottom`.
- **`mobile/lib/theme.ts`**: `Glass.panel/warm/subtle` — borderless, shadow only, matching web `.glass-olive` (no `borderWidth`).
- **`mobile/components/ui/ZoneCard.tsx`**: SVG star icon (web `IC.star` path) replaces emoji ⭐/☆; SVG mountain triangle replaces ⛰. Font sizes +2px throughout.
- Global font size pass: all zone-page body text +2px; Zonas header 28→36px; tab labels 11→13px.

### Added — v7.1 Email verification on registration

- **`backend/migrations/versions/011_email_verification.py`**: adds `email_verified` (boolean, default `false`), `email_verification_token` (text, nullable), and `email_verification_expires_at` (timestamptz, nullable) to `users`. Partial unique index on the token column.
- **`backend/app/services/email.py`**: new Resend integration via `httpx`. `send_verification_email()` builds an HTML email and posts to the Resend API. Non-blocking — registration never fails if the email cannot be sent. Skips gracefully when `RESEND_API_KEY` is not configured (logs a warning).
- **`backend/app/services/auth.py`**: `create_verification_token()` — generates a `secrets.token_urlsafe(32)` token with a 24-hour expiry and stores it on the user. `verify_email_token()` — validates the token, sets `email_verified = true`, and clears the token fields.
- **`backend/app/routers/auth.py`**: `GET /auth/verify-email?token=` — validates token and returns 200/400. `POST /auth/resend-verification` — re-sends the email for the authenticated user (202 always). `POST /auth/register` now fires `send_verification_email` after creating the user (fire-and-forget).
- **`backend/app/schemas/auth.py`**: `email_verified: bool` added to `UserOut`.
- **`backend/app/config.py`**: `RESEND_API_KEY`, `EMAIL_FROM`, `FRONTEND_URL` settings; `has_resend` property.
- **`src/pages/VerifyEmail.jsx`**: new page at `/verificar-email?token=`. Three states: loading spinner, success (SVG checkmark), error (SVG warning). On success calls `refreshUser()` so the profile banner disappears without a reload.
- **`src/services/authService.js`**: `apiVerifyEmail(token)`, `apiResendVerification()`, `apiGetMe()`.
- **`src/contexts/AppContext.jsx`**: `refreshUser()` — re-fetches `/auth/me` and updates the in-memory user. Exposed in context.
- **`src/pages/Profile.jsx`**: amber banner with resend button for unverified local accounts. Hidden for Google users (already verified) and after confirmation.
- **`src/data/i18n.js`**: 16 new keys in ES/CA/EN covering all email-verification UI states.
- **`src/App.jsx`**: route `/verificar-email` added.

### Changed — v7.1

- Google users (`auth_provider = "google"`) are created with `email_verified = true` — Google already guarantees email ownership.
- `UserOut` schema now includes `email_verified` in all auth responses (register, login, refresh, `/me`).

---

### Added — v7.0 Google OAuth2 sign-in

- **`backend/app/routers/auth.py`**: `POST /auth/google` endpoint — receives a Google ID token, verifies it with `google-auth`, creates or retrieves the user (`auth_provider = "google"`, `provider_id`), and returns the same JWT session used by the local auth flow.
- **`backend/app/services/auth.py`**: `verify_google_token()` + `get_or_create_google_user()` — `password_hash` is nullable for Google-only accounts.
- **`backend/app/schemas/auth.py`**: `GoogleLoginRequest { id_token: str }`.
- **`backend/pyproject.toml`**: added `google-auth>=2.27.0` and `requests>=2.31.0` (transport dependency).
- **`src/services/authService.js`**: `apiGoogleLogin(idToken)` — posts to `/auth/google`.
- **`src/components/modals/AuthModal.jsx`**: Google sign-in button using `renderButton()` overlay pattern (FedCM-compatible). An invisible Google-rendered button sits on top of a styled decorative div; click is captured natively by the GIS script. `googleInitRef` guard prevents double `initialize()` in React StrictMode.
- **`src/contexts/AppContext.jsx`**: `loginWithGoogle()` exposed in context; `loadUserDataFromApi()` helper calls `apiGetFavSpecies()` + `apiGetFollowedZones()` and resolves IDs to full objects — called after `login()`, `register()`, `loginWithGoogle()`, and `apiRefresh()` session restore so favorites and followed zones are always loaded from the DB.

### Fixed — v7.0

- **FedCM blocking One Tap `prompt()`**: Google deprecated `prompt()` in FedCM environments. Replaced with `renderButton()` invisible-overlay pattern.
- **`google.accounts.id.initialize() is called multiple times`**: React StrictMode double-invoke. Fixed with `useRef` guard `googleInitRef`.
- **`ModuleNotFoundError: No module named 'google'`**: `google-auth` was missing from `pyproject.toml`.
- **`ImportError: The requests library is not installed`**: `google.auth.transport.requests` requires `requests` explicitly. Added to dependencies.
- **Favorites not loaded after login in incognito / new devices**: `apiGetFavSpecies()` and `apiGetFollowedZones()` were never called after authentication. Fixed by `loadUserDataFromApi()` called on all login paths and session restore.
- **Google button border bleed (lateral)**: overlay container switched to `theme: 'filled_black'` + forced width 400px to prevent visible borders bleeding through at sides.
- **Google button dead zone at bottom**: Google's iframe (≈40px) was top-aligned inside our 48px container — added `flex items-center justify-center` to wrapper and `scale(1.4)` to the iframe div so the clickable area fully covers the visual button height.
- **Date picker icon black on dark background**: `input[type="date"]::-webkit-calendar-picker-indicator` was the browser's default black. Added global CSS rule `filter: invert(1)` in `styles.css` so the icon appears cream/white on all date inputs.

---

### Added — v6.0 OpenSpecs migration

- **`system/project.spec.md`**: project SSOT — vision, stack, architecture, routes, schemas, roadmap. Resolves path inconsistency (active path is `src/` at root, not `frontend/`).
- **`system/agents.spec.md`**: formal role definitions (Claude/Cowork, Claude/Chat, human admin, batch scripts), explicitly numbered code rules, session protocol (start and close).
- **`system/workflows.spec.md`**: complete change lifecycle (Draft → Implementation → Review → Live), git strategy, commit format, documentation update protocol, testing strategy.
- **`system/glossary.spec.md`**: technical and domain terminology — DNA Visual, Myco-Engine, OI, SQS, forestType, edibility, ModalRenderer, etc.
- **`CLAUDE.md`** and **`AGENTS.md`** reduced to 8-line entry stubs pointing to `system/`. Knowledge lives in one place, IDE-agnostic.
- **`docs/conventions.md`** trimmed: language policy and API conventions only. Git workflow and commit format moved to `system/workflows.spec.md`.

### Removed — v6.0 OpenSpecs migration

- Generic OpenSpecs CLI scaffolding: `.agent/`, `.claude/skills/`, `.cursor/`, `openspec/config.yaml`.
- `docs/specs-sync.md` — orphan file about "OpenCode" sync, no active use.
- `docs/plan/engine_images_maker_proposal.md` — original Myco-Engine proposal, already implemented in v5.5–v5.6.

### Changed — Roadmap (version reordering)

- v6.0 reassigned to OpenSpecs migration (this phase).
- v7.0 ← Social login Google OAuth2 (was v6.0).
- v7.1 ← Email confirmation (was v6.1).
- v8.0 ← Android mobile app (was v7.0).
- v9.0 ← SEO prerendering (was v8.0).

---

### Added — v5.6 Bulk DNA Visual generation

- Branch `feat/v5.6-dna-mass-generation` opened for offline generation script.
- **`docs/plan/seed_visual_dna_group_a.sql`**: SQL seed with 56 Group A species (manually curated), grouped by family with intra-genus differentiation. Applied in Supabase with `ON CONFLICT DO UPDATE`, `is_validated=false`.
- **`src/lib/visualGlossary.js`**: mycological terms → visual language glossary for image models. Translates: `fibrillose` → `smooth silky-matte`, `campanulate` → `bell-shaped`, `pileus` → `cap`, `umbo` → `central raised bump`, `cortina veil` → `cobweb-like veil`, and ~15 more terms. Applied to all 4 DNA Visual morphological fields before building `layer1_morphology`.
- **`backend/scripts/generate_visual_dna.py`**: Gemini 2.5 Flash offline script for bulk DNA Visual generation of Group B (~136 species). Resume-safe with JSON progress tracking.
- **`backend/scripts/refine_visual_dna.py`**: multimodal Gemini Vision script that compares real catalogue photos against current DNA Visual and proposes field-by-field corrections. Detects real photos by `/assets/` prefix (excludes AI-generated). CLI with `--dry-run`, `--species-id`, `--limit`, `--reset`.
- **DNA Visual badge in generator**: visual indicator `🧬 DNA Visual ✓ / ⚠ No DNA Visual / ✗ error (retry)` next to species ID in generator header. State `vpStatus: 'loading'|'loaded'|'missing'|'error'`.
- **"Trust model" toggle (`trustModelMode`)**: `🧠` button next to DNA Visual badge. When active, omits `layer1_morphology` from the Imagen 4 prefix and lets the model use its trained visual priors. Useful for diagnosing whether text descriptions compete with model priors for well-known species.
- **lite/fast model filter**: `fetchAvailableImageModels` excludes `fast` and `lite` variants (do not follow complex instructions). Auto-selection prioritises `imagen-4.0-generate-001`.

### Fixed — v5.6 (session 2)

- **Double `volva` replacement in glossary**: `visualGlossary.js` — replacing `volva` → `"sac-like cup at the base of the stem"` (7 words) produced garbled text in STIPE and ADDITIONAL fields of Amanita caesarea when the original text already contained `sac-like`. Changed to `"cup-shaped volva sac"` (3 words, no collision).
- **Amanitaceae structured pipeline — hidden volva / warts in juveniles**: added `"Amanitaceae"` entry to `HYMENIUM_VISUAL_FOR_IMAGE_MODEL` with 4 absolute rules: (1) prominent volva visible in adult/juvenile, (2) ring, (3) cap completely smooth in all stages — blocks A. muscaria=warts prior for smooth-capped species (section Vaginatae), (4) primordium = white dome with only the cap tip emerging.
- **Family constraint missing from structured pipeline**: in DNA Visual active mode, `layer1_prefix` was morphology-only. Now also prepends `HYMENIUM_VISUAL_FOR_IMAGE_MODEL[family]` before CAP/STIPE/HYMENIUM fields, ensuring family rules reach Imagen 4 as early tokens in both pipelines.
- **`datetime.UTC` incompatible with Python 3.10**: `backend/app/models/scores_cache.py` used `from datetime import UTC` (Python 3.11+). Fixed with shim `UTC = timezone.utc`.
- **Supabase SQLs applied**: C. orellanus (esp-111) cap colour + gills, R. virescens (esp-023) anti-Amanita, A. caesarea (esp-055) cap smooth + gills egg-yellow.

### Fixed — v5.6

- **Prompt bloat / instruction conflicts**: `MANDATORY_PHOTO_PREFIX` reduced from ~600 to ~120 tokens. Removed redundant blocks that contradicted each other (staging repeated in 3 places, duplicate centering). Each rule is now a single line with no overlap.
- **Adult centred in frame**: staging instruction simplified to one concrete line (`ADULT centered in frame, foreground`). Previously several conflicting paragraphs caused the model to ignore all of them and place the adult to the right by prior.
- **Backlight blocking atmosphere**: removed `Golden hour backlit forest` from `MANDATORY_PHOTO_PREFIX` (early token that overrode the mist/dew generated by Gemini). Atmosphere is now set exclusively by Gemini output.
- **Fauna on the cap**: `faunaHint` from DNA Visual was injected verbatim to Gemini (e.g. `"beetle on cap edge"`), overriding the `NEVER on cap` constraint. Fix: explicit OVERRIDE added to the hint regardless of `associated_fauna` field content in DB. `"optional"` → `"MANDATORY"`.
- **Generic/always-the-same atmosphere**: instruction `choose ONE from list of 6` → `exactly ONE of 4 options (MANDATORY)`. Long list + "optional" = Gemini ignored it and generated generic lighting.
- **Primordium without real scale**: stageBlock specified `compact` without size. Fix: `2–4 cm tall, roundish nub barely emerging from soil` + `"size difference must be dramatic and immediately obvious"` + `"vary proportions randomly each time"`.
- **`faunaHint` with beetle on cap (esp-001)**: Boletus edulis `associated_fauna` said `"Small pine bark beetle on the cap edge"` → changed to snail/woodlouse on the ground (SQL applied in Supabase).
- **Double replacement in glossary** (`cortina` → `cobweb-like veil veil`): regex fixed with lookahead `(?!\s+veil)` to avoid replacing when already followed by `veil`.
- **`asyncpg IS NULL` in `refine_visual_dna.py`**: `WHERE (:sid IS NULL OR s.id = :sid)` fails with asyncpg — split into two separate queries depending on whether the filter is present.

---

### Added — v5.5 Myco-Engine DNA Visual

- **`mushroom_visual_prompts` (migration 009)**: new Supabase table with DNA Visual per species — separate fields for cap, stipe, hymenium (visual image language, not raw botanical), extra image-safe morphology, Gemini-internal morphology (reactions/toxicity), substrate, habitat and associated fauna. `is_validated` field for quality control.
- **`composition_notes`**: optional Text field per species for composition rules (dominant specimen, framing, elements to avoid). Included in model, schema, endpoints, seed and frontend.
- **`MushroomVisualPrompt` (SQLAlchemy model)**: async model with FK to `species.id`, Text fields for all visual descriptors, `is_validated: bool`, auto `updated_at`.
- **`VisualPromptData` + `VisualPromptUpsertBody` (Pydantic schemas)**: response and upsert body for the new endpoint. `VisualPromptData` includes `is_validated`.
- **`GET /species/{id}/visual-prompt`** (admin only): returns the structured DNA Visual or `null` if no entry yet. 200 + null = no data = pipeline fallback.
- **`PUT /species/{id}/visual-prompt`** (admin only): creates or replaces a species' DNA Visual. Full-replace semantics.
- **`scripts/seed_visual_prompts.py`**: seeding script with 10 pilot species covering all hymenium types: Boletaceae (pores), Amanitaceae (gills + volva), Cantharellaceae (ridges), Morchellaceae (honeycomb), Russulaceae (brittle gills), Hydnaceae, Bankeraceae (teeth), Hericiaceae (coral). All marked `is_validated=True`.
- **`docs/plan/seed_visual_prompts_009.sql`**: SQL equivalent of the seed script for running in Supabase SQL Editor without Render shell access.
- **`ImageGenerator.jsx` — structured pipeline**: when the backend returns DNA Visual for the selected species, the generator uses the 4-layer pipeline (Layer 0: anti-diptych → Layer 1: validated DB morphology → Layer 3: optics → Gemini scene-only output). Gemini receives pre-assembled morphology and only generates the scene/atmosphere. Automatic fallback to Gemini-interprets-morphology pipeline when no DB data. Log shows `🧬 DNA Visual en BD` vs `📝 Sin DNA Visual`.

### Fixed — v5.5

- **Tall framing (specimen in upper third)**: `MANDATORY_PHOTO_PREFIX` updated with explicit ground-level camera instruction — lens 5–10 cm from ground, slightly upward, stipe base in lower third, cap in centre third, canopy with bokeh in upper third.
- **Russula virescens rendered with warts/volva (Amanita prior)**: cap descriptors rewritten to emphasise almost smooth surface with ceramic-style cracking (not 3D bumps), stipe rewritten with zero indication of bulb/volva. `composition_notes` added specifying specimen on clean ground without emerging from egg.

### Added — v5.4 Admin generator redesign (gallery-first)

- **`CatalogImagesModal.jsx`**: extracted from `ImageGenerator.jsx` to its own file (`src/components/admin/`) so it can be reused from `SpeciesAdminModal` without loading the full generator bundle. Exports: `CatalogImagesModal` (default + named), `photoPosLabel`, `moveItem`.
- **`SpeciesAdminModal.jsx`**: new species modal opened from the admin gallery. Shows thumbnails of all photos with navigable lightbox (←/→, dots, ESC). Two actions: "Reorder" (opens `CatalogImagesModal` DnD) and "Generate image" (navigates to simplified generator via `?especie=XXX&generar=1`). Fetches raw detail on mount to feed `CatalogImagesModal`.
- **`AdminGeneratorHub.jsx`**: unified hub for `/admin/generator`. Gallery mode (default): renders `AdminGallery` + `SpeciesAdminModal` when `?especie=`. Generator mode: lazy-loads `ImageGenerator` when `?especie=XXX&generar=1`. URL management: `replace: true` for modal open/close (no history pollution), push to navigate to generator (back button works).

### Changed

- **`AdminGallery`**: accepts optional `onOpen` prop. When provided (hub mode), uses it instead of `navigate()`. Backwards-compatible — without prop, previous behaviour.
- **`ImageGenerator`**: gallery-first mode activated with `?generar=1`. Hides species selector + ID field, "New" and "Import CSV" buttons, and the "Catalogue images" sidebar block. Shows title with scientific name + "← Gallery" button instead. Main button renamed to "Generate image". Removes inline `CatalogImagesModal` definition and helpers; uses import from `./CatalogImagesModal`.
- **`App.jsx`**: route `/admin/generator` points to `AdminGeneratorHub` (lazy). Route `/admin/gallery` redirects to `/admin/generator` (permanent redirect). Removed `ImageGenerator` lazy from root router — now inside the hub.

---

## [5.3.1] - 2026-03-22 — Bug fixes: photo cache, admin generator

### Fixed

- **Stale photos in `SpeciesModal` and lightbox**: removed species detail TTL cache (`_detailRawCache`). Each modal open does a fresh backend fetch (`cache: 'no-store'`), ensuring admin changes are immediately visible without page reload.
- **Species list not updating after saving from admin**: `invalidateSpeciesListCache()` now emits a `fungus:species-list-invalidated` event via `window.dispatchEvent`. `useSpecies` listens to the event and forces a catalogue re-fetch without needing navigation.
- **`largeUrl` lost on `set-order` save**: `buildInitialPhotos` in the admin generator stored URLs already processed by `resolveUrl()` (with leading `/`), but the backend `set-order` looks them up in `meta_by_url` as they are in the DB (no prefix). Removed `resolveUrl` from `buildInitialPhotos`; now applied only in the `src` of rendered images.
- **Backend `Cache-Control` exposed `/species` with `max-age=3600`**: middleware now returns `no-store` for all `/species` routes, allowing the frontend to always receive fresh data.
- **`set-order` only preserved `caption`, losing `largeUrl` and other metadata**: `meta_by_url` dict now captures all fields except `url` — including `largeUrl`, `caption`, etc. DnD reordering no longer discards the high-resolution URL.
- **Duplicate photos in `SpeciesModal` gallery**: `allPhotos` in `GallerySection` now applies URL-based deduplication (`findIndex`) before building the final array.
- **`Regenerate` generated image with wrong ID**: `settings.specimenId` is cleared to `''` after each generation. `generateImage()` now uses `activeSettings = viewedItem.settings` when called without args (Regenerate), preventing the computed ID from always being `000`.
- **Refine used deprecated model `gemini-2.0-flash-exp-image-generation`**: updated to `gemini-2.0-flash-preview-image-generation`. Fixed `responseModalities: ['IMAGE', 'TEXT']` (uppercase, both modalities required by new API contract). Extended unavailable model detection (`400`, `INVALID_ARGUMENT`, `deprecated`, `unavailable`). When fallback to Imagen 4 text-to-image is triggered, an amber warning is shown to the user instead of only logging in the status panel.

---

## [5.3.0] - 2026-03-22 — Generator: unlimited photos, insertion-style DnD, dynamic gallery

### Added

- **`POST /api/v1/species/{id}/images/set-order`** (backend): new admin-only endpoint. Accepts `{"photos": ["url1", "url2", ...]}` — ordered URL list. Writes `extra_data.photo.url = photos[0]` and `extra_data.photos = [{url, caption}...]`. Supports unlimited photos (no 3-slot limit). Preserves existing captions by URL. Schema `SetPhotosOrderBody` in `backend/app/schemas/species.py`.
- **Unified `CatalogImagesModal`**: replaces `OverwriteSlotPicker` + old save modal. Props: `newImageDataUrl?`, `newImageMimeType?`. If a new image is provided, it appears prepended at position 0. Always uses `POST /images/set-order`. Single flow for saving and reordering.
- **Insertion-style DnD with `framer-motion layout`**: dragging a card makes others slide smoothly to make room in real time (spring animation). Model: `visualPhotos = moveItem(photos, dragIdx, hoverIdx)` — framer-motion animates position transitions with stable URL `key`.
- **Dynamic gallery in `SpeciesModal`**: `GallerySection` adapts layout to photo count — 1 photo (full-width 16:9), 2 photos (50/50), 3 photos (classic large + 2 small), 4 photos (2×2 grid), 5+ photos (2×2 grid with `+N` on last cell, click opens lightbox).

### Fixed

- **DnD reliability**: `_dropFiredRef` makes `handleDrop` idempotent; `onDrop` on card AND grid (belt-and-suspenders); `_hoverIdxRef` avoids stale closure in drop handler; `_resetDragState()` clears refs and state atomically.
- **HTTP cache bypass**: `cache: 'no-store'` in `fetchSpeciesDetail` — photo order stays correct after page reload (no longer served from backend `Cache-Control: public, max-age=3600`).
- **Production API key gate**: replaced no-op button with `type="password"` input with `getApiKey()` helper (fallback env var → runtime input).

---

## [5.2.0] - 2026-03-22 — Generator: catalogue save flow + Gallery → Generator

### Added

- **`PATCH /api/v1/species/{id}/images`** (backend): new admin-only endpoint. Accepts `slot` (`main`|`photo1`|`photo2`), `image_base64` and `mime_type`. Stores image as `data:` URI in `extra_data` JSONB. Uses `flag_modified` for SQLAlchemy to detect JSONB change. Requires `get_admin_user` dependency.
- **`POST /api/v1/species/{id}/images/reorder`** (backend): new admin-only endpoint. Accepts `{main, photo1, photo2}` mapping indicating which current slot goes to each position. Reassigns URLs (static or `data:` URI) without re-encoding. Schema `SlotReorderBody` in `backend/app/schemas/species.py`.
- **`SpeciesImageUpdate`** and **`SlotReorderBody`** schemas in `backend/app/schemas/species.py`.
- **Gallery → Generator**: clicking any species in `AdminGallery` navigates to `/admin/generator?especie=<id>` instead of opening `SpeciesModal`. New `GalleryCard` component (local) with "Generate" hover overlay and edibility dot.
- **URL pre-load**: `ImageGenerator` reads `?especie=` on mount, fills ID and Scientific Name fields, and fetches full species detail (with `extra_data.photos`) to display the reference panel.
- **Always-fresh reference panel**: sidebar re-syncs `referenceSpecies` from the API every time `settings.specimenId` changes (with `AbortController` to cancel stale requests). When opening the save modal, a pre-fetch from DB always runs to ensure the most recent state.
- **Reference panel**: sidebar section in the generator showing the 3 current catalogue images (main, photo 1, photo 2) for any selected species.
- **"Save" button**: visible whenever there is a generated image and `specimenId` filled — regardless of whether the species comes from `?especie=`.
- **`OverwriteSlotPicker`** (two tabs) + catalogue management modal: "New image" tab calls `PATCH /species/{id}/images`; "Reorder" tab calls `POST /species/{id}/images/reorder`. Both update the reference panel without page reload.
- **Navigation blocker**: `useBlocker` (React Router v6.28) shows a confirmation dialog when trying to leave with a generated unsaved image. `beforeunload` protects tab/window close.

---

## [5.1.0] - 2026-03-21 — Admin: Image Generator + Gallery

### Added

**Image generator (`/admin/generator`)**
- **`ImageGenerator`**: full migration from AI Studio to a Vite/React component in `src/components/admin/ImageGenerator.jsx`. Route protected by `AdminGuard` (`role === 'admin'`).
- **Imagen 4** via `:predict` endpoint (`imagen-4.0-generate-001`) for generation. **Gemini 2.5 Flash** for description/translation.
- **Real refiner** (`callGeminiRefine`): image-to-image editing with `gemini-2.0-flash-exp-image-generation` — sends current image as `inlineData` + text instruction, receives edited image. Fallback to Imagen 4 text-to-image if model unavailable.
- **Fixed dimensions**: 1376×768 (large) and 688×384 (small), via `processImage` with `targetWidth`/`targetHeight`.
- **Species selector from API**: removed hardcoded `MUSHROOM_SPECIES_DATA` array (200 entries). Replaced by `useSpecies()` + `useMemo` with `FOREST_TYPE_LABELS` mapping.

**Admin navigation**
- **`isAdminView`** in `AppContext`: navigation mode toggle (user ↔ admin) without reload.
- **Public/Admin toggle** in `Profile.jsx` via `Tabs` — visible only for `role === 'admin'`.
- **Layout split**: `userNavItems` (Dashboard, Zonas, Especies, Micología) vs `adminNavItems` (Generator, Gallery). Profile always visible. Sections alternate, not stack.
- **Admin routes** in English: `/admin/generator`, `/admin/gallery`. `AdminGuard` in `App.jsx`.
- **`IC.wand`** — new magic wand SVG icon in `helpers.jsx`.
- **i18n**: keys `adminGenerator`, `adminGallery`, `modoPublico`, `modoAdmin` in ES/CA/EN.

**Admin gallery (`/admin/gallery`)**
- **`AdminGallery`**: new page with 202-species catalogue from API.
- **Card view** (default): uses `SpeciesCard` same as `/especies`.
- **Grid view**: 8-column grid with hover overlay (scientific name + id).
- **Filters**: text search + family selector + edibility selector.
- **Connected filter pill**: `ag-search` / `ag-family` / `ag-edib` in `styles.css` — rounded only at ends, flat between segments, 4px gap like `SearchFilterBar`.
- **Responsive**: mobile = title + toggle on same row · search in row 1 · selectors as single pill in row 2 (gap-0). Desktop = everything in one horizontal row.
- **Pagination** with `?pagina=N` URL-synced (PAGE_SIZE = 24).

**Auth UX (post-v5.0)**
- **Profile fields on registration**: First name, Last name and Date of birth (optional) in `AuthModal` and backend (`RegisterRequest`, migration 007).
- **`PATCH /me/profile`**: endpoint to edit first name, last name and date of birth. Email immutable.
- **`DELETE /me/account`**: permanent deletion with CASCADE.
- **`EditProfileModal`**: pre-fills data, shows ✓ Changes saved, auto-closes.
- **Profile UX**: greeting `Hola, {nombre}`, initials in avatar, "View all →" deep links to zones/favourites.
- **Cookie notice** in `AuthModal` at the bottom of the form.
- **`IC.pencil`** — pencil icon in `helpers.jsx`.
- **Full URL sync** in `Zones.jsx` and `Species.jsx` — all filters in URL.
- **`SpeciesModal` hero opens lightbox** on click.
- **i18n**: keys `hola`, `nombre`, `apellidos`, `fechaNacimiento`, `editarPerfil`, `cambioGuardado`, `guardar`, `eliminarCuenta`, `confirmarEliminar`, `cookieInfo`, `sinZonasSeguidas`, `sinEspeciesFavoritas`, `mas` in ES/CA/EN.

### Fixed
- **`setRecentBatchIds([])`** — calls without argument caused `TypeError` when accessing `.includes()` on `undefined`.
- **`SameSite=None`** on refresh cookie for production (Vercel → Render cross-site).
- **CORS**: `PATCH` added to `allow_methods` — `PATCH /me/profile` was blocked by preflight.
- **`translateApiError`**: maps `'Failed to fetch'` / `'Load failed'` (Safari) / `'NetworkError'` (Firefox) to `errRed`.
- **ruff UP045**: `Optional[X]` → `X | None` in `me.py` and `schemas/auth.py`.
- `stopPropagation` on favourite button in `SpeciesModal` hero.
- **Hover-lift on species cards** — `anim-up` split into two keyframes.

---

## [5.0.0] - 2026-03-16 — JWT auth + user accounts + favourites in DB

### Added
- **Backend Auth**: endpoints `/auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout`, `/auth/me`. Classic JWT: access token (1h) + refresh token (30d, httpOnly cookie). `secure=settings.is_production` for local/production compatibility.
- **`users` table**: email, password_hash (bcrypt), `plan` (`"free"`|`"premium"`), `plan_expires_at`, `created_at`. `plan` field ready for future monetisation.
- **`user_followed_zones` and `user_fav_species` tables**: FK to `users`, `zones` and `species` with CASCADE. Migration 006.
- **`/me` endpoints**: `GET/POST/DELETE /me/followed-zones` and `GET/POST/DELETE /me/fav-species`. Idempotent (POST does not fail if already exists).
- **`authService.js`**: access token in JS memory (XSS-safe), all auth/me/favourites calls, localStorage-to-API migration on login.
- **`AuthModal`**: login/register tabs with active underline, centred imagotype, MODAL.overlay+MODAL.bg colours consistent with other modals, absolute close button.
- **`AppContext`**: auth state (`user`, `authLoading`, `authModal`), `login`/`register`/`logout`, silent session restore on mount, auth gate in `toggleFollow`/`toggleFavorite`.
- **`Profile`**: 3 states — loading / unauthenticated CTA / full profile with plan badge, stats and logout.
- **i18n**: auth keys for ES/CA/EN (`iniciarSesion`, `registrarse`, `cerrarSesion`, `contrasena`, `minPass`, `authHintLogin`, `authHintRegister`, `authCta`).

### Fixed
- `pydantic[email]` added to deps — `EmailStr` required `email-validator` not included.
- `passlib` replaced by direct `bcrypt` — incompatibility with `bcrypt>=4.x` caused silent 500 in `hash_password`.
- 30s timeout on Alembic migration engine to avoid startup hang if Supabase takes too long to respond.
- Explicit lifespan logging so migration errors appear in Render logs.

---

## [4.7.1] - 2026-03-16 — Complete editorial i18n (articles + morphology + UI)

### Added
- Full Micología page i18n: metadata for 5 articles (`title_ca/en`, `subtitle_ca/en`, `summary_ca/en`, `tags_ca/en`) added to `articles.js`. Helper `getLocalizedArticle(article, lang)` exported. 5 UI keys (`micologiaDesc`, `masArticulos`, `articulosCadaMes`, `minLectura`, `contenidoNoDisp`) added to all 3 `i18n.js` blocks. `Micologia.jsx` renamed to `Articles.jsx` and refactored to use `t` and localised articles; routing based on static `article.slug` (language-independent). `ArticleModal.jsx` uses `getLocalizedArticle` to localise header title/subtitle/tags; dynamic date locale (`es-ES`/`ca-ES`/`en-GB`); `t.minLectura` and `t.contenidoNoDisp`.
- Article i18n: `Micorrizas.jsx`, `Esporas.jsx` and `Venenos.jsx` refactored as structural templates. All visible text (section titles, paragraphs, callouts, lists, SVG labels, figure captions) extracted to ~180 `art_*` keys in `i18n.js` with complete ES, CA and EN values. `ArticleP` and `ArticleCallout` accept new `html` prop for rich text with `dangerouslySetInnerHTML`. `ArticleInfographic` accepts `infografiaLabel` for label translation. SVG labels in Micorrizas translated via `t` prop. `FOTOS` arrays moved inside components and computed from `t` in Esporas and Venenos.
- Trilingual morphology (`cap_ca/en`, `stem_ca/en`, `flesh_ca/en`, `sporePrint_ca/en`) for 202 species. Migration `038_morphology_i18n.sql` generated (153 KB, ~1,250 values translated to CA+EN). Fix in `apiService.js`: `cap`/`stem`/`flesh`/`sporePrint` fields go through the `i18n()` helper in `normalizeSpeciesDetail`.
- Two-phase header scroll in `Layout.jsx`: Phase 1 (scroll ≤ headerH) — rises naturally with content (`translateY(-scrollY)`, no transition); Phase 2 — smart sticky: snaps on scroll-up (animated snap), hides on scroll-down. Returning to Phase 1 has no jump (`Math.max` prevents it). Publishes `--header-h` as CSS variable.
- Sticky search+filter bar in `/especies` and `/zonas` (list view only): appears at `top:24px` when the inline bar leaves the viewport; disappears when the inline bar returns to view or when the header appears. On desktop the Filter button opens a sticky dropdown; on mobile uses the existing `FilterPanel` bottom-sheet portal. `drop-shadow` only on the sticky variant.
- `hideDesktop` prop in `FilterPanel`: suppresses the inline desktop panel when the sticky bar manages filters (avoids double-open).
- Migrations `019`–`029`: `description_ca/en` for the remaining 181 species (all families except Boletaceae, already completed in `014`). Closes full coverage of 202/202 species with trilingual ES/CA/EN descriptions.
- Migrations `030`–`037`: `diff_ca/diff_en` for all confusion entries in DB. Complete coverage of 8 taxonomic blocks: Morchellaceae+Boletaceae, Amanitaceae, Cantharellaceae, Russulaceae, Cortinariaceae, Agaricus, Neoboletus and Amanita gemmata.

### Changed
- Zones: default tab changed to `listado` (was `mapa`).

### Fixed
- Sticky bar persisted when filter results were 0 or few and there was no body scroll. Cause: scroll listener does not fire after a programmatic scroll that ends without an additional event. Fix: `stickyUpdateRef` + `useEffect([filteredX.length])` re-evaluates position after each result count change.
- Sticky bar persisted when the user had the input focused (`stickyFocused` overrode `searchBarInView`). Fix: `searchBarInView` is now the sole authority — if the inline bar is in view, sticky always hides, no exceptions.
- Delete (×) button on search input with `theme="light"` used a different colour from other icons. Aligned to `search-light-text` with `opacity-60`.
- Removed orphan `useScrollDir.js` hook (never used in the final implementation).

---

## [4.7.1-cond-fruct] - 2026-03-14 — Trilingual fruiting conditions (202 species)

### Added
- `cond_temp`, `cond_precip`, `cond_suelo`, `cond_req` as own fields in `SpeciesDetail` schema — resolved by language via `_extra_str`
- `_to_detail()` in `routers/species.py` exposes the 4 `cond_*` fields to the frontend
- `_extra_str`/`_extra_list` look for `{key}_es` before the unsuffixed fallback, supporting Gemini-suffixed keys (`cond_temp_es`, etc.)
- `cond_fruct` migrations for all 202 catalogue species in ES/CA/EN (`004`–`018`): Boletaceae, Amanitaceae, Russulaceae, Cantharellaceae, Morchellaceae, Pleurotaceae, sessions A–D + manual esp-086/esp-188
- `normalizeSpeciesDetail` in `apiService.js` maps the 4 `cond_*` fields with `i18n()` helper for CA/EN client-side resolution from `extra_data`
- `018_cond_fruct_sesion_d.sql` — `cond_req` ecological correction for 28 species with prior morphological content (Strophariaceae×9, Polyporaceae×9, Tricholomataceae×6, Agaricaceae×3, Pleurotaceae×1)

### Changed
- `SpeciesModal.jsx` — fruiting conditions block replaces family-hardcoded `if/else` with `detail.cond_*` from API; no hardcoded data

---

## [4.7.0] - 2026-03-13 — Complete i18n (UI + DB)

### Added
- i18n v4.7: expanded `src/data/i18n.js` from ~25 to ~110 keys per language (ES/CA/EN), covering all frontend components
- i18n v4.7: `helpers.jsx` — `getEdibilityColor` and `getScoreColor` now use `tKey` instead of hardcoded `label`; `EdibilityTag`, `TaxonomyBlock`, `ConfusionesBlock` and `SpeciesImg` translated with `useApp()`
- i18n v4.7: `Dashboard.jsx` — all hardcoded strings replaced; dates with dynamic locale (`es-ES` / `ca-ES` / `en-GB`)
- i18n v4.7: `Zones.jsx` — comarca/CCAA/forest filters, tabs, empty states and filter chips translated
- i18n v4.7: `Species.jsx` — edibility, family, sort filters and active filter chips translated; `tKey` pattern in `SHOW_FILTERS`
- i18n v4.7: `ZoneModal.jsx` — edibility filters, meteorological metrics, OI description and empty states translated; `tKey` pattern in `EDIBILITY_FILTERS`
- i18n v4.7: `SpeciesModal.jsx` — gallery, lethal warning, fruiting conditions, progress bars, full morphology (cap/stem/flesh/spore print), confusions, compatible zones and elevation translated
- i18n v4.7: `FamilyModal.jsx` — "Mycological family" header, "Characteristics" and empty state translated
- i18n v4.7: `ZoneCard.jsx` — "Collection conditions" and score label translated; `useApp()` added
- i18n v4.7: `Profile.jsx` — "✓ Saved" translated
- i18n v4.7 DB: backend `/species` accepts `?lang=es|ca|en` — `_extra_str`/`_extra_list` helpers with automatic ES fallback
- i18n v4.7 DB: `fetchAllSpecies(lang)` and `fetchSpeciesDetail(id, lang)` pass language to API; raw cache language-independent in detail
- i18n v4.7 DB: `useSpecies` with per-language cache — reactive to language change without unnecessary re-fetch
- i18n v4.7 DB: migration `013_common_names_i18n.sql` — `commonNames_ca` and `commonNames_en` for all 202 catalogue species

---

## [4.6.4] - 2026-03-08 — Confusions for remaining families

### Added
- Migrations: `006_confusions_amanitaceae.sql` — 13 Amanitaceae species + cross-family (caesarea, muscaria, phalloides, verna, virosa, pantherina, rubescens, ovoidea, spissa, citrina, excelsa, Agaricus silvicola, Leucoagaricus leucothites); amatoxins and symptom delay in diffs
- Migrations: `007_confusions_cantharellaceae.sql` — Cantharellus cibarius/pallens/aurora, Craterellus tubaeformis/cornucopioides + cross: Omphalotus olearius (most common chanterelle confusion)
- Migrations: `008_confusions_russulaceae.sql` — 14 Russula/Lactarius/Lactifluus species: emetica vs edible, deliciosus vs torminosus/deterrimus/sanguifluus, vellereus vs piperatus; acrid-taste rule in diffs
- Migrations: `009_confusions_cortinariaceae.sql` — 9 Cortinarius (lethal orellanus/rubellus/splendens vs caperatus/praestans/violaceus) + cross: Inocybe erubescens; orellanin and 2–3 week delay in all diffs
- Frontend: comarca filter on Zones page — contextual `<select>` (filtered by selected CCAA), removable active chip, auto-reset on CCAA change
- Frontend: `comunidadAutonoma` added to all zones in mock (`src/data/zones.js`, 200 zones) — unlocks the CCAA filter that already existed in code
- Frontend: edibility filter (`availFilter`/`calFilter`) in "Available now" and "Fruiting calendar" sections of ZoneModal; smart default excelente → comestible → all
- Frontend: `no_comestible` option added to all edibility selectors (ZoneModal and species catalogue)
- Frontend: `ConfusionesBlock` restyling — photo + name + `EdibilityTag` in family-item style; description full-width in right column
- Frontend: reduced mobile padding in ZoneModal and SpeciesModal (`px-4 py-6 sm:px-6`)
- Migrations: `003_edibility_no_comestible_round2.sql` — edibility corrections for *Pycnoporus cinnabarinus*, *Phlebia radiata*, *Hygrophorus pustulatus* (comestible → no_comestible) and *Lepista personata* (bueno → comestible); apply in Supabase
- Frontend: mock `species.js` updated with the same 4 edibility corrections

---

## [4.6.2] - 2026-03-07 — Confusions in DB

### Added
- Backend: `SpeciesConfusion` schema (`with_species_id: str`, `diff: str`) in `schemas/species.py`
- Backend: `confusions: list[SpeciesConfusion] | None` field in `SpeciesDetail` (not in `SpeciesListItem`), read from `extra_data.confusions` (JSONB)
- Backend: `_confusions(species)` helper in `routers/species.py` to extract the JSONB field
- Backend: Alembic migration `005_confusions.py` (data-only, no schema change)
- Backend: `005_confusions_data.sql` — initial data for Morchellaceae (*Morchella esculenta*, *M. importuna*, *M. elata*, *M. semilibera*, *Gyromitra esculenta*, *Helvella lacunosa*), *Boletus edulis* and toxic boletes (*Suillellus luridus*, *Neoboletus erythropus*, *Rubroboletus satanas*) with bidirectional relationships. Migration executed in Supabase.
- Frontend: `edibilityStyle(edibility)` helper in `helpers.jsx` — derives `icon`, `borderColor`, `nameColor` from edibility value (no presentation stored in DB)
- Frontend: `ConfusionesBlock` rewritten to read `detail.confusions` from the API (removed `CONFUSIONES_POR_FAMILIA` and `CONFUSION_GENERICA`)
- Frontend: guard in `SpeciesModal` — "Possible confusions" section (including title) only renders if `detail.confusions?.length > 0`

### Changed
- `description`, `synonyms` and `confusions` moved from `SpeciesListItem` to `SpeciesDetail` — listing endpoint does not include them; loaded only on modal open

### Documented
- `docs/deploy.md`: note on manual deploy trigger in Render free tier when auto-deploy fails

### Changed
- **Edibility audit** — 16 species move from `comestible` to `no_comestible`: Ganoderma lucidum, G. applanatum, Fomes fomentarius, Trametes versicolor, T. gibbosa, T. hirsuta, Daedalea quercina, Clathrus ruber, C. archeri, Mycena galericulata, M. haematopus, M. chlorophos, Xylaria hypoxylon, Hohenbuehelia petaloides, Rhodotus palmatus, Scleroderma citrinum (was `toxico`)
- **Catalan common names corrected** (were Catalan-ised Spanish, not real popular names):
  - *Lycoperdon perlatum*: "Bejí comú" → **"Pet de llop"**; added "Cuesco de lobo" (correct ES name)
  - *Lycoperdon pyriforme*: "Bejí dels troncs" → **"Pet de llop piriforme"**
  - *Scleroderma citrinum*: "Cuesco de llop" → **"Pota de cavall"**; ES name: **"Escleroderma amarillo"** (not "Cuesco de lobo", which belongs to L. perlatum)
  - *Laetiporus sulphureus*: "Bolet de mel" → **"Pollastre del bosc"**
  - *Trametes versicolor*: "Cua de faisan" → **"Cua de gall dindi"**
- Broken Wikipedia URL in *Scleroderma citrinum* description (es.wikipedia → en.wikipedia)

### Structure
- `migrations/` directory created for SQL data migrations (INSERT/UPDATE/DELETE in Supabase), distinct from `backend/migrations/` (Alembic, schema)
- `migrations/001_esp202_chroogomphus_rutilus.sql` — seed *Chroogomphus rutilus*
- `migrations/002_edibility_audit_and_commonnames.sql` — edibility audit + common names
- `docs/IMPLEMENTACION-COMPLETA.md`, `docs/MEJORAS-CHANGELOG.md`, `docs/README-MOCK-DATA.md` removed (v2.0-era planning documents, completely obsolete)

---

## [4.5.0] - 2026-03-07 — Mock → API audit

### Changed
- `useWeatherConditions.js`: removed direct import of `mockSpecies`. Now uses `useSpecies()` in `useZoneConditions` and `useAllZoneConditions`, getting species data from the hook with automatic fallback to mockSpecies. Closes the last residual catalogue data import in logic hooks.
- `useAllZoneConditions`: marked as `@deprecated` in JSDoc. Dashboard and Zones use `useZones()` (backend) since v4.3; this function is kept as fallback if direct Open-Meteo needs to be reactivated.

### Documented
- `mockArticles` imports (Dashboard, Micologia, ArticleModal) marked as `// MOCK PERMANENTE` — articles are static JSX content with no planned backend endpoint.
- `mockFamilies` imports (SpeciesModal, Family.jsx) marked as `// MOCK PERMANENTE` — stable 8-family catalogue, no planned endpoint.
- Audit summary: the only residual import was `mockSpecies` in `useWeatherConditions.js`. All other mocks are explicit fallbacks (useZones, useSpecies) or permanently static data (articles, families).

### Improved
- `fetchSpeciesDetail` in `apiService.js`: in-memory cache by ID (`_detailCache` Map + `_detailPromises` for in-flight promises). Second open of the same SpeciesModal is instant without additional backend request. No new dependencies.

---

## [4.4.0] - 2026-03-06 — Server-side DB weather cache · **deployed to production**

### Added
- `WeatherCache` model + migration 003: `weather_cache` table (zone_id+provider_id PK, temp_min/max, humidity, rainfall14d, wind, TTL)
- `fetch_weather_for_zone()` — server-side Open-Meteo fetch with daily temp range (min/max)
- `store_weather_cache()` + `get_latest_weather()` — DB cache with 3h TTL and expiry validation
- `GET /api/v1/weather/zones/{id}` + `GET /api/v1/weather/zones` — weather endpoints with cache-first
- `GET /api/v1/zones` now includes `weather: ZoneWeather` embedded in each zone
- Weather cache warmup on startup (background task, batches of 10)
- Auto-migrate on startup: `await asyncio.to_thread(_run_db_migrations)` — no shell required
- `GET /api/v1/admin/trigger-backfill?days=N` — backfill without shell access (Render free tier)
- `VITE_API_BASE` configurable via env var in frontend (fallback to production URL)
- Article "Los recicladores del bosque" — new mycological content (Recicladores.jsx)

### Changed
- `ZoneListItem` schema includes `weather: ZoneWeather | None` field
- `useApiZoneConditions`: `dryDays` now reads `score_detail.days_since_rain` (was null)
- `ZoneCard` and `ZoneModal` show `tempMin–tempMax°C` range from weather_cache

### Fixed
- `asyncio.run()` in lifespan caused `RuntimeError` → silent 500 + CORS error on startup
- CORS blocked Vercel preview URLs — resolved with `allow_origin_regex`
- Float precision in `pa21_mm` and similar (`1.7999...` → `r1`/`r0` helpers)
- Double fetch in React StrictMode — in-flight promise cache `_apiZonePromises`

---

## [4.2.0] - 2026-03-02 — Catalogue in DB + species endpoints

### Added
- `GET /api/v1/species` — paginated listing with filters by family, edibility, forest type and fruiting month. Cursor-based pagination.
- `GET /api/v1/species/{id}` — full detail: OI params, morphology, photos, confusions (extra_data)
- `backend/app/schemas/species.py` — Pydantic schemas: `SpeciesListItem`, `SpeciesDetail`, `SpeciesOIParams`
- `backend/migrations/versions/002_zone_description.py` — `description TEXT` column in `zones` table
- `HEAD /api/v1/health` — lightweight probe for UptimeRobot without DB query (avoids false incidents)

### Changed
- `GET /api/v1/zones` and `GET /api/v1/zones/{id}` — now include `description` field
- `seed_catalog.py` — rewritten: correct mapping of flat mock fields (`temp_optima_min/max`, `precip_14dias_*`, `altitud_min/max`, `dias_hasta_fructificacion`); Node imports with absolute `file://`; `--dry-run` flag

### Deploy
- Migration `002` executed in Supabase (`alembic upgrade head`)
- Seed executed with `python -m scripts.seed_catalog --mock-dir ../src/data` (200 zones, 201 species)

---

## [4.1.0] - 2026-03-02 — Backend scaffold + Outbreak Index · **deployed to production**

### Context
Start of the v4 era (backend). v4.1 is the first phase: FastAPI + PostgreSQL + PostGIS scaffold, server-side meteorological ingestion engine with Open-Meteo and the Outbreak Index algorithm. The catalogue (zones, species) remains mock on the frontend until v4.2.

### Added
- `backend/` — complete FastAPI project with pyproject.toml, Dockerfile and Alembic
- `backend/app/models/` — 5 async SQLAlchemy 2.x models: `Zone`, `Species`, `ClimateHistory`, `ScoresCache`, `WeatherStation`
- `backend/migrations/versions/001_initial_schema.py` — initial migration with PostGIS (`geom` GENERATED ALWAYS AS from lat/lon)
- `backend/app/connectors/open_meteo.py` — P3 connector, server-side, with retry/backoff (tenacity). Aggregates hourly to daily.
- `backend/app/services/scoring.py` — Outbreak Index (OI) algorithm: PA21 × 0.30 + Thermal × 0.25 + Seasonal × 0.25 + Ripening × 0.12 + Humidity × 0.08
- `backend/app/services/ingest.py` — concurrent daily ingestion (semaphore 6), idempotent upsert with source upgrade rule, scores_cache refresh
- `backend/app/routers/health.py` — `GET /api/v1/health`
- `backend/app/routers/zones.py` — `GET /api/v1/zones`, `GET /api/v1/zones/map-scores`, `GET /api/v1/zones/{id}`
- `backend/app/main.py` — FastAPI + CORS + Cache-Control middleware + APScheduler cron (05:00 UTC)
- `backend/scripts/backfill.py` — historical backfill up to 2 years via Open-Meteo
- `backend/scripts/seed_catalog.py` — prepared for v4.2: imports mock JS → PostgreSQL
- `docs/conventions.md` — language policy, semantic versioning, git branching, commit format
- `CLAUDE.md` updated with complete backend section

### Decisions
- **Target infrastructure**: Render (API) + Supabase (PostgreSQL + PostGIS)
- **Active connector**: Open-Meteo only (P3) until Meteocat API key available (v4.1.x)
- **Code in English**: identifiers, comments, commits, table/column names. See `docs/conventions.md`
- **Versioning**: major=generation, minor=phase, patch=task. No "-phaseN" labels in versions. See `docs/conventions.md`
- **Branch**: `epic/v4-backend` groups all backend phases (v4.1, v4.2, v4.3) before merging to `main`

### Deploy
- **API**: `https://fungus-api.onrender.com` (Render free tier, Frankfurt)
- **DB**: Supabase PostgreSQL + PostGIS (Ireland)
- **Frontend**: `https://fungus-ashen.vercel.app` (Vercel, pointing to `main`)
- **Keep-alive**: UptimeRobot monitor on `/api/v1/health` (14 min interval)
- **Pending**: health endpoint should accept HEAD so UptimeRobot does not generate false incidents

---

## [3.0.0] - 2026-02-26 — Complete migration to Vite + React Router

### Phase 5: Leaflet Map + Micología

#### Context
Fifth phase: the Vite migration is complete. Interactive Leaflet map across all app sections, functional Micología page with ArticleModal and article system, and code splitting reducing the main bundle from 617KB to 133KB.

#### Added
- `src/components/map/LeafletMap.jsx` — vanilla Leaflet map with markers mode (🍄 markers by forestType) and synthetic meteorological heatmap mode (Spain grid with `leaflet.heat`), fullscreen button with portal, zoom control, dark popups
- `src/components/modals/ArticleModal.jsx` — article modal with hero photo, sticky mini-bar, ARTICLE_REGISTRY pattern; exports helpers `ArticleSection`, `ArticleP`, `ArticleCallout`, `ArticleInfographic`
- `src/articles/Micorrizas.jsx` — complete article with 3 SVG infographics (nutrient exchange, Ecto vs Endo, species-tree table), 5 sections and bibliographic sources
- `src/pages/Micologia.jsx` — real page with featured article (hero image + text) and article card grid (published/coming soon)

#### Changed
- `src/pages/Zones.jsx` — Map tab now uses real `<LeafletMap>` (was placeholder)
- `src/components/modals/ZoneModal.jsx` — Location section uses `<LeafletMap singleZone>` (was placeholder)
- `src/components/modals/SpeciesModal.jsx` — "Where to find it" section uses `<LeafletMap zonas>` (was placeholder)
- `src/components/Layout.jsx` — mobile navigation changed from bottom tab bar to hamburger ☰ expandable (aligned with standalone)
- `vite.config.js` — `manualChunks` for code splitting: main bundle 617KB → 133KB; separate chunks for react-vendor, leaflet-vendor, data-species, data-zones

#### Installed
- `leaflet.heat` — Leaflet heatmap plugin

---

### Phase 4: Modals

#### Context
Fourth phase: all modals (ZoneModal, SpeciesModal, FamilyModal, Lightbox) ported to React components with ES module imports. The complete modal stack works from AppContext without prop drilling.

#### Added
- `src/components/modals/Lightbox.jsx` — full-screen photo viewer with keyboard navigation (← → Esc), touch swipe, desktop thumbnails, mobile dots, portal to `document.body`
- `src/components/modals/FamilyModal.jsx` — family card with description, characteristics and family species listing
- `src/components/modals/ZoneModal.jsx` — zone card: hero photo, sticky mini-bar on scroll, thermometer with 6 metrics, species available now, fruiting calendar with filters, map placeholder (Phase 5)
- `src/components/modals/SpeciesModal.jsx` — species card: hero photo, edibility + family link, lethal warning, common names, TaxonomyBlock, description, habitat, 12-month calendar, gallery with lightbox, fruiting conditions, morphology (cap/stem/flesh), ConfusionesBlock, distribution map placeholder (Phase 5)
- `src/components/modals/ModalRenderer.jsx` — renders the active modal reading AppContext state; mounted in `App.jsx` outside the route tree

#### Changed
- `src/App.jsx` — added `<ModalRenderer />` right after `<ScrollToTop />`

---

### Phase 3: Pages and Global State

#### Context
Third phase: the four main pages have real content and global state is centralised in React Context. The Vite app is navigable with real data.

#### Added
- `src/contexts/AppContext.jsx` — global state with React Context: `followedZones`, `favoriteSpecies`, `lang`, `profile`, modal stack (`selectedZone`, `selectedSpecies`, `selectedFamily`, `lightbox`). Persisted in `localStorage` with key `fungus_v3` (compatible with standalone)
- `src/components/ui/FilterPanel.jsx` — responsive filter panel: collapsible inline on desktop, drag-to-close bottom-sheet on mobile
- `src/components/ui/SearchFilterBar.jsx` — search bar with integrated Filter button (variants: `full` / `split`)
- `src/components/ui/Tabs.jsx` — reusable tabs (variants: `default` / `compact`, sizes: `sm/md/lg`)
- `src/components/ui/ActiveFilterChip.jsx` — active filter chip with delete button
- `src/components/ui/ZoneCard.jsx` — zone card with mock conditions, score bar, forest icon
- `src/pages/Dashboard.jsx` — full port: stat cards, top zones, followed zones, in-season species, favourites
- `src/pages/Species.jsx` — full port: search, filters (edibility, family, sort), paginated grid (24/page), ellipsis pagination
- `src/pages/Zones.jsx` — full port: map/list tabs, filters (followed, rain, forest, CCAA, sort), cards with conditions
- `src/pages/Profile.jsx` — full port: notifications, personal data, language selector, stats
- `src/components/Layout.jsx` — added mobile bottom bar navigation with emojis + active state

---

### Phase 2: Data and Helpers

#### Context
Second migration phase: data and shared utilities are now importable ES modules, decoupled from the standalone's global scope.

#### Added
- `src/lib/constants.js` — single source of truth for design tokens: `COLORS`, `MODAL`, `FOREST_COLORS`, `MONTHS`
- `src/lib/helpers.jsx` — helpers ported from standalone as named exports: `IC` (SVG icons), `getEdibilityColor`, `EdibilityTag`, `SpeciesImg` (with Wikipedia fallback), `SpeciesCard`, `getScoreColor`, `fakeConditions`
- `src/data/zones.js` — 28 zones as `export const mockZones`
- `src/data/species.js` — 27 species (5218 lines) as `export const mockSpecies`
- `src/data/families.js` — 8 families as `export const mockFamilies`
- `src/data/i18n.js` — es/ca/en translations as `export const i18n`
- `src/data/articles.js` — mycology articles as `export const mockArticles`
- `src/data/opportunities.js` — mock opportunities as `export const mockOpportunities`

---

### Phase 1: Foundation

#### Context
Start of the migration from standalone architecture (browser Babel) to a modern React app with a real bundler and routing. The standalone remains in `standalone/` as a working archive.

#### Added
- **Vite 6** as bundler — replaces the CRA in `frontend/` (deleted) and browser Babel transpilation
- **React Router v6** — URL-based routing, replaces manual `view` state
- **Tailwind CSS 3** installed via npm (postcss) — replaces CDN
- **React Leaflet 4** installed via npm — replaces CDN
- `src/` directory structure (pages/, components/, lib/, data/, articles/)
- Route shell with 5 placeholder pages: `/`, `/zonas`, `/especies`, `/micologia`, `/perfil`
- Nested routes for deep linking: `/zonas/:id`, `/especies/:id`, `/micologia/:slug`
- Automatic `ScrollToTop` on every route change
- `vercel.json` with SPA rewrites for React Router to work in production
- `public/assets/` with all image resources (2,200+ files)
- Design system in `tailwind.config.js` (colours, typography)
- `styles.css` with `.glass`, `.hover-lift`, `.anim-*`, `.modal-*` classes ported from standalone

#### Removed
- `frontend/` (experimental CRA, never in production)

---

## [2.8.0] - 2026-02-18 — Massive data expansion

### Added
- **28 zones** (was 8, +250%): coverage of all Spain — Pyrenees, Central System, Iberian System, Cantabrian Mountains, Mediterranean zone
- **27 species** (was 7, +286%): new common species including Macrolepiota procera, Hydnum repandum, Calocybe gambosa, Craterellus cornucopioides, Lepista nuda, Hygrophorus marzuolus, among others
- Representation of all seasons: winter, spring, summer and autumn
- Coverage of 9 autonomous communities and 20 provinces

---

## [2.7.3] - 2026-02-18

### Added
- **Mode tabs in fullscreen modal**: the "Zones / Heatmap" selector now also appears when expanding the map to full screen
- **Smart Dashboard**: complete redesign of stat cards with actionable information
  - "General Conditions" card: average score of top zones + aggregated climate metrics
  - "Best Zone Today" card: recommendation with dynamic reason explanation, clickable
  - "Active Species" card: listing of species fruiting this month, clickable

---

## [2.7.2] - 2026-02-18

### Changed
- **Zoom controls** moved to `bottom-left` on all maps (was `top-left`)
- **Mode selector** (Zones/Heatmap) moved to `top-left` (was `top-right`)
- Final layout without overlaps: mode (top-left) · zoom (bottom-left) · fullscreen (bottom-right)

---

## [2.7.1] - 2026-02-18

### Added
- **Reusable `<Tabs>` component** with `md` and `sm/compact` variants
- **Mode selector in map** integrated inside the map itself (top-right), with blur background for legibility
- Clear text labels: "Zonas" / "Mapa de calor" (was 📍🌡️ icons)

---

## [2.5.1] - 2026-02-18

### Fixed
- **`BottomPillPortal`**: filter drawer refactored with `ReactDOM.createPortal` to render in `document.body`
  - Backdrop now covers the full screen regardless of scroll
  - Drawer always anchored to viewport bottom (`position: fixed`)
  - Max-width 500px centred on desktop
  - Z-index independent of parent stacking context

---

## [2.3.0] - 2026-02-17 — Complete UX redesign

### Added

#### Zones section (redesigned)
- **Interactive Leaflet map** with all georeferenced zones
  - Markers by forest type with differentiated colours
  - Informative popups on marker click
  - CartoDB Dark tiles for visual consistency
- **Subtabs**: Map / My Zones / All Zones (integrates old "Tracking")
- **Quick access to followed zones** from "My Zones" subtab
- Follow button on each ZoneCard

#### Zone card (redesigned)
- **Anchor design** — all info in continuous scroll:
  1. Compact thermometer-style progress bar
  2. Grid of 6 current conditions
  3. Species available now with score and estimated days
  4. Fruiting calendar by species
  5. Leaflet location map
- **Follow / Following button** in modal header
- Zone description

#### Species section (improved)
- Search by scientific name or common name
- Filter by family with dropdown selector
- Sort: Alphabetical / By family / By edibility
- Toggle to show favourites only
- Pagination (8 per page) with numeric navigation
- Real photos in cards (Wikimedia Commons)

#### Species card (redesigned)
- Full-width hero photo with name overlay
- Prominent edibility badge (5 levels including LETHAL)
- Extreme danger warning with toxicology number
- Technical morphology with SVG illustrations (cap, stem, flesh)
- Extended description, common names with chips
- Habitat + elevation range (min–max m.a.s.l.)
- Distribution map with zones where to find it
- Favourite button (heart) in header
- Access to Family card

#### New Family card
- Modal accessible from species card
- Description and family characteristics
- Species listing with photo, names and badge
- Direct navigation to species card

#### New User Profile section
- Zone tracking notifications
- Editable personal data (name, email)
- Language selector: Castellano / Català / English (complete interface)
- Summary of followed zones and favourite species

#### Expanded mock data
- 25 species (was 5) with complete morphological data, photos and distribution
- 8 mycological families with description and characteristics
- 8 zones (was 5)

### Changed
- Removed "Tracking" section from nav → integrated into Zones
- Zone card: from tabs to anchor design with scroll
- Thermometer: from large bar to compact progress bar
- Navigation: Dashboard / Zonas / Especies / Perfil
- Typography: Cormorant Garamond + DM Sans
- localStorage: key `fungus_v3` (zones, favourites, profile, lang)

---

## [2.2.0] - 2026-02-17 — Fullscreen modal and gallery

### Added
- **Fullscreen map modal**: "Fullscreen" button on all Leaflet maps
  - Covers full screen for maximum functional area
  - Close with button or Escape key
  - Contextual title (zone name or "Mycological zones map")
  - Available in: main Zones map, location map in zone card, distribution map in species card
- **Photo gallery in species card**:
  - Grid preview (up to 4 columns) with hover effect and magnifier
  - Caption on thumbnail hover
  - Available photo count
- **Fullscreen lightbox for gallery**:
  - Full-screen image on thumbnail click
  - Navigation with side arrows or ← → keys
  - Clickable thumbnails in bottom bar
  - Active photo caption
  - Close with X or Escape key
- **Multiple real photos per species** (Wikimedia Commons): 2–4 photos per species, 25 species = ~70 photos total

---

## [2.0.0] - 2026-02-17 — Tracking system

### Added
- Tracking section with favourite zones and localStorage
- Zone modal with 3 tabs (Real Time, Calendar, Available)
- Visual Collection Thermometer
- Follow Zones button with header counter
- Improved Species cards with regional synonyms

---

## [1.0.0] - 2026-02-16 — Initial release

### Added
- Dashboard with StatCards and opportunities grid
- Zones view with calendar modal
- Species view with edibility badges
- Mock data system: zones, species, opportunities
- Glass morphism design, dark theme, responsive
- Standalone single HTML file with no dependencies
