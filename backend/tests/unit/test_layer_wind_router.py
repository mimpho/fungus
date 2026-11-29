"""GET /observatory/layer/wind and the wind weeks. No DB.

Scenarios W2.8-W2.10 of memory/observatory-meteo-plan.md («Cut 3 — Wind»); the old dates are
in test_layer_old_dates.py.
"""
from datetime import date, timedelta
from types import SimpleNamespace

import httpx
import pytest
from fastapi import FastAPI
from sqlalchemy.dialects import postgresql

from app import main
from app.connectors import open_meteo
from app.database import get_db
from app.dependencies import get_current_user
from app.routers import observatory_layer as layer
from app.services import layer_cache
from app.services.cell_store import wind_ahead_statement, wind_data_from_statement, wind_statement
from app.services.layer_wind import history_since
from app.services.meteo_weeks import first_bar_day, wind_daily, wind_weeks_answer
from tests.unit.test_layer_temperature import FROM, REF, _cell
from tests.unit.test_layer_wind import _block, _by_id, _forecast, _layer, _past, _row
from tests.unit.test_point_series import TODAY

URL = "/observatory/layer/wind"
WEEKS = "/observatory/layer/weeks"
MONDAY = TODAY - timedelta(days=TODAY.weekday())
EMPTY = {"days": 0, "value": None, "high": None}
DAY = date(2026, 10, 1)


class _Store:
    def __init__(self, cells):
        self.cells, self.since, self.signature, self.reads = cells, None, ("v1",), 0
        self.week_reads, self.data_from = [], REF - timedelta(days=9)

    async def data_signature(self):
        return self.signature

    async def loaded_cells_wind(self, since, today, *, until=None, recent_from=None):
        self.since = since
        self.reads += 1
        return [(SimpleNamespace(id=c.id, lat=c.lat, lon=c.lon, elevation_m=c.elevation_m),
                 c.rows) for c in self.cells]

    async def wind_data_from(self):
        return self.data_from


@pytest.fixture(autouse=True)
def _fresh_cache():
    layer_cache.answers.clear()
    yield
    layer_cache.answers.clear()


@pytest.fixture
def env(monkeypatch):
    store = _Store(_block())
    app = FastAPI()
    app.include_router(layer.router, prefix="/api/v1")
    app.dependency_overrides[layer.get_layer_store] = lambda: store
    app.dependency_overrides[layer.get_series_store] = lambda: None
    app.dependency_overrides[get_db] = lambda: None
    monkeypatch.setattr(layer, "_today", lambda: TODAY)
    return SimpleNamespace(app=app, store=store)


async def _get(env, url=URL, login=True, **params):
    if login:
        env.app.dependency_overrides[get_current_user] = lambda: SimpleNamespace(id=1)
    transport = httpx.ASGITransport(app=env.app)
    async with httpx.AsyncClient(transport=transport, base_url="http://t/api/v1") as c:
        return await c.get(url, params=params)


class TestWindEndpoint:
    """W2.10"""

    async def test_without_a_token_it_answers_401_and_reads_nothing(self, env):
        r = await _get(env, login=False)
        assert r.status_code == 401 and env.store.since is None

    async def test_a_date_it_cannot_read_is_422(self, env):
        r = await _get(env, date="yesterday")
        assert r.status_code == 422 and env.store.since is None

    async def test_it_answers_the_cells_and_since_when_there_are_figures(self, env):
        r = await _get(env)
        body = r.json()
        assert r.status_code == 200 and body["date"] == REF.isoformat()
        assert body["data_from"] == (REF - timedelta(days=9)).isoformat()
        assert len(body["cells"]) == 9
        assert all((c["mean"], c["gust"], c["dir"]) == (8, 30, 270) for c in body["cells"])
        assert env.store.since == history_since(TODAY, None)

    async def test_with_no_figures_anywhere_data_from_is_null(self, env):
        env.store.data_from = None
        assert (await _get(env)).json()["data_from"] is None

    async def test_the_answer_is_remembered_while_the_data_does_not_change(self, env):
        await _get(env)
        await _get(env)
        assert env.store.reads == 1
        env.store.signature = ("v2",)
        await _get(env)
        assert env.store.reads == 2

    async def test_neither_the_layer_nor_the_weeks_call_the_provider(self, env, monkeypatch):
        async def forbidden(*_a, **_kw):
            raise AssertionError("Open-Meteo was called")

        monkeypatch.setattr(open_meteo, "_get_json", forbidden)
        assert (await _get(env)).status_code == 200
        assert (await _get(env, WEEKS, layer="wind")).status_code == 200


def _weeks(cells):
    return wind_weeks_answer(wind_daily(cells, TODAY, FROM), TODAY)


def _week_of(answer, day):
    return next(w for w in answer["weeks"] if w["from"] <= day.isoformat() <= w["to"])


