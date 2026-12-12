# project.spec.md — Fungus

> Single Source of Truth for the project. Describes what Fungus is and how it is built.
> Update on every architecture, stack or roadmap change.

---

## Vision

Fungus is a mycological prediction web app for Catalonia/Spain. It combines real meteorological data, soil conditions and a scoring algorithm with a seasonal factor to predict the best zones and timing for mushroom foraging.

**Current version**: v7.10 frontend · v7.10 backend (on release of `feat/design-system`)
**Frontend deploy**: Vercel → `fungus.cat` (branch `main`; `fungus-ashen.vercel.app` still answers)
**Backend deploy**: Render → `https://fungus-api.onrender.com`
**Database**: Supabase — PostgreSQL + PostGIS (Ireland region)

---

## Current state

| Layer | Status |
|---|---|
| Auth | JWT + Google OAuth2 + email verification. `users` table with `role` + `email_verified`. |
| i18n | Complete ES/CA/EN. ~110 UI keys. DB with `?lang=` on `/species`. |
| Admin | Gallery-first: `AdminGeneratorHub` + `SpeciesAdminModal` + `ImageGenerator`. |
| Myco-Engine | Table `mushroom_visual_prompts`. 4-layer pipeline. 202 species with DNA Visual (55 manually curated `is_validated=true`, 147 Gemini offline). |
| Confusions | Complete for 8 families. Data in `extra_data.confusions` (JSONB) per species. |

---

## Architecture

```
Monorepo:

fungus/
├── src/                     ← ACTIVE DEVELOPMENT (Vite 6 + React 18)
├── vite.config.js           ← manual code splitting
├── index.html
├── package.json
├── backend/                 ← FastAPI + async SQLAlchemy
├── system/                  ← OpenSpecs — Single Source of Truth
├── memory/                  ← Working memory (decisions, backlog, gotchas)
├── docs/                    ← Technical operational documentation
│   └── diagrams/            ← Mermaid diagrams (.mermaid) — architecture, flows, sequences
└── standalone/              ← LEGACY — reference only, not active
```

**Active frontend path**: `src/` at the repo root. There is no `frontend/` subdirectory.
**Active backend path**: `backend/` at the repo root.

### Commands

```bash
# From repo root:
npm run dev      # Dev server → http://localhost:5173
npm run build    # Production build (dist/)
npm test         # Front-end tests (vitest, no browser; *.test.js and *.test.jsx under src/)
npm run preview  # Preview local build

# Backend (from backend/):
uvicorn app.main:app --reload
```

---

## Project structure

