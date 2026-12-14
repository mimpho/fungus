# Play Console — forms (T9)

Draft answers of 2026-12-13, written from the code and from `/privacidad`. Not legal advice: Marcos checks them, and the console's own wording wins where it differs.

**Before sending the app to review:** `https://fungus.cat/privacidad` must be live (it is published when `feat/android-twa-app` goes into `main`).

## Store settings

| Field | Answer |
|---|---|
| App or game | App |
| Free or paid | Free (a free app cannot become paid later) |
| Category | Books & Reference |
| Contact email | `hola@fungus.cat` |
| Website | `https://fungus.cat` |
| Privacy policy | `https://fungus.cat/privacidad` |

## App content

| Question | Answer |
|---|---|
| Ads | No |
| Target age | 18 and over (avoids the Families requirements) |
| News app | No |
| Government app | No |
| Financial features | None |
| Health features | None |

## App access

Part of the app needs an account, so the review needs one. **Marcos creates a test account and types its email and password into the console; never into the repo.**

Instructions to paste (English):

```
The species catalogue and the articles work without an account. The Observatory (map) and saved spots need one: open the menu, choose "Iniciar sesión" (Sign in) and use the email and password provided. The map covers Catalonia (Spain) only, so "My location" outside Catalonia shows a notice.
```

## Content rating (IARC questionnaire)

Category: reference or educational, not a game.

| Topic | Answer | Note |
|---|---|---|
| Violence, fear, sexual content, bad language | No | |
| Drugs, alcohol, tobacco | **Check the wording** | The catalogue describes wild mushrooms, some toxic or deadly, as field-guide information; it does not promote consuming any substance |
| Gambling | No | |
| Users interact or exchange content | No | Spots and photos are private |
| Shares the user's location with other users | No | |
| Digital purchases | No | |

## Data safety

### Overview

| Question | Answer |
|---|---|
| Collects or shares user data | Yes |
| Shares data with third parties | No (hosting, database, email, maps and weather work as service providers) |
| All data encrypted in transit | Yes |
| Account creation | Email and password; Google sign-in (OAuth) |
| Account deletion URL | `https://fungus.cat/privacidad#eliminar-cuenta` |
| Deleting data without deleting the account | Spots and their photos can be deleted one by one in the app |

### Data types collected

All of them: **collected**, not shared, not processed ephemerally, and **optional** (the app works without an account).

| Type | What it is in Fungus | Purpose |
|---|---|---|
| Personal info: Name | First and last name, if given or received from Google | Account management |
| Personal info: Email address | The account | Account management |
| Personal info: User IDs | Account id and Google identifier | Account management |
| Personal info: Other info | Birth date, if given | Account management |
| Location: Precise location | «My location» and the coordinates of saved spots | App functionality |
| Photos | Photos of the spots | App functionality |
| App activity: Other user-generated content | Names, notes and labels of the spots | App functionality |
| App activity: Other actions | Favourites, followed zones, and when a spot or photo is created | App functionality; Fraud prevention and security |

Not collected: financial data, health, messages, contacts, calendar, files, audio, device identifiers, crash logs or diagnostics, web history. The recent map searches stay on the device (the text typed goes to the place search, Photon).

### To check while filling it in

- **Shared = No** rests on Photon (Komoot's public service, which receives what is typed in the search) counting as a service provider.
- **Precise location** also covers approximate location; tick approximate too if the console asks for both.
