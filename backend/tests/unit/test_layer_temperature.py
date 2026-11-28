"""Temperature layer: the day's air temperature per stored cell. Pure, no DB.

Scenarios T1.1-T1.7 of memory/observatory-meteo-plan.md («Cut 2 — Temperature»).
"""
from datetime import UTC, datetime, time, timedelta
from decimal import Decimal
from types import SimpleNamespace

import pytest

from app.services.elevation_correction import TEMP_LAPSE_C_PER_100M
from app.services.layer_probability import CellClimate, forecast_fresh_since, forecast_limit
from app.services.layer_temperature import history_since, temperature_layer
from tests.unit.test_point_series import TODAY

REF = TODAY - timedelta(days=1)  # last past day
FROM = forecast_fresh_since(TODAY)
VALUES = ("tmin", "tavg", "tmax")


def _at(d, hour=0, minute=40):
    return datetime.combine(d, time(hour, minute), tzinfo=UTC)


def _row(d, temps=(8.0, 13.0, 18.0), source="archive", fetched=None):
    """A stored day, (minimum, average, maximum). By default it was downloaded the night after
    it ended."""
    tmin, tavg, tmax = temps
    return SimpleNamespace(
        date=d, temp_min_c=tmin, temp_avg_c=tavg, temp_max_c=tmax, soil_temp_c=12.0,
        precipitation_mm=1.0, humidity_pct=80, wind_kmh=8, source=source,
        fetched_at=fetched if fetched is not None else _at(d + timedelta(days=1)),
    )


def _past(n=30, temps=(8.0, 13.0, 18.0), skip=()):
    days = (REF - timedelta(days=i) for i in range(n))
    return [_row(d, temps) for d in days if d not in skip]


def _forecast(n=16, temps=(4.0, 9.0, 14.0), skip=(), fetched=None):
    days = (TODAY + timedelta(days=i) for i in range(n))
    return [
        _row(d, temps, "forecast", fetched or _at(TODAY)) for d in days if d not in skip
    ]


def _cell(cid, i, j, rows, elevation=600.0):
    return CellClimate(cid, 41.60 + 0.07 * i, 2.00 + 0.127 * j, elevation, rows)


def _block(size=3, rows_of=None, elevation_of=None):
    """A size x size block of cells named «ij», so the grid gives their size."""
    return [
        _cell(f"{i}{j}", i, j, rows_of(i, j) if rows_of else _past(),
              elevation_of(i, j) if elevation_of else 600.0)
        for i in range(size)
        for j in range(size)
    ]


def _layer(cells, on=None, fresh_since=FROM):
    return temperature_layer(cells, TODAY, on, fresh_since)


def _by_id(result):
    return {c["id"]: c for c in result["cells"]}


def _temps(cell):
    return tuple(cell[v] for v in VALUES)


def _one(rows, **kw):
    return _layer([_cell("a", 0, 0, rows)], **kw)["cells"][0]


class TestStoredDay:
    """T1.1"""

    def test_a_cell_carries_its_stored_figures_uncorrected_whatever_its_elevation(self):
        r = _layer([_cell("a", 0, 0, _past(temps=(-3.4, 1.2, 6.8)), elevation=2300.0)])
        got = r["cells"][0]
        assert got["status"] == "measured" and _temps(got) == (-3.4, 1.2, 6.8)
        assert got["elevation_m"] == 2300
        assert r["lapse_c_per_100m"] == TEMP_LAPSE_C_PER_100M

    def test_the_database_s_decimals_come_out_as_numbers(self):
        rows = _past(temps=(Decimal("8.1"), Decimal("13.2"), Decimal("18.3")))
        got = _one(rows)
        assert _temps(got) == (8.1, 13.2, 18.3)
        assert all(type(got[v]) is float for v in VALUES)

    def test_it_is_one_day_the_one_asked(self):
        on = REF - timedelta(days=3)
        rows = _past()
        rows[3] = _row(on, (1.0, 2.0, 3.0))
        r = _layer([_cell("a", 0, 0, rows)], on)
        assert _temps(r["cells"][0]) == (1.0, 2.0, 3.0) and r["date"] == on.isoformat()

    def test_every_cell_says_where_it_is(self):
        got = _by_id(_layer(_block()))["11"]
        assert set(got) == {
            "id", "lat", "lon", "half_lat", "half_lon", "elevation_m", "status", *VALUES}
        assert got["half_lat"] > 0 and got["half_lon"] > 0

    def test_without_cells_it_answers_empty(self):
        r = _layer([])
        assert r["cells"] == [] and r["date"] is None and r["basis"] is None
        assert r["clamped"] is False and r["includes_forecast"] is False

    def test_the_history_it_asks_for_has_room_to_spare(self):
        assert history_since(TODAY, None) <= TODAY - timedelta(days=30)
        on = TODAY - timedelta(days=150)
        assert history_since(TODAY, on) <= on - timedelta(days=30)
        assert history_since(TODAY, TODAY + timedelta(days=5)) == history_since(TODAY, None)


