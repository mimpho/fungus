"""GET /observatory/layer/temperature and the temperature weeks. No DB.

Scenarios T1.8 and T1.10-T1.12 of memory/observatory-meteo-plan.md («Cut 2 — Temperature»);
the old dates (T1.9) are in test_layer_old_dates.py.
"""
from datetime import timedelta
from types import SimpleNamespace

import httpx
import pytest
from fastapi import FastAPI

from app import main
from app.connectors import open_meteo
from app.database import get_db
from app.dependencies import get_current_user
from app.routers import observatory_layer as layer
from app.services import layer_cache
from app.services.layer_temperature import history_since
from app.services.meteo_weeks import first_bar_day, temperature_daily, temperature_weeks_answer
from tests.unit.test_layer_temperature import (
    FROM,
    REF,
    _block,
    _cell,
    _forecast,
    _past,
    _row,
)
from tests.unit.test_point_series import TODAY

URL = "/observatory/layer/temperature"
WEEKS = "/observatory/layer/weeks"
MONDAY = TODAY - timedelta(days=TODAY.weekday())
EMPTY = {"days": 0, "value": None, "low": None, "high": None}


class _Store:
    def __init__(self, cells):
        self.cells, self.since, self.signature, self.reads = cells, None, ("v1",), 0
        self.week_reads = []

    async def data_signature(self):
        return self.signature

    def _stored(self):
        return [(SimpleNamespace(id=c.id, lat=c.lat, lon=c.lon, elevation_m=c.elevation_m),
                 c.rows) for c in self.cells]

    async def loaded_cells_climate(self, since):
        self.since = since
        self.reads += 1
        return self._stored()

    async def loaded_cells_temperature(self, since, today):
        self.week_reads.append((since, today))
        return self._stored()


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


class TestTemperatureEndpoint:
    """T1.8"""

    async def test_without_a_token_it_answers_401_and_reads_nothing(self, env):
        r = await _get(env, login=False)
        assert r.status_code == 401 and env.store.since is None

    async def test_a_date_it_cannot_read_is_422(self, env):
        r = await _get(env, date="yesterday")
        assert r.status_code == 422 and env.store.since is None

    async def test_by_default_it_answers_the_last_day_with_data(self, env):
        r = await _get(env)
        body = r.json()
        assert r.status_code == 200 and body["date"] == REF.isoformat()
        assert body["lapse_c_per_100m"] == 0.65 and len(body["cells"]) == 9
        assert all((c["tmin"], c["tavg"], c["tmax"]) == (8.0, 13.0, 18.0) for c in body["cells"])
        assert env.store.since == history_since(TODAY, None)

    async def test_the_date_is_taken(self, env):
        on = REF - timedelta(days=4)
        body = (await _get(env, date=on.isoformat())).json()
        assert body["date"] == on.isoformat()
        assert env.store.since == history_since(TODAY, on)

    async def test_the_answer_is_remembered_while_the_data_does_not_change(self, env):
        await _get(env)
        await _get(env)
        assert env.store.reads == 1
        env.store.signature = ("v2",)
        await _get(env)
        assert env.store.reads == 2


def _weeks(cells):
    daily = temperature_daily(cells, TODAY, FROM)
    return temperature_weeks_answer(daily, TODAY)


def _week_of(answer, day):
    return next(w for w in answer["weeks"] if w["from"] <= day.isoformat() <= w["to"])


class TestWeeklyBand:
    """T1.10 and T1.11"""

    START = MONDAY - timedelta(days=14)  # a whole past week

    def _rows(self):
        rows = [r for r in _past(n=40) if not self.START <= r.date < self.START + timedelta(7)]
        week = [_row(self.START + timedelta(days=i), (8.0, 13.0, 18.0)) for i in range(7)]
        week[2] = _row(self.START + timedelta(days=2), (-9.0, -2.0, 3.0))  # a cold snap
        week[5] = _row(self.START + timedelta(days=5), (12.0, 20.0, 27.0))
        return rows + week

    def test_the_band_reaches_the_week_s_coldest_and_warmest_days(self):
        week = _week_of(_weeks([_cell("a", 0, 0, self._rows())]), self.START)
        assert week["real"] == {
            "days": 7, "value": round((5 * 13.0 - 2.0 + 20.0) / 7, 1),
            "low": -9.0, "high": 27.0}
        assert week["forecast"] == EMPTY

    def test_each_day_is_the_mean_over_the_cells(self):
        warm = [_row(r.date, (r.temp_min_c + 4, r.temp_avg_c + 4, r.temp_max_c + 4))
                for r in self._rows()]
        cells = [_cell("a", 0, 0, self._rows()), _cell("b", 0, 1, warm, elevation=2000.0)]
        week = _week_of(_weeks(cells), self.START)
        # the cold day: (-9 + -5) / 2, and no correction for the cells' elevations
        assert (week["real"]["low"], week["real"]["high"]) == (-7.0, 29.0)

    def test_a_cell_without_the_day_stays_out_of_its_mean(self):
        gap = [r for r in self._rows() if r.date != self.START + timedelta(days=2)]
        cells = [_cell("a", 0, 0, self._rows()), _cell("b", 0, 1, gap)]
        assert _week_of(_weeks(cells), self.START)["real"]["low"] == -9.0

    def test_the_current_week_is_split_at_today(self):
        answer = _weeks([_cell("a", 0, 0, [*_past(n=40), *_forecast()])])
        week = _week_of(answer, TODAY)
        assert week["real"]["days"] == TODAY.weekday()
        assert week["forecast"]["days"] >= 1
        assert (week["forecast"]["low"], week["forecast"]["high"]) == (4.0, 14.0)
        assert answer["max_date"] == (TODAY + timedelta(days=7)).isoformat()

    def test_a_week_with_no_days_has_no_figures(self):
        answer = _weeks([_cell("a", 0, 0, _past(n=20))])
        assert answer["weeks"][0]["real"] == answer["weeks"][0]["forecast"] == EMPTY
        assert answer["first_date"] == first_bar_day(TODAY).isoformat()
        assert len(answer["weeks"]) == 27

    async def test_the_endpoint_serves_it_computed_when_asked_and_cached(self, env):
        r = await _get(env, WEEKS, layer="temperature", species="esp-1")
        await _get(env, WEEKS, layer="temperature")
        body = r.json()
        assert r.status_code == 200
        assert (body["layer"], body["series"]) == ("temperature", None)
        assert env.store.week_reads == [(first_bar_day(TODAY), TODAY)]
        assert body["weeks"][-2]["real"]["low"] == 8.0

    async def test_the_browser_must_ask_again_before_reusing_it(self, env):
        env.app.middleware("http")(main.add_cache_control)
        r = await _get(env, WEEKS, layer="temperature")
        assert r.headers["cache-control"] == "private, no-cache"


class TestNoOpenMeteo:
    """T1.12"""

    async def test_neither_the_layer_nor_the_weeks_call_the_provider(self, env, monkeypatch):
        async def forbidden(*_a, **_kw):
            raise AssertionError("Open-Meteo was called")

        monkeypatch.setattr(open_meteo, "_get_json", forbidden)
        assert (await _get(env)).status_code == 200
        assert (await _get(env, WEEKS, layer="temperature")).status_code == 200
