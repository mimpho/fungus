"""The forecast's chance of rain: stored with the cell's forecast days, returned by the point's
forecast, never read by the layers or the scoring. Pure, no DB."""
import importlib.util
from datetime import date, timedelta
from pathlib import Path

import pytest
from sqlalchemy import Integer
from sqlalchemy.dialects import postgresql

from app.connectors.base import DailyWeatherData
from app.models.climate_cell import ClimateCellHistory
from app.services.cell_provider import build_rows
from app.services.cell_store import (
    climate_statement,
    rain_statement,
    temperature_statement,
    upsert_rows_statement,
)
from app.services.point_forecast import build_forecast
from tests.unit.test_point_calendar import _forecast_rows
from tests.unit.test_point_series import TODAY, _rows

DAY = date(2026, 10, 1)


def _day(d: date, **kw) -> DailyWeatherData:
    return DailyWeatherData(
        zone_id="c", date=d, temp_max_c=18.0, temp_min_c=7.0, temp_avg_c=12.0, soil_temp_c=11.0,
        precipitation_mm=0.4, humidity_pct=70, wind_kmh=24, source="open-meteo", **kw,
    )


class TestRows:
    def test_a_forecast_day_keeps_its_chance_of_rain(self):
        row = build_rows("c", [], [_day(TODAY, precip_prob_pct=70)], TODAY)[0]
        assert row["precip_prob_pct"] == 70 and row["source"] == "forecast"

    def test_an_archive_day_has_none_and_a_zero_is_kept_as_zero(self):
        archive = build_rows("c", [_day(DAY)], [], TODAY)[0]
        dry = build_rows("c", [], [_day(TODAY, precip_prob_pct=0)], TODAY)[0]
        assert archive["precip_prob_pct"] is None and dry["precip_prob_pct"] == 0


def _sql(statement) -> str:
    return str(statement.compile(dialect=postgresql.dialect()))


class TestStorage:
    def test_the_column_is_a_nullable_integer(self):
        column = ClimateCellHistory.__table__.c.precip_prob_pct
        assert column.nullable and isinstance(column.type, Integer)

    def test_the_upsert_writes_it_and_still_protects_archive_days(self):
        row = {"cell_id": "c", "date": DAY, "precip_prob_pct": 40, "source": "forecast"}
        sql = _sql(upsert_rows_statement([row]))
        assert "precip_prob_pct = excluded.precip_prob_pct" in sql
        assert "WHERE NOT (climate_cell_history.source = " in sql

    @pytest.mark.parametrize("statement", [
        climate_statement(DAY),
        rain_statement(DAY, DAY + timedelta(days=1)),
        temperature_statement(DAY, DAY + timedelta(days=1)),
    ])
    def test_the_layers_and_the_scoring_do_not_read_it(self, statement):
        assert "precip_prob_pct" not in _sql(statement)

    def test_migration_025_follows_024_and_is_the_head(self):
        versions = Path(__file__).parents[2] / "migrations" / "versions"
        assert not list(versions.glob("026_*.py"))
        spec = importlib.util.spec_from_file_location(
            "m_025", versions / "025_cell_precip_probability.py"
        )
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        assert (module.revision, module.down_revision) == ("025", "024")
        assert callable(module.upgrade) and callable(module.downgrade)


class TestForecast:
    def test_each_day_carries_its_chance_of_rain(self):
        rows = _forecast_rows(3)
        for i, row in enumerate(rows):
            row.precip_prob_pct = [10, 0, 85][i]
        days = build_forecast(_rows() + rows, TODAY, 667, 667)["days"]
        assert [d["precip_prob_pct"] for d in days] == [10, 0, 85]

    def test_a_day_without_it_says_null(self):
        days = build_forecast(_rows() + _forecast_rows(2), TODAY, 667, 667)["days"]
        assert [d["precip_prob_pct"] for d in days] == [None, None]

    def test_the_altitude_of_the_point_does_not_change_it(self):
        rows = _forecast_rows(1)
        rows[0].precip_prob_pct = 60
        high = build_forecast(_rows() + rows, TODAY, 667, 1067)["days"][0]
        assert high["precip_prob_pct"] == 60
