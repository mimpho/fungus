# Play Console — after the identity is verified (T4, T9, T10)

The order to follow once Google approves the developer account. The console's own names and requirements win where they differ from these.

| # | Step | Who | Uses |
|---|---|---|---|
| 1 | Verify the contact phone: account details → «Verificar» (greyed out until the identity is approved) | Marcos | — |
| 2 | Create the app: default language es-ES, app, free | Marcos | Name from [`listing.md`](listing.md) |
| 3 | Upload the `.aab` to **internal testing**, with Play App Signing on | Marcos | `app-release-bundle.aab`, see [`../README.md`](../README.md) |
| 4 | Copy the **app signing** SHA-256 from «App integrity» (not the upload key's) and give it to Claude | Marcos | — |
| 5 | Add it to `public/.well-known/assetlinks.json` and merge; install from the internal test link and check there is no URL bar | Claude, then Marcos | The plan's T4 check |
| 6 | Screenshots for the listing: phone, at least 2 per language; base map credit visible, no saved corner, no coordinates | Claude, Marcos reviews | Not made yet |
| 7 | Store listing: add `ca` and `en-US` as translations; texts, icon, feature graphic, screenshots | Marcos | Below |
| 8 | Store settings, app content, content rating, Data safety | Marcos | [`forms.md`](forms.md) |
| 9 | Create the account the review signs in with; its email and password go only into the console | Marcos | [`forms.md`](forms.md), «App access» |
| 10 | Closed test: 14 testers, at least 12 opted in for 14 days in a row | Marcos | Names kept outside the repo |
| 11 | «Apply for production» | Marcos | Google says up to 7 days |

The closed test should start by spring 2027, to leave margin before the autumn season.

## Listing graphics

| Asset | File | Size |
|---|---|---|
| App icon | [`public/assets/images/favicon/android-chrome-512x512.png`](../../public/assets/images/favicon/android-chrome-512x512.png) | 512 × 512 |
| Feature graphic, es-ES | [`graphics/feature-es-ES.png`](graphics/feature-es-ES.png) | 1024 × 500 |
| Feature graphic, ca | [`graphics/feature-ca.png`](graphics/feature-ca.png) | 1024 × 500 |
| Feature graphic, en-US | [`graphics/feature-en-US.png`](graphics/feature-en-US.png) | 1024 × 500 |

The feature graphics were composed on 2026-12-14 from captures of the app: they are illustrative (the calendar and the point's card are a composition, and the Catalan and English card was relabelled over the Spanish capture). Redo them if the Observatory changes enough for them to mislead.
