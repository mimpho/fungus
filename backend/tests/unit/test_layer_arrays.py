"""The climate of the scoring layers as arrays (F4b): `prepare_arrays` keeps the same days, with
the same values, as `point_series.prepare_climate`, and the layers fed with `CellArrays` give
the same answer as the Python engine fed with rows. Pure, no DB (the statement is only
compiled)."""
import random
from datetime import date, datetime, timedelta
from types import SimpleNamespace

import numpy as np
from sqlalchemy.dialects import postgresql

from app.services.cell_store import climate_arrays_statement
from app.services.layer_arrays import FIELDS, CellArrays, CellDays, days_of, prepare_arrays
from app.services.layer_probability import CellClimate, excellent_layer, species_layer
from app.services.point_series import prepare_climate

TODAY = date(2026, 11, 20)
UNTIL = TODAY + timedelta(days=7)
FRESH_SINCE = datetime(2026, 11, 19, 0, 0)
FRESH, STALE = datetime(2026, 11, 20, 0, 30), datetime(2026, 11, 15, 0, 30)


def _row(rng: random.Random, day: date, *, missing: float = 0.0, fetched=FRESH):
    values = {
        "temp_max_c": rng.uniform(8, 22), "temp_min_c": rng.uniform(-3, 8),
        "temp_avg_c": rng.uniform(3, 14), "soil_temp_c": rng.uniform(4, 15),
        "precipitation_mm": rng.choice([0.0, 0.0, rng.uniform(0, 30)]),
        "humidity_pct": rng.uniform(40, 100), "wind_kmh": rng.uniform(0, 40),
    }
    if rng.random() < missing:
        values[rng.choice(FIELDS)] = None
    return SimpleNamespace(date=day, fetched_at=fetched, **values)


def _cell_rows(rng: random.Random) -> list:
    """A cell's stored rows: history with holes and incomplete days, sometimes stopping before
    yesterday, then a forecast that may be stale, incomplete or broken by a missing day."""
    last = TODAY - timedelta(days=rng.choice([1, 1, 1, 2, 5]))
    n = rng.choice([1, 10, 60, 120])
    rows = [_row(rng, last - timedelta(days=i), missing=0.05) for i in range(n)]
    rows = [r for r in rows if rng.random() > 0.05]
    for i in range(rng.choice([0, 3, 8, 12])):
        day = TODAY + timedelta(days=i)
        if rng.random() < 0.1:
            continue  # a day the forecast does not have
        stale = rng.random() < 0.1
        rows.append(_row(rng, day, missing=0.08, fetched=STALE if stale else FRESH))
    rng.shuffle(rows)  # the arrays sort; the rows come in any order
    return rows


def _as_days(prepared) -> CellDays | None:
    return None if prepared is None else days_of(prepared[0])


class TestSameDaysAsPrepareClimate:
    def test_random_cells_with_and_without_the_forecast(self):
        rng = random.Random(5)
        for i in range(300):
            rows = _cell_rows(rng)
            arrays = CellArrays.from_rows(rows)
            for until, fresh in ((None, None), (UNTIL, None), (UNTIL, FRESH_SINCE)):
                want = _as_days(prepare_climate(rows, TODAY, 600.0, None, until, fresh))
                got = prepare_arrays(arrays, TODAY, until, fresh)
                if want is None:
                    assert got is None, i
                    continue
                assert got.dates == want.dates, (i, until, fresh)
                for f in FIELDS:
                    assert got.values[f].tolist() == want.values[f].tolist(), (i, f)

    def test_no_rows_or_only_incomplete_days_is_no_climate(self):
        assert prepare_arrays(CellArrays.from_rows([]), TODAY) is None
        rng = random.Random(1)
        row = _row(rng, TODAY - timedelta(days=1))
        row.wind_kmh = None
        assert prepare_arrays(CellArrays.from_rows([row]), TODAY, UNTIL) is None

    def test_a_window_is_the_days_between_both_ends(self):
        days = CellDays(
            [date(2026, 11, d) for d in (1, 2, 4, 7)],
            {f: np.arange(4, dtype=float) for f in FIELDS},
        )
        window = days.window(date(2026, 11, 2), date(2026, 11, 4))
        assert window.dates == [date(2026, 11, 2), date(2026, 11, 4)]
        assert window.values["temp_max_c"].tolist() == [1.0, 2.0]
        assert len(days.window(date(2026, 11, 8), date(2026, 11, 9))) == 0


def test_a_row_of_the_statement_gives_the_cells_arrays():
    row = SimpleNamespace(
        cell_id="c1",
        date=[date(2026, 11, 1), date(2026, 11, 2)],
        fetched_at=[FRESH, None],
        **{f: [1.5, None] for f in FIELDS},
    )
    arrays = CellArrays.from_row(row)
    assert arrays.dates == row.date
    assert arrays.values["humidity_pct"][0] == 1.5
    assert np.isnan(arrays.values["humidity_pct"][1])
    assert arrays.fetched_at == [FRESH, None]


def test_the_statement_aggregates_each_cell_in_date_order():
    sql = str(climate_arrays_statement(date(2026, 8, 1)).compile(dialect=postgresql.dialect()))
    assert sql.count("array_agg(") == len(FIELDS) + 2  # every field, the dates and fetched_at
    assert "ORDER BY climate_cell_history.date" in sql
    assert "CAST(climate_cell_history.humidity_pct AS FLOAT)" in sql
    assert "GROUP BY climate_cell_history.cell_id" in sql


class TestTheLayersFromArrays:
    """The layers fed as the router feeds them with the numpy engine (`CellArrays`) give the
    answer of the Python engine fed with rows."""

    def test_both_layers_with_the_forecast(self):
        from tests.unit.test_scoring_v2_np import TestTheLayersGiveTheSameAnswer

        rng = random.Random(9)
        cells = [
            CellClimate(f"c{i}", 42.0 + i / 10, 1.5, rng.uniform(200, 2000), _cell_rows(rng))
            for i in range(25)
        ]
        as_arrays = [
            CellClimate(c.id, c.lat, c.lon, c.elevation_m, CellArrays.from_rows(c.rows))
            for c in cells
        ]
        species = TestTheLayersGiveTheSameAnswer()._species()
        for on in (None, TODAY - timedelta(days=10), TODAY + timedelta(days=3)):
            assert excellent_layer(cells, TODAY, species, on, FRESH_SINCE) == excellent_layer(
                as_arrays, TODAY, species, on, FRESH_SINCE, engine="numpy"), on
            for sp in species:
                assert species_layer(cells, TODAY, sp, on, FRESH_SINCE) == species_layer(
                    as_arrays, TODAY, sp, on, FRESH_SINCE, engine="numpy"), (sp.id, on)
