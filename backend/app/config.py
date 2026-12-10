"""
Configuración centralizada via pydantic-settings.
Todas las variables de entorno se leen aquí — nunca os.environ directamente.
"""
from functools import lru_cache
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict

# The session tokens are signed with JWT_SECRET_KEY. Its default is a public string (it is in the
# repo), so a host that forgets to set it would not fail: anyone could forge a token.
# `check_production_secrets` makes production refuse to start in that case.
DEFAULT_JWT_SECRET = "dev-jwt-secret-change-in-production"
MIN_JWT_SECRET_LENGTH = 32  # `openssl rand -hex 32` gives 64


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # Base de datos
    database_url: str = "postgresql+asyncpg://postgres:postgres@localhost:5432/fungus"

    # Seguridad — legacy (mantener por compatibilidad)
    secret_key: str = "dev-secret-key-change-in-production"

    # JWT Auth (v5)
    jwt_secret_key: str = DEFAULT_JWT_SECRET
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 60        # 1 hour
    refresh_token_expire_days: int = 30          # 30 days

    # Google OAuth2 (v7)
    google_client_id: str = ""

    # Email — Resend (v7.1)
    resend_api_key: str = ""
    # From address — use onboarding@resend.dev while testing; set your verified
    # domain address (e.g. noreply@fungus-app.com) before going to production.
    email_from: str = "Fungus <onboarding@resend.dev>"
    # Base URL of the frontend — used to build the verification link in emails.
    frontend_url: str = "http://localhost:5173"
    # Base URL for static assets embedded in emails (logo, etc.).
    # Must be a publicly reachable URL — mail clients cannot load localhost or
    # data URIs. Points to the FastAPI backend (/static/) so the SPA rewrites
    # on Vercel don't interfere. In dev, emails use the Render production URL.
    email_assets_url: str = "https://fungus-api.onrender.com"

    # APIs meteorológicas opcionales (P1)
    meteocat_api_key: str = ""
    aemet_api_key: str = ""

    # Entorno
    environment: str = "development"
    log_level: str = "INFO"

    # CORS
    cors_origins: str = "http://localhost:5173"

    # Ingesta
    # Daily ingest at 00:05 UTC and cell refresh at 00:40 UTC (2026-11-11; the cells moved to
    # 01:10 on 2026-12-07, see below): Render's egress IP is
    # shared and other tenants spend Open-Meteo's free daily quota by ~05:45 UTC, so the heavy
    # jobs run right after the quota resets at midnight UTC. Yesterday (UTC and Madrid) is over.
    ingest_cron_hour: int = 0
    ingest_cron_minute: int = 5
    # An hour of its own (2026-12-07): Open-Meteo's limit is per hour, the ingest and the 00:30
    # weather refresh spend the first one, and on 2026-12-07 its hourly 429 stopped the 00:40
    # cell refresh before the first cell. The shared egress IP makes the hour's total not ours.
    cell_refresh_cron_hour: int = 1
    cell_refresh_cron_minute: int = 10
    # Tries of the night's cell refresh when the provider's limit stops it (the first included)
    cell_refresh_max_attempts: int = 3
    # Safety net (2026-12-10): in production, a process above this many MB right before the night's
    # cell refresh restarts first, instead of being killed half way (Render's limit is 512 MB).
    # The start-up recovery then runs the refresh. 0 = never.
    cell_refresh_restart_above_mb: int = 400
    ingest_max_concurrency: int = 6
    # Days re-fetched on every daily run (ending yesterday) to fill missed days
    ingest_lookback_days: int = 7
    # Forecast days stored per zone by the daily run (today included). Open-Meteo allows 16.
    forecast_days: int = 16
    # A zone is "stale" when its latest climate_history day is older than this
    stale_zone_days: int = 2
    # Ops alerts (stale zones after the daily ingest). Empty = no email.
    alert_email: str = ""

    # Current weather (weather_cache) of the legacy zones, refreshed once a day at 00:30 UTC
    # (2026-11-11; it was every 3 h, ~1,600 of our ~3,300 daily Open-Meteo calls, for a zone list
    # that is being retired). APScheduler cron hour expression: "0" = once, "*/3" = every 3 h.
    weather_refresh_cron_hour: str = "0"
    # Rows older than this are not served (the UI shows "–"): one daily cycle plus a margin.
    weather_max_age_hours: int = 26
    # Max Open-Meteo calls per UTC day for weather_cache (refresh job + live card
    # fetches). The free limit (10,000/day) is shared with the ingest and backfills.
    weather_daily_call_budget: int = 3000

    # Observatory free map: max NEW cells loaded per UTC day (each costs ~7 weighted
    # Open-Meteo calls for its first 280 days). Cached cells are never limited.
    observatory_max_new_cells_per_day: int = 60
    # Same, per user (cells they are the first to open). Over it: 429 until midnight UTC, for
    # new cells only. 0 = no per-user limit (the global one above still applies).
    observatory_max_new_cells_per_user_per_day: int = 10
    # Saved points per user. Over it: 409 on creating. 0 = no limit (the default: the Observatory
    # is not born limited); the knob exists in case the limit is wanted later.
    observatory_max_saved_points_per_user: int = 0
    # Daily job that refreshes the last days and the forecast of EVERY stored cell (weighted
    # Open-Meteo calls it may spend; ~3 per cell). 0 = job off. Shares the 10,000/day free quota
    # with the zone ingest and the weather cache.
    observatory_cell_refresh_budget: int = 1500

    # Work out the map's default layers right after the nightly cell refresh and after a start-up,
    # so the first visit of the day does not pay for them. False = off.
    observatory_layer_warmup: bool = True

    # Keep the answers of the map's scoring layers for final dates in the table `layer_answers`
    # (migration 029), so a restart or a deploy does not lose them. False = in memory only.
    layer_answers_enabled: bool = True
    # Size limit, in MB, of the stored answers of the species' layer (the excellent set is outside
    # it): over it the least recently used go. ~6 KB per species and date.
    layer_answers_cap_mb: int = 60
    # Which code scores the map's layers: "python" (scoring_v2, the reference) or "numpy"
    # (scoring_v2_np, the same scores over arrays, several times faster). Flip it back to
    # "python" in Render if the numpy engine misbehaves: no deploy needed.
    scoring_engine: Literal["python", "numpy"] = "python"

    # New corners per user and UTC day (abuse guard, not a product limit). Over it: 429 until
    # midnight UTC. 0 = no limit.
    observatory_max_new_corners_per_user_per_day: int = 50

    # Corner photos: private Supabase Storage bucket, reached by REST with the service key (never
    # in the frontend). Local runs use a DEV bucket: the local .env points at production.
    # Empty url or key = photos off (uploads answer 503).
    supabase_url: str = ""
    supabase_service_key: str = ""
    corner_photos_bucket: str = "corner-photos"
    corner_photos_max_per_corner: int = 15
    # Abuse guards, 0 = off: bytes of one upload, pixels of the decoded image, uploads per user
    # and UTC day (a deleted photo is not refunded)
    corner_photo_max_bytes: int = 15 * 1024 * 1024
    corner_photo_max_pixels: int = 60_000_000
    corner_photo_uploads_per_user_per_day: int = 30
    corner_photo_url_ttl_seconds: int = 3600

    # Forest raster of the probability layer (build_forest_raster.py): folder with
    # forest-catalonia.bin/.json. Derived from CREAF MCSC-4 (licence unconfirmed): never in
    # public/ or git; the API serves it behind login. Missing folder = layer without forest.
    forest_raster_dir: str = "../local-data/forest"
    # Substrate (soil acidity) raster, from the ICGC lithological groups (CC BY 4.0), same layout
    # (build_substrate_raster.py). Missing folder = layer without soil.
    substrate_raster_dir: str = "../local-data/substrate"

    # Class rasters from a PRIVATE Supabase bucket (same SUPABASE_URL / SUPABASE_SERVICE_KEY as the
    # photos). With a bucket, start-up downloads forest/forest-catalonia.{bin,json} and
    # substrate/substrate-catalonia.{bin,json} into `rasters_cache_dir` and points the two raster
    # dirs above at it. Empty bucket = off: the dirs above are read as they are (local runs).
    # `rasters_required`: abort the start-up if the download fails (default: start without them,
    # say so in the log and in /health, and retry every few minutes).
    rasters_bucket: str = ""
    rasters_required: bool = False
    # Empty = <system temp dir>/fungus-rasters
    rasters_cache_dir: str = ""

    # Versión de la API
    api_version: str = "v1"

    # Apply Alembic migrations (`upgrade head`) on API startup. Unset = only when
    # ENVIRONMENT=production (Render). Local runs share the production Supabase DB,
    # so they must never migrate it implicitly — run `alembic upgrade head` on purpose.
    run_migrations_on_startup: bool | None = None

    @property
    def is_production(self) -> bool:
        return self.environment == "production"

    def check_production_secrets(self) -> None:
        """Refuse to run in production with a signing key anyone can read.

        Raises RuntimeError when `ENVIRONMENT=production` and JWT_SECRET_KEY is the public
        default or shorter than `MIN_JWT_SECRET_LENGTH` (this also catches the placeholder of
        `.env.example`). The message never includes the key. Nothing happens outside production.
        """
        if not self.is_production:
            return
        key = self.jwt_secret_key
        if key == DEFAULT_JWT_SECRET or len(key) < MIN_JWT_SECRET_LENGTH:
            raise RuntimeError(
                "JWT_SECRET_KEY is not set, is the public default or is shorter than "
                f"{MIN_JWT_SECRET_LENGTH} characters. Set a random one in the environment "
                "(openssl rand -hex 32). Refusing to start in production."
            )

    @property
    def should_run_migrations_on_startup(self) -> bool:
        if self.run_migrations_on_startup is None:
            return self.is_production
        return self.run_migrations_on_startup

    @property
    def cors_origins_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",")]

    @property
    def has_photo_storage(self) -> bool:
        return bool(self.supabase_url and self.supabase_service_key)

    @property
    def has_raster_bucket(self) -> bool:
        return bool(self.rasters_bucket)

    @property
    def has_resend(self) -> bool:
        return bool(self.resend_api_key)

    @property
    def has_meteocat(self) -> bool:
        return bool(self.meteocat_api_key)

    @property
    def has_aemet(self) -> bool:
        return bool(self.aemet_api_key)


@lru_cache
def get_settings() -> Settings:
    """Singleton de settings. Usar como dependencia FastAPI o importar directamente."""
    return Settings()


settings = get_settings()
