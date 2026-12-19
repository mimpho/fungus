# Plan — Fungus on Google Play as a Trusted Web Activity (`feat/android-twa`)

> Technical plan of [`android-twa-prd.md`](android-twa-prd.md). One-branch epic, with `chore/archive-mobile` before it. No migrations and no back-end change expected.
> Last updated: 2026-12-12

**Gate:** passed on 2026-12-12: `feat/android-twa` is open. Only Q2 (checked in T4) and Q3 (chosen in T3) are still to be settled. T8 has its own branch.

## Order

| Stage | Tasks | Ends when |
|---|---|---|
| **1. Preparation** | T0 domain · Play account · T8 archive `mobile/` (T1 skipped) | The site answers on `https://fungus.cat` |
| **2. Web** | T2 status bar back · T3 colours · T6 offline page · T7 privacy | T2 and T3 in `main` (2026-12-13); T6 and T7 on `feat/android-twa-app` |
| **3. Android app** | T5 Android project · T4 ownership file | The app opens with no URL bar. **`feat/android-twa-app` goes into `main` here** |
| **4. Google Play** | T9 listing · T10 closed test and publication | Fungus is on Play. No code: it is followed in `pending.md` |

**Changed 2026-12-13 (Marcos):** `feat/android-twa` went into `main` after T3, with a round of visual changes that had grown on it, so they reach production without waiting for T4. The rest of the epic goes on `feat/android-twa-app`, cut from `main`, which goes into `main` at the end of stage 3: T4 only works once it is in production, and the closed test alone takes 14 days plus review.

## Tasks

| # | Task | Who | Size | Needs | State |
|---|---|---|---|---|---|
| T0 | Own domain working: [`docs/domain-setup.md`](../docs/domain-setup.md), steps 1–8 | Marcos (1–7), Claude (8) | M, plus hours of waiting | — | ✅ Done 2026-12-12 |
| T8 | Archive `mobile/` | Claude; the tag, Marcos | S | — | ✅ Done 2026-12-13 |
| T1 | Test app against production | Claude; the device, Marcos's choice | S | — | ➖ Skipped 2026-12-12 |
| T2 | Installed app with the status bar | Claude | M | — | ✅ Done 2026-12-12, checked on Marcos's phone |
| T3 | Colours of the bars | Claude; Marcos chooses | S | T2 | ✅ Done 2026-12-12 |
| T6 | Offline page | Claude | S | — | ✅ Done 2026-12-13 |
| T7 | Privacy policy and account deletion | Claude writes, Marcos reviews | M | Q7 | 🔍 Built 2026-12-13, Marcos to review the text |
| T5 | Android project and first build | Claude; the key, Marcos | M | T0, T3, Q4 | ✅ Done 2026-12-13 |
| T4 | Ownership file (`assetlinks.json`) | Claude, with fingerprints from Marcos | S | T0, T5, Play account | ✅ Done 2026-12-14 with the upload key; Play's signing fingerprint to add |
| T9 | Play listing | Claude drafts, Marcos fills in | M | T4, T7, Q5, Q11 | Drafted in `android/store/`; feature graphics done; screenshots and test account left |
| T10 | Closed test and publication | Marcos | 14 days + review | T9, Q6 | To do |

S: one short session. M: one or two.

## Questions left (PRD)

| # | Question | Proposal | Blocks |
|---|---|---|---|
| Q2 | Status bar when the app's theme and the phone's differ | Follow the app's theme, as today (see «Risks»); checked in T4 | — |
| Q3 | The colours of the bars | ✅ `#ebe6dd` light, `#2b2a26` dark | — |
| Q4 | Package name (permanent) | ✅ `fungus.cat` | — |
| Q5 | Play account | ✅ Personal, created 2026-12-12 (PRD, Q5) | — |
| Q6 | Testers | ✅ 14 people (two can drop out); names for T10 | — |
| Q7 | Who signs the privacy policy and the contact address | ✅ Marcos, with `hola@fungus.cat` (Cloudflare forwarding). Deletion: self-service from the Profile, no email path | — |
| Q11 | Languages of the listing | ✅ es, ca and en | — |
| Q12 | Version | ✅ v8.0.0 when stage 3 goes into `main` | — |

Decided 2026-12-10 (Marcos): Q8 `android/` in this repo · Q9 the offline page is in · Q10 `mobile/` is deleted, with a tag · Q13 one-branch epic.

---

## T0 — Own domain

✅ **Done 2026-12-11/12:** `fungus.cat` is the main address (web, `no-reply@` emails, `hola@` contact); `fungus-ashen.vercel.app` still answers. Renews 2027-12-11, automatic renewal on.

The guide has every step and its check. Two things of this epic depend on it: the app is tied to the address for good (T5), and the privacy contact (Q7). It also closes the 🔴 email item of `pending.md`, so it is worth doing whatever happens with the app.