```
src/
├── App.jsx                  ← Router + AppProvider + ModalRenderer + ScrollToTop
├── main.jsx
├── styles.css               ← Global CSS (glass, progress-bar, scrollbar, animations)
├── contexts/
│   └── AppContext.jsx        ← Global state: modals, follows, lang, t()
├── data/                    ← Mock data (ES modules) — fallback and local reference
│   ├── zones.js             ← mockZones (28 zones Spain)
│   ├── species.js           ← mockSpecies (202 species)
│   ├── families.js          ← mockFamilies (8 families)
│   ├── opportunities.js
│   └── articles.js
├── services/
│   └── weatherService.js    ← Open-Meteo API + Phase 1 scoring + localStorage cache
├── hooks/
│   └── useWeatherConditions.js  ← useAllZoneConditions / useZoneConditions
├── lib/
│   ├── helpers.jsx          ← IC icons, getScoreColor, EdibilityTag, SpeciesCard,
│   │                           ConfusionesBlock, fakeConditions, resolveUrl(), slugify()
│   ├── constants.js         ← MODAL, COLORS, MONTHS, FOREST_COLORS
│   └── visualGlossary.js   ← Visual glossary for the image generator
├── pages/
│   ├── Dashboard.jsx
│   ├── Zones.jsx            ← useParams → setSelectedZone (URL↔modal sync)
│   ├── Species.jsx          ← useParams + useSearchParams (?pagina=N)
│   ├── Family.jsx           ← /familia/:slug, renders <Species /> as background
│   ├── Micologia.jsx
│   └── Profile.jsx
├── components/
│   ├── Layout.jsx           ← Header: four sections (Inicio, Observatorio, Catálogo, Micología; Zonas is deprecated and out of the row) + mobile hamburger (fixed panel with the sections and the account entries); no header in the installed app or in fullscreen (`FloatingMenu.jsx`)
│   ├── UserMenu.jsx         ← Avatar dropdown: Perfil, Generador de imágenes (admins), Cerrar sesión / Iniciar sesión
│   ├── admin/
│   │   ├── AdminGeneratorHub.jsx   ← Admin hub: gallery + AI generator
│   │   ├── SpeciesAdminModal.jsx
│   │   ├── ImageGenerator.jsx
│   │   └── CatalogImagesModal.jsx
│   ├── map/
│   │   └── LeafletMap.jsx   ← markers + heatmap (real scores), fullscreen modal
│   ├── modals/
│   │   ├── ModalRenderer.jsx    ← sole modal navigation authority
│   │   ├── ZoneModal.jsx
│   │   ├── SpeciesModal.jsx     ← GallerySection with per-image onError tracking
│   │   ├── FamilyModal.jsx
│   │   ├── ArticleModal.jsx
│   │   └── Lightbox.jsx
│   └── ui/
│       ├── ZoneCard.jsx
│       ├── ScorePill.jsx        ← how every score is drawn: the figure on its band's fill (`--ui-score-*-fill` / `-ink`, both themes)
│       ├── Tabs.jsx
│       ├── FilterPanel.jsx
│       ├── SearchFilterBar.jsx
│       └── ActiveFilterChip.jsx
└── articles/
    ├── Micorrizas.jsx
    ├── Esporas.jsx
    └── Venenos.jsx

backend/
├── app/
│   ├── main.py              ← FastAPI app + lifespan + scheduler + CORS + cache headers
│   ├── config.py            ← Settings (pydantic-settings, .env)
│   ├── database.py          ← async engine + get_db dependency
│   ├── models/              ← Zone, Species, MushroomVisualPrompt, WeatherCache, Users…
│   ├── schemas/             ← Pydantic schemas
│   ├── routers/             ← health, zones, species, auth, images
│   └── services/
│       ├── scoring.py       ← Outbreak Index (OI) algorithm
│       └── ingest.py        ← daily ingestion + backfill + scores cache refresh
├── connectors/
│   ├── base.py
│   └── open_meteo.py
├── migrations/
│   └── versions/            ← 001…024 Alembic migrations
├── scripts/
│   ├── generate_visual_dna.py   ← Gemini 2.5 Flash offline, resume-safe
│   ├── refine_visual_dna.py     ← Gemini Vision multimodal
│   └── seed_catalog.py
└── pyproject.toml
```

---

## Tech stack

### Frontend

| Technology | Version | Notes |
|---|---|---|
| React + ReactDOM | 18 | ES modules |
| React Router | 6 | SPA — routes defined in App.jsx |
| Vite | 6 | Build tool, HMR, manual code splitting |
| Tailwind CSS | CDN via index.html | No local compilation |
| Leaflet.js | 1.9.4 | npm; leaflet.heat loaded dynamically |
| Open-Meteo | Public API | No API key; real Spain data |
| Google AI (Imagen 4 + Gemini 2.5 Flash) | Client SDK | Admin only; key in `VITE_GEMINI_API_KEY` |

**Code splitting** (`vite.config.js` `manualChunks`):
- `react-vendor` — React + React Router
- `leaflet-vendor` — Leaflet (without leaflet.heat)
- `leaflet-heat` — dynamic import, only in heatmap mode
- `data-species` — mockSpecies
- `data-zones` — mockZones

### Backend

| Technology | Version | Notes |
|---|---|---|
| FastAPI | ≥0.115 | Async, lifespan, CORS middleware |
| SQLAlchemy | 2.x async | asyncpg driver |
| Alembic | ≥1.13 | Migrations; auto-apply on lifespan |
| APScheduler | 3.x | Daily cron at 00:05 UTC |
| httpx | ≥0.27 | Async client for external APIs |
| tenacity | ≥9 | Retries with backoff in connectors |
| numpy | ≥2.0 | Scoring engine of the map's layers (`SCORING_ENGINE=numpy`, `scoring_v2_np.py`) |

---

## Routes (React Router v6)

