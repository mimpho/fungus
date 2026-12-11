# 🍄 Backend Specifications: Precision Mycological Ecosystem

## 1. Project Vision

Transform a static query website into a **real-time decision platform**. The backend will centralize data from multiple weather networks to calculate fruiting probability by species, based on the history of precipitation and thermal shocks from the last 21 days.

The current frontend (Vite + React) calls Open-Meteo directly from the browser. With the backend, this logic moves to the server: scores are calculated once, cached with standard HTTP headers, and the client receives already-processed data. The 3h localStorage disappears.

---

## 2. System Architecture (Free Stack)

| Layer | Technology | Provider |
| :--- | :--- | :--- |
| **API** | FastAPI (Python 3.12+) | Render / Railway (free tier) |
| **Database** | PostgreSQL 16 + PostGIS 3.4 | Supabase or Neon.tech (free tier) |
| **Task Queue** | FastAPI BackgroundTasks (start) → Celery + Redis (scale) | Upstash Redis (free tier) |
| **CI/CD** | GitHub Actions | GitHub (free) |
| **Frontend** | Vite + React (no changes) | Vercel |

**Data strategy:** scheduled ingestion (cron) that builds its own history. The history is the differential asset: the longer the system runs, the more accurate the IB becomes by having real data from Spanish zones instead of global models.

---

## 3. Weather Source Hierarchy

| Priority | Region / Region | Agency / Network | Differential Mycological Value |
| :--- | :--- | :--- | :--- |
| **P1** | Catalonia | Meteocat (XEMA) | High station density; real soil humidity. |
| **P1** | Basque Country | Euskalmet | Stations in critical oak forest areas. |
| **P1** | Galicia | MeteoGalicia | Extreme resolution in Atlantic rainfall. |
| **P1** | Navarre | Meteo Navarra | Key for western Pyrenees tracking. |
| **P1** | Andalusia | RIA Network (Regional) | Ideal for cork forests and grasslands. |
| **P2** | National | AEMET OpenData | Coverage in Castiles, Aragon, Madrid, Extremadura. |
| **P3** | Global | Open-Meteo | Final fallback if local station fails or is out of range. |

Open-Meteo moves from being called by the browser to being called by the server, eliminating CORS issues and allowing responses to be centrally cached.

---

## 4. Database Design (PostgreSQL + PostGIS)

### 4.1 `zonas` Table

```sql
CREATE TABLE zonas (
    id            TEXT PRIMARY KEY,              -- 'zone-001', same as current mock
    nombre        TEXT NOT NULL,
    provincia     TEXT NOT NULL,
    ccaa          TEXT NOT NULL,                 -- 'Catalunya', 'Euskadi', etc.
    geom          GEOMETRY(Point, 4326) NOT NULL, -- PostGIS: lon/lat WGS84
    altitud_m     INTEGER,
    tipo_bosque   TEXT,                          -- 'pinar', 'hayedo', 'robledal', 'encinar'
    tipo_suelo    TEXT,
    activa        BOOLEAN DEFAULT true,
    creada_en     TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX zonas_geom_idx ON zonas USING GIST(geom);
CREATE INDEX zonas_ccaa_idx ON zonas(ccaa);
```

### 4.2 `especies` Table

```sql
CREATE TABLE especies (
    id                TEXT PRIMARY KEY,          -- 'esp-001'
    nombre_cientifico TEXT NOT NULL,
    familia           TEXT NOT NULL,
    comestibilidad    TEXT NOT NULL,             -- 'excelente', 'bueno', ..., 'mortal'
    -- Biological parameters for IB (per species)
    temp_min_c        NUMERIC(4,1),              -- minimum viable temperature
    temp_opt_c        NUMERIC(4,1),              -- optimal fruiting temperature
    temp_max_c        NUMERIC(4,1),
    lluvia_min_mm     INTEGER,                   -- minimum rainfall in PA21
    lluvia_opt_mm     INTEGER,
    ciclo_dias        INTEGER,                   -- days from rainfall event to appearance
    tipos_bosque      TEXT[],                    -- array: {'pinar','hayedo'}
    meses_fruct       INTEGER[],                 -- array: {9,10,11}
    altitud_min_m     INTEGER,
    altitud_max_m     INTEGER,
    datos_extra       JSONB                      -- morphology, confusions, photos, etc.
);
```

