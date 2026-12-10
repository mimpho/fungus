"""
Fungus API — FastAPI application entry point.

Startup sequence:
  1. Run Alembic migrations (upgrade head) — only when RUN_MIGRATIONS_ON_STARTUP
     is on (default: ENVIRONMENT=production, i.e. Render). Local runs skip it.
  2. Schedule the daily ingestion cron and the weather_cache refresh (every 3 h)
  3. If scores_cache is empty, run an ingest immediately (background task)
  4. If any zone lacks fresh weather, refresh weather_cache now (background task)
  5. Mount API routers

Shutdown sequence:
  1. Shut down the scheduler
  2. Dispose the DB connection pool
"""
import asyncio
import logging
import os
import signal
from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager
from datetime import UTC, date, datetime, timedelta
from importlib.metadata import version as pkg_version
from pathlib import Path

from alembic import command as alembic_command
from alembic.config import Config as AlembicConfig
from alembic.util import CommandError as AlembicCommandError
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from fastapi import BackgroundTasks, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.openapi.docs import get_swagger_ui_html, get_swagger_ui_oauth2_redirect_html
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import func, select

from app.config import settings
from app.connectors.open_meteo import close_clients, rate_limit_pause
from app.database import AsyncSessionLocal, dispose_engine
from app.models.scores_cache import ScoresCache
from app.routers import (
    auth,
    corner_photos,
    health,
    me,
    observatory,
    observatory_layer,
    saved_points,
    species,
    weather,
    zones,
)
from app.services import memory
from app.services.cell_ingest import next_retry_at, refresh_all, startup_refresh
from app.services.cell_store import SqlCellStore
from app.services.day_series import update_day_series
from app.services.day_series_store import SqlDaySeriesStore, excellent_species
from app.services.ingest import run_backfill, run_daily_ingest
from app.services.layer_timing import memory_mb
from app.services.layer_warmup import warm_default_layers
from app.services.raster_loader import retry_missing, startup_load
from app.services.weather_refresh import get_outdated_weather_zones, refresh_weather_cache

# Single source of truth for version — reads from pyproject.toml at runtime
APP_VERSION = pkg_version("fungus-api")

# Ruta a alembic.ini: backend/alembic.ini (un nivel arriba de app/)
_ALEMBIC_INI = Path(__file__).parent.parent / "alembic.ini"

logging.basicConfig(
    level=getattr(logging, settings.log_level.upper(), logging.INFO),
    format="%(asctime)s %(levelname)-8s %(name)s — %(message)s",
)
log = logging.getLogger(__name__)

# ── Migrations ────────────────────────────────────────────────────────────────

def _run_db_migrations() -> None:
    """
    Ejecuta `alembic upgrade head` de forma síncrona.

    Se llama al inicio del lifespan antes de cualquier query, lo que garantiza
    que el schema esté actualizado sin necesidad de acceso a la shell de Render.
    Alembic es idempotente: si no hay migraciones pendientes, no hace nada.
    """
    cfg = AlembicConfig(str(_ALEMBIC_INI))
    alembic_command.upgrade(cfg, "head")
    log.info("DB migrations: schema up to date")


async def _startup_migrations() -> None:
    """
    Apply pending migrations at startup, if enabled for this environment.

    - Disabled (local by default): log and return. Local `.env` points at the
      shared production DB, so a branch started locally must not migrate it.
    - DB at a revision this code does not know (DB ahead of the branch, e.g. a
      rollback or an older branch): warn and keep serving instead of aborting.
    - Any other failure: abort startup (schema state is unknown).

    Runs in a worker thread so env.py's asyncio.run() does not clash with the
    already-running FastAPI event loop (would raise RuntimeError).
    """
    if not settings.should_run_migrations_on_startup:
        log.info(
            "DB migrations skipped on startup (RUN_MIGRATIONS_ON_STARTUP is off). "
            "Run `alembic upgrade head` manually if this DB needs them."
        )
        return

    log.info("Running DB migrations...")
    try:
        await asyncio.to_thread(_run_db_migrations)
    except AlembicCommandError as exc:
        if "Can't locate revision" not in str(exc):
            log.exception("DB migrations FAILED — aborting startup: %s", exc)
            raise
        log.warning(
            "DB migrations skipped: the database is at a revision this code does not "
            "know (%s). The DB is probably ahead of this branch; continuing startup.",
            exc,
        )
        return
    except Exception as exc:
        log.exception("DB migrations FAILED — aborting startup: %s", exc)
        raise
    log.info("DB migrations complete")