| Route | Component | Description |
|---|---|---|
| `/` | `Dashboard` | Main view |
| `/zonas` | `Zones` | Zone listing |
| `/zonas/:id` | `Zones` | Zone with modal open (name slug) |
| `/especies` | `Species` | Species catalogue |
| `/especies/:id` | `Species` | Species with modal open (scientific name slug) |
| `/familia/:slug` | `Family` | Family modal open |
| `/micologia` | `Micologia` | Article listing |
| `/micologia/:slug` | `Micologia` | Article open |
| `/perfil` | `Profile` | User profile |
| `/admin/generator` | `AdminGeneratorHub` | Admin hub: gallery + AI generator (opened from the user menu; the generator itself needs `?especie=…&generar=1`) |

`slugify()` in `helpers.jsx` converts names to URL-safe slugs (NFD + lowercase + hyphens).
`resolveUrl()` in `helpers.jsx` ensures a leading `/` in asset URLs (critical in nested routes).

---

## Design system

### Colours (palette and tokens, `src/styles/tokens.css`)

`src/styles/tokens.css` is the web's source of truth for colour (the generator `scripts/generate-css-vars.ts` is stale: see `memory/pending.md`). Three layers, from the bottom:

1. **Ramps** — `--stone-*` (page, modal, navigation surfaces; anchor `#42403a` at 700), `--olive-*` (active states, buttons, the filters' sheet; anchor `#6a7443` at 500) and `--ground-*` (the point's sheet and the saved-corner card; anchor `#796a4b` at 500), steps 50–900. Components never use a ramp step directly.
2. **Semantic tokens** pointing into the ramps, by role: surfaces (`--surface-stone`, `--surface-olive`, `--surface-ground`, `--map-surface`, `--surface-featured`, `--modal-surface`), buttons (`--btn-*`, `--color-bar`, `--nav-active`), scores (`--ui-score-<band>-fill`, `-fill-sm`, `-ink`, `-bar`, `-text`), edibility (`--ui-edib-*`), text (`--color-cream`, `--color-muted`, `--color-coffee-light`, `--ui-text-muted`), status (`--ui-accent-positive`, `--color-warning`, `--ui-star-*`, `--ui-rain-*`). Each has a dark value (`:root`) and, where it differs, a light one (`[data-theme="light"]`).
3. **Fixed tokens**, the same in both themes, declared only in `:root`: the map's ink (`--map-ink`), the old gold and earth (`--gold-rgb`, `--earth-rgb`), the chart colours (`--chart-*`), `--color-white`, `--color-green-f`, and the few one-off panels (`--infographic-bg`, `--select-option-bg`, `--heatmap-*`). A token that holds a channel list (`--*-rgb`) is for `rgba(var(--x), a)`.

**Rules for any new colour:**
- A UI colour is a token. Use the semantic one for its role; if none fits, add the role to `tokens.css` **and** to `/admin/design-system` (`src/pages/AdminDesignSystem.jsx`, `TOKEN_GROUPS`), never a hex or `rgb()` in a component.
- A colour that follows the theme goes in both blocks; one that must not follow it (the map is dark in both themes) is a fixed token. A token derived with `var()` or `color-mix()` in `:root` and not redeclared in the light block keeps its dark value in a light container (see `memory/design-system-plan.md`, T2).
- Contrast target: text ≥ 4.5:1 (3:1 from 24 px); the page lists the pairs and the known exceptions (gold on the ground, muted text on the ground).
- A colour change is decided on `/admin/design-system` with options side by side, and applied in one place.

**Literals that stay, each with a comment saying why:** black or white at an alpha (shadows, scrims, hairlines); everything Leaflet draws outside React's DOM or builds by string (`BAND_HEX`/`MAP_HEX` in `layerColors.js`, `FOREST_COLORS`, `cornerKinds.js`, the observed point, the reticle and the cluster discs in `ObservatoryMap.jsx`); the raster scales in `src/lib` (`rainLayer.js`, `temperatureLayer.js`, `windLayer.js`, `forestLayer.js`: painted on a canvas, paired with `--meteo-*`); channels interpolated in JS (`TEMP_COLORS`); the scenes of `BigCtaScenes.jsx` (the same in both themes); the Google logo; `theme-color` in `AppContext.jsx`; `ArticleCallout`'s `color` (concatenated with an alpha suffix). Out of the migration: `src/articles/` and `src/components/admin/` (content and admin tools). The mobile app keeps its own colours (`shared/colors.ts`).

### Special CSS classes (`styles.css`)