### 4.3 `historial_clima` Table ← system core

```sql
CREATE TABLE historial_clima (
    id              BIGSERIAL PRIMARY KEY,
    zona_id         TEXT NOT NULL REFERENCES zonas(id) ON DELETE CASCADE,
    fecha           DATE NOT NULL,
    -- Daily metrics
    temp_max_c      NUMERIC(4,1),
    temp_min_c      NUMERIC(4,1),
    temp_media_c    NUMERIC(4,1),
    temp_suelo_c    NUMERIC(4,1),               -- from Meteocat/Open-Meteo hourly
    precipitacion_mm NUMERIC(6,2) NOT NULL DEFAULT 0,
    humedad_pct     INTEGER,
    viento_kmh      INTEGER,
    -- Source metadata
    fuente          TEXT NOT NULL,              -- 'meteocat', 'aemet', 'open-meteo', etc.
    estacion_id     TEXT,                       -- ID of source station (for audit)
    dist_estacion_km NUMERIC(5,1),             -- distance zone↔station (PostGIS)
    -- Quality control
    interpolado     BOOLEAN DEFAULT false,      -- true if data is estimated/interpolated
    creado_en       TIMESTAMPTZ DEFAULT now(),
    UNIQUE(zona_id, fecha)                      -- one row per zone/day
);

-- Critical indices for IB queries
CREATE INDEX historial_zona_fecha_idx ON historial_clima(zona_id, fecha DESC);
CREATE INDEX historial_fecha_idx ON historial_clima(fecha DESC);
```

**Daily granularity** (not hourly): the IB works with 21-day accumulations, not intraday resolution. Hourly data from Open-Meteo is aggregated in the cron before inserting.

**Retention:** minimum 2 years to detect interannual patterns. In Supabase free tier (~500MB) ~28 zones × 730 days × ~200 bytes/row ≈ 4MB fits perfectly.

### 4.4 `scores_cache` Table

```sql
CREATE TABLE scores_cache (
    zona_id         TEXT PRIMARY KEY REFERENCES zonas(id),
    score_ib        INTEGER NOT NULL,           -- 0-100
    score_detalle   JSONB NOT NULL,             -- {pa21, termal, maduracion, estacional}
    calculado_en    TIMESTAMPTZ NOT NULL,
    valido_hasta    TIMESTAMPTZ NOT NULL        -- calculado_en + 24h
);
```

Avoids recalculating IB on each frontend request. The cron fills it after ingestion.

### 4.5 `estaciones_meteo` Table (PostGIS)

```sql
CREATE TABLE estaciones_meteo (
    id           TEXT PRIMARY KEY,
    fuente       TEXT NOT NULL,                 -- 'meteocat', 'aemet', etc.
    geom         GEOMETRY(Point, 4326) NOT NULL,
    activa       BOOLEAN DEFAULT true,
    nombre       TEXT,
    altitud_m    INTEGER,
    metadatos    JSONB
);

CREATE INDEX estaciones_geom_idx ON estaciones_meteo USING GIST(geom);
```

Enables PostGIS query that automatically assigns closest station to each zone:

```sql
-- Closest P1 station to a zone (with reasonable distance limit)
SELECT e.id, e.fuente, ST_Distance(e.geom::geography, z.geom::geography) / 1000 AS dist_km
FROM estaciones_meteo e, zonas z
WHERE z.id = 'zone-001'
  AND e.activa = true
ORDER BY e.geom <-> z.geom   -- PostGIS KNN operator (uses GIST index)
LIMIT 5;
```

---

## 5. Algorithmics: The Outbreak Index (IB)

The IB replaces and extends the current `overallScore`. The weight structure is similar but operates on real historical data per zone, not a single point reading.

### 5.1 Formula

```
IB = PA21_score  × 0.30
   + Termal_score × 0.25
   + Estacional   × 0.25
   + Maduracion   × 0.12
   + Humedad_score× 0.08
```

### 5.2 Components

**PA21_score** — Accumulated precipitation 21 days