# ── Scheduler ─────────────────────────────────────────────────────────────────

scheduler = AsyncIOScheduler(timezone="UTC")


async def _scheduled_ingest() -> None:
    """Wrapper so the scheduler can call the ingest with a fresh DB session."""
    async with memory.job("ingest"), AsyncSessionLocal() as db:
        try:
            summary = await run_daily_ingest(db)
            log.info("Scheduled ingest finished: %s", summary)
        except Exception as exc:
            log.exception("Scheduled ingest failed: %s", exc)


# One cell refresh at a time: the 01:10 job, its retries and the start-up recovery must not
# both spend the budget (the lock is per process, which is the whole deployment: one Render
# instance).
_cell_refresh_lock = asyncio.Lock()


# One run of the day series at a time, like the cell refresh
_day_series_lock = asyncio.Lock()


async def _update_day_series() -> None:
    """Brings the day selector's stored Condiciones figures up to date with the cells (only the
    days that changed; the first run computes them all). It reads stored data only."""
    async with _day_series_lock, memory.job("day series"), AsyncSessionLocal() as db:
        try:
            started = datetime.now(UTC)
            stats = await update_day_series(
                SqlCellStore(db), SqlDaySeriesStore(db), await excellent_species(db),
                started.date(), engine=settings.scoring_engine,
            )
            log.info(
                "Day series finished: %d days computed in %.0f s",
                stats.computed, (datetime.now(UTC) - started).total_seconds(),
            )
        except Exception as exc:
            log.exception("Day series failed: %s", exc)


async def _warm_layers() -> None:
    """The map's default layers, worked out now that the data is fresh (see layer_warmup)."""
    if not settings.observatory_layer_warmup:
        return
    try:
        async with memory.job("layer warm-up"):
            await warm_default_layers()
    except Exception as exc:
        log.exception("Layer warm-up failed: %s", exc)


async def _restart_if_memory_is_high() -> bool:
    """True when the process asked to be stopped, for Render to start a clean one: the memory is
    above `cell_refresh_restart_above_mb` and the cell refresh, about to run, could take it over
    the limit. A normal stop (SIGTERM), so the requests being answered finish first."""
    limit = settings.cell_refresh_restart_above_mb
    if not settings.is_production or limit <= 0:
        return False
    await memory.release()  # what can be given back does not count
    rss, _ = memory_mb()
    if rss is None or rss <= limit:
        return False
    log.warning("Memory at %d MB (limit %d): restarting before the cell refresh", rss, limit)
    os.kill(os.getpid(), signal.SIGTERM)
    return True


async def _scheduled_cell_refresh(attempt: int = 1) -> None:
    """Refresh the last days and the forecast of every stored Observatory cell, within the
    daily call budget (the cells load at first click or with scripts/ingest_cells.py). The day
    series follows it, whether it ran, failed or is switched off.

    When Open-Meteo's limit stops the run, it is tried again in the next hour (up to
    `cell_refresh_max_attempts`), only on the cells not refreshed today. The series and the
    warm-up are skipped when that run refreshed nothing: the data did not change."""
    # only the night's own run: the start-up recovery after a restart refreshes every cell again,
    # which a retry must not do
    if attempt == 1 and await _restart_if_memory_is_high():
        return
    budget = settings.observatory_cell_refresh_budget
    changed = True
    if budget > 0:
        async with _cell_refresh_lock, memory.job("cell refresh"), AsyncSessionLocal() as db:
            try:
                now = datetime.now(UTC)
                midnight = now.replace(hour=0, minute=0, second=0, microsecond=0)
                since = midnight if attempt > 1 else None
                stats = await refresh_all(
                    SqlCellStore(db), observatory.get_cell_provider(), budget, since=since
                )
                log.info("Cell refresh finished: %s", stats.summary())
                if stats.stopped == "rate-limit":
                    changed = stats.refreshed > 0
                    _retry_cell_refresh(attempt, now)
            except Exception as exc:
                log.exception("Cell refresh failed: %s", exc)
    if changed:
        await _update_day_series()
        await _warm_layers()


