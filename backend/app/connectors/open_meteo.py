"""
Open-Meteo connector (P3 — universal fallback, no API key required).

Replicates the same API call structure used in the frontend weatherService.js,
but runs server-side, aggregates hourly data to daily, and supports full date ranges.

API docs: https://open-meteo.com/en/docs
"""
import asyncio
import logging
from collections.abc import Sequence
from datetime import UTC, date, datetime, timedelta

import httpx
from tenacity import retry, retry_if_exception_type, stop_after_attempt, wait_exponential

from app.connectors.base import (
    DailyWeatherData,
    ProviderRateLimited,
    ProviderUnavailable,
    WeatherConnector,
)

log = logging.getLogger(__name__)

BASE_URL = "https://api.open-meteo.com/v1/forecast"
# Historical reanalysis (ERA5). Has a ~5-day publication lag, so only days older
# than ARCHIVE_CUTOFF_DAYS are requested from it; recent days use BASE_URL.
ARCHIVE_URL = "https://archive-api.open-meteo.com/v1/archive"
ARCHIVE_CUTOFF_DAYS = 8

# HTTP statuses worth retrying (transient server errors). A 429 is not one of them: a quota
# refusal is never retried (see _raise_for_status), only the "too many concurrent requests" 429.
RETRYABLE_STATUS = {500, 502, 503, 504}
# Pause after a quota 429 whose reason we do not recognise (and Retry-After is absent).
DEFAULT_RATE_LIMIT_PAUSE_S = 60

# Open-Meteo variables we need
DAILY_VARS = (
    "temperature_2m_max,temperature_2m_min,temperature_2m_mean,"
    "precipitation_sum,windspeed_10m_max"
)
# Asked only with `wind_detail` (the cells): both APIs have them. They take the forecast request
# over 10 variables, which Open-Meteo weighs as more than one call.
WIND_DETAIL_VARS = "wind_speed_10m_mean,wind_gusts_10m_max,wind_direction_10m_dominant"
# Only the forecast endpoint has it; the archive API rejects it.
FORECAST_DAILY_VARS = DAILY_VARS + ",precipitation_probability_max"
HOURLY_VARS = "soil_temperature_0cm,relativehumidity_2m"
# The archive API has no surface (0 cm) soil temperature; 0–7 cm is the closest layer.
ARCHIVE_HOURLY_VARS = "soil_temperature_0_to_7cm,relativehumidity_2m"
SOIL_KEYS = ("soil_temperature_0cm", "soil_temperature_0_to_7cm")


def _utc_today() -> date:
    return datetime.now(UTC).date()


def forecast_last_day(forecast_days: int) -> date:
    """Last forecast day we may ask for. Open-Meteo counts the 16-day limit from the UTC date,
    so between 00:00 and 02:00 in Madrid the local date is one day ahead of it and asking for
    the 16th day is a 400 ("end_date is out of allowed range")."""
    return min(date.today(), _utc_today()) + timedelta(days=forecast_days - 1)