```python
def score_pa21(mm: float) -> int:
    """Accumulated rainfall last 21 days. Optimum: 60-120mm."""
    if mm < 15:   return 0    # too dry
    if mm < 30:   return int(mm / 30 * 40)
    if mm < 60:   return 40 + int((mm - 30) / 30 * 35)
    if mm <= 120: return 75 + int((mm - 60) / 60 * 25)   # 100 at 120mm
    return max(0, 100 - int((mm - 120) / 20 * 15))       # penalizes excess
```

**Termal_score** — Thermal window + frost penalty

```python
def score_termal(temp_media: float, heladas_72h: int, especie: Especie) -> int:
    """
    temp_media: average temperature last 7 days.
    heladas_72h: hours with T < 0°C in last 72h.
    """
    base = score_temperatura(temp_media, especie.temp_min_c, especie.temp_opt_c, especie.temp_max_c)
    penalizacion_helada = min(40, heladas_72h * 3)   # -3 pts per frost hour, max -40
    return max(0, base - penalizacion_helada)
```

**Estacional** — Monthly factor (inherited from current scoring, calibrated by observations)

```python
FACTOR_ESTACIONAL = {1:15, 2:20, 3:38, 4:58, 5:62, 6:28, 7:18, 8:48, 9:80, 10:100, 11:88, 12:42}
```

**Maduracion_score** — Days since last significant rainfall event (≥10mm/day)

```python
def score_maduracion(dias_desde_lluvia: int, ciclo_dias_especie: int) -> int:
    """
    Each species has optimal cycle (e.g., Boletus edulis: 7-10 days).
    Maximum score when dias_desde_lluvia ≈ ciclo_dias_especie.
    """
    delta = abs(dias_desde_lluvia - ciclo_dias_especie)
    if delta == 0: return 100
    if delta <= 2: return 85
    if delta <= 5: return 60
    if delta <= 8: return 30
    return 0
```

### 5.3 Zone IB vs Species IB

- **Zone IB** (`scores_cache`): calculated with average parameters of all species in season. Shown in cards and map.
- **Species IB** (calculated on-demand): uses specific `temp_opt_c`, `lluvia_min_mm`, and `ciclo_dias` of that species. Shown in species card and zone ranking.

---

## 6. Source Selection Logic (Fallback Chain)

```python
MAX_DIST_P1_KM = 35   # more than 35km from station, don't trust P1
MAX_DIST_P2_KM = 80

async def get_weather_provider(zona: Zona, db: AsyncSession) -> WeatherConnector:
    """
    Returns the most precise available connector for a zone.
    Uses PostGIS to calculate closest station of each provider.
    """
    ccaa_to_p1 = {
        "Catalunya":   MeteocatConnector,
        "Euskadi":     EuskalmetConnector,
        "Galicia":     MeteoGaliciaConnector,
        "Navarra":     MeteoNavarraConnector,
        "Andalucía":   RedRIAConnector,
    }

    # P1: regional provider, if exists and station is close enough
    if zona.ccaa in ccaa_to_p1:
        connector_cls = ccaa_to_p1[zona.ccaa]
        nearest = await get_nearest_station(zona, connector_cls.SOURCE, db)
        if nearest and nearest.dist_km <= MAX_DIST_P1_KM:
            try:
                connector = connector_cls(station_id=nearest.id)
                await connector.health_check()   # verifies API responds
                return connector
            except ProviderUnavailable:
                log.warning(f"P1 {connector_cls.SOURCE} down for {zona.id}, degrading to P2")

    # P2: AEMET national
    nearest_aemet = await get_nearest_station(zona, "aemet", db)
    if nearest_aemet and nearest_aemet.dist_km <= MAX_DIST_P2_KM:
        try:
            return AemetConnector(station_id=nearest_aemet.id)
        except ProviderUnavailable:
            log.warning(f"P2 AEMET down for {zona.id}, degrading to P3")

    # P3: Open-Meteo (always available, unlimited, no API key)
    return OpenMeteoConnector(lat=zona.lat, lon=zona.lon)
```

Each degradation is logged in `historial_clima.fuente` and `dist_estacion_km`, allowing analysis of data quality by zone over time.

---

## 7. Ingestion Cron Design

### 7.1 Frequency and Schedule

```
5 0 * * *   →  00:05 UTC (01:05 Spanish time), weather refresh 00:30, cell refresh at 01:10 UTC
```

