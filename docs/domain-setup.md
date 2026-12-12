# Domain Setup: buy, connect, change or add a domain

Step-by-step guide to put Fungus on its own domain, and to repeat it later with another one. Every step is done by hand in a web panel; the only code change is in step 8.

The examples use `fungus.cat`. **For another domain, replace `fungus.cat` everywhere.** Menu names and prices were checked on 2026-12-10, and the steps were followed for real on 2026-12-11 and 12; panels may move.

---

## Which steps do I need?

| Case | Steps |
|---|---|
| **A. First domain** (`fungus.cat` today) | 1 to 8 |
| **B. Change the main domain** for another one | 1 to 8 with the new one, then [Changing the main domain](#changing-the-main-domain) |
| **C. Add a domain that only redirects** to the main one (e.g. a `.es`) | 1, 2 and 3 (the redirect part). Nothing else |

Case C is the cheap way to have several domains: there is still one real address, so Google, the map key, the API and the email need no change.

**Who does what**

| Service | What it does | Does the domain live there? |
|---|---|---|
| cdmon (registrar) | Sells the domain and renews it | Yes: it is paid there |
| Cloudflare (free) | DNS (where each thing points) and email forwarding | It is managed there |
| Vercel | Serves the web | It is connected |
| Render | The API; keeps its address `fungus-api.onrender.com` | No, but it must trust the domain |
| Resend (free) | Sends the app's emails | It is verified |

**Until step 7 nothing changes for users:** `fungus-ashen.vercel.app` keeps working all along. So the steps can be done on different days.

---

## 1. Buy the domain (cdmon)

1. Search `fungus.cat` and add **only the domain**: no hosting, no «Hosting Microplan con correo», no SSL certificate.
2. Compare by the **renewal** price. cdmon's prices are shown without VAT.
3. `.cat` only: if it asks how the site serves the Catalan-speaking community, the answer is that the site has a Catalan version.
4. Turn on **automatic renewal**. If the domain expires, the web, the app and the emails stop.

**Check:** the domain appears in cdmon's list of services.

---

## 2. Move the DNS to Cloudflare

1. In cdmon, check that **DNSSEC is off** for the domain. Changing nameservers with it on can leave the domain unreachable.
2. In Cloudflare: **Domains → Overview → Onboard a domain** (top right), type `fungus.cat`, choose the **Free** plan (the $0 column). ⚠️ Not **Domains → Registrations**: that page *buys* domains, and it answers «TLD is not supported» for `.cat`.
3. Review the records it found. On a domain just bought there may be none, or cdmon's parking page: **delete the `A`, `CNAME` and `MX` ones**. ⚠️ On a domain already in use, do not delete: those records are its web and its email.
4. Continue. With no records Cloudflare warns that it cannot activate the site: **Confirm** (the records come in steps 3 and 6). It then shows the **two nameservers** (e.g. `jaxson.ns.cloudflare.com`): copy them. That page is only instructions; its button «I updated my nameservers» is pressed after point 5.
5. In **cdmon** (not Cloudflare): list of services → the domain → **Manage DNS servers** («Gestionar servidores DNS»). Delete its five servers, put those two and save. Then press «I updated my nameservers» in Cloudflare.
6. Wait for Cloudflare's email saying the domain is active: usually hours, up to 24–48 h. Until then Cloudflare's panel says **pending**, which is normal.

**Check:** the registry shows the two Cloudflare names at once; resolvers that remember cdmon's servers catch up within hours. Steps 3 to 6 can go ahead meanwhile: the records answer from Cloudflare's own servers.

```bash
whois -h whois.nic.cat fungus.cat | grep -i "name server"
dig +short NS fungus.cat
```

From here on, every record is edited **in Cloudflare**; cdmon's DNS panel no longer has any effect.

*If cdmon answers that the server «does not exist» and has to be created as a delegation or host, do not create it: that is for servers of our own. Check the two names for typos and, if it persists, ask their support.*

---

## 3. Connect the web (Vercel)

1. Vercel → project `fungus` → **Settings → Domains → Add Existing** → `fungus.cat`, **Connect to an environment → Production**. ⚠️ **Untick «Redirect apex domains to www (recommended)»**: our main address is the bare `fungus.cat` (the Android app is tied to it), not `www`.
2. **Add Existing** again → `www.fungus.cat` → **Redirect to Another Domain** → **308 Permanent Redirect** → `fungus.cat`. ⚠️ **Untick «Include apex and www variants»**: it would add `fungus.cat` again, redirecting to itself.
3. Vercel shows one record for each. On 2026-12-11 both were a `CNAME` to a project-specific host (`<id>.vercel-dns-017.com`): name `@` for `fungus.cat`, `www` for the other. Create them in Cloudflare → **DNS → Records → Add record**, **copying the values Vercel shows** (TTL Auto). A `CNAME` on `@` is fine: Cloudflare flattens it.
4. ⚠️ In each one, set the cloud to **grey («DNS only»)**, and ignore Cloudflare's banner asking to proxy them. With the orange one Vercel cannot validate the domain nor issue the certificate.
5. Press the refresh arrows next to each domain in Vercel. `www` takes a few more minutes than the bare one: its certificate is issued apart.

**Case C (a domain that only redirects):** do the same, but redirect **both** (the bare one and `www`) to the main domain. Done, skip the rest.

**Check:** Vercel shows both domains as valid; the first line answers `HTTP/2 200` and the second `HTTP/2 308` with `location: https://fungus.cat/`.

```bash
curl -sI https://fungus.cat | head -1
curl -sI https://www.fungus.cat | grep -i -E "^HTTP|^location"
```

The site opens, but **it does not work yet**: the map may say «API KEY REQUIRED» (step 5), and any login fails with a CORS error in the console until step 7.

---

## 4. Allow the domain in Google (login)

1. Google Cloud → **Google Auth Platform → Clients** → the web client of Fungus.
2. In **Authorized JavaScript origins** add `https://fungus.cat`. With `https://`, no slash at the end. **Do not remove** the existing ones.
3. In **Branding → Authorized domains** check that `fungus.cat` is there: Google adds it by itself when it saves the origin. Add it only if it is missing.

**Check:** in step 7, with the real login.

---

## 5. Allow the domain in CARTO (map)

The production map key (`VITE_CARTO_KEY`) is restricted to our domain. **If this step is skipped, the map shows «API KEY REQUIRED».**

1. In CARTO's basemap keys panel, open the **production** key.
2. Add `fungus.cat` to its allowed domains and keep the Vercel one.

If the panel forces a new key instead: put it in Vercel → **Settings → Environment Variables** → `VITE_CARTO_KEY`, and **redeploy** (the value is fixed when the site is built).

---

## 6. Verify the domain for emails (Resend)

1. Resend → **Domains → Add domain** → `fungus.cat`.
   In **Advanced options** keep the defaults: region **Ireland (eu-west-1)** (sent from the EU), Return-Path `send`, and **click and open tracking off** (account emails only; nothing to declare in the privacy policy).
2. **DNS Records → Auto configure** (the Cloudflare button) and **Authorize**: it creates the records. By hand instead (**Manual setup**), copy into Cloudflare what Resend shows, all as **DNS only**. On 2026-12-12 they were:

| Type | Name | What for |
|---|---|---|
| `CNAME` | `send` | Return path: Resend serves its `MX` (bounces) and SPF behind it |
| `CNAME` | `rsend` | Resend's sending host in the region |
| `TXT` | `resend._domainkey` | DKIM (the signature) |

   Older setups asked for an `MX` and a `TXT` on `send` instead: whatever Resend shows is what counts. None of them touches `@` or `www`.
3. Wait until it says **Verified** (minutes, sometimes hours).

The free plan allows 3 domains, 100 emails a day and 3,000 a month.

---

## 7. Switch the API to the domain (Render)

Only when step 3 works and step 6 says **Verified**. Saving **restarts the API**, so:

- avoid **00:00–02:00 UTC** (the nightly jobs);
- change the three variables and save **once**.

Render → `fungus-api` → **Environment**:

| Variable | Value | If it is wrong |
|---|---|---|
| `CORS_ORIGINS` | **Add** `,https://fungus.cat` to the value already there. Ours: `http://localhost:5173,https://fungus-ashen.vercel.app,https://fungus.cat` | The site opens with no data, and login fails with a CORS error |
| `FRONTEND_URL` | `https://fungus.cat` | The links in the emails go to the old address |
| `EMAIL_FROM` | `Fungus <no-reply@fungus.cat>` | Emails are rejected (403 in Resend → Logs) |

`CORS_ORIGINS`: comma-separated, no spaces, with `https://`, **no slash at the end**. **Do not remove** what is there: `http://localhost:5173` lets the front end run locally against production. `EMAIL_ASSETS_URL` is not touched: it is the API's address.

**Check 1:** once the deploy is live, this must show `access-control-allow-origin: https://fungus.cat`. Before the change it shows nothing.

```bash
curl -s -o /dev/null -D - -X OPTIONS https://fungus-api.onrender.com/api/v1/live -H "Origin: https://fungus.cat" -H "Access-Control-Request-Method: GET" | grep -i allow-origin
```

**Check 2:** in `https://fungus.cat`:

- [ ] The map draws, with no «API KEY REQUIRED»
- [ ] The zones load
- [ ] Google login works
- [ ] «¿Has olvidado tu contraseña?», with an address that is **not** the Resend account's, delivers an email from `no-reply@fungus.cat`, and its link opens `fungus.cat`

---

## 8. Update the repository

Ask Claude for a branch that changes (done for `fungus.cat` on `chore/own-domain`, 2026-12-12):

- [ ] `scripts/perf/lib.mjs` (`WEB`) and the placeholder image in `src/components/admin/ImageGenerator.jsx`
- [ ] The address in `README.md`, `system/project.spec.md`, `.opencode/rules/deploy.md`, `docs/deploy.md`, `docs/environments.md` and `backend/.env.example` (with the full `CORS_ORIGINS` of step 7)
- [ ] The «own domain» items of `memory/pending.md` and the [table below](#our-domains)
- [ ] This guide, with whatever the panels did differently

What stays on the old address on purpose: `CHANGELOG.md`, the perf reports in `scripts/perf/baseline/` (they record where they were measured) and `backend/tests/unit/test_cors.py` (it tests the parsing of the list, not our domain).

To find whatever is left:

```bash
git grep -n "fungus-ashen" -- ':!CHANGELOG.md' ':!scripts/perf/baseline'
```

---

## Optional: an address to read mail (`hola@fungus.cat`)

The app does not need it (step 6 already sends), but Google Play shows a public contact address. Ours since 2026-12-12: `hola@fungus.cat`, forwarded with option A.

Choose **one**: A and B both use the `MX` records of the bare domain, so they cannot live together. Either can live with Resend, whose records are only on `send` and `rsend`.

| | A. Forwarding (Cloudflare) | B. Mailbox (e.g. Zoho Mail) |
|---|---|---|
| Receive | ✅ In the usual Gmail | ✅ In its own web and app |
| Reply as `hola@` | ❌ No | ✅ Yes |
| Cost | Free | Free plan (5 GB, no IMAP; check it is offered in our region) |

**A. Forwarding:** Cloudflare → **Compute → Email Service → Email Routing → Onboard Domain** → choose the domain → **Done**. In **Destination Addresses** add your Gmail and confirm the email it sends. In **Routing Rules → Create routing rule**: `hola@fungus.cat` → your Gmail. Leave the catch-all off (otherwise any address of the domain reaches you, spam included). If it fails with error 2008, there are old `MX` records left to delete (step 2.3).

**B. Mailbox:** sign up with the provider and create in Cloudflare the `MX` and `TXT` records it gives.

⚠️ **Do not plan on Gmail's «Send mail as»** to reply as `hola@`: Google removes it for third-party addresses in **January 2027** ([notice](https://support.google.com/mail/answer/17101213)).

---

## Changing the main domain

After steps 1 to 8 with the new one:

1. **Keep both running** for a few weeks: leave the old one in Vercel, Google, CARTO and `CORS_ORIGINS`.
2. Then, in Vercel, **redirect the old one** to the new one.
3. **Keep renewing the old one for at least a year.** Links already shared point to it, and once released anyone can buy it.

What users notice:

- **What is kept in the browser is lost** (theme, and the favourites of people without an account): it belongs to each address. Accounts, corners and photos are not affected; some people will have to log in again.
- **The app installed from Chrome** stays on the old address: it has to be installed again.
- **The Google Play app** (if it exists by then) needs an update **before** the redirect: the new address in its configuration and `assetlinks.json` on the new domain. See [`memory/android-twa-prd.md`](../memory/android-twa-prd.md).

---

## If something fails

| Symptom | Cause | Step |
|---|---|---|
| The domain does not open | The nameservers have not spread yet, or the Vercel record is missing | 2, 3 |
| It opens sometimes; other times `DNS_PROBE_POSSIBLE`, or one request fails (e.g. the elevation raster, so the probability layer turns into coarse red blocks) | Some of the internet provider's DNS servers still remember the old nameservers. It clears by itself in hours; meanwhile turn on the browser's secure DNS (Cloudflare). Check each one with `dig fungus.cat @<server>` (`scutil --dns` lists them) | 2 |
| Vercel says «Invalid configuration», or too many redirects | Orange cloud in Cloudflare | 3 |
| The site opens with no data; the console says «CORS» | `CORS_ORIGINS` without the domain, or with a slash at the end | 7 |
| «API KEY REQUIRED» on the map | The CARTO key does not allow the domain | 5 |
| Google: «origin is not allowed» or `origin_mismatch` | The origin is missing in Google Cloud (it can take a while to apply) | 4 |
| Emails do not arrive | Domain not Verified, or `EMAIL_FROM` on another domain | 6, 7 |

**To go back:** in Render, put the three variables of step 7 as they were. `fungus-ashen.vercel.app` never stopped working.

---

## Our domains

No account data or passwords here: those go in the password manager.

| Domain | Use | Registrar | DNS | Since | Renews |
|---|---|---|---|---|---|
| `fungus.cat` | **Main** (web, emails from `no-reply@`, contact `hola@`) | cdmon (automatic renewal) | Cloudflare | 2026-12-11 | 2027-12-11 (~21 €/year) |
| `fungus-ashen.vercel.app` | Vercel's address; still answers and stays in Google, CARTO and `CORS_ORIGINS` | Vercel (free) | Vercel | — | — |

---

## Sources

[Cloudflare: add a domain](https://developers.cloudflare.com/dns/zone-setups/full-setup/setup/) · [Cloudflare: Email Routing](https://developers.cloudflare.com/email-routing/get-started/enable-email-routing/) · [cdmon: change the DNS servers](https://helpdesk.cdmon.com/portal/en/kb/articles/domain-management-modify-dns-servers-where-the-domain-points-to) · [cdmon: DNS with Cloudflare](https://helpdesk.cdmon.com/portal/en/kb/articles/how-to-set-up-our-domain-s-dns-with-cloudflare) · [Vercel: custom domain](https://vercel.com/docs/domains/set-up-custom-domain) · [Vercel: redirects](https://vercel.com/docs/domains/working-with-domains/deploying-and-redirecting) · [Resend with Cloudflare](https://resend.com/docs/guides/dns/cloudflare) · [Google: client ID and origins](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid)