class OpenMeteoConnector(WeatherConnector):
    SOURCE = "open-meteo"

    def __init__(
        self, zone_id: str, lat: float, lon: float, elevation: float | str | None = None,
        wind_detail: bool = False,
    ) -> None:
        self.zone_id = zone_id
        self.lat = lat
        self.lon = lon
        # None = Open-Meteo's own DEM at the point. "nan" = the grid cell's mean elevation.
        # A number pins it (cells use their stored mean so the series do not drift).
        self.elevation = elevation
        self.wind_detail = wind_detail

    # ── Public interface ──────────────────────────────────────────────────────

    async def fetch_yesterday(self) -> DailyWeatherData:
        yesterday = date.today() - timedelta(days=1)
        results = await self.fetch_range(yesterday, yesterday)
        return results[0]

    async def resolve_grid(self) -> tuple[float, float, float]:
        """
        Grid cell Open-Meteo snaps this point to: (grid_lat, grid_lon, mean elevation).
        One cheap request (a single archive day, elevation=nan).
        """
        previous = self.elevation
        self.elevation = "nan"
        try:
            day = date.today() - timedelta(days=ARCHIVE_CUTOFF_DAYS + 2)
            raw = await self._request(day, day, archive=True)
        finally:
            self.elevation = previous
        try:
            return float(raw["latitude"]), float(raw["longitude"]), float(raw["elevation"])
        except (KeyError, TypeError, ValueError) as exc:
            raise ProviderUnavailable("Open-Meteo returned no grid cell") from exc

    async def fetch_range(self, start: date, end: date) -> list[DailyWeatherData]:
        """
        Fetch daily data for [start, end]. Days older than ARCHIVE_CUTOFF_DAYS come
        from the archive API (years of history); recent days from the forecast API.
        A range spanning both is split into two requests.
        """
        cutoff = date.today() - timedelta(days=ARCHIVE_CUTOFF_DAYS)
        results: list[DailyWeatherData] = []
        if start <= cutoff:
            arch_end = min(end, cutoff)
            raw = await self._request(start, arch_end, archive=True)
            results.extend(self._parse(raw, start, arch_end))
        if end > cutoff:
            fc_start = max(start, cutoff + timedelta(days=1))
            raw = await self._request(fc_start, end, archive=False)
            results.extend(self._parse(raw, fc_start, end))
        return results

    async def fetch_range_and_forecast(
        self, start: date, end: date, forecast_days: int = 0
    ) -> tuple[list[DailyWeatherData], list[DailyWeatherData]]:
        """
        History for [start, end] plus the forecast for the days after `end`, up to
        today + forecast_days - 1, in the same request that already fetched the recent
        days (the forecast API serves both), so the daily call count does not change.
        """
        fc_end = forecast_last_day(forecast_days)
        # A forecast only makes sense right after the observed days (end = yesterday or later).
        if forecast_days <= 0 or fc_end <= end or end < date.today() - timedelta(days=1):
            return await self.fetch_range(start, end), []
        cutoff = date.today() - timedelta(days=ARCHIVE_CUTOFF_DAYS)
        history: list[DailyWeatherData] = []
        if start <= cutoff:
            arch_end = min(end, cutoff)
            raw = await self._request(start, arch_end, archive=True)
            history.extend(self._parse(raw, start, arch_end))
        if end > cutoff:
            fc_start = max(start, cutoff + timedelta(days=1))
        else:
            fc_start = end + timedelta(days=1)
        raw = await self._request(fc_start, fc_end, archive=False)
        parsed = self._parse(raw, fc_start, fc_end)
        history.extend(r for r in parsed if r.date <= end)
        return history, [r for r in parsed if r.date > end]

    # ── Internal ──────────────────────────────────────────────────────────────

    async def _request(self, start: date, end: date, archive: bool = False) -> dict:
        daily_vars = DAILY_VARS if archive else FORECAST_DAILY_VARS
        if self.wind_detail:
            daily_vars = f"{daily_vars},{WIND_DETAIL_VARS}"
        params = {
            "latitude": self.lat,
            "longitude": self.lon,
            "daily": daily_vars,
            "hourly": ARCHIVE_HOURLY_VARS if archive else HOURLY_VARS,
            "start_date": start.isoformat(),
            "end_date": end.isoformat(),
            "timezone": "Europe/Madrid",
        }
        if self.elevation is not None:
            params["elevation"] = self.elevation
        return await _get_json(
            ARCHIVE_URL if archive else BASE_URL, params, f"zone {self.zone_id}", timeout=15.0
        )

    def _parse(self, raw: dict, start: date, end: date) -> list[DailyWeatherData]:
        """Convert Open-Meteo response to list of DailyWeatherData."""
        daily = raw.get("daily", {})
        hourly = raw.get("hourly", {})

        dates = daily.get("time", [])
        temp_max = daily.get("temperature_2m_max", [])
        temp_min = daily.get("temperature_2m_min", [])
        temp_avg = daily.get("temperature_2m_mean", [])
        precip = daily.get("precipitation_sum", [])
        wind = daily.get("windspeed_10m_max", [])
        precip_prob = daily.get("precipitation_probability_max", [])
        wind_mean = daily.get("wind_speed_10m_mean", [])
        wind_gust = daily.get("wind_gusts_10m_max", [])
        wind_dir = daily.get("wind_direction_10m_dominant", [])

        # Hourly data: aggregate to daily averages
        hourly_times = hourly.get("time", [])
        hourly_soil = next((hourly[k] for k in SOIL_KEYS if k in hourly), [])
        hourly_humidity = hourly.get("relativehumidity_2m", [])

        # Build per-day dictionaries from hourly data
        soil_by_day: dict[str, list[float]] = {}
        humidity_by_day: dict[str, list[float]] = {}
        for i, ts in enumerate(hourly_times):
            day_str = ts[:10]  # 'YYYY-MM-DD'
            if hourly_soil and i < len(hourly_soil) and hourly_soil[i] is not None:
                soil_by_day.setdefault(day_str, []).append(hourly_soil[i])
            if hourly_humidity and i < len(hourly_humidity) and hourly_humidity[i] is not None:
                humidity_by_day.setdefault(day_str, []).append(hourly_humidity[i])

        results: list[DailyWeatherData] = []
        for i, day_str in enumerate(dates):
            soil_values = soil_by_day.get(day_str, [])
            hum_values = humidity_by_day.get(day_str, [])

            results.append(
                DailyWeatherData(
                    zone_id=self.zone_id,
                    date=date.fromisoformat(day_str),
                    temp_max_c=_safe_float(temp_max, i),
                    temp_min_c=_safe_float(temp_min, i),
                    temp_avg_c=_safe_float(temp_avg, i),
                    soil_temp_c=round(sum(soil_values) / len(soil_values), 1)
                    if soil_values
                    else None,
                    precipitation_mm=_safe_float(precip, i) or 0.0,
                    precipitation_missing=_safe_float(precip, i) is None,
                    humidity_pct=round(sum(hum_values) / len(hum_values))
                    if hum_values
                    else None,
                    wind_kmh=round(_safe_float(wind, i) or 0),
                    source=self.SOURCE,
                    precip_prob_pct=_safe_int(precip_prob, i),
                    wind_mean_kmh=_safe_int(wind_mean, i),
                    wind_gust_kmh=_safe_int(wind_gust, i),
                    wind_dir_deg=_degrees(wind_dir, i),
                )
            )

        return results


