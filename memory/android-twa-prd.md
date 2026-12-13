# PRD — Fungus on Google Play as a Trusted Web Activity (`feat/android-twa`)

> Product Requirements Document. Written before the first feature branch.
> Once all Open questions are resolved and DoD is written, development can start.
> Technical plan: [`android-twa-plan.md`](android-twa-plan.md).
> Last updated: 2026-12-12

---

## Problem / Why

Fungus is installable today only from Chrome («Instalar app» / «Añadir a pantalla de inicio»): Chrome builds a WebAPK from `public/manifest.webmanifest`. Nobody finds it that way unless they already know the site, and there is no store page, no reviews and no «install from Google Play» to send to a friend.

The native app (`epic/v8-android`, React Native + Expo in `mobile/`) was paused on 2026-10-10 because keeping two front ends was more than one person can carry. A **Trusted Web Activity** (TWA) gives the store presence without a second front end: a small Android app, signed by us and published on Play, that opens the same web in Chrome with no browser UI. Every deploy to Vercel reaches the app with no store update; the Android shell only changes for its own settings (colours, icon, version).

**Why now:** the season is over (December), so there is time for the Play account, the 14-day closed test and the review before the next season. The app should be on Play **before the autumn season of 2027**; there is no earlier deadline.

**Also in this epic:** the installed app stops hiding the status bar (clock, battery). Marcos chose `display: fullscreen` on 2026-11-25 for the height, accepting that it hides those icons; he now prefers the status bar visible, coloured per theme (`decisions.md`, «The installed PWA opens in fullscreen»).

---

## How a TWA relates to what is installed today

