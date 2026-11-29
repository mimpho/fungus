"""Rows for the tests of the point's date rules (observed days, then a stored forecast)."""
from datetime import UTC, datetime, timedelta
from types import SimpleNamespace

from tests.unit.test_point_series import TODAY, _rows

FRESH = datetime(2026, 10, 14, 6, 0, tzinfo=UTC)  # fetched this morning
STALE = datetime(2026, 10, 11, 23, 59, tzinfo=UTC)  # one minute before the freshness limit
YESTERDAY = TODAY - timedelta(days=1)


def day(ahead: int):
    return TODAY + timedelta(days=ahead)


def forecast(n=16, today=TODAY, skip=(), fetched=FRESH):
    """`n` forecast days from `today`, unlike the observed ones (cooler, rain on the third day)
    so a figure that reads them by mistake changes."""
    return [
        SimpleNamespace(
            date=today + timedelta(days=i), temp_max_c=17.0, temp_min_c=6.0 + i * 0.1,
            temp_avg_c=11.0, soil_temp_c=12.0, precipitation_mm=25.0 if i == 2 else 0.0,
            humidity_pct=88, wind_kmh=14, fetched_at=fetched,
        )
        for i in range(n)
        if today + timedelta(days=i) not in skip
    ]


# name -> (rows, asked date, date answered, max_date, clamped)
CASES = {
    "today": (lambda: _rows() + forecast(), day(0), day(0), day(7), False),
    "a week ahead": (lambda: _rows() + forecast(), day(7), day(7), day(7), False),
    "past the reach": (lambda: _rows() + forecast(), day(12), day(7), day(7), True),
    "a gap": (lambda: _rows() + forecast(skip={day(3)}), day(5), day(2), day(2), True),
    "a stale forecast": (
        lambda: _rows() + forecast(fetched=STALE), day(2), YESTERDAY, YESTERDAY, True),
    "yesterday missing": (
        lambda: _rows(last=day(-2)) + forecast(), day(2), day(-2), day(-2), True),
    "a day the stale cell lacks": (
        lambda: _rows(last=day(-3)) + forecast(), day(-1), day(-3), day(-3), True),
}


def as_if_observed(rows, until):
    """The same rows up to `until`, to be read the day after it: what a forecast day must score."""
    return [r for r in rows if r.date <= until]