# ── Helpers ───────────────────────────────────────────────────────────────────

def _safe_float(lst: list, idx: int) -> float | None:
    try:
        val = lst[idx]
        return float(val) if val is not None else None
    except (IndexError, TypeError):
        return None


def _safe_int(lst: list, idx: int) -> int | None:
    val = _safe_float(lst, idx)
    return None if val is None else round(val)


def _degrees(lst: list, idx: int) -> int | None:
    """A compass direction in whole degrees, 0–359 (360 is north too)."""
    val = _safe_int(lst, idx)
    return None if val is None else val % 360


async def resolve_grid_batch(
    points: Sequence[tuple[float, float]],
) -> list[tuple[float, float, float]]:
    """Grid cell of each (lat, lon): [(grid_lat, grid_lon, mean elevation), ...], in order.

    One request for all the points (one archive day, elevation=nan), so it costs one call per
    point. Used to discover which cells exist; see app.services.cell_ingest."""
    if not points:
        return []
    day = date.today() - timedelta(days=ARCHIVE_CUTOFF_DAYS + 2)
    params = {
        "latitude": ",".join(f"{lat:.4f}" for lat, _ in points),
        "longitude": ",".join(f"{lon:.4f}" for _, lon in points),
        "daily": "temperature_2m_max",
        "start_date": day.isoformat(),
        "end_date": day.isoformat(),
        "timezone": "UTC",
        # One value per coordinate: with several locations a single "nan" is a 400.
        "elevation": ",".join(["nan"] * len(points)),
    }
    raw = await _get_json(ARCHIVE_URL, params, f"{len(points)} probe points", timeout=30.0)
    answers = raw if isinstance(raw, list) else [raw]  # one location comes back as an object
    if len(answers) != len(points):
        raise ProviderUnavailable(
            f"Open-Meteo answered {len(answers)} locations for {len(points)} points"
        )
    try:
        return [
            (float(a["latitude"]), float(a["longitude"]), float(a["elevation"]))
            for a in answers
        ]
    except (KeyError, TypeError, ValueError) as exc:
        raise ProviderUnavailable("Open-Meteo returned an answer with no grid cell") from exc


# ── HTTP layer: retries, quota refusals and the process-wide pause ────────────
#
# Open-Meteo's free tier is counted per IP (600/min, 5,000/hour, 10,000/day, weighted). Once it
# answers a quota 429, every further call from this process before the limit resets is wasted
# and may keep the IP over the limit, so no request leaves until `_paused_until`. The pause is
# per process: the local backend and Render do not share it (nor their quota, unless they share
# an IP).

_paused_until: datetime | None = None
_pause_reason = ""


class _Transient(Exception):
    """A failure worth one more try: network error, 5xx, or a concurrency 429."""


def rate_limit_pause() -> int:
    """Seconds left of the pause after a quota 429 (0 = none)."""
    if _paused_until is None:
        return 0
    return max(0, int((_paused_until - datetime.now(UTC)).total_seconds()))


def reset_rate_limit_pause() -> None:
    global _paused_until, _pause_reason
    _paused_until, _pause_reason = None, ""


def _pause(seconds: int, reason: str) -> None:
    global _paused_until, _pause_reason
    until = datetime.now(UTC) + timedelta(seconds=seconds)
    if _paused_until is None or until > _paused_until:
        _paused_until, _pause_reason = until, reason