| | Installed PWA (today) | TWA (this epic) |
|---|---|---|
| What runs | The web, in Chrome | The web, in Chrome — the same |
| Code and deploys | Vercel | Vercel — the same; no store update for web changes |
| How it is installed | From the site, with Chrome's menu | From Google Play |
| Who builds the APK | Chrome (WebAPK, automatically) | Us, with Bubblewrap, signed with our key |
| Status bar colour | The page's `theme-color` meta (set per theme in `AppContext.jsx`) | The app's `themeColor` / `themeColorDark` (Android's day/night); whether the page's meta also applies inside the TWA is to be checked (T1; reported on 2026-12-10 that it does for the status bar, see the plan's risks) |
| Ownership check | None | `/.well-known/assetlinks.json` on the site; without it Chrome shows a URL bar |

Both can be installed on the same phone (two icons). Google login (GIS), geolocation and photo uploads work as in Chrome, because the TWA *is* Chrome; a plain WebView (Capacitor, Expo `WebView`) would need native plugins for Google login, which Google blocks in embedded WebViews.

---

## Scope

### In — must ship

| Feature | Notes |
|---|---|
| **T0 — Own domain** | `fungus.cat` working, with [`docs/domain-setup.md`](../docs/domain-setup.md): the app is tied to its address for good, so it comes before T4 and T5 (added 2026-12-10). |
| **T1 — Test app** (skipped 2026-12-12: checked in T4) | A debug TWA built with Bubblewrap against production, as an experiment (on Marcos's phone or an emulator, his choice; not a condition of the other tasks): status bar colour in light and dark (app theme vs phone theme, see Q2), the bottom navigation bar, Google login, geolocation, photo upload, the map's height in `standalone`. Its findings go in the plan. |
| **T2 — Installed app without fullscreen** | `public/manifest.webmanifest` `display: standalone` (and `display_override`), the status bar visible. Review what keys on `(display-mode: fullscreen)` (`useAppFullscreen`, `useFullscreen` in `src/hooks/useImmersive.js`; the map's fullscreen button on the phone) and the safe-area margins (`--safe-top`, `viewport-fit=cover` in `index.html`). The header stays hidden in the installed app (`useImmersive` already includes `standalone`). Applies to the PWA installed from Chrome too, not only the TWA. |
| **T3 — Status and navigation bar colours** | One colour per theme for the status bar and one for the navigation bar, in the TWA config and in the page's `theme-color` meta, from the tokens (Q2, Q3). Shown as options side by side with the map's top and bottom bars. |
| **T4 — Digital Asset Links** | `public/.well-known/assetlinks.json` with the package name and the SHA-256 fingerprints of the Play app-signing key and the upload key. Check that Vercel serves it as JSON and that the SPA rewrite in `vercel.json` does not catch it. |
| **T5 — Android project** | Bubblewrap project (`twa-manifest.json` and the generated Gradle project) in the repo (Q8 says where), package name, icons (adaptive icon from the existing favicons), splash colour, `display: standalone`, orientation portrait. The upload keystore and its passwords **never** in the repo or the chat. |
| **T6 — Offline page** | A minimal service worker that only serves an offline page («Sin conexión») when the network fails, instead of Chrome's own error page. No caching of the app (Q9). |
| **T7 — Privacy policy and account deletion** | A public `/privacidad` page (es/ca/en): what is stored (account, corners with their coordinates, photos; whether the phone's position from «centrar en mi posición» leaves the browser — written from what the code and the back end really do, not assumed), Google login, Supabase, Render, Vercel, Open-Meteo; and how to delete the account (Profile already has «Eliminar cuenta»). Play requires the policy URL and a web link to request account deletion (Q7). |
| **T8 — Archive `mobile/`** | Remove the paused Expo app from the working tree as decided in Q10, with what only it uses: `shared/colors.ts` (used only by `mobile/` and by `scripts/generate-css-vars.ts`, a generator that is already stale and goes too), `docs/mobile-architecture.md`, `docs/diagrams/mobile_*.mermaid`; `memory/v8-android-plan.md` moves to `memory/archive/`; the «⏸ Pausado — v8.0 Android app» and «Shared package» sections of `pending.md`, the row of `system/project.spec.md` and the README are updated. The history keeps everything. |
| **T9 — Play Console listing** | Texts (short and full description, es first; ca/en per Q11), screenshots of the phone, the 512 px icon, the 1024 × 500 feature graphic, category, content rating questionnaire, Data safety form, privacy policy URL. Claude drafts the texts and the Data safety answers from the code; Marcos fills the console. |
| **T10 — Closed test and production** | Closed testing track with ≥ 12 testers opted in for 14 days in a row (Q6), then the production application and review. |

### Out — explicitly excluded

| Feature | Reason / deferred to |
|---|---|
| iOS App Store | No TWA on iOS. Wrapping the site in a `WKWebView` (Capacitor, PWABuilder's experimental iOS package) costs $99/year, risks rejection under guideline 4.2 («minimum functionality») and, with Google login, guideline 4.8 asks for an equivalent private login (Sign in with Apple). iPhone users keep installing the PWA from Safari («Añadir a pantalla de inicio»), which `index.html` already supports. See «iOS» below. |
| Native features (push, background GPS, widgets) | A TWA only has what Chrome offers. If one becomes necessary, the way is Capacitor around the same web, not the Expo app. |
| Offline use of the map or data | T6 is only an offline page. |
| Resuming the Expo app | Replaced by this epic (Q10). |
| In-app purchases, ads | Not in the product. |
| Edge-to-edge (page under a transparent status bar) | What Marcos asked for is the status bar visible with its own colour. Drawing the page under a transparent status bar on Android is left as an idea if T1 shows it is possible in a TWA. |

---

## User flows

**Flow 1 — Install from Google Play**
1. A user searches «Fungus setas» on Google Play or opens a link Marcos shared.
2. They see the store page (icon, screenshots, description) and tap «Instalar».
3. They open Fungus: a splash in the app's colour, then the map, with the phone's status bar visible on top in the theme's colour and no URL bar.

**Flow 2 — Log in and use the app**
1. The user taps «Entrar con Google»; the Google account chooser opens and returns to the app logged in.
2. They centre the map on their position (the location permission is asked once), save a corner and attach a photo from the camera or gallery.
3. When Marcos deploys a change, the user sees it the next time they open the app, with no update from the store.

**Flow 3 — Theme and status bar**
1. The user switches between light and dark (in the app or in the phone).
2. The status bar and the navigation bar take the colours of that theme (the exact behaviour when the app's theme differs from the phone's is decided in Q2).

**Flow 4 — No connection**
1. The user opens the app without coverage in the forest.
2. They see Fungus's own «Sin conexión» page with a retry button, not Chrome's.

---

## Open questions

| # | Question | Owner | Answer |
|---|---|---|---|
| 1 | **Domain.** The site is `fungus-ashen.vercel.app`. The TWA is tied to that origin (Asset Links), and a later domain change means an app update, a new `assetlinks.json` and losing what each phone keeps for the old origin (session, `localStorage`). Buy a custom domain (~10–15 €/year) before publishing, or publish on the Vercel one? | Marcos | ✅ **`fungus.cat`** (Marcos, 2026-12-09). Free on 2026-12-09 (`whois.nic.cat`: no matching objects). ~6 € the first year, ~18–20 €/year on renewal (INWX or a Spanish registrar; Cloudflare does not sell `.cat`). The `.cat` rules ask for content in Catalan, not only Catalan: the site has es/ca/en, so it qualifies; the registrar asks how, answer that the site has a Catalan version. **If Fungus opens to all of Spain** and the `.cat` reads as «for Catalonia only» outside it: add a cheap `.es` (e.g. `fungusmap.es`, no DNS on 2026-12-09, ~6–9 €/year) pointing at the same site, and list both origins in the TWA (Bubblewrap's `additionalTrustedOrigins`); the app itself shows no URL. The same domain serves Resend's sender (🔴 «Email to users needs a domain of our own» in `pending.md`). The names weighed before choosing are in «Domain research» below |
| 2 | **Status bar colour vs the app's theme.** The TWA's `themeColor` / `themeColorDark` follow the **phone's** day/night mode; Fungus has its own theme choice (`themeMode`: system/light/dark). If T1 shows that Chrome also applies the page's `theme-color` meta inside the TWA (as it does in the WebAPK), the app's choice wins and nothing else is needed. If not, a user with the app in light and the phone in dark gets a dark status bar over a light app. Then: accept it, or limit the theme choice in the TWA to «system»? | Marcos, after T4 | 🟡 **T1 skipped** (Marcos, 2026-12-12): build on the reports that a verified TWA's status bar follows the page's `theme-color`, so the app's choice wins, and check it in T4. Confirmed on 2026-12-12 for the app installed from Chrome: with the phone in dark and the app in light, the status bar is light. The **bottom** bar does not (plan, «Risks») |
| 3 | **The colours.** Today the meta uses `#ffffff` (light) and `#2b2a26` (dark, `--map-surface`, the Observatory's bars; `#42403a` until the darker theme of 2026-12-09); the manifest's `theme_color` is `#4c5240`. Keep those two for the status bar, and which for the bottom navigation bar (same as the tab bar)? | Marcos | ✅ **`#ebe6dd` light, `#2b2a26` dark**: page, map bars, status and navigation bars (Marcos, 2026-12-12; the page's gradient became flat). Discarded for light: the map's cream `#f8f6f0`, `#f0ede6`, white, `#e0d7be`, the brand olive `#4c5240` |
| 4 | **Package name** (permanent on Play). With Q1, Claude proposes `cat.fungus.app` (the reverse of the domain plus `app`); nobody sees it, but it cannot change. | Marcos | ✅ **`fungus.cat`** (Marcos, 2026-12-12): the same as the domain, although the convention reverses it (`cat.fungus…`); Play does not check it. No public app used it that day; confirmed only at the first upload. `fungus.app` was discarded: it reads as tied to a domain that is someone else's |
| 5 | **Play account type.** Personal (25 $, identity check, the closed test of Q6 applies; the developer name shown is Marcos's) or organization (needs a D-U-N-S number; reported to be exempt from the closed test). | Marcos | ✅ **Personal** (Marcos, 2026-12-12); account «Fungus App» created that day. What it means, from Play's help (2026-12-12): identity check with an official ID, a verified payments profile (up to 5 days) and a real Android device verified through the Play Console app, before any app can be published; the closed test of Q6 applies (12 testers, 14 days in a row); public on Google Play: legal name, country and the developer email (the full address only if an app is monetised; the phone only with trader status). Organization was discarded: it needs a D-U-N-S (free, up to 30 days) and shows address and phone, only to skip a test that is planned anyway. **Developer name: «Fungus App»** («Fungus» was taken; it can be changed later) |
| 6 | **Testers.** Who are the ≥ 12 testers (a Google group or a list of emails) who keep the app installed and opted in for 14 days in a row? A few more than 12 in case someone leaves. | Marcos | 🟡 **14 testers** (Marcos, 2026-12-12: two can drop out); names needed only for T10. Real people with an Android phone, who opt in by a link. Play's help: what counts is staying opted in 14 days in a row, not opening the app each day; production access can be refused for «insufficient tester engagement», and its form asks general questions (features used, feedback, changes made), not one per tester |
| 7 | **Privacy policy.** Who signs it (Marcos as a person) and the contact email shown; the deletion link: the Profile page (needs login) or a page with instructions/email. | Marcos | ✅ **Contact email decided: `hola@fungus.cat`** (Marcos, 2026-12-12; not `contacto@`: «hola» reads the same in Catalan and Spanish). It is Cloudflare Email Routing forwarding to Marcos's Gmail, with the catch-all off; tested on 2026-12-12 (a message from another domain arrived). It lives on the root's `MX` and SPF, and Resend on `send`, `rsend` and `resend._domainkey`, so they do not collide; it is also the public developer email of the Play account. The account's internal contact email (Google's notices) is Marcos's own Gmail, not the forward. The signer is Marcos as a person (personal account, Q5). **Deletion (Marcos, 2026-12-12): self-service only**, Profile → «Eliminar cuenta» in any browser on `fungus.cat`; `/privacidad` explains the steps in an anchored section. No deletion by email (manual work for nothing); `hola@` is only the policy's contact. Play's help asks for a web path that does not require reinstalling the app and lists a self-service link, an email or a form; it does not say whether one behind a login is enough: if the review rejects it, add a second path then |
| 8 | **Where the Android project lives.** `android/` at the root of this repo (one place, the keystore outside it), or a separate small repository. | Marcos | ✅ `android/` in this repo (Marcos, 2026-12-10) |
| 9 | **Offline page:** in this epic (T6, small) or later? | Marcos | ✅ In this epic (Marcos, 2026-12-10) |
| 10 | **How to archive `mobile/`.** (a) delete it from `main` and keep a tag on the last commit that has it (`archive/v8-android-expo`, created by Marcos); (b) move it to a branch `archive/mobile` and delete it from `main`; (c) move it to an `archive/` folder in the tree. | Marcos | ✅ (a) deleted from `main`, with a tag created by Marcos (2026-12-10) |
| 11 | **Store languages:** es only, or es + ca + en (the app already has the three). | Marcos | ✅ es, ca and en (Marcos, 2026-12-12) |
| 12 | **Version:** v8.0.0 (v8.x was reserved for the Android app, `decisions.md`), released when the app is on Play production, or when the web part (T2–T8) is merged? | Marcos | ✅ **v8.0.0 when stage 3 goes into `main`** (Marcos, 2026-12-12), not waiting for Play's test and review |
| 13 | **One-branch epic?** The web part is small (manifest, colours, `assetlinks.json`, service worker, privacy page, archive); Claude proposes `feat/android-twa` as a one-branch epic (`system/workflows.spec.md`), with T8 on its own `chore/archive-mobile` branch first. | Marcos | ✅ One-branch epic, with `chore/archive-mobile` first (Marcos, 2026-12-10). It goes into `main` before the Play listing and the closed test, which need it in production (plan, «Order») |

---

## Domain research (2026-12-09, before choosing `fungus.cat`)

Constraint: cheap, judged by the **renewal** price, not the first-year offer. Availability as checked that day: `.com` with Verisign's RDAP, `.app` with Google Registry's RDAP, `.cat` with `whois.nic.cat` (a «free» there is certain); `.es` only by DNS, because Red.es does not open its whois (no DNS means almost certainly free, to be confirmed at the registrar). Prices are approximate, from registrar comparison sites whose figures differ (sources below); check the registrar's live renewal price before paying.

| Domain | Availability | ~Price per year (renewal) | Notes |
|---|---|---|---|
| **`fungus.cat`** ✅ chosen | Free | ~6 € the first year, ~18–20 € after | The exact name. The `.cat` rules ask for content in Catalan (the site has es/ca/en). Outside Catalonia it may read as «for Catalonia only»: hence the `.es` fallback in Q1. Not sold by Cloudflare. |
| `fungusmap.es` | No DNS (almost certainly free) | ~6–9 € | The cheapest; «map» says what the Observatory is. The proposed second domain if Fungus opens to all of Spain. |
| `fungusapp.es` | No DNS | ~6–9 € | As cheap, more generic. |
| `fungussetas.es` | No DNS | ~6–9 € | Good for search in Spanish, a bit long. |
| `mifungus.es`, `observatoriofungus.es`, `fungus-setas.es` | No DNS | ~6–9 € | Weaker names. |
| `fungussetas.com` | Free | ~10–11 € (Cloudflare at cost) | |
| `fungus-app.com` | Free | ~10–11 € | The hyphen is hard to dictate. |
| `usefungus.com`, `mifungus.com`, `fungusmaps.com`, `fungusbolets.com` | Free | ~10–11 € | |
| `getfungus.app`, `fungusapp.app`, `fungusmap.app` | Free | ~13–14 € | `.app` forces HTTPS (Vercel already serves it). |
| `fungusapp.cat`, `fungusbolets.cat` | Free | as `fungus.cat` | No reason to prefer them over `fungus.cat`. |
| `fungus.club`, `fungus.fun` | Free | Cheap first year, expensive renewal | Discarded for the renewal. |
| `fungus.es` (Cloudflare), `fungus.app` (for sale on Afternic, expensive), `fungus.eu`, `fungus.dev`, `fungusapp.com`, `getfungus.com`, `fungusmap.com` | Taken | — | |

**Where to buy:** Cloudflare sells at cost but has neither `.es` nor `.cat`; for those, INWX or a Spanish registrar (Dondominio, not compared). Price sources: tldprice.org «Domain Renewal Price Comparison 2026», tldspy.com (`.es`), dot.bs, tldes.com and domnest.com (`.cat`).

---

## iOS

There is no equivalent of a TWA on iOS: Apple does not let a store app open Safari as its own window. The options:

| Option | Cost | Risk |
|---|---|---|
| **PWA from Safari** (today) | 0 | None; iPhone users must know «Compartir → Añadir a pantalla de inicio». `index.html` already has the Apple meta tags. |
| Wrapper (`WKWebView` with Capacitor or PWABuilder) on the App Store | $99/year, a Mac with Xcode 26, native Google login, Sign in with Apple (guideline 4.8) | Rejection under 4.2 if it reads as «a website in an app». |

**Decision for this epic:** iOS stays a PWA from Safari. Revisit only with demand from iPhone users.

---

## Definition of Done

- [ ] The installed app (TWA and the PWA from Chrome) shows the status bar with the colour of each theme, and no URL bar inside the TWA.
- [ ] Google login, geolocation and photo upload work in the TWA.
- [ ] `https://<domain>/.well-known/assetlinks.json` is served as JSON and verified (no URL bar in the Play build).
- [ ] `/privacidad` is public, in the three languages, and linked from the app and from Play.
- [ ] `mobile/` and what only it used are archived; no doc points to them as live.
- [ ] The AAB is uploaded with Play App Signing; the upload keystore is kept outside the repo, with a backup Marcos controls.
- [ ] Closed test passed (≥ 12 testers, 14 days) and production access granted.
- [ ] Fungus is published on Google Play production.
- [ ] `npm run build` passes; contrast of any new text ≥ 4.5:1 in both themes.
- [ ] Retrospective completed and workflow improvements applied.
- [ ] Merged into `main` and tagged `vX.Y.0` (Q12) by Marcos.

---

## Deployment readiness

| Item | Who | Notes |
|---|---|---|
| Google Play developer account (25 $ once, identity verification) | Marcos | ✅ Created 2026-12-12 (personal, «Fungus App»). Left in the console: identity (official ID, can take days), trader status, a real Android device through the Play Console app, and the contact phone (it needs the first two to be approved). No app can be published until all four are done. |
| Custom domain `fungus.cat` (Q1) | Marcos | ✅ **Working since 2026-12-12** (T0 of the plan). Step by step in [`docs/domain-setup.md`](../docs/domain-setup.md). Buy it, add it in Vercel, before T4. Google login's authorised JavaScript origins in Google Cloud and the API's `CORS_ORIGINS` on Render get `https://fungus.cat`; keep `fungus-ashen.vercel.app` working until the move is done. |
| Upload keystore | Marcos | Generated by Bubblewrap on Marcos's Mac; password in his password manager; a backup outside the Mac. Losing it with Play App Signing on can be recovered through Google support; without Play App Signing it cannot. |
| `assetlinks.json` fingerprints | Claude, with the values Marcos copies from Play Console (Setup → App integrity) | Fingerprints are public; they can go in the repo. |
| Environment variables | — | None new expected (T4 confirms). |
| Migrations | — | None. |
| External quota | — | None: the app calls the same API as the web. |
| Licences | — | Bubblewrap and android-browser-helper are Apache-2.0. Icons and screenshots are Fungus's own; map screenshots must keep the base map's attribution visible. |
| Closed test window | Marcos and testers | 14 days in a row, then Google's review (reported as usually up to 7 days). Start it by spring 2027 at the latest to be on production well before the season. |

---

## Sources (checked 2026-12-09)

- Bubblewrap `TwaManifest.ts` and template `build.gradle` (GoogleChromeLabs/bubblewrap, `main`): display modes `standalone`, `minimal-ui`, `fullscreen`, `fullscreen-sticky`; `themeColor`, `themeColorDark`, `navigationColor`, `navigationColorDark`; `targetSdkVersion 36`.
- Bubblewrap issues #51 (dark mode in a TWA) and #429 (dynamic `theme_color`): the page's `theme-color` in a TWA is not documented clearly, hence T1.
- The 12 testers / 14 days rule for personal accounts created after 2023-11-13: Play Console Help and developer write-ups of 2026 (e.g. dev.to «Google Play's closed test rule: 12 testers, 14 days, no gaps»). Check the Play Console's own text when the account is created.
- App Store guidelines 4.2 and 4.8 for web wrappers: Apple's App Review Guidelines; summaries in MobiLoud's «App Store Review Guidelines 2026: Will Apple Approve Your Webview App?».