The cell refresh has an hour of its own because Open-Meteo's limit is per hour and the egress IP is shared (on 2026-12-07 an hourly 429 stopped the 00:40 run before its first cell). If a run is stopped by the limit it is tried again five minutes into the next hour, only on the cells not refreshed today, up to `CELL_REFRESH_MAX_ATTEMPTS` (3); the day series and the warm-up are skipped when a limited run refreshed nothing. Slot: `CELL_REFRESH_CRON_HOUR`/`CELL_REFRESH_CRON_MINUTE` (1, 10). In production, above `CELL_REFRESH_RESTART_ABOVE_MB` (400; 0 = never) the process restarts right before the night's run and the start-up recovery does the refresh. Each nightly job writes a `Job memory` log line (`services/memory.py`).

Since 2026-11-11: right after Open-Meteo's free daily quota resets; Render's shared egress IP spends it by ~05:45 UTC (see `memory/decisions.md`). Until then it ran at 05:00 UTC, after the nightly publication of most regional networks; at 00:05 the last hours of yesterday may still be a forecast, and the next run's 7-day lookback replaces them.

If a day fails, history isn't lost: next day can backfill missing days.

### 7.2 Execution Flow

```python
async def daily_ingest():
    zonas = await db.fetch_all("SELECT * FROM zonas WHERE activa = true")

    # Limited concurrency: max 6 simultaneous requests (same as current frontend)
    sem = asyncio.Semaphore(6)

    async def ingest_zona(zona):
        async with sem:
            provider = await get_weather_provider(zona, db)
            data = await provider.fetch_yesterday()     # previous day's data

            # Upsert: idempotent, safe if cron runs twice
            await db.execute("""
                INSERT INTO historial_clima (zona_id, fecha, temp_max_c, temp_min_c,
                    temp_media_c, temp_suelo_c, precipitacion_mm, humedad_pct,
                    viento_kmh, fuente, estacion_id, dist_estacion_km, interpolado)
                VALUES (:zona_id, :fecha, ...)
                ON CONFLICT (zona_id, fecha) DO UPDATE SET
                    fuente = EXCLUDED.fuente,
                    precipitacion_mm = EXCLUDED.precipitacion_mm
                    -- only update if new source is higher quality
                    WHERE historial_clima.fuente = 'open-meteo'
                      AND EXCLUDED.fuente != 'open-meteo'
            """, data)

    await asyncio.gather(*[ingest_zona(z) for z in zonas])

    # Recalculate scores after ingestion
    await recalculate_all_scores()
    await update_scores_cache()
```

### 7.3 Initial Backfill

When starting the system for the first time, a backfill job runs that loads the last 2 years of historical data from Open-Meteo (it has a free historical API). P1 data is only available in real-time, so initial history will always be P3 — that's correct and expected.

```bash
python -m scripts.backfill --zona all --desde 2024-01-01 --hasta 2026-02-28
```

---

## 8. API Endpoints (FastAPI)

All endpoints return `Cache-Control: private, max-age=3600` (1h). The frontend removes the current 3h localStorage and trusts HTTP headers.

```
GET  /api/v1/zonas
     → Lists all zones with current IB (from scores_cache)
     → Query params: ?ccaa=Catalunya&bosque=hayedo&min_score=60

GET  /api/v1/zonas/{zona_id}
     → Complete card: metadata + current IB + score breakdown

GET  /api/v1/zonas/{zona_id}/historial
     → Precipitation and temperature history (last N days)
     → Useful for evolution graph in zone card

GET  /api/v1/mapa/scores
     → Scores for all zones optimized for Leaflet heatmap
     → [{lat, lon, score}] — lightweight endpoint, aggressive cache

GET  /api/v1/especies
     → Complete species catalog (replaces mock species.js)

GET  /api/v1/especies/{especie_id}
     → Species card + IB calculated for that species in compatible zones

GET  /api/v1/prediccion/mejores-zonas
     → Top 10 zones by IB right now + main species for each

GET  /api/v1/live   (also HEAD)
     → Liveness only: {"status": "ok"}, no database, no dependencies. Render's health check
       path (since 2026-12-08): `/health`'s queries missed its 5 s during a map-layer scoring

GET  /api/v1/health
     → System status: last ingestion, active sources, national average score,
       `started_at` / `uptime_s` (when the process started: a change between two probes is
       a restart, after which the in-memory layer-answer cache is empty)
```