def _reason(resp: httpx.Response) -> str:
    """Open-Meteo explains a refusal as {"error": true, "reason": "..."}."""
    try:
        body = resp.json()
        if isinstance(body, dict) and body.get("reason"):
            return str(body["reason"])[:200]
    except ValueError:
        pass
    return resp.text[:200].strip()


def retry_after_seconds(reason: str, header: str | None, now: datetime) -> int:
    """How long to stay away after a 429, from Open-Meteo's reason ("Minutely / Hourly / Daily
    API request limit exceeded"), else its Retry-After header, else a minute."""
    text = reason.lower()
    if "daily" in text:
        nxt = (now + timedelta(days=1)).replace(hour=0, minute=0, second=0, microsecond=0)
        return max(1, int((nxt - now).total_seconds()))
    if "hourly" in text:
        nxt = (now + timedelta(hours=1)).replace(minute=0, second=0, microsecond=0)
        return max(1, int((nxt - now).total_seconds()))
    if "minutely" in text:
        return 60
    if header and header.strip().isdigit():
        return max(1, int(header.strip()))
    return DEFAULT_RATE_LIMIT_PAUSE_S


def register_rate_limit(resp: httpx.Response) -> int:
    """A quota 429 from any Open-Meteo API (also the elevation one): start the process-wide
    pause and return its length in seconds."""
    reason = _reason(resp)
    wait = retry_after_seconds(reason, resp.headers.get("Retry-After"), datetime.now(UTC))
    _pause(wait, reason)
    return wait


def _raise_for_status(resp: httpx.Response, what: str) -> None:
    status = resp.status_code
    if status < 400:
        return
    reason = _reason(resp)
    if status == 429 and "concurrent" in reason.lower():
        log.warning("Open-Meteo HTTP 429 (concurrent requests) for %s: retrying", what)
        raise _Transient(f"HTTP 429: {reason}")
    if status == 429:
        wait = register_rate_limit(resp)
        log.warning(
            "Open-Meteo rate limit (HTTP 429) for %s: %s. No more calls for %d s",
            what, reason or "no reason given", wait,
        )
        raise ProviderRateLimited(
            f"Open-Meteo HTTP 429 for {what}: {reason}", retry_after=wait, reason=reason
        )
    if status in RETRYABLE_STATUS:
        log.warning("Open-Meteo HTTP %s for %s: retrying", status, what)
        raise _Transient(f"HTTP {status}: {reason}")
    log.warning("Open-Meteo HTTP %s for %s: %s", status, what, reason)
    raise ProviderUnavailable(f"Open-Meteo HTTP {status} for {what}: {reason}")


# The HTTP clients, one per timeout, of the event loop they were opened in (a script or a test has
# a loop of its own; the server has one).
_clients: dict[float, httpx.AsyncClient] = {}
_clients_loop: asyncio.AbstractEventLoop | None = None


def _client(timeout: float) -> httpx.AsyncClient:
    """The shared client. One per request loaded the TLS certificates every time, and Python
    3.14.3 (Render's) was slow to free them: a night's cell refresh (850 requests) added 210 MB
    in a test, 30 MB with this one."""
    global _clients_loop
    loop = asyncio.get_running_loop()
    if loop is not _clients_loop:
        _clients.clear()
        _clients_loop = loop
    if timeout not in _clients:
        _clients[timeout] = httpx.AsyncClient(timeout=timeout)
    return _clients[timeout]


async def close_clients() -> None:
    """On shutdown."""
    for client in list(_clients.values()):
        await client.aclose()
    _clients.clear()


@retry(
    retry=retry_if_exception_type(_Transient),
    stop=stop_after_attempt(3),
    wait=wait_exponential(multiplier=1, min=2, max=10),
    reraise=True,
)
async def _send(url: str, params: dict, what: str, timeout: float) -> dict:
    left = rate_limit_pause()
    if left:  # also between retries: another request may have hit the quota meanwhile
        raise ProviderRateLimited(
            f"Open-Meteo paused for {left} s after a 429 ({_pause_reason})",
            retry_after=left, reason=_pause_reason,
        )
    try:
        resp = await _client(timeout).get(url, params=params)
    except httpx.HTTPError as exc:
        log.warning("Open-Meteo request failed for %s: %s", what, exc)
        raise _Transient(f"network error: {exc}") from exc
    _raise_for_status(resp, what)
    return resp.json()


async def _get_json(url: str, params: dict, what: str, timeout: float) -> dict:
    """GET with retries for transient failures. Every failure comes out as ProviderUnavailable
    (ProviderRateLimited for a quota 429), never as a raw httpx error."""
    try:
        return await _send(url, params, what, timeout)
    except _Transient as exc:
        raise ProviderUnavailable(f"Open-Meteo unavailable for {what}: {exc}") from exc