def _retry_cell_refresh(attempt: int, now: datetime) -> None:
    """Schedules the next try of the cell refresh after a rate limit, if there are any left."""
    if attempt >= settings.cell_refresh_max_attempts:
        log.warning("Cell refresh: rate limit again, attempt %d was the last", attempt)
        return
    when = next_retry_at(now, rate_limit_pause())
    scheduler.add_job(
        _scheduled_cell_refresh,
        trigger="date",
        run_date=when,
        kwargs={"attempt": attempt + 1},
        id="cell_refresh_retry",
        replace_existing=True,
        max_instances=1,
    )
    log.info("Cell refresh: rate limit; attempt %d at %s UTC", attempt + 1, when.strftime("%H:%M"))


async def _startup_cell_refresh() -> None:
    """
    On startup, run the cell refresh if its slot (01:10 UTC) has passed and some cell was not
    refreshed today: a restart after the slot (Render, 2026-11-17 at 00:45) would otherwise
    leave the map without its forecast until the next night. Same budget as the job, skipped
    while Open-Meteo is paused after a quota 429. Background: does not block app startup.
    """
    async with _cell_refresh_lock, memory.job("start-up cell refresh"), AsyncSessionLocal() as db:
        try:
            stats = await startup_refresh(
                SqlCellStore(db), observatory.get_cell_provider(),
                settings.observatory_cell_refresh_budget, datetime.now(UTC),
                settings.cell_refresh_cron_hour, settings.cell_refresh_cron_minute,
                rate_limit_pause(),
            )
            if stats is None:
                log.info("Cell refresh not due (or paused, or disabled) — skipping start-up run")
            else:
                log.info("Start-up cell refresh finished: %s", stats.summary())
        except Exception as exc:
            log.exception("Start-up cell refresh failed: %s", exc)
    # days missing from the series (a first deploy, a restart half way) are computed even when
    # the refresh is not due
    await _update_day_series()
    await _warm_layers()


async def _startup_ingest_if_empty() -> None:
    """
    On startup, run the ingest if scores_cache is empty.

    This covers two cases:
      - Fresh deploy (scores_cache never populated)
      - Free-tier cold start after the table was cleared

    Runs in the background so it doesn't block app startup.
    """
    async with AsyncSessionLocal() as db:
        try:
            result = await db.execute(select(func.count()).select_from(ScoresCache))
            count = result.scalar_one()
            if count == 0:
                log.info("scores_cache is empty — running startup ingest")
                summary = await run_daily_ingest(db)
                log.info("Startup ingest finished: %s", summary)
            else:
                log.info("scores_cache has %d entries — skipping startup ingest", count)
        except Exception as exc:
            log.exception("Startup ingest failed: %s", exc)


# At :30 of the hours in WEATHER_REFRESH_CRON_HOUR (default once, 00:30 UTC, right after
# Open-Meteo's daily quota resets) — never at the same time as the ingest or the cell refresh
WEATHER_REFRESH_CRON = {"hour": settings.weather_refresh_cron_hour, "minute": 30}


async def _scheduled_weather_refresh() -> None:
    async with memory.job("weather refresh"), AsyncSessionLocal() as db:
        try:
            await refresh_weather_cache(db)
        except Exception as exc:
            log.exception("Weather refresh failed: %s", exc)


async def _startup_weather_refresh() -> None:
    """
    On startup, refresh only the active zones that lack fresh weather (first deploy,
    or the service was down). A redeploy with fresh rows costs no calls.
    Runs in the background — does not block app startup.
    """
    async with AsyncSessionLocal() as db:
        try:
            outdated = await get_outdated_weather_zones(db)
            if not outdated:
                log.info("weather_cache is fresh for all zones — skipping startup refresh")
                return
            log.info("%d zones without fresh weather — refreshing now", len(outdated))
            await refresh_weather_cache(db, zone_ids=outdated)
        except Exception as exc:
            log.exception("Startup weather refresh failed: %s", exc)


# ── Lifespan ──────────────────────────────────────────────────────────────────