### Observatory: rain layer (login required)

```
GET  /api/v1/observatory/layer/rain?window=24h|7d|14d|21d&date=YYYY-MM-DD
     → Accumulated rain of every stored cell over the window ending on `date`
       (default: last 7 days with data; `date` up to today+7, from the stored forecast)
     → cells[].status: measured | estimated (a day missing, taken from at least 3
       neighbours) | no_data (mm null). No Open-Meteo calls
     → includes_forecast: the date is today or later, or a past day of the sum was downloaded
       before it ended (up to 2 days before; older ones are missing)
```

### Observatory: temperature layer (login required)

```
GET  /api/v1/observatory/layer/temperature?date=YYYY-MM-DD
     → Air temperature of every stored cell on `date` (default: last day with data; up to
       today+7, from the stored forecast)
     → cells[]: tmin, tavg, tmax in °C at the cell's mean elevation (elevation_m), uncorrected;
       status measured | estimated | no_data (the three null). No Open-Meteo calls
     → lapse_c_per_100m: the rate of `elevation_correction.py`, for the client to shift the
       figures to another elevation
     → includes_forecast and basis as in the rain layer
```

A day lacking one of the three temperatures is missing for the cell. A gap is estimated from at least 3 neighbours that have the day (weight 1 / distance²), each taken at sea level and the result brought back to the cell's elevation. What counts as a past day and the neighbour rule are shared with rain in `services/layer_days.py`.

```
GET  /api/v1/observatory/layer/wind?date=YYYY-MM-DD
     → Wind of every stored cell on `date` (default: last day with data; up to today+7, from the
       stored forecast)
     → cells[]: mean and gust (km/h, 10 m) and dir (degrees it comes from), not corrected by
       altitude; status measured | estimated (dir null where the neighbours' directions nearly
       cancel out) | no_data (the three null). No Open-Meteo calls
     → data_from: first day on which at least half of the cells have the figures, or null
```

Wind follows the same states and neighbours, with no altitude; neighbouring directions are averaged as unit vectors (`services/layer_wind.py`).

### Observatory: zones of interest (login required)

```
GET  /api/v1/observatory/saved-points/interest?bbox=west,south,east,north
     → The public zones inside the box (`Cache-Control: private, no-store`); 422 on a malformed, non-finite or inverted box
POST /api/v1/observatory/saved-points          ← also `is_public` (administrator, kind point_of_interest) and `source_point_id`
PATCH /api/v1/observatory/saved-points/{id}    ← also `is_public`; an administrator reaches public rows of anyone
GET  /api/v1/observatory/saved-points/{id}/photos   ← a public zone's photos are read by every signed-in user
```

A zone is a `saved_points` row with `is_public` (migration 030): the personal store methods (list, count, find, labels) never return it, even to its author; an `is_public` row needs the kind `point_of_interest`; a private row always has an owner, a public one may lose it when its owner deletes the account. `source_point_id` must name a public row (422 otherwise) and a copy is private. Public rows count in no limit. Writes to a zone and to its photos are the administrator's (403 or 404 for anyone else).

### Observatory: dates of a point (login required)

```
GET  /api/v1/observatory/point/snapshot?lat=&lon=&date=YYYY-MM-DD&species=
GET  /api/v1/observatory/point/species?lat=&lon=&date=YYYY-MM-DD
GET  /api/v1/observatory/saved-points/{id}/species?date=YYYY-MM-DD
GET  /api/v1/observatory/saved-points/labels
     → The user's label vocabulary `[{label, count}]` (labels are stored as written, compared by `label_key`:
       no accents, no case, single spaces, no leading `#`); a corner holds up to 10, a user up to 200 distinct
     → Default `date`: last observed day. Up to today+7, scored with the observed days and then
       the cell's stored forecast; a later one is cut to `max_date`
     → date: the day scored · last_data_date: last observed day · max_date: last day that can
       be asked (end of the usable forecast, at most today+7; last_data_date without one), also
       for past dates · forecast_from: today (UTC) · basis: real | forecast · clamped: the
       asked date was after max_date
     → The season of each species and the excellent ensemble's `count` follow the month of `date`
     → Exception: with no forest at the point and no forest raster, the species routes answer
       `reason: no_forest` with empty lists and none of these fields

