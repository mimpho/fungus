"""
Weekly figures of the Meteo day bar: one bar per calendar week, for all of Catalonia.

Pure functions. A week runs Monday to Sunday (UTC days); the bar starts on the Monday
BAR_WEEKS_BACK weeks before the current week and ends on the last day with a figure. Each week
comes in two parts, `real` (before today) and `forecast` (today and later), so the current week
can be drawn split at today. A day without a figure never counts as zero.
Product rules: memory/observatory-meteo-plan.md, «Day selector».
"""
from collections.abc import Callable, Mapping, Sequence
from datetime import date, datetime, timedelta

from app.services.layer_probability import CellClimate, forecast_limit
from app.services.layer_rain import usable_days
from app.services.layer_temperature import Temperatures, usable_temperatures
from app.services.layer_wind import usable_wind

BAR_WEEKS_BACK = 26

Combine = Callable[[list[float]], float]
Part = Callable[[list], dict]  # the days of one part of a week -> what the answer says of them


def week_start(day: date) -> date:
    return day - timedelta(days=day.weekday())


def first_bar_day(today: date) -> date:
    """First day of the bar (and of a link's `dia`: the front end follows the same rule)."""
    return week_start(today) - timedelta(weeks=BAR_WEEKS_BACK)


def mean(values: list[float]) -> float:
    return sum(values) / len(values)


def _one_figure(combine: Combine) -> Part:
    return lambda values: {
        "days": len(values), "value": round(combine(values), 1) if values else None}


def _temperature_part(days: list[Temperatures]) -> dict:
    """The band of a part of a week: from its coldest day's minimum to its warmest day's
    maximum, with the mean of the averages as its line."""
    if not days:
        return {"days": 0, "value": None, "low": None, "high": None}
    return {
        "days": len(days),
        "value": round(mean([d.tavg for d in days]), 1),
        "low": round(min(d.tmin for d in days), 1),
        "high": round(max(d.tmax for d in days), 1),
    }


def weekly(
    daily: Mapping[date, float | None], today: date, end: date, combine: Combine
) -> list[dict]:
    """The weeks from `first_bar_day` to `end`, the last one cut there. `daily` holds one figure
    per day (missing or None = no figure); `combine` turns a part's days into its value (`sum`
    for rain, `mean` for conditions)."""
    return _weeks(daily, today, end, _one_figure(combine))


def _weeks(daily: Mapping, today: date, end: date, part: Part) -> list[dict]:
    out = []
    start = first_bar_day(today)
    while start <= end:
        last = min(start + timedelta(days=6), end)
        days = [start + timedelta(days=i) for i in range((last - start).days + 1)]
        found = [(d, daily.get(d)) for d in days]
        real = [v for d, v in found if v is not None and d < today]
        ahead = [v for d, v in found if v is not None and d >= today]
        out.append({
            "from": start.isoformat(),
            "to": last.isoformat(),
            "real": part(real),
            "forecast": part(ahead),
        })
        start += timedelta(days=7)
    return out


def weeks_answer(daily: Mapping[date, float | None], today: date, combine: Combine) -> dict:
    """What the endpoint says about a series: its range and its weeks. `max_date` is the last day
    with a figure inside the range (null with none); the weeks always reach today."""
    return _answer(daily, today, _one_figure(combine))


def temperature_weeks_answer(daily: Mapping[date, Temperatures], today: date) -> dict:
    """`weeks_answer` for the temperature: each part has `value` (mean of the daily averages),
    `low` and `high` (the lowest daily minimum and the highest daily maximum)."""
    return _answer(daily, today, _temperature_part)


def _wind_part(days: list[tuple[float, float]]) -> dict:
    """A part of a week: the mean of the daily means as its line, and the highest daily gust as
    the top of its band."""
    if not days:
        return {"days": 0, "value": None, "high": None}
    return {
        "days": len(days),
        "value": round(mean([m for m, _ in days]), 1),
        "high": round(max(g for _, g in days), 1),
    }


def wind_weeks_answer(daily: Mapping[date, tuple[float, float]], today: date) -> dict:
    """`weeks_answer` for the wind: each part has `value` (mean of the daily mean winds) and
    `high` (the highest daily gust)."""
    return _answer(daily, today, _wind_part)


def _answer(daily: Mapping, today: date, part: Part) -> dict:
    first, limit = first_bar_day(today), forecast_limit(today)
    known = [d for d, v in daily.items() if v is not None and first <= d <= limit]
    reach = max(known, default=None)
    return {
        "first_date": first.isoformat(),
        "forecast_from": today.isoformat(),
        "max_date": reach.isoformat() if reach else None,
        "weeks": _weeks(daily, today, max(reach or today, today), part),
    }


def rain_daily(
    cells: Sequence[CellClimate], today: date, fresh_since: datetime | None
) -> dict[date, float]:
    """{day: rain of all Catalonia in mm}: the mean over the cells that have the day, with the
    rain layer's own rules for what counts as a day (`usable_days`). A day no cell has is
    absent."""
    totals: dict[date, list[float]] = {}
    for c in cells:
        days = usable_days(c.rows, today, fresh_since)
        for day, mm in (days.past | days.ahead).items():
            entry = totals.setdefault(day, [0.0, 0])
            entry[0] += mm
            entry[1] += 1
    return {day: total / count for day, (total, count) in totals.items()}


def temperature_daily(
    cells: Sequence[CellClimate], today: date, fresh_since: datetime | None
) -> dict[date, Temperatures]:
    """{day: temperatures of all Catalonia}: the mean over the cells that have the day of each
    of the three, at their mean elevations, with the temperature layer's own rules for what
    counts as a day and no estimate. A day no cell has is absent."""
    totals: dict[date, list] = {}
    for c in cells:
        days = usable_temperatures(c.rows, today, fresh_since)
        for day, temps in (days.past | days.ahead).items():
            entry = totals.setdefault(day, [0.0, 0.0, 0.0, 0])
            for i, value in enumerate(temps):
                entry[i] += value
            entry[3] += 1
    return {
        day: Temperatures(*(total / count for total in sums))
        for day, (*sums, count) in totals.items()
    }


def wind_daily(
    cells: Sequence[CellClimate], today: date, fresh_since: datetime | None
) -> dict[date, tuple[float, float]]:
    """{day: (mean wind, maximum gust) of all Catalonia}: the means over the cells that have the
    day, with the wind layer's own rules for what counts as a day and no estimate. A day fewer
    than half of the cells have is absent: a cell loaded after the capture started brings months
    of history, and it must not speak for all of Catalonia."""
    totals: dict[date, list] = {}
    for c in cells:
        days = usable_wind(c.rows, today, fresh_since)
        for day, wind in (days.past | days.ahead).items():
            entry = totals.setdefault(day, [0.0, 0.0, 0])
            entry[0] += wind.mean
            entry[1] += wind.gust
            entry[2] += 1
    return {
        day: (speed / count, gust / count)
        for day, (speed, gust, count) in totals.items()
        if count * 2 >= len(cells)
    }
