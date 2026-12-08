"""The climate of the map's scoring layers as arrays, for the numpy engine (F4b of
memory/observatory-free-speed-plan.md).

The Python path reads ~65,000 rows, builds a `ClimateDay` for each and keeps the usable ones
(`point_series.prepare_climate`); on Render's 0.1 CPU that alone is seconds. Here the database
sends one row per cell with every column as an array (`climate_arrays_statement`), and the usable
days are picked with the same rules, without building an object per day:

- the observed part: the complete days before `today` (a day with any value missing is a gap);
- then, only when the last of them is yesterday and the caller asks for it, the stored forecast
  from `today` to `forecast_until`, day after day while each one is there, complete and fresh
  (`point_series.forecast_chain`).

The values are the same floats: the numeric columns are cast to float8 in the query, which rounds
as Python's `float(Decimal)` does.
"""
from __future__ import annotations

from bisect import bisect_left
from collections.abc import Sequence
from dataclasses import dataclass
from datetime import date, datetime, timedelta

import numpy as np

# The values the model reads, in ClimateDay's order
FIELDS = (
    "temp_max_c", "temp_min_c", "temp_avg_c", "soil_temp_c",
    "precipitation_mm", "humidity_pct", "wind_kmh",
)


@dataclass(frozen=True)
class CellArrays:
    """A cell's stored rows as read: dates ascending, each field as a float array (NaN where the
    row has no value), and the `fetched_at` of every row (to judge the forecast's freshness)."""

    dates: list[date]
    values: dict[str, np.ndarray]
    fetched_at: list[datetime | None]

    @classmethod
    def from_row(cls, row) -> CellArrays:
        """From a row of `climate_arrays_statement`."""
        return cls(
            list(row.date),
            {f: np.array(getattr(row, f), dtype=float) for f in FIELDS},
            list(row.fetched_at),
        )

    @classmethod
    def from_rows(cls, rows: Sequence) -> CellArrays:
        """From day rows (any objects with the climate_cell_history names), for the callers and
        tests that hold rows: one per date, the last one wins, as a dict by date would."""
        by_date = {r.date: r for r in rows}
        days = sorted(by_date)
        ordered = [by_date[d] for d in days]

        def value(r, f):
            v = getattr(r, f, None)
            return np.nan if v is None else float(v)

        return cls(
            days,
            {f: np.array([value(r, f) for r in ordered], dtype=float) for f in FIELDS},
            [getattr(r, "fetched_at", None) for r in ordered],
        )


@dataclass(frozen=True)
class CellDays:
    """The usable days of a cell (what `prepare_climate` returns, at the cell's own elevation):
    dates ascending, gaps allowed, and each field's values on them."""

    dates: list[date]
    values: dict[str, np.ndarray]

    def window(self, start: date, end: date) -> CellDays:
        """The days in [start, end]."""
        lo, hi = bisect_left(self.dates, start), bisect_left(self.dates, end + timedelta(days=1))
        return CellDays(self.dates[lo:hi], {f: v[lo:hi] for f, v in self.values.items()})

    def __len__(self) -> int:
        return len(self.dates)


def prepare_arrays(
    cell: CellArrays,
    today: date,
    forecast_until: date | None = None,
    fresh_since: datetime | None = None,
) -> CellDays | None:
    """`prepare_climate(rows, today, elevation, None, forecast_until, fresh_since)` over arrays:
    the usable days, or None when there is no observed one."""
    dates = cell.dates
    complete = ~np.isnan(np.vstack([cell.values[f] for f in FIELDS])).any(axis=0)
    past = bisect_left(dates, today)
    keep = np.flatnonzero(complete[:past]).tolist()
    if not keep:
        return None
    if forecast_until is not None and dates[keep[-1]] == today - timedelta(days=1):
        ahead: dict[date, int] = {}
        for i in range(past, len(dates)):
            if dates[i] > forecast_until:
                break
            fetched = cell.fetched_at[i]
            if fresh_since is not None and fetched is not None and fetched < fresh_since:
                continue
            if complete[i]:
                ahead[dates[i]] = i
        day = today
        while day <= forecast_until and day in ahead:
            keep.append(ahead[day])
            day += timedelta(days=1)
    return CellDays([dates[i] for i in keep], {f: v[keep] for f, v in cell.values.items()})


def days_of(climate_days: Sequence) -> CellDays:
    """CellDays from a list of ClimateDay (what prepare_climate returns)."""
    return CellDays(
        [d.date for d in climate_days],
        {f: np.array([getattr(d, f) for d in climate_days], dtype=float) for f in FIELDS},
    )