GET  /api/v1/observatory/point/forecast?lat=&lon=
     → days: the usable forecast from today, up to 16 days; empty if there is none
     → each day has `precip_prob_pct` (the forecast's chance of rain, 0–100, null when stored
       without it); it is not altitude-corrected

GET  /api/v1/observatory/point/calendar?lat=&lon=&date=YYYY-MM-DD&species=
     → 7 real days and 35 ahead. Counting from the last observed day, the days ahead use the
       usable forecast and then the estimate without forecast; from an earlier date, only the
       estimate. A later `date` is cut to the last observed day
```

**Usable forecast** (`point_series.forecast_chain`, the rule of the map's layers): rows downloaded since UTC midnight two days before today, complete and continuous from today, and only with yesterday observed. It ends at the first day that fails; nothing is filled in. The shared limits and the answer's date fields are in `services/forecast_window.py`. `/point/series` stays observed only. No Open-Meteo call depends on the date asked.

### Observatory: weekly bars of the day selector (login required)

```
GET  /api/v1/observatory/layer/weeks?layer=rain|conditions|temperature|wind&species=
     → { layer, series, first_date, forecast_from, max_date,
         weeks: [{from, to, real: {days, value}, forecast: {days, value}}] }
       Monday–Sunday weeks from the Monday 26 weeks before the current one; today is forecast
     → wind: value = mean of the daily mean winds, high = highest daily gust (km/h; each day the
       mean over the cells, only on days at least half of them have), computed when asked
     → rain: mm of all Catalonia (daily mean over the cells, added up), computed when asked
     → conditions: mean of the days of the mean over the cells, at each cell's mean elevation,
       no forest or soil. series = "excellent" (no species) or the species id. Excellent edibles
       are read from meteo_day_series; any other species is computed when asked (one at a time,
       cached). No Open-Meteo calls
     → temperature: °C, computed when asked from the daily means over the cells (at their mean
       elevations, no estimate). Each part adds `low` and `high`: the lowest daily minimum and
       the highest daily maximum; `value` is the mean of the daily averages. series null