@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncGenerator[None, None]:
    log.info("Starting Fungus API v4 (environment: %s)", settings.environment)

    # 0. Never serve production with a session-signing key anyone can read (see Settings).
    settings.check_production_secrets()

    # 1. Apply pending DB migrations before serving any traffic (production only
    # by default — see _startup_migrations).
    await _startup_migrations()

    # 1b. Class rasters from the private bucket (no bucket configured = nothing happens). Before
    # serving, so no request sees a half-loaded state.
    await startup_load()

    # Daily cron: 00:05 UTC by default, right after Open-Meteo's daily quota resets (see config)
    scheduler.add_job(
        _scheduled_ingest,
        trigger="cron",
        hour=settings.ingest_cron_hour,
        minute=settings.ingest_cron_minute,
        id="daily_ingest",
        replace_existing=True,
    )
    scheduler.add_job(
        _scheduled_cell_refresh,
        trigger="cron",
        hour=settings.cell_refresh_cron_hour,
        minute=settings.cell_refresh_cron_minute,
        id="cell_refresh",
        replace_existing=True,
        max_instances=1,
        coalesce=True,
    )
    scheduler.add_job(
        _scheduled_weather_refresh,
        trigger="cron",
        **WEATHER_REFRESH_CRON,
        id="weather_refresh",
        replace_existing=True,
        max_instances=1,
        coalesce=True,
    )
    scheduler.add_job(
        retry_missing,
        trigger="interval",
        minutes=5,
        id="raster_retry",
        replace_existing=True,
        max_instances=1,
        coalesce=True,
    )
    scheduler.start()
    log.info(
        "Scheduler started — daily ingest at %02d:%02d UTC, cell refresh at %02d:%02d UTC, "
        "weather refresh at hour(s) %s, minute 30",
        settings.ingest_cron_hour, settings.ingest_cron_minute,
        settings.cell_refresh_cron_hour, settings.cell_refresh_cron_minute,
        settings.weather_refresh_cron_hour,
    )

    # Fire-and-forget: populate scores_cache on first deploy / cold start
    asyncio.create_task(_startup_ingest_if_empty())
    # Fire-and-forget: fill weather_cache if any zone lacks fresh weather
    asyncio.create_task(_startup_weather_refresh())
    # Fire-and-forget: recover the cell refresh if the service slept through its slot
    asyncio.create_task(_startup_cell_refresh())

    yield

    # Graceful shutdown
    scheduler.shutdown(wait=False)
    await close_clients()
    await dispose_engine()
    log.info("Fungus API shut down cleanly")


# ── Application ───────────────────────────────────────────────────────────────

app = FastAPI(
    title="Fungus API",
    description="Mushroom foraging prediction for Spain — Outbreak Index engine",
    version=APP_VERSION,
    docs_url=None,  # /docs is served below, only outside production, with a dark theme
    redoc_url="/redoc" if not settings.is_production else None,
    lifespan=lifespan,
)

# ── /docs (development only) ──────────────────────────────────────────────────
# Swagger UI has no dark theme, so the page is served here with a small stylesheet that inverts
# it (and puts code and images back). Production exposes no docs at all.

_DARK_DOCS_CSS = """<style>
html, body { background: #1a1a1a; }
.swagger-ui { filter: invert(0.9) hue-rotate(180deg); }
.swagger-ui .microlight, .swagger-ui img { filter: invert(1) hue-rotate(180deg); }
</style>"""

if not settings.is_production:

    @app.get("/docs", include_in_schema=False)
    async def swagger_ui_dark() -> HTMLResponse:
        page = get_swagger_ui_html(
            openapi_url=app.openapi_url,
            title=f"{app.title} - Swagger UI",
            oauth2_redirect_url=app.swagger_ui_oauth2_redirect_url,
        )
        html = page.body.decode().replace("</head>", f"{_DARK_DOCS_CSS}</head>", 1)
        return HTMLResponse(html)

    @app.get(app.swagger_ui_oauth2_redirect_url, include_in_schema=False)
    async def swagger_ui_oauth2_redirect() -> HTMLResponse:
        return get_swagger_ui_oauth2_redirect_html()