- `.glass` — `rgba(255,255,255,0.04)` + `backdrop-blur: 16px`
- `.glass-warm` — `rgba(139,111,71,0.08)` + blur
- `.grain` — SVG noise texture overlay
- `.hover-lift` — `translateY(-2px)` on hover
- `.anim-up`, `.anim-right`, `.anim-scale` — keyframe animations
- `.progress-bar` / `.progress-fill` — score progress bar

**Fonts**: Cormorant Garamond (`font-display`) + DM Sans (body)

---

## State management

**React Context** (`AppContext.jsx`), hook `useApp()`:

```javascript
const {
  selectedZone, setSelectedZone,       // active modal
  selectedSpecies, setSelectedSpecies,
  selectedFamily, setSelectedFamily,
  lightbox, setLightbox,
  followedZones, toggleFollow,          // persisted in DB (authenticated)
  favoriteSpecies, toggleFavorite,
  lang, setLang,                        // 'es' | 'ca' | 'en'
  profile, setProfile,
  t,                                    // object with translated UI strings
} = useApp()
```

**localStorage**:
- Key `'fungus_v3'` → `{ zonas, favoritos, profile, lang }`
- Key `'fungus_weather_cache'` → `{ ts, v, data }` (TTL 3h, `CACHE_VERSION = 3`)

---

## Scoring

### Phase 1 — Meteorological score (`weatherService.js`)

```
overallScore = seasonal(month) × 0.40
             + scoreRainfall(rainfall14d) × 0.21
             + scoreTemperature(temp)     × 0.18
             + scoreHumidity(humidity)    × 0.12
             + scoreDryDays(dryDays)      × 0.09
```

**Monthly seasonal factor**:
```
Jan:15  Feb:20  Mar:38  Apr:58  May:62
Jun:28  Jul:18  Aug:48  Sep:80  Oct:100  Nov:88  Dec:42
```
In February the theoretical maximum score is ~68. In October it can reach 100.

### Phase 2 — Species modifier (`helpers.jsx → applySpeciesModifier`)

Applied in the hook, **after** reading the cache. Does not touch `weatherService.js`.

```
adjustedScore = overallScore × 0.60 + SQS × 0.40
```

Edibility weights (EDIBILITY_SCORE): `excelente→100 · bueno→20 · comestible→5 · precaucion/toxico/mortal→0`

See `memory/scoring.md` for full scoring tables and examples.

### Score UI (`getScoreColor`)

| Score | Label |
|---|---|
| ≥ 85 | Excellent |
| ≥ 70 | Very good |
| ≥ 55 | Good |
| < 55 | Poor |

---

## Leaflet map (`LeafletMap.jsx`)

**Modes** (prop `mode` + `onModeChange`):
- `markers` — 🍄 markers coloured by `forestType`
- `heatmap` — real scores from `conditionsMap`; red→amber→green gradient. `leaflet.heat` loaded dynamically.

**Props**: `zonas`, `onZoneClick`, `height`, `singleZone`, `title`, `mode`, `onModeChange`, `conditionsMap`

⚠️ `window.L = L` must run at module level in `LeafletMap.jsx`, **before** the dynamic `import('leaflet.heat')`.

---

## Meteorology — Open-Meteo

Parallel fetches (6 concurrent) for the 28 zones.

```
current:    temperature_2m, relative_humidity_2m, wind_speed_10m
hourly:     soil_temperature_0cm   ← ONLY in hourly, never current (returns 400)
daily:      precipitation_sum
past_days:  14
forecast_days: 1
timezone:   Europe/Madrid
```

**Hooks**:
- `useAllZoneConditions(zones)` → `{ conditionsMap, loading, progress, error }` — Dashboard and Zones
- `useZoneConditions(zone)` → `{ conditions, loading, error }` — ZoneModal

**Double cache**: localStorage (TTL 3h) + in-flight promise cache (`_allZonesPromise`, `_singlePromises`) to prevent double-fetches in React StrictMode.

---

## Data schemas

### Conditions (hook result, post-modifier)

```javascript
{
  temperature: 8.4,      // °C
  soilTemp: 5.9,         // °C (estimated from hourly)
  rainfall14d: 47.2,     // mm accumulated over 14 days
  humidity: 82,          // %
  wind: 12,              // km/h
  dryDays: 3,            // days with <1mm in last 7
  overallScore: 38,      // 0-100 (species-adjusted)
  speciesScore: 9,       // SQS 0-100 (undefined if no species in season)
  scores: {
    temperatura: 72,
    precipitacion: 95,
    humedad: 100,
    diasSecos: 78,
    estacional: 20,
  }
}
```