```

**Cell wind (migration 024):** besides `wind_kmh` (the day's maximum sustained wind, which the scoring reads), `climate_cell_history` has `wind_mean_kmh`, `wind_gust_kmh` and `wind_dir_deg` (nullable integers; the direction is where the wind comes from). Only the cells' connector asks Open-Meteo for them. They are null on days stored before the migration, and only the wind layer and its weeks read them (`wind_statement`, `wind_ahead_statement` in `services/cell_store.py`).

**Cell chance of rain (migration 025):** `climate_cell_history.precip_prob_pct` (nullable integer) keeps Open-Meteo's `precipitation_probability_max` for forecast days. Archive days and days stored before the migration are null, and the nightly refresh fills it for the forecast days. Only `/point/forecast` returns it (`point_forecast.build_forecast`); the layers' queries and the scoring do not read it, and it adds no Open-Meteo request or variable.

**Day series job** (`services/day_series.py`, table `meteo_day_series`, migration 023): runs after the cell refresh (01:10) and after the start-up recovery, whether or not the refresh ran. It computes only the pending days (missing, other species or model, still as forecast, or rewritten by a refresh), each as the map computes it, newest first, saving day by day; the first run computes them all. The log line is `Day series finished: N days computed in S s`. The table is a cache and can be emptied. `/layer/weeks` answers `Cache-Control: private, no-cache` (the other GETs keep the default), so a chart received while the job runs is not reused for an hour.

For a date older than 30 days the five layer endpoints read the history only up to it, plus the last 30 days.

**Stored layer answers** (migration 029, table `layer_answers`, `services/layer_answer_store.py`, `layer_answer_key.py`, `layer_answer_path.py`): `/probability` and `/probability-excellent` look in memory, then in the table, then compute. The row is the answer's JSON gzip-compressed (`bytea`), one per layer (`excellent` with a null species, or `species`), species, date and key hash; RLS on, no policies. A date is *final* when it is past, the data reaches it and no row of the window the layer reads (107 days) is a `forecast`; its key hashes the answer and model versions, the layer constants, the species records, the loaded cells and a digest of the values the model reads (not `fetched_at`, so the nightly re-download does not invalidate it). The fields that depend on today (`date`, `last_data_date`, `max_date`, `forecast_from`, `basis`, `clamped`) are not stored and are added at read. A date that is not final (the default date, the days still `forecast`, today onwards) is stored as a *slot* keyed by the data signature and the day: one per layer, species and date, replaced when the data changes and purged after two days unused. The excellent set is precomputed (the warm start stores the default date at every start-up and after the nightly refresh); other species fill lazily, capped at `LAYER_ANSWERS_CAP_MB` (default 60) by evicting the least recently used. The write runs after the response in its own session; a failure is logged and the layer is computed as before. An answer with no scored cell is not stored. `LAYER_ANSWERS_ENABLED=false` turns it all off. Backfill: `scripts/perf/backfill-answers.mjs`.

**Scoring engine of the layers** (`SCORING_ENGINE`, `services/scoring_v2_np.py`): `python` (default) scores each cell and band with `scoring_v2`; `numpy` scores every (cell, elevation) of the layer at once over arrays, the same integers (the model's floats are worked out in the same order, the exponentials through `math.exp`). `excellent_layer` and `species_layer` take `engine=`; the router passes the setting and writes it in the `layer … computed` line. With `numpy` the router also reads the cells as arrays: `SqlCellStore.loaded_cells_climate_arrays` (one row per cell, every column an `array_agg` ordered by date, numbers as float8) and `services/layer_arrays.py` (`prepare_arrays`, the rules of `prepare_climate` over the arrays), so no row object or `ClimateDay` is built. The curve of the day bar of a species computed when asked (`day_series.species_daily`) and the nightly day series job (`update_day_series`) follow the setting too (`scoring_v2_np.score_series`, `layer_probability.mean_scores_np`). The point endpoints still use `scoring_v2`. Check both engines on a database with `scripts/perf/compare_engines.py`.

---

## 9. Transition Strategy (Three Phases)

Switching from "all mock" to "complete backend" in one go is the safest way to get blocked. A phased transition is proposed that allows delivering value at each stage.

### Phase 1 — Weather Backend (without touching catalog)

Frontend stops calling Open-Meteo directly. Backend makes calls and returns same format that `weatherService.js` currently does. Catalog (zones, species, families) remains mock in `src/data/`.

- **Deliverable:** `GET /api/v1/zonas/{id}/condiciones` with same schema as `weatherService.js` returns today.
- **Frontend change:** `weatherService.js` points to `VITE_API_URL` instead of Open-Meteo.
- **Advantage:** can be done in parallel, breaking nothing. If backend fails, can revert to direct mode with environment variable.

### Phase 2 — Catalog Migration to PostgreSQL

Seed script takes `src/data/species.js`, `zones.js`, and `families.js` and inserts into DB. Endpoints `/api/v1/especies` and `/api/v1/zonas` replace mock data imports.

- **Deliverable:** seed script (`scripts/seed_catalog.py`) + catalog endpoints.
- **Frontend change:** remove `import { mockSpecies } from '../data/species'` and use API fetch.

### Phase 3 — Authentication and Social Features

JWT (OAuth2 with FastAPI Security) for zone following, favorites, and future community sightings.

- **Deliverable:** `POST /api/v1/auth/register`, `POST /api/v1/auth/token`, endpoints `/api/v1/me/*`.
- **Note:** until this phase, following and favorites remain in localStorage (as now).

---

## 10. Infrastructure Considerations

**Cold starts on Render free tier:** free servers "sleep" after 15min of inactivity. Daily cron wakes them only once a day — acceptable for ingestion. For frontend endpoints, can add cheap keep-alive ping (UptimeRobot, free).

**Supabase/Neon free tier limits:** ~500MB DB and ~5GB transfer/month. With 28 zones and 2-year retention, data footprint is <10MB. Well under limit.

**Required environment variables:**
```
DATABASE_URL=postgresql+asyncpg://...
METEOCAT_API_KEY=...
AEMET_API_KEY=...
SECRET_KEY=...               # for JWT in Phase 3
VITE_API_URL=https://fungus-api.onrender.com   # in frontend
```