## T8 — Archive `mobile/` (`chore/archive-mobile`, from `main`)

1. **Marcos, before the merge:** a tag on the last commit that has it, `archive/v8-android-expo`.
2. Nothing to save for the new app: `mobile/assets/images/adaptive-icon.png` is Expo's placeholder (checked 2026-12-13).
3. Delete `mobile/`, `docs/mobile-architecture.md`, `docs/diagrams/mobile_*.mermaid`.
4. **`shared/colors.ts` has a second user the PRD missed:** `scripts/generate-css-vars.ts` (`npm run gen:css-vars`). That generator is already broken (it writes into `src/styles.css`, whose markers are gone; `pending.md`, «the generator is stale») and `tokens.css` is the real source. So the three go together: `shared/`, the script and the npm command, plus the «Generated from» comments in `tokens.css`. No colour changes.
5. `memory/v8-android-plan.md` → `memory/archive/`, with its row; fix the references in `system/workflows.spec.md` (it is cited as the model of a plan: cite this one), `system/project.spec.md`, `README.md`, `decisions.md` and the sections of `pending.md` («Pausado», «Shared package», the stale generator).

**Check:** `npm run build` and `npm test` pass; `git grep -E "mobile/|shared/colors|gen:css-vars"` only finds history.

## T1 — Test app

➖ **Skipped (Marcos, 2026-12-12):** no throwaway app. Its four points are checked in T4, on the app from internal testing, and T2 is built on what is known. What follows is kept as the list to check.

A throwaway app built with Bubblewrap against production, to see four things that the documentation does not settle:

1. The status bar takes the page's `theme-color`, also when the theme is changed inside the app and when the phone is in dark mode and the app in light.
2. What colour the bottom bar takes.
3. Google login, «my location» and choosing a photo.
4. Whether the sheets and the tab bar sit well over the bottom bar.

**How:** `npx @bubblewrap/cli init` with the manifest's address, in a temporary folder (it downloads its own JDK 17 and Android SDK, ~1 GB: ask first). Built with a throwaway key. Without T4 Chrome shows the URL bar; to avoid that, in `chrome://flags` turn on «Enable command line on non-rooted devices» and run:

```bash
adb shell "echo '_ --disable-digital-asset-link-verification-for-url=\"https://fungus.cat\"' > /data/local/tmp/chrome-command-line"
```

**Device (Marcos):** his phone by USB, which has the real Chrome, or an emulator, which is a bigger download and may bring an older Chrome. This is an experiment, not a test every task has to pass. If neither is wanted now, the four points move to T4 and T2 is built on what is known.

## T2 — The installed app with the status bar

| File | Change |
|---|---|
| `public/manifest.webmanifest` | `display: standalone`; `display_override` out; `background_color` and `theme_color` from the old green `#4c5240` to the dark surface (T3) |
| `src/hooks/useImmersive.js` | Nothing to change; `useAppFullscreen` becomes false in the app, so the map goes back to its non-fullscreen layout |
| `src/pages/Observatory.jsx`, `src/components/FloatingMenu.jsx`, `src/components/Layout.jsx` | Review what `useFullscreen` / `useAppFullscreen` moved: the search's and the menu's distance to the top, the zone layer's header |

- The header **stays hidden** (`useImmersive` already covers `standalone`), as decided on 2026-11-25.
- **The fullscreen switch of «Vista» comes back in the app,** because the app no longer starts in fullscreen. Proposal: keep it. Whoever wants the whole screen turns it on, and the default is the one Marcos wants.
- Applies to the web app installed from Chrome too; Chrome updates the installed one by itself after a few days.
- `decisions.md`: a new entry that replaces «The installed PWA opens in fullscreen» (2026-11-25).

**Check:** the layouts at 360 and 375 px, both themes, with `display-mode: standalone` emulated; `npm run build`.

## T3 — Colours of the bars

✅ **Chosen by Marcos (2026-12-12), one colour per theme:** light `#ebe6dd`, dark `#2b2a26` (`--color-page`). The page's gradient became flat, and the page, the map's bars and the status bar share it. Built: `tokens.css`, the page's `theme-color` (`AppContext.jsx`) and the web manifest's `theme_color` and `background_color` (`#2b2a26`, one value: the bottom strip and splash of the app installed from Chrome). **For T5:** `themeColor` `#ebe6dd`, `themeColorDark` `#2b2a26`, `navigationColor` `#ebe6dd`, `navigationColorDark` `#2b2a26`, `backgroundColor` `#2b2a26`. The table and notes below are the state before.