### Zone

```javascript
{
  id: 'zone-001',
  name: 'Pinar de Urbión',
  province: 'Soria',
  region: 'Pinares',
  lat: 41.9847,
  lng: -2.8547,
  elevation: 1850,
  forestType: 'pinar',   // 'pinar' | 'hayedo' | 'robledal' | 'encinar'
}
```

### Species

```javascript
{
  id: 'esp-001',
  scientificName: 'Boletus edulis',
  commonNames: ['Boleto', 'Cep'],
  commonNames_ca: ['Cep'],
  commonNames_en: ['Porcini'],
  family: 'Boletaceae',
  edibility: 'excelente', // 'excelente'|'bueno'|'comestible'|'precaucion'|'toxico'|'mortal'
  photo: { url: '/assets/images/content/species/esp-001-main.jpg' },
  photos: [{ url, caption }],
  forestTypes: ['pinar', 'hayedo'],
  fruitingMonths: [8, 9, 10, 11],  // 1-based
  elevationMin: 600,
  elevationMax: 2000,
  extra_data: {
    confusions: [{ with_species_id, diff }],
    forest_affinity: { pinar: 1.0, hayedo: 0.6 }, // optional: weight 0-1 per forest class (11 classes; `pinar` and `otro` are groups that stand for their classes); replaces forestTypes in the Observatory's forest factor
    ph_suelo_min: 5.5, ph_suelo_max: 6.5,        // soil pH range, judged against the ICGC substrate class
    // cond_temp_es/ca/en, cond_precip_es/ca/en, cond_suelo_es/ca/en, cond_req_es/ca/en
  }
}
```

---

## Backend — API endpoints

```
GET  /api/v1/live          (liveness for Render's health check; no database)
GET  /api/v1/health
GET  /api/v1/zones
GET  /api/v1/zones/map-scores
GET  /api/v1/zones/{id}
GET  /api/v1/species?lang=es|ca|en
GET  /api/v1/species/{id}?lang=es|ca|en
GET  /api/v1/species/{id}/visual-prompt       ← admin only
PUT  /api/v1/species/{id}/visual-prompt       ← admin only
PATCH /api/v1/species/{id}/images             ← admin only
POST /api/v1/images/set-order                 ← admin only
GET  /api/v1/weather/zones
GET  /api/v1/weather/zones/{zone_id}
POST /api/v1/auth/register
POST /api/v1/auth/login
GET  /api/v1/auth/me
GET  /api/v1/auth/verify-email?token=   ← consumes single-use token, sets email_verified
POST /api/v1/auth/resend-verification   ← authenticated; re-sends verification email
POST /api/v1/auth/forgot-password       ← always 202; emails a 1-hour single-use link (Google-only accounts too)
POST /api/v1/auth/reset-password        ← {token, password}; 400 if invalid, expired or used
```

Observatory (login required; lat/lon limited to Catalonia):