class TestDates:
    """T1.2"""

    def _cells(self, n=16):
        return [_cell("a", 0, 0, [*_past(), *_forecast(n=n)])]

    def test_without_a_date_it_is_the_last_past_day(self):
        r = _layer(self._cells())
        assert r["date"] == r["last_data_date"] == REF.isoformat()
        assert r["basis"] == "real" and r["includes_forecast"] is False
        assert r["forecast_from"] == TODAY.isoformat()
        assert r["max_date"] == forecast_limit(TODAY).isoformat()

    @pytest.mark.parametrize("ahead", [0, 3])
    def test_from_today_on_it_is_the_forecast_and_says_so(self, ahead):
        r = _layer(self._cells(), TODAY + timedelta(days=ahead))
        assert _temps(r["cells"][0]) == (4.0, 9.0, 14.0)
        assert r["basis"] == "forecast" and r["includes_forecast"] is True

    def test_a_date_beyond_a_week_ahead_is_limited_and_says_so(self):
        r = _layer(self._cells(), TODAY + timedelta(days=12))
        assert r["date"] == forecast_limit(TODAY).isoformat() and r["clamped"] is True

    def test_a_date_beyond_every_forecast_is_limited_to_the_last_one(self):
        r = _layer(self._cells(n=3), TODAY + timedelta(days=6))
        assert r["date"] == r["max_date"] == (TODAY + timedelta(days=2)).isoformat()
        assert r["clamped"] is True and r["cells"][0]["status"] == "measured"


class TestPastDays:
    """T1.3: rain's download rule."""

    def _two_cells(self, fetched):
        rows = _past()
        rows[0] = _row(REF, (5.0, 6.0, 7.0), "forecast", fetched)
        return [_cell("a", 0, 0, rows), _cell("b", 0, 1, _past())]

    def test_a_forecast_row_downloaded_after_its_day_counts_and_is_not_flagged(self):
        r = _layer(self._two_cells(_at(TODAY)), REF)
        assert _temps(_by_id(r)["a"]) == (5.0, 6.0, 7.0) and r["includes_forecast"] is False

    @pytest.mark.parametrize("days_before", [0, 1, 2])
    def test_one_downloaded_shortly_before_it_ended_counts_and_is_flagged(self, days_before):
        r = _layer(self._two_cells(_at(REF - timedelta(days=days_before))), REF)
        assert _by_id(r)["a"]["status"] == "measured" and r["includes_forecast"] is True
        assert r["basis"] == "real" and r["last_data_date"] == REF.isoformat()

    def test_one_downloaded_three_days_before_is_missing_and_flags_nothing(self):
        r = _layer(self._two_cells(_at(REF - timedelta(days=3))), REF)
        assert _by_id(r)["a"]["status"] == "no_data" and r["includes_forecast"] is False
        assert _by_id(r)["b"]["status"] == "measured"

    def test_a_provisional_day_that_is_not_shown_flags_nothing(self):
        r = _layer(self._two_cells(_at(REF)), REF - timedelta(days=1))
        assert r["includes_forecast"] is False


class TestBrokenForecast:
    """T1.4"""

    def _cells(self, rows):
        return [_cell("a", 0, 0, [*_past(), *rows]),
                _cell("b", 0, 1, [*_past(), *_forecast()])]

    def test_a_stale_forecast_does_not_count(self):
        old = _forecast(fetched=FROM - timedelta(hours=1))
        got = _by_id(_layer(self._cells(old), TODAY))
        assert got["a"]["status"] == "no_data" and _temps(got["a"]) == (None, None, None)
        assert got["b"]["status"] == "measured"

    def test_a_hole_spoils_the_days_after_it(self):
        holed = _forecast(skip=(TODAY + timedelta(days=1),))
        got = _by_id(_layer(self._cells(holed), TODAY + timedelta(days=3)))
        assert got["a"]["status"] == "no_data" and got["b"]["status"] == "measured"


