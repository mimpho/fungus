"""
How far ahead a date can be asked, and what an answer says about it. Shared by the map's layers
and by a point's thermometer, species, forecast and calendar, so they follow one rule (the other
half of it, which forecast days count, is point_series.forecast_chain).
"""
from datetime import UTC, date, datetime, time, timedelta

# How far ahead a date may be asked: today + 7. The cells store 16 forecast days, but the
# further the day the less a score means, so dates stop where the forecast is still useful.
FORECAST_LAYER_DAYS = 7
# A forecast older than this (in UTC days) is not shown as one: the daily refresh did not reach
# the cell. By whole days, so the answer does not change within a day and stays cacheable.
FORECAST_MAX_AGE_DAYS = 2


def forecast_limit(today: date) -> date:
    """Last day that may be asked for."""
    return today + timedelta(days=FORECAST_LAYER_DAYS)


def forecast_fresh_since(today: date) -> datetime:
    """A forecast row fetched before this instant (UTC midnight, FORECAST_MAX_AGE_DAYS before
    `today`) is too old to count."""
    return datetime.combine(today - timedelta(days=FORECAST_MAX_AGE_DAYS), time.min, tzinfo=UTC)


def window_fields(
    ref: date | None, last: date | None, reach: date | None, today: date, on: date | None
) -> dict:
    """What the answer says about the days it can show: `date` (the one scored), the last
    observed day, the last scorable one, where the forecast starts and whether `date` is one."""
    iso = lambda d: d.isoformat() if d else None  # noqa: E731
    return {
        "date": iso(ref),
        "last_data_date": iso(last),
        "max_date": iso(reach),
        "forecast_from": today.isoformat(),
        "basis": None if ref is None else ("forecast" if ref >= today else "real"),
        "clamped": bool(on and reach and on > reach),
    }