**Seen on Marcos's phone (2026-12-12, installed from Chrome, dark theme):** the status bar takes `#2b2a26` and matches the map; the bottom gesture strip comes out in the manifest's old green (`#4c5240`). Marcos: it must be the darkest grey used now (`#2b2a26`). In light theme the status bar is pure white (`#ffffff`) over the map's cream bars (`#f8f6f0`), and the strip stays green. The status bar follows the theme chosen **inside the app**, also with the phone in dark mode (app installed from Chrome; the TWA is still to be checked in T4). The map's layout in `standalone` and the fullscreen switch work.

Today's values, which do not match the surfaces any more:

| Where | Dark | Light |
|---|---|---|
| `theme-color` (`AppContext.jsx`) | `#2b2a26` | `#ffffff` |
| The map's bars (`--map-surface`) | `#2b2a26` (stone-800) | `#f8f6f0` |
| Manifest `theme_color` and `background_color` | `#4c5240` | (only one) |

The light `theme-color` is the one that is off: options side by side, Marcos picks. The same pair goes into `twa-manifest.json` (`themeColor`, `themeColorDark`, `navigationColor`, `navigationColorDark`). The splash (`backgroundColor`) has a single value for both themes.

## T6 — Offline page

- `public/offline.html`: self-contained (no app code, no web fonts), es/ca/en by the browser's language, dark or light by the phone's, a «Reintentar» button.
- `public/sw.js`: on install it stores only that page; on a **navigation** it goes to the network and, if that fails, answers with it. Every other request passes untouched, so it never serves old code or old data.
- Registered in `src/main.jsx` only in production builds.
- It covers **opening** the app with no network. Losing coverage with it already open stays as today.
- **Way out**, written in the file: replace `sw.js` with one that unregisters itself.

**As built (2026-12-13):** `public/offline.html`, `public/sw.js`, registered in `src/main.jsx`. One change from the above: theme and language are the ones chosen in the app (`localStorage`), and only without them the phone's and the browser's, so the page matches the app and its status bar. Drawing chosen by Marcos among four: the cut mycelium, painted like the app's illustrations (its amanita icon and its boletus picture inlined as data, so the page stays one file; the SVG was generated by throwaway scripts that are not in the repo) with the threads animated. Checked against `vite preview` with the server stopped.

## T7 — Privacy policy and account deletion

- `src/pages/Privacy.jsx` on `/privacidad` (public, es/ca/en in `i18n.js`), with an anchor for deleting the account.
- Links: the footer, the profile and the sign-up dialog. The map has no footer, so also in the account menu.
- Deleting the account: **only** Profile → «Eliminar cuenta», from any browser (PRD, Q7); the anchored section gives the steps and points to password recovery. No deletion by email. If Play's review rejects a path behind a login, add a second one then.

**What the code does today, to write it from (2026-12-10):**

| Data | What happens |
|---|---|
| Account | Email, name, optional birth date, password hash or Google identifier |
| Corners | Coordinates, texts, labels and photos, private to each user |
| Photos | Only two reduced WebP copies are kept, without EXIF or GPS; the original is discarded |
| Position | Only on pressing «my location». Inside Catalonia it is used as a tapped point, so **it does leave the phone**; follow the request in T7 to state exactly what is stored |
| Map cells | Created by a tap; they keep who created them until the account is deleted (`created_by` → null), and the cell stays |
| In the browser | Preferences and, without an account, favourites (`localStorage`); a session cookie on the API's domain |
| Deleting the account | Deletes the photos first, then everything that belongs to the user |
| Third parties that see the visitor's IP | Google (login and fonts), CARTO and ICGC (map), Photon (what is typed in the place search), Open-Meteo (zones), Vercel, Render, Supabase. Resend gets the email address |
| Analytics and ads | None |

This is a draft from the code, not legal advice: Marcos reviews it before it is published.

**As built (2026-12-13):** `src/pages/Privacy.jsx`, texts under `privacy` in `i18n.js`. Deleting the account already existed (Profile and `DELETE /me/account`), so no back-end change. One fact the table above did not have: the point queried travels in the address of the request, so it can stay in the server's technical logs, and the text says so. **To review:** the rights paragraph, which gives `hola@fungus.cat`, and the Catalan and English.

## T5 — Android project

- `android/twa-manifest.json` is the only source. **Only it, the icons and a short `README.md` are committed;** the Gradle project is generated by `bubblewrap update`, which overwrites hand edits anyway. `android/.gitignore` leaves out the rest, with `*.keystore`, `*.jks`, `*.aab` and `*.apk` first.
- **The key is made by Marcos** (`keytool` or Bubblewrap's own question), outside the repo, with its password in his password manager and a copy outside the Mac. Its path is passed to the build (`--signingKeyPath`), so no personal path is committed.
- Values: package (Q4), host `fungus.cat`, `fullscreen-sticky` (`standalone` until 2026-12-14, `decisions.md`), portrait, the T3 colours, location delegation, `appVersionCode` 3 (8.0.2; code 2 was spent on a `standalone` trial, 2026-12-19) and +1 on every upload.
- **Icon:** the manifest only has `any` icons; Android needs a *maskable* one or it frames ours in a white circle. Made from the web's 512 px icon (`mobile/assets/images/adaptive-icon.png` turned out to be Expo's placeholder); it goes in the web manifest too.
- Play requires API 36 for new apps since 2026-08-31; Bubblewrap 1.28.1 already targets it.