class TestOneCellDoesNotSpeakForAll:
    """W2.8: a cell loaded after the deploy brings months of history."""

    def _cells(self):
        long = _cell("00", 0, 0, _past(n=120))
        return [long, *(_cell(f"0{j}", 0, j, _past(n=3)) for j in range(1, 4))]

    def test_the_weeks_start_where_half_the_cells_have_figures(self):
        daily = wind_daily(self._cells(), TODAY, FROM)
        assert min(daily) == REF - timedelta(days=2)

    def test_exactly_half_is_enough(self):
        cells = self._cells()[:2]
        assert min(wind_daily(cells, TODAY, FROM)) == REF - timedelta(days=119)

    def test_the_map_still_shows_that_cell(self):
        got = _by_id(_layer(self._cells(), REF - timedelta(days=60)))
        assert got["00"]["status"] == "measured" and got["03"]["status"] == "no_data"

    def test_the_data_from_query_asks_for_the_three_and_a_number_of_cells(self):
        compiled = wind_data_from_statement(212).compile(dialect=postgresql.dialect())
        sql = str(compiled)
        for name in ("wind_mean_kmh", "wind_gust_kmh", "wind_dir_deg"):
            assert f"{name} IS NOT NULL" in sql
        assert "GROUP BY climate_cell_history.date" in sql and "HAVING count" in sql
        assert 212 in compiled.params.values()


class TestWeeklyBand:
    """W2.9"""

    START = MONDAY - timedelta(days=14)  # a whole past week

    def _rows(self):
        rows = [r for r in _past(n=40) if not self.START <= r.date < self.START + timedelta(7)]
        week = [_row(self.START + timedelta(days=i), (8, 30, 270)) for i in range(7)]
        week[2] = _row(self.START + timedelta(days=2), (22, 90, 270))  # a gale
        return rows + week

    def test_the_line_is_the_mean_and_the_band_reaches_the_gustiest_day(self):
        week = _week_of(_weeks([_cell("a", 0, 0, self._rows())]), self.START)
        assert week["real"] == {"days": 7, "value": round((6 * 8 + 22) / 7, 1), "high": 90.0}
        assert week["forecast"] == EMPTY

    def test_each_day_is_the_mean_over_the_cells(self):
        cells = [_cell("a", 0, 0, self._rows()), _cell("b", 0, 1, _past(n=40, wind=(4, 20, 0)))]
        assert _week_of(_weeks(cells), self.START)["real"]["high"] == 55.0

    def test_the_current_week_is_split_at_today(self):
        week = _week_of(_weeks([_cell("a", 0, 0, [*_past(n=40), *_forecast()])]), TODAY)
        assert week["real"]["days"] == TODAY.weekday()
        assert (week["forecast"]["value"], week["forecast"]["high"]) == (12.0, 45.0)

    def test_a_week_with_no_days_has_no_figures(self):
        answer = _weeks([_cell("a", 0, 0, _past(n=20))])
        assert answer["weeks"][0]["real"] == answer["weeks"][0]["forecast"] == EMPTY
        assert answer["first_date"] == first_bar_day(TODAY).isoformat()

    async def test_the_endpoint_serves_it_computed_when_asked_and_cached(self, env, monkeypatch):
        reads = []
        original = env.store.loaded_cells_wind

        async def spy(since, today, **kw):
            reads.append((since, today))
            return await original(since, today, **kw)

        monkeypatch.setattr(env.store, "loaded_cells_wind", spy)
        r = await _get(env, WEEKS, layer="wind", species="esp-1")
        await _get(env, WEEKS, layer="wind")
        body = r.json()
        assert r.status_code == 200 and (body["layer"], body["series"]) == ("wind", None)
        assert reads == [(first_bar_day(TODAY), TODAY)]
        assert body["weeks"][-2]["real"]["high"] == 30.0

    async def test_the_browser_must_ask_again_before_reusing_it(self, env):
        env.app.middleware("http")(main.add_cache_control)
        r = await _get(env, WEEKS, layer="wind")
        assert r.headers["cache-control"] == "private, no-cache"


def _sql(statement):
    return str(statement.compile(dialect=postgresql.dialect()))


class TestLightReads:
    def test_a_past_day_reads_only_the_wind_and_where_it_came_from(self):
        sql = _sql(wind_statement(DAY, date(2026, 10, 14)))
        for name in ("wind_mean_kmh", "wind_gust_kmh", "wind_dir_deg", "source", "fetched_at"):
            assert name in sql
        for name in ("temp_", "precipitation_mm", "humidity_pct", "wind_kmh"):
            assert name not in sql

    def test_an_old_date_bounds_the_past_read(self):
        sql = _sql(wind_statement(DAY, date(2026, 10, 14), until=DAY, recent_from=DAY))
        assert sql.count("climate_cell_history.date") > _sql(
            wind_statement(DAY, date(2026, 10, 14))).count("climate_cell_history.date")

    def test_the_days_ahead_are_whole_with_the_wind_detail(self):
        sql = _sql(wind_ahead_statement(DAY))
        for name in ("temp_max_c", "soil_temp_c", "humidity_pct", "wind_mean_kmh",
                     "wind_dir_deg"):
            assert name in sql