class TestMissingValue:
    """T1.5"""

    @pytest.mark.parametrize("column", ["temp_min_c", "temp_avg_c", "temp_max_c"])
    def test_with_one_temperature_null_the_cell_misses_the_three(self, column):
        rows = _past()
        setattr(rows[0], column, None)
        r = _layer([_cell("a", 0, 0, rows), _cell("b", 0, 1, _past())], REF)
        got = _by_id(r)["a"]
        assert got["status"] == "no_data" and _temps(got) == (None, None, None)


class TestGaps:
    """T1.6 and T1.7"""

    GAP = REF
    K = TEMP_LAPSE_C_PER_100M / 100

    def _rows_of(self, temps_of, missing=()):
        def rows_of(i, j):
            skip = (self.GAP,) if f"{i}{j}" in missing else ()
            return _past(temps=temps_of(i, j), skip=skip)

        return rows_of

    def test_neighbours_that_follow_the_rate_give_the_rate_s_figure_at_the_gap(self):
        def elevation(i, j):
            return 200.0 + 350.0 * i + 90.0 * j

        def temps(i, j):
            drop = self.K * elevation(i, j)
            return (10.0 - drop, 15.0 - drop, 20.0 - drop)

        cells = _block(rows_of=self._rows_of(temps, {"11"}), elevation_of=elevation)
        got = _by_id(_layer(cells, REF))["11"]
        assert got["status"] == "estimated"
        drop = self.K * elevation(1, 1)
        assert _temps(got) == (
            round(10.0 - drop, 1), round(15.0 - drop, 1), round(20.0 - drop, 1))

    def test_the_weighted_mean_is_taken_at_sea_level(self):
        # sides (distance 2, weight 1/4) at 1000 m, diagonals (distance² 8, weight 1/8) at 200 m
        sides = {"10", "12", "01", "21"}

        def elevation(i, j):
            return 1000.0 if f"{i}{j}" in sides else 500.0 if f"{i}{j}" == "11" else 200.0

        def temps(i, j):
            return (2.0, 4.0, 6.0) if f"{i}{j}" in sides else (8.0, 10.0, 12.0)

        cells = _block(rows_of=self._rows_of(temps, {"11"}), elevation_of=elevation)
        got = _by_id(_layer(cells, REF))["11"]

        def expected(side, diagonal):
            at_sea = ((side + self.K * 1000) * 1.0 + (diagonal + self.K * 200) * 0.5) / 1.5
            return round(at_sea - self.K * 500, 1)

        assert _temps(got) == (expected(2, 8), expected(4, 10), expected(6, 12))
        # a measured neighbour keeps its stored figures
        assert _temps(_by_id(_layer(cells, REF))["00"]) == (8.0, 10.0, 12.0)

    def test_with_two_neighbours_it_has_no_data(self):
        kept = {"00", "01"}
        missing = {f"{i}{j}" for i in range(3) for j in range(3)} - kept
        cells = _block(rows_of=self._rows_of(lambda i, j: (1.0, 2.0, 3.0), missing))
        got = _by_id(_layer(cells, REF))["11"]
        assert got["status"] == "no_data" and _temps(got) == (None, None, None)

    def test_an_estimate_never_feeds_another_one(self):
        hole = {f"{i}{j}" for i in (1, 2, 3) for j in (1, 2, 3)}
        cells = _block(5, self._rows_of(lambda i, j: (1.0, 2.0, 3.0), hole))
        got = _by_id(_layer(cells, REF))
        assert got["11"]["status"] == got["12"]["status"] == "estimated"
        assert got["22"]["status"] == "no_data"

    def test_too_few_cells_to_tell_the_grid_means_no_estimate(self):
        gap = REF - timedelta(days=2)
        got = _one(_past(skip=(gap,)), on=gap)
        assert got["status"] == "no_data" and got["half_lat"] is None