# CORS — allow the Vite dev server, Vercel production URL and Vercel preview deployments
# allow_origin_regex cubre:
#   - URLs de preview dinámicas tipo fungus-xxxx.vercel.app
#   - localhost en cualquier puerto (Vite :5173, Expo web :8081, etc.)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_origin_regex=r"(https://fungus[^.]*\.vercel\.app|http://localhost:\d+)",
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE"],  # PATCH for profile update
    allow_headers=["*"],
    # Without this the browser hides Retry-After (429/503 of the Observatory) from the page
    expose_headers=["Retry-After"],
)

# Catch-all exception handler — ensures CORS headers are present even on
# unhandled 500 errors (Starlette's CORSMiddleware can miss them on raw exceptions).
@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    log.exception("Unhandled exception: %s", exc)
    origin = request.headers.get("origin", "")
    headers = {}
    if origin:
        headers["Access-Control-Allow-Origin"] = origin
        headers["Access-Control-Allow-Credentials"] = "true"
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error"},
        headers=headers,
    )


# Cache-Control header for all GET responses
@app.middleware("http")
async def add_cache_control(request, call_next):
    response = await call_next(request)
    ok = request.method == "GET" and response.status_code == 200
    if ok and "cache-control" not in response.headers:  # a route that sets its own keeps it
        # Species data changes after admin edits — never cache in browser or CDN
        if "/species" in request.url.path:
            response.headers["Cache-Control"] = "no-store"
        else:
            # `private`: the answers need a login, so a shared cache must not keep them
            response.headers["Cache-Control"] = "private, max-age=3600"
    return response


# ── Routers ───────────────────────────────────────────────────────────────────

API_PREFIX = f"/api/{settings.api_version}"

app.include_router(health.router, prefix=API_PREFIX)
app.include_router(zones.router, prefix=API_PREFIX)
app.include_router(species.router, prefix=API_PREFIX)
app.include_router(weather.router, prefix=API_PREFIX)
app.include_router(auth.router, prefix=API_PREFIX)
app.include_router(me.router, prefix=API_PREFIX)
app.include_router(observatory.router, prefix=API_PREFIX)
app.include_router(observatory_layer.router, prefix=API_PREFIX)
app.include_router(saved_points.router, prefix=API_PREFIX)
app.include_router(corner_photos.router, prefix=API_PREFIX)

# Static assets (logo for emails, etc.) — served at /static/<filename>
# URL in production: https://fungus-api.onrender.com/static/logoFungusPortrait.png
_ASSETS_DIR = Path(__file__).parent / "assets"
if _ASSETS_DIR.is_dir():
    app.mount("/static", StaticFiles(directory=str(_ASSETS_DIR)), name="static")


# ── Admin endpoints ────────────────────────────────────────────────────────────

@app.get("/api/v1/admin/trigger-ingest", include_in_schema=False)
async def trigger_ingest(background_tasks: BackgroundTasks) -> dict:
    """
    Manually trigger the daily ingest (no auth — admin use only).
    Useful on free-tier Render where the shell is not available.
    Returns immediately; ingest runs in the background.
    """
    background_tasks.add_task(_scheduled_ingest)
    return {"status": "ingest triggered", "note": "running in background"}


@app.get("/api/v1/admin/trigger-backfill", include_in_schema=False)
async def trigger_backfill(
    background_tasks: BackgroundTasks,
    days: int = 21,
) -> dict:
    """
    Manually trigger a backfill of the last N days (default 21).
    Useful on free-tier Render where the shell is not available.
    Returns immediately; backfill runs in the background.

    Usage:
        curl https://fungus-api.onrender.com/api/v1/admin/trigger-backfill
        curl "https://fungus-api.onrender.com/api/v1/admin/trigger-backfill?days=30"
    """
    end = date.today() - timedelta(days=1)
    start = end - timedelta(days=days - 1)

    async def _run() -> None:
        async with AsyncSessionLocal() as db:
            try:
                summary = await run_backfill(db, start=start, end=end)
                log.info("Admin backfill finished: %s", summary)
            except Exception as exc:
                log.exception("Admin backfill failed: %s", exc)

    background_tasks.add_task(_run)
    return {
        "status": "backfill triggered",
        "from": start.isoformat(),
        "to": end.isoformat(),
        "note": "running in background — check /api/v1/health for last_ingest",
    }


@app.get("/", include_in_schema=False)
async def root():
    return {"service": "fungus-api", "version": APP_VERSION, "docs": "/docs"}
