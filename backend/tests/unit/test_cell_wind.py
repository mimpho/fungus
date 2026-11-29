"""Capture of the cells' wind detail: daily mean, maximum gust and dominant direction.
No DB, no network. Scenarios W1.1 to W1.5 of memory/observatory-meteo-plan.md, «Cut 3 — Wind».
"""
import importlib.util
from datetime import date, timedelta
from pathlib import Path

import pytest
from sqlalchemy import Integer
from sqlalchemy.dialects import postgresql

from app.connectors.base import DailyWeatherData
from app.connectors.open_meteo import (
    DAILY_VARS,
    FORECAST_DAILY_VARS,
    OpenMeteoConnector,
)
from app.models import ClimateCellHistory
from app.services.cell_provider import _default_factory, build_rows
from app.services.cell_store import (
    climate_statement,
    rain_statement,
    temperature_statement,
    upsert_rows_statement,
)

TODAY = date(2026, 11, 28)
DAY = date(2026, 11, 10)

COLUMNS = ("wind_mean_kmh", "wind_gust_kmh", "wind_dir_deg")
API_VARS = ("wind_speed_10m_mean", "wind_gusts_10m_max", "wind_direction_10m_dominant")


def _raw(**wind):
    daily = {
        "time": [DAY.isoformat()], "temperature_2m_max": [18.0], "temperature_2m_min": [7.0],
        "temperature_2m_mean": [12.0], "precipitation_sum": [0.4], "windspeed_10m_max": [24.1],
    }
    daily.update({name: [value] for name, value in wind.items()})
    return {"daily": daily, "hourly": {}}


def _parse(raw):
    return OpenMeteoConnector("c", 42.0, 2.0, wind_detail=True)._parse(raw, DAY, DAY)[0]


async def _asked(monkeypatch, connector, archive):
    """The daily variables of one request."""
    seen = []

    async def fake_get_json(url, params, who, timeout):
        seen.append(params["daily"])
        return {"daily": {"time": []}, "hourly": {}}

    monkeypatch.setattr("app.connectors.open_meteo._get_json", fake_get_json)
    await connector._request(DAY, DAY, archive=archive)
    return seen[0].split(",")


class TestConnector:
    def test_the_three_figures_are_parsed_and_rounded(self):
        day = _parse(_raw(wind_speed_10m_mean=12.4, wind_gusts_10m_max=53.6,
                          wind_direction_10m_dominant=301.7))
        assert (day.wind_mean_kmh, day.wind_gust_kmh, day.wind_dir_deg) == (12, 54, 302)
        assert day.wind_kmh == 24  # the maximum, as before

    def test_a_null_or_absent_figure_stays_none_and_the_day_is_kept(self):
        day = _parse(_raw(wind_speed_10m_mean=None, wind_gusts_10m_max=53.6))
        assert (day.wind_mean_kmh, day.wind_gust_kmh, day.wind_dir_deg) == (None, 54, None)
        assert (day.temp_max_c, day.precipitation_mm, day.wind_kmh) == (18.0, 0.4, 24)

    def test_a_calm_or_north_zero_is_a_figure(self):
        day = _parse(_raw(wind_speed_10m_mean=0.2, wind_gusts_10m_max=0.0,
                          wind_direction_10m_dominant=0))
        assert (day.wind_mean_kmh, day.wind_gust_kmh, day.wind_dir_deg) == (0, 0, 0)

    def test_a_direction_rounding_to_360_is_north(self):
        assert _parse(_raw(wind_direction_10m_dominant=359.7)).wind_dir_deg == 0

    @pytest.mark.parametrize("archive", [True, False])
    async def test_a_cell_asks_for_the_three_on_both_apis(self, monkeypatch, archive):
        asked = await _asked(monkeypatch, _default_factory("c", 42.0, 2.0, 600.0), archive)
        assert set(API_VARS) <= set(asked)
        assert "windspeed_10m_max" in asked
        assert ("precipitation_probability_max" in asked) is not archive

    @pytest.mark.parametrize("archive", [True, False])
    async def test_the_zones_ingest_asks_for_the_same_variables_as_before(
        self, monkeypatch, archive
    ):
        asked = await _asked(monkeypatch, OpenMeteoConnector("zone-001", 42.0, 2.0), archive)
        assert asked == (DAILY_VARS if archive else FORECAST_DAILY_VARS).split(",")
        assert not set(API_VARS) & set(asked)


def _day(d, **wind):
    return DailyWeatherData(
        zone_id="c", date=d, temp_max_c=18.0, temp_min_c=7.0, temp_avg_c=12.0, soil_temp_c=11.0,
        precipitation_mm=0.4, humidity_pct=70, wind_kmh=24, source="open-meteo", **wind,
    )


class TestRows:
    def test_history_and_forecast_rows_hold_the_three(self):
        wind = {"wind_mean_kmh": 12, "wind_gust_kmh": 54, "wind_dir_deg": 302}
        rows = build_rows("c", [_day(DAY, **wind)], [_day(TODAY, **wind)], TODAY)
        for row in rows:
            assert {k: row[k] for k in COLUMNS} == wind

    def test_a_missing_figure_is_written_as_null(self):
        row = build_rows("c", [_day(DAY)], [], TODAY)[0]
        assert [row[k] for k in COLUMNS] == [None, None, None]
        assert row["wind_kmh"] == 24


def _sql(statement) -> str:
    return str(statement.compile(dialect=postgresql.dialect()))


class TestStorage:
    def test_the_columns_are_nullable_integers(self):
        for name in COLUMNS:
            column = ClimateCellHistory.__table__.c[name]
            assert column.nullable and isinstance(column.type, Integer)

    def test_the_upsert_writes_them_and_still_protects_archive_days(self):
        row = {"cell_id": "c", "date": DAY, "precipitation_mm": 1.0, "source": "forecast"}
        sql = _sql(upsert_rows_statement([row | dict.fromkeys(COLUMNS, 1)]))
        for name in COLUMNS:
            assert f"{name} = excluded.{name}" in sql
        assert "WHERE NOT (climate_cell_history.source = " in sql

    @pytest.mark.parametrize("statement", [
        climate_statement(DAY),
        rain_statement(DAY, DAY + timedelta(days=1)),
        temperature_statement(DAY, DAY + timedelta(days=1)),
    ])
    def test_the_other_layers_do_not_read_them(self, statement):
        sql = _sql(statement)
        for name in COLUMNS:
            assert name not in sql

    def test_migration_024_follows_023_and_is_the_only_head(self):
        versions = Path(__file__).parents[2] / "migrations" / "versions"
        assert not list(versions.glob("025_*.py"))
        path = versions / "024_cell_wind_detail.py"
        spec = importlib.util.spec_from_file_location("m_024", path)
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        assert (module.revision, module.down_revision) == ("024", "023")
        assert callable(module.upgrade) and callable(module.downgrade)
