"""Wind layer: the day's mean, maximum gust and dominant direction per stored cell. Pure, no DB.

Scenarios W2.1-W2.7 of memory/observatory-meteo-plan.md («Cut 3 — Wind»).
"""
from datetime import timedelta
from types import SimpleNamespace

import pytest

from app.services.layer_wind import history_since, wind_layer
from tests.unit.test_layer_temperature import FROM, REF, _at, _cell
from tests.unit.test_point_series import TODAY

VALUES = ("mean", "gust", "dir")
NOTHING = (None, None, None)


def _row(d, wind=(8, 30, 270), source="archive", fetched=None):
    """A stored day, (mean, gust, direction). By default downloaded the night after it ended."""
    mean, gust, direction = wind
    return SimpleNamespace(
        date=d, temp_min_c=8.0, temp_avg_c=13.0, temp_max_c=18.0, soil_temp_c=12.0,
        precipitation_mm=1.0, humidity_pct=80, wind_kmh=20, wind_mean_kmh=mean,
        wind_gust_kmh=gust, wind_dir_deg=direction, source=source,
        fetched_at=fetched if fetched is not None else _at(d + timedelta(days=1)),
    )


def _past(n=30, wind=(8, 30, 270), skip=()):
    days = (REF - timedelta(days=i) for i in range(n))
    return [_row(d, wind) for d in days if d not in skip]


def _forecast(n=16, wind=(12, 45, 90), skip=(), fetched=None):
    days = (TODAY + timedelta(days=i) for i in range(n))
    return [_row(d, wind, "forecast", fetched or _at(TODAY)) for d in days if d not in skip]


def _block(size=3, rows_of=None, elevation_of=None):
    return [
        _cell(f"{i}{j}", i, j, rows_of(i, j) if rows_of else _past(),
              elevation_of(i, j) if elevation_of else 600.0)
        for i in range(size)
        for j in range(size)
    ]


def _layer(cells, on=None, fresh_since=FROM):
    return wind_layer(cells, TODAY, on, fresh_since)


def _by_id(result):
    return {c["id"]: c for c in result["cells"]}


def _wind(cell):
    return tuple(cell[v] for v in VALUES)


def _one(rows, **kw):
    return _layer([_cell("a", 0, 0, rows)], **kw)["cells"][0]


class TestStoredDay:
    """W2.1"""

    def test_a_cell_carries_its_stored_figures_whatever_its_elevation(self):
        got = _layer([_cell("a", 0, 0, _past(wind=(7, 41, 315)), elevation=2300.0)])["cells"][0]
        assert got["status"] == "measured" and _wind(got) == (7, 41, 315)

    def test_every_cell_says_where_it_is(self):
        got = _by_id(_layer(_block()))["11"]
        assert set(got) == {
            "id", "lat", "lon", "half_lat", "half_lon", "elevation_m", "status", *VALUES}

    def test_a_calm_day_blowing_from_the_north_is_data(self):
        got = _one(_past(wind=(0, 0, 0)))
        assert got["status"] == "measured" and _wind(got) == (0, 0, 0)

    def test_the_history_it_asks_for_has_room_to_spare(self):
        assert history_since(TODAY, None) <= TODAY - timedelta(days=30)
        on = TODAY - timedelta(days=150)
        assert history_since(TODAY, on) <= on - timedelta(days=30)


class TestDates:
    """W2.2"""

    def test_by_default_the_last_past_day_with_data(self):
        r = _layer([_cell("a", 0, 0, [*_past(), *_forecast()])])
        assert r["date"] == r["last_data_date"] == REF.isoformat() and r["basis"] == "real"

    def test_a_future_day_comes_from_the_forecast(self):
        on = TODAY + timedelta(days=3)
        r = _layer([_cell("a", 0, 0, [*_past(), *_forecast()])], on)
        assert _wind(r["cells"][0]) == (12, 45, 90)
        assert r["basis"] == "forecast" and r["includes_forecast"] is True

    def test_beyond_reach_it_is_clamped(self):
        r = _layer([_cell("a", 0, 0, [*_past(), *_forecast()])], TODAY + timedelta(days=40))
        assert r["date"] == (TODAY + timedelta(days=7)).isoformat() and r["clamped"] is True


