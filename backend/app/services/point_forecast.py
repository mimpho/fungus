"""
Forecast of a point: the weather the cell's stored forecast announces, shifted to the point.

The cell keeps the Open-Meteo forecast (16 days from today). This returns it day by day, with the
same altitude correction as the series and the calendar (air temperature and humidity; rain and
wind stay the cell's regional value), under the rule of the map's layers: only a recent one, with
no gaps from today and with yesterday observed (point_series.forecast_chain). No score here: it
is the weather, the score of those days is the calendar's.
"""
from collections.abc import Sequence
from datetime import date, timedelta
from typing import Any

from app.services.forecast_window import forecast_fresh_since
from app.services.point_series import prepare_climate
from app.services.scoring_v2 import ClimateDay

FORECAST_DAYS = 16


def build_forecast(
    rows: Sequence[Any],
    today: date,
    cell_elevation_m: float | None,
    point_elevation_m: float | None,
) -> dict:
    """The forecast days from `today` on (at most 16), oldest first. Empty when there is none that
    can be used."""
    prepared = prepare_climate(
        rows, today, cell_elevation_m, point_elevation_m,
        today + timedelta(days=FORECAST_DAYS - 1), forecast_fresh_since(today),
    )
    days = [] if prepared is None else [d for d in prepared[0] if d.date >= today]
    # The chance of rain is the cell's, as the rain is: it does not change with the altitude
    chance = {r.date: getattr(r, "precip_prob_pct", None) for r in rows}
    return {
        "from": today.isoformat(),
        "forecast_days": len(days),
        "days": [_entry(d, chance.get(d.date)) for d in days],
    }


def _entry(d: ClimateDay, chance: int | None) -> dict:
    return {
        "date": d.date.isoformat(),
        "temp_max_c": round(d.temp_max_c, 1),
        "temp_min_c": round(d.temp_min_c, 1),
        "temp_avg_c": round(d.temp_avg_c, 1),
        "precipitation_mm": round(d.precipitation_mm, 1),
        "precip_prob_pct": chance,
        "humidity_pct": round(d.humidity_pct),
        "wind_kmh": round(d.wind_kmh),
    }
