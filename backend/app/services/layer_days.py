"""
What the layers that show stored figures share: rain and temperature.

Pure functions. Which past rows say what happened, and how much each cell around a gap counts
when its figure is estimated. Product rules: memory/observatory-meteo-plan.md.
"""
import math
from collections.abc import Sequence
from datetime import UTC
from typing import Any

from app.services.cell_discovery import Grid
from app.services.layer_probability import FORECAST_MAX_AGE_DAYS, CellClimate

# How many cells with the figure are needed around a gap to estimate it
MIN_NEIGHBOURS = 3
# Neighbour reach, in half-cells (1 = from a centre to its own edge): the ring around a cell,
# whose sides are 2 away and whose diagonals are 2.83 away
NEIGHBOUR_REACH = 3.0


def _downloaded_ahead(row: Any) -> int | None:
    """For a past row: None if it says what happened (the archive, or a forecast-API row
    downloaded once its day was over, in UTC), else how many days before the end of its day it
    was downloaded (0 = during the day itself)."""
    if row.source != "forecast" or row.fetched_at is None:
        return None
    ahead = (row.date - row.fetched_at.astimezone(UTC).date()).days
    return None if ahead < 0 else ahead


def past_day(row: Any) -> tuple[bool, bool]:
    """(usable, provisional) for a past row. One downloaded on its day or up to
    FORECAST_MAX_AGE_DAYS before still counts, as provisional: it is as it was forecast. An
    older one does not: a forecast never refreshed is not what happened."""
    ahead = _downloaded_ahead(row)
    if ahead is None:
        return True, False
    usable = ahead <= FORECAST_MAX_AGE_DAYS
    return usable, usable


def near_cells[T](
    target: CellClimate, known: Sequence[tuple[CellClimate, T]], grid: Grid
) -> list[tuple[float, CellClimate, T]] | None:
    """The cells of `known` ((cell, its figure)) around `target`, as (weight, cell, figure) with
    weight 1 / distance². None with fewer than MIN_NEIGHBOURS. Only measured cells are to be
    passed in: an estimate never feeds another one, so the middle of a large hole stays empty."""
    half_lon = grid.half_lon(target.lat)
    near = []
    for cell, figure in known:
        distance = math.hypot(
            (cell.lat - target.lat) / grid.half_lat, (cell.lon - target.lon) / half_lon
        )
        if 0 < distance <= NEIGHBOUR_REACH:
            near.append((1 / distance**2, cell, figure))
    return near if len(near) >= MIN_NEIGHBOURS else None