class TestWhatCounts:
    """W2.3 and W2.5"""

    @pytest.mark.parametrize("ahead, status, tagged", [
        (-1, "measured", False), (1, "measured", True), (2, "measured", True),
        (3, "no_data", False),
    ])
    def test_a_past_row_counts_by_when_it_was_downloaded(self, ahead, status, tagged):
        rows = _past()
        rows[0] = _row(REF, source="forecast", fetched=_at(REF - timedelta(days=ahead)))
        r = _layer([_cell("a", 0, 0, [*rows, *_forecast()])], REF)
        assert r["cells"][0]["status"] == status and r["includes_forecast"] is tagged

    @pytest.mark.parametrize("forecast", [
        _forecast(skip=(TODAY + timedelta(days=1),)),
        _forecast(fetched=_at(TODAY - timedelta(days=5))),
    ])
    def test_a_day_beyond_a_broken_or_stale_forecast_is_missing(self, forecast):
        cells = [_cell("a", 0, 0, [*_past(), *forecast]),
                 _cell("b", 0, 1, [*_past(), *_forecast()])]
        got = _by_id(_layer(cells, TODAY + timedelta(days=2)))
        assert got["a"]["status"] != "measured" and got["b"]["status"] == "measured"

    def test_a_forecast_day_without_wind_does_not_cut_the_days_after_it(self):
        rows = _forecast()
        rows[1] = _row(TODAY + timedelta(days=1), (None, None, None), "forecast", _at(TODAY))
        cell = [*_past(), *rows]
        assert _one(cell, on=TODAY + timedelta(days=1))["status"] == "no_data"
        assert _one(cell, on=TODAY + timedelta(days=2))["status"] == "measured"

    @pytest.mark.parametrize("wind", [(None, 30, 270), (8, None, 270), (8, 30, None)])
    def test_a_day_lacking_one_of_the_three_is_missing_for_all(self, wind):
        rows = _past()
        rows[0] = _row(REF, wind)
        got = _one([*rows, *_forecast()], on=REF)
        assert got["status"] == "no_data" and _wind(got) == NOTHING


class TestBeforeTheCapture:
    """W2.4"""

    def test_every_cell_is_without_data_on_a_day_stored_without_the_figures(self):
        old = REF - timedelta(days=20)
        rows = [*_past(n=10), _row(old, NOTHING)]
        r = _layer(_block(rows_of=lambda i, j: rows), old)
        assert r["date"] == old.isoformat()
        assert all(c["status"] == "no_data" and _wind(c) == NOTHING for c in r["cells"])

    def test_with_no_cell_holding_the_figures_there_is_no_day(self):
        r = _layer(_block(rows_of=lambda i, j: _past(wind=NOTHING)))
        assert r["date"] is None and r["max_date"] is None
        assert all(c["status"] == "no_data" for c in r["cells"])

    def test_without_cells_it_answers_empty(self):
        r = _layer([])
        assert r["cells"] == [] and r["date"] is None


def _gap(rows_of):
    """The centre cell without data, the rest as `rows_of` says."""
    return _block(rows_of=lambda i, j: _past(skip=(REF,)) if (i, j) == (1, 1) else rows_of(i, j))


class TestEstimate:
    """W2.6 and W2.7"""

    def test_a_gap_takes_the_weighted_mean_of_its_neighbours_without_altitude(self):
        cells = _block(
            rows_of=lambda i, j: _past(skip=(REF,)) if (i, j) == (1, 1) else _past(),
            elevation_of=lambda i, j: 2000.0 if (i, j) == (1, 1) else 100.0)
        got = _by_id(_layer(cells, REF))["11"]
        assert got["status"] == "estimated" and _wind(got) == (8.0, 30.0, 270)

    def test_two_neighbours_are_not_enough(self):
        cells = _block(rows_of=lambda i, j: _past() if (i, j) in ((0, 0), (0, 1))
                       else _past(skip=(REF,)))
        assert _by_id(_layer(cells, REF))["11"]["status"] == "no_data"

    def test_directions_either_side_of_north_give_north(self):
        cells = _gap(lambda i, j: _past(wind=(8, 30, 350 if j == 0 else 10 if j == 2 else 0)))
        assert _by_id(_layer(cells, REF))["11"]["dir"] in (359, 0, 1)

    def test_opposite_directions_give_none(self):
        """The ring of a 3 x 3 block, facing pairs blowing against each other."""
        def facing(i, j):
            return _past(wind=(8, 30, 90 if (i, j) < (1, 1) else 270))
        got = _by_id(_layer(_gap(facing), REF))["11"]
        assert got["status"] == "estimated" and got["dir"] is None
        assert (got["mean"], got["gust"]) == (8.0, 30.0)

    def test_an_estimate_never_feeds_another(self):
        cells = _block(4, rows_of=lambda i, j: _past() if i == 0 else _past(skip=(REF,)))
        got = _by_id(_layer(cells, REF))
        assert got["31"]["status"] == "no_data"
