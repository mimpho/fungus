"""
Temperature layer of the interactive map: the air temperature of every stored cell on one day.

Pure functions. The figures are the stored minimum, average and maximum, which are those of the
cell's mean elevation: nothing is corrected here. The map shifts each pixel to its own elevation
with the rate the answer carries (the one the point's series uses), so the three come together.
A day counts under the rules of the rain layer: a past day is what happened when its row was
downloaded after it ended, one downloaded shortly before still counts and the answer says it
includes forecast (`includes_forecast`), and today and later come from the stored forecast while
it is continuous and recent. A day lacking one of the three temperatures is missing for all.
A cell without the day is estimated from the cells around it when enough of them have it, taken
at sea level and brought back to its elevation, and has no data otherwise.
Product rules: memory/observatory-meteo-plan.md, «Cut 2 — Temperature».
"""
from collections.abc import Sequence
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from typing import Any, NamedTuple

from app.services.cell_discovery import Grid, build_grid
from app.services.elevation_correction import TEMP_LAPSE_C_PER_100M
from app.services.layer_days import near_cells, past_day
from app.services.layer_probability import CellClimate, cell_dict, forecast_limit, window_fields
from app.services.point_series import forecast_chain

# Days read before the one asked, so that the last day with data is still found when the daily
# refresh has not run for weeks
HISTORY_MARGIN_DAYS = 30

_LAPSE_C_PER_M = TEMP_LAPSE_C_PER_100M / 100


class Temperatures(NamedTuple):
    """Air temperature of one day, °C."""

    tmin: float
    tavg: float
    tmax: float


_NO_FIGURES = dict.fromkeys(Temperatures._fields)


def history_since(today: date, on: date | None) -> date:
    """First day of history worth reading to answer `on` (default: the last day with data)."""
    return min(on or today, today) - timedelta(days=HISTORY_MARGIN_DAYS)


def _temperatures(row: Any) -> Temperatures | None:
    values = (row.temp_min_c, row.temp_avg_c, row.temp_max_c)
    if any(v is None for v in values):
        return None
    return Temperatures(*(float(v) for v in values))


@dataclass(frozen=True)
class _CellDays:
    """The days of a cell that can be shown."""

    past: dict[date, Temperatures]
    ahead: dict[date, Temperatures]  # today and later, from the forecast
    provisional: frozenset[date]  # past days still as they were forecast


def usable_temperatures(
    rows: Sequence[Any], today: date, fresh_since: datetime | None
) -> _CellDays:
    past: dict[date, Temperatures] = {}
    provisional = set()
    for r in rows:
        if r.date >= today:
            continue
        usable, as_forecast = past_day(r)
        if not usable or (temps := _temperatures(r)) is None:
            continue
        past[r.date] = temps
        if as_forecast:
            provisional.add(r.date)
    ahead = {
        d.date: Temperatures(d.temp_min_c, d.temp_avg_c, d.temp_max_c)
        for d in forecast_chain(rows, today, forecast_limit(today), fresh_since)
    }
    return _CellDays(past, ahead, frozenset(provisional))


def _estimate(
    target: CellClimate, measured: Sequence[tuple[CellClimate, Temperatures]], grid: Grid
) -> Temperatures | None:
    """Weighted mean of the cells around `target`, each taken at sea level, brought back to the
    elevation of `target`: otherwise a summit's gap would take the valleys' warmth."""
    near = near_cells(target, measured, grid)
    if near is None:
        return None
    total = sum(w for w, _, _ in near)
    return Temperatures(*(
        sum(w * (t[i] + _LAPSE_C_PER_M * c.elevation_m) for w, c, t in near) / total
        - _LAPSE_C_PER_M * target.elevation_m
        for i in range(len(Temperatures._fields))
    ))


def temperature_layer(
    cells: Sequence[CellClimate],
    today: date,
    on: date | None = None,
    fresh_since: datetime | None = None,
) -> dict:
    """Temperature of every cell on `on` (default: the last past day with data; up to
    FORECAST_LAYER_DAYS after `today`, from the forecast), at each cell's mean elevation.

    Each cell has `status`: "measured" (its own `tmin`, `tavg` and `tmax`), "estimated" (they
    come from the cells around it) or "no_data" (the three null). `lapse_c_per_100m` is how much
    the air cools with height. `includes_forecast` and `basis` as in the rain layer."""
    usable = {c.id: usable_temperatures(c.rows, today, fresh_since) for c in cells}
    last = max((d for u in usable.values() for d in u.past), default=None)
    reach = max((d for u in usable.values() for d in (*u.past, *u.ahead)), default=None)
    ref = (min(on, reach) if reach else None) if on else last

    found: dict[str, Temperatures] = {}
    includes_forecast = ref is not None and ref >= today
    for c in cells:
        days = usable[c.id]
        if (temps := (days.past | days.ahead).get(ref)) is not None:
            found[c.id] = temps
            includes_forecast |= ref in days.provisional
    measured = [(c, found[c.id]) for c in cells if c.id in found]
    grid = build_grid((c.lat, c.lon) for c in cells)

    out = []
    for c in cells:
        temps, status = found.get(c.id), "measured"
        if temps is None:
            temps = None if grid is None else _estimate(c, measured, grid)
            status = "no_data" if temps is None else "estimated"
        figures = _NO_FIGURES if temps is None else {
            name: round(value, 1) for name, value in temps._asdict().items()
        }
        out.append(cell_dict(c, grid, status=status, **figures))

    return {
        **window_fields(ref, last, reach, today, on),
        "includes_forecast": bool(includes_forecast),
        "lapse_c_per_100m": TEMP_LAPSE_C_PER_100M,
        "cells": out,
    }