```
GET    /api/v1/observatory/point/forest        ← toponym, elevation, land cover, forest
GET    /api/v1/observatory/point/series        ← daily climate, v1/v2 and factors, events
GET    /api/v1/observatory/point/snapshot      ← thermometer, conditions, rains on the way
GET    /api/v1/observatory/point/species       ← compatible species with score and window
GET    /api/v1/observatory/point/calendar      ← 7 real days and 35 ahead
GET    /api/v1/observatory/point/forecast      ← the usable stored forecast from today, up to 16 days
       (point/snapshot, point/species and saved-points/{id}/species: `date` up to today+7; the answer
        has `date`, `last_data_date` (last observed), `max_date`, `forecast_from`, `basis`, `clamped`.
        These, forecast and calendar use only a recent forecast with no gaps from today)
GET    /api/v1/observatory/layer/probability            ← conditions per cell/band for one species (login)
GET    /api/v1/observatory/layer/probability-excellent  ← mean of excellent species (login)
GET  /api/v1/observatory/layer/rain                    ← accumulated mm per cell, window=24h|7d|14d|21d ending on `date` (login);
                                                         cells measured|estimated|no_data
GET    /api/v1/observatory/layer/temperature            ← °C min, average and max per cell on `date`, at the cell's mean
                                                         elevation, with lapse_c_per_100m (login); same cell states
GET    /api/v1/observatory/layer/wind                  ← day's mean wind, maximum gust (km/h) and dominant direction per
                                                         cell on `date`, with data_from (login); same cell states
       (the five: `date` up to today+7, forecast from today on; answer has `date`, `last_data_date`,
        `max_date`, `forecast_from`, `basis` real|forecast, `clamped`)
GET    /api/v1/observatory/layer/weeks                  ← weekly figures of all Catalonia, layer=rain|conditions|temperature|wind[&species=] (login):
                                                         weeks [{from,to,real{days,value},forecast{days,value}}]; excellent
                                                         edibles stored in meteo_day_series, other species computed when asked;
                                                         temperature computed when asked, each part also with low and high; wind computed when asked, each part with value (mean) and high (gust)
GET    /api/v1/observatory/layer/forest-raster[/meta]   ← private forest class raster (in production from the `RASTERS_BUCKET` bucket)
GET    /api/v1/observatory/layer/substrate-raster[/meta] ← private substrate class raster
       (point/snapshot, series and calendar accept species=excellent → ensemble mean)
GET    /api/v1/observatory/saved-points        ← my saved points
POST   /api/v1/observatory/saved-points        ← also `source_point_id`: the public zone a private corner is copied from
GET    /api/v1/observatory/saved-points/{id}
PATCH  /api/v1/observatory/saved-points/{id}   ← name, notes (markdown, 10,000), kind, species_ids, labels, is_public (administrator only, with the kind `point_of_interest`; responses carry species_ids, all_species_ids, labels, has_header, is_public and source_point_id; public zones are an administrator's to read, edit and delete, a 404 for anyone else)
GET    /api/v1/observatory/saved-points/interest?bbox=west,south,east,north ← the public zones of interest inside the area, for any signed-in user (same shape, no owner)
GET    /api/v1/observatory/saved-points/labels ← the user's label vocabulary [{label, count}], most used first
DELETE /api/v1/observatory/saved-points/{id}
GET    /api/v1/observatory/saved-points/{id}/species
GET    /api/v1/observatory/saved-points/{id}/photos           ← a corner's photos with signed URLs (login, owner only)
POST   /api/v1/observatory/saved-points/{id}/photos           ← multipart file + species_ids; WebP thumb + large, no EXIF; max 15
PATCH  /api/v1/observatory/saved-points/{id}/photos/{photo_id} ← species_ids (replaces the photo's species), is_header (at most one per corner), description (300); the corner gains the new ones and loses those no photo has any more
DELETE /api/v1/observatory/saved-points/{id}/photos/{photo_id}
       (objects in a private Supabase bucket; limits: 15 photos/corner, 30 uploads and 50 new corners per user and UTC day;
        a species taken off the corner via PATCH saved-points/{id} also leaves its photos; all these routes: Cache-Control private, no-store)
```

**Outbreak Index (OI)** — backend algorithm (`app/services/scoring.py`):
```
OI = PA21_score    × 0.30   (accumulated precipitation 21 days)
   + Thermal_score × 0.25   (7-day avg temperature + frost penalty)
   + Seasonal      × 0.25   (same monthly factor as frontend)
   + Ripening_score × 0.12  (days since ≥10mm rain vs species cycle)
   + Humidity_score × 0.08  (mean relative humidity)
```

**Critical backend rules**:
- Column `geom` in `zones` and `weather_stations` is `GENERATED ALWAYS AS` (PostGIS). Never insert directly.
- Upsert in `climate_history` never overwrites a higher-quality source with a lower one (Open-Meteo is P3).
- Auto-migrate on startup: `await asyncio.to_thread(_run_db_migrations)` in lifespan.
- `Cache-Control: public, max-age=3600` on all GET 200 responses via middleware.
- CORS: `allow_origin_regex` automatically covers all Vercel preview URLs.
- Class rasters (forest, soil) in production come from the private bucket named in `RASTERS_BUCKET`, downloaded at start-up (`services/raster_loader.py`); if that fails the API starts without them and `/health` shows `rasters: degraded`. Empty bucket = the raster dirs are read as they are.

See `docs/backend_architecture.md` for the full specification.

---

## Myco-Engine DNA Visual

Table `mushroom_visual_prompts` — structured visual description per species:

| Field | Destination |
|---|---|
| `cap_description`, `stipe_description`, `hymenium_description`, `extra_morphology_visual` | Imagen 4 (via `layer1_prefix`) |
| `extra_morphology_gemini` | Internal Gemini context (toxicity, reactions) |
| `preferred_substrate`, `habitat_context`, `associated_fauna`, `composition_notes` | Gemini scene (Layer 4) |
| `is_validated` | `true` = manually curated — **never overwrite with scripts** |

**Scripts** (`backend/scripts/`):
- `generate_visual_dna.py` — Gemini 2.5 Flash offline, resume-safe
- `refine_visual_dna.py` — Gemini Vision multimodal, corrects with real photos

See `docs/content-guide.md` for the full image generation pipeline.

---

## Roadmap

| Version | Status | Scope |
|---|---|---|
| v3.1–v4.7.1 | ✅ Done | Vite frontend · backend meteo · catalogue DB · i18n |
| v5.0 | ✅ Done | JWT auth + user accounts |
| v5.1–v5.4 | ✅ Done | ImageGenerator + AdminGallery + DnD + gallery-first redesign |
| v5.5–v5.6 | ✅ Done | Myco-Engine DNA Visual · 202 species · visualGlossary |
| v6.0 | ✅ Done | OpenSpecs migration — structured SSOT, IDE-agnostic |
| v7.0 | ✅ Done | Social login: Google OAuth2 |
| v7.1 | ✅ Done | Email confirmation on registration (Resend) |
| v7.2 | ✅ Done | Observatory (web): scoring v2, free map by coordinates, conditions and forest layers, «Mis rincones» with photos (`epic/observatory`) |
| v7.3 | ✅ Done | Observatory map as the page: zone layer, layer pills, forest and conditions layers (`epic/observatory-map`, front end only) |
| v7.4 | ✅ Done | Observatory map navigation: tabs Meteo / Zonas / Bosque and Vista on desktop and phone, layers that accumulate, URL state, old shell retired (`epic/observatory-navigation`, front end only) |
| v7.5 | ✅ Done | Observatory species filter: the species as a lens for the whole map (search bar in two halves, `seta` in the URL), the Hábitat tab with «De la seta», the species' sheet and the stack of bottom sheets (`epic/observatory-species-filter`, front end only) |
| v7.6 | ✅ Done | Meteo layers, rain: accumulated rain on the map and in the point card, one day selector over six months, phone layout under 1024 px (`epic/observatory-meteo`, first delivery; full stack, migration 023) |
| v7.7 | ✅ Done | Meteo layers, temperature: the day's air maximum, mean or minimum corrected by altitude on the map, the three in the point card, a weekly band in the day selector (`epic/observatory-meteo`, second delivery; full stack, no migration) |
| v7.8 | ✅ Done | Meteo layers, wind: the day's mean wind, maximum gust and direction on the map and in the point card, a weekly band in the day selector (`epic/observatory-meteo`, third and last delivery; full stack, migration 024) |
| v7.9 | ✅ Done | One date for the whole observed zone: slider and species filters always in sight, weather card, calendar and chart around the date, a point's dates up to a week ahead (`epic/observatory-zone-time`; full stack, no migration) |
| v7.10 | ✅ Done | Colour palette and design system: three ramps, semantic and fixed tokens, every UI colour a token or a commented exception, `/admin/design-system` (admin only), a new look in dark and light for the Observatory's surfaces, buttons, scores and edibility badges. Front end only (`feat/design-system`) |
| v7.12 | ✅ Done | Zones of interest: public corners (`is_public`, kind «Punto de interés») written by the administrator, `GET .../saved-points/interest`, the row in the Zonas tab, pins, list and the copy as one's own corner (`source_point_id`); migration 030 (`epic/observatory-zones-of-interest`, first express epic; cut 2: species filter and clustering) |

**Next epics** — ordered by priority, no version number (assigned when the epic is merged into `main`; see `system/workflows.spec.md`):

| # | Epic | Status | Scope |
|---|---|---|---|
| — | `epic/v8-android` (legacy name, v8.x reserved) | ⏸ Paused | Android app (React Native + Expo SDK 54 · MapLibre · EAS Build). Paused 2026-10-10; merged into `main` without tag |
| 2 | Shared package | 🗂 Backlog | Scoring, constants, types, i18n as monorepo internal packages |
| 3 | SEO | 🗂 Backlog | Static prerendering + Core Web Vitals |
| — | Hardening | 🗂 No date | Move generator API keys to backend FastAPI |
