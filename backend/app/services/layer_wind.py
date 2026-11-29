"""
Wind layer of the interactive map: every stored cell's wind on one day.

Pure functions. The figures are the day's mean wind and its maximum gust (km/h, 10 m) and the
dominant direction (degrees the wind comes from). Nothing is corrected by altitude. A day counts
under the rules of the rain layer: a past day is what happened when its row was downloaded after
it ended, one downloaded shortly before still counts and the answer says it includes forecast
(`includes_forecast`), and today and later come from the stored forecast while it is continuous
and recent. A day lacking one of the three figures is missing for all: days stored before the
cells kept them have none, and the daily maximum never stands in for them. A cell without the
day is estimated from the cells around it when enough of them have it, and has no data otherwise.
Product rules: memory/observatory-meteo-plan.md, «Cut 3 — Wind».
"""
import math
from collections.abc import Sequence
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from typing import Any, NamedTuple

from app.services.cell_discovery import Grid, build_grid
from app.services.layer_days import near_cells, past_day
from app.services.layer_probability import CellClimate, cell_dict, forecast_limit, window_fields
from app.services.point_series import forecast_chain

# Days read before the one asked, so that the last day with data is still found when the daily
# refresh has not run for weeks
HISTORY_MARGIN_DAYS = 30
# Directions are averaged as unit vectors. When the weighted mean is shorter than this they
# nearly cancel out, and no direction is given
VARIABLE_BELOW = 0.2


class Wind(NamedTuple):
    """One day's wind: km/h, and the degrees it comes from (None where an estimate's
    neighbours blow against each other)."""

    mean: float
    gust: float
    dir: int | None


_NO_FIGURES = dict.fromkeys(Wind._fields)


def history_since(today: date, on: date | None) -> date:
    """First day of history worth reading to answer `on` (default: the last day with data)."""
    return min(on or today, today) - timedelta(days=HISTORY_MARGIN_DAYS)


def _wind(row: Any) -> Wind | None:
    values = (row.wind_mean_kmh, row.wind_gust_kmh, row.wind_dir_deg)
    return None if any(v is None for v in values) else Wind(*values)


@dataclass(frozen=True)
class _CellDays:
    """The days of a cell that can be shown."""

    past: dict[date, Wind]
    ahead: dict[date, Wind]  # today and later, from the forecast
    provisional: frozenset[date]  # past days still as they were forecast


def usable_wind(rows: Sequence[Any], today: date, fresh_since: datetime | None) -> _CellDays:
    past: dict[date, Wind] = {}
    provisional = set()
    ahead_rows: dict[date, Any] = {}
    for r in rows:
        if r.date >= today:
            ahead_rows[r.date] = r
            continue
        usable, as_forecast = past_day(r)
        if not usable or (wind := _wind(r)) is None:
            continue
        past[r.date] = wind
        if as_forecast:
            provisional.add(r.date)
    # The forecast's continuity is that of the other layers (`forecast_chain`), which does not
    # look at the wind detail: a day without it is missing, and the days after it still count
    ahead = {
        d.date: wind
        for d in forecast_chain(rows, today, forecast_limit(today), fresh_since)
        if (wind := _wind(ahead_rows[d.date])) is not None
    }
    return _CellDays(past, ahead, frozenset(provisional))


def _mean_direction(weighted: Sequence[tuple[float, int]]) -> int | None:
    """Weighted mean of directions as unit vectors, never of degrees (350 and 10 give 0)."""
    total = sum(w for w, _ in weighted)
    x = sum(w * math.sin(math.radians(d)) for w, d in weighted) / total
    y = sum(w * math.cos(math.radians(d)) for w, d in weighted) / total
    if math.hypot(x, y) < VARIABLE_BELOW:
        return None
    return round(math.degrees(math.atan2(x, y))) % 360


def _estimate(
    target: CellClimate, measured: Sequence[tuple[CellClimate, Wind]], grid: Grid
) -> Wind | None:
    near = near_cells(target, measured, grid)
    if near is None:
        return None
    total = sum(w for w, _, _ in near)
    return Wind(
        sum(w * wind.mean for w, _, wind in near) / total,
        sum(w * wind.gust for w, _, wind in near) / total,
        _mean_direction([(w, wind.dir) for w, _, wind in near]),
    )


def wind_layer(
    cells: Sequence[CellClimate],
    today: date,
    on: date | None = None,
    fresh_since: datetime | None = None,
) -> dict:
    """Wind of every cell on `on` (default: the last past day with data; up to
    FORECAST_LAYER_DAYS after `today`, from the forecast).

    Each cell has `status`: "measured" (its own `mean`, `gust` and `dir`), "estimated" (they
    come from the cells around it; `dir` is null when those nearly cancel out) or "no_data" (the
    three null). `includes_forecast` and `basis` as in the rain layer."""
    usable = {c.id: usable_wind(c.rows, today, fresh_since) for c in cells}
    last = max((d for u in usable.values() for d in u.past), default=None)
    reach = max((d for u in usable.values() for d in (*u.past, *u.ahead)), default=None)
    ref = (min(on, reach) if reach else None) if on else last

    found: dict[str, Wind] = {}
    includes_forecast = ref is not None and ref >= today
    for c in cells:
        days = usable[c.id]
        if (wind := (days.past | days.ahead).get(ref)) is not None:
            found[c.id] = wind
            includes_forecast |= ref in days.provisional
    measured = [(c, found[c.id]) for c in cells if c.id in found]
    grid = build_grid((c.lat, c.lon) for c in cells)

    out = []
    for c in cells:
        wind, status = found.get(c.id), "measured"
        if wind is None:
            wind = None if grid is None else _estimate(c, measured, grid)
            status = "no_data" if wind is None else "estimated"
        figures = _NO_FIGURES if wind is None else {
            "mean": round(wind.mean, 1), "gust": round(wind.gust, 1), "dir": wind.dir}
        out.append(cell_dict(c, grid, status=status, **figures))

    return {
        **window_fields(ref, last, reach, today, on),
        "includes_forecast": bool(includes_forecast),
        "cells": out,
    }