**Check:** `bubblewrap build` gives the `.aab` and the `.apk`.

**Done (2026-12-13):** `bubblewrap build` gave the `.apk` and the `.aab` (8.0.0, code 1) on Marcos's Mac, signed with his upload key `~/keys/fungus-upload.keystore` (alias `fungus`, password in his password manager). Built with the icon addresses on `localhost`, as the maskable icon is not in `main` yet. The upload key's SHA-256, for T4: `40:D7:26:53:83:E2:00:29:A1:66:A4:B5:E3:22:EE:D6:09:6E:2D:81:04:F0:E3:7E:CD:DD:4B:F6:53:47:EB:E1`. Not yet installed on a phone.

## T4 — Ownership file

1. Marcos creates the app in Play Console and uploads the `.aab` to **internal testing**. Google then shows its signing fingerprint (Setup → App integrity).
2. `public/.well-known/assetlinks.json` with the package and **two** fingerprints: Google's, for what is installed from Play, and Marcos's upload key, for the `.apk` tried by hand.
3. Merge `feat/android-twa` into `main`.

**Check, after the deploy:** it must be JSON; if the file were missing, Vercel would answer the site's HTML with a 200.

```bash
curl -s -o /dev/null -w '%{http_code} %{content_type}\n' https://fungus.cat/.well-known/assetlinks.json
```

And the app from internal testing opens with no URL bar.

## T9 — Play listing

Claude drafts in `android/store/`: the texts, the Data safety answers (from T7's table), the content rating answers, and the 1024 × 500 graphic. Screenshots of the map must show the base map's credit and no real corner. Marcos fills in the console. Because the app has a login, the review also needs **working test credentials** (Play's help on testing): an account made for it, typed by Marcos into the console, never written in the repo.

The age and the safety of the content deserve a look when drafting: Fungus talks about wild mushrooms, and the listing should say it does not certify that one is edible.

**Drafted (2026-12-13):** `android/store/listing.md` (es, ca, en) and `android/store/forms.md` (store settings, app content, access for the review, content rating, Data safety), for Marcos to review. Left: the 1024 × 500 graphic, the screenshots and the test account.

**2026-12-14:** the three feature graphics are in `android/store/graphics/`. The order to follow once the account is verified is in `android/store/publishing.md`.

## T10 — Closed test and publication

14 testers, of whom 12 must stay opted in for 14 days **in a row** (Q6), then «Apply for production» (Google says up to 7 days). It starts by spring 2027 to leave margin before the autumn.

---

## Risks

| Risk | What is known (2026-12-10) | What we do |
|---|---|---|
| **The status bar does not take our colour** | A developer reports it follows the page's `theme-color` in a verified TWA (Pixel 9, Android 17, Chrome 154), and another that it also changes while running (installed web app, Chrome 156). Nothing official from Google. Android 15 and 16: not found | T1 checks it. If it fails, the `twa-manifest.json` colours follow the phone's theme |
| **The bottom bar comes out white** | A Chrome bug on Android 17 with Chrome 154–155, reported fixed for 156 ([android-browser-helper#636](https://github.com/GoogleChrome/android-browser-helper/issues/636), open). Even when fixed, **it does not follow the theme chosen inside the app** | Accept it: there is nothing to fix on our side |
| Play warns about «edge-to-edge» | It comes from the library and [does not block](https://github.com/Yarden-zamir/tick3d/issues/254) publishing | Ignore it |
| The app stops being verified | It happens if `assetlinks.json` disappears or the domain expires | Automatic renewal (T0); T4's check after touching `vercel.json` or `public/` |
| Losing the key | With Play App Signing, Google can replace the upload key | Turn it on (T4); copy outside the Mac |
| A service worker that misbehaves stays in the browsers | It affects the web too, not only the app | It only touches navigations; the way out is in the file (T6) |
| The 14 days restart | It happens on dropping below 12 testers | 14 testers (Q6) |

## Sources

PRD, «Sources», plus: [testing requirements](https://support.google.com/googleplay/android-developer/answer/14151465), [account deletion](https://support.google.com/googleplay/android-developer/answer/13327111) and [target API](https://support.google.com/googleplay/android-developer/answer/11926878) (Play); [Bubblewrap CLI](https://github.com/GoogleChromeLabs/bubblewrap/blob/main/packages/cli/README.md); [TWA integration guide](https://developer.chrome.com/docs/android/trusted-web-activity/integration-guide) (the debug flag).
