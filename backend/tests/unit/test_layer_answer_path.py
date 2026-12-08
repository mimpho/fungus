"""Read path of the stored layer answers (S3 of feat/stored-answers): memory, then the table, then
the computation. The app is driven through HTTP with fakes for the cells and the table. No DB."""
import copy
from datetime import timedelta
from types import SimpleNamespace

import httpx
import pytest
from fastapi import FastAPI

from app.database import get_db
from app.dependencies import get_current_user
from app.routers import observatory_layer as layer
from app.services import layer_answer_path as path
from app.services import layer_cache
from app.services.cell_provider import CellInfo
from app.services.cell_store import RowsFingerprint
from app.services.layer_probability import excellent_layer, reference_dates
from tests.unit.test_layer_old_dates import _history
from tests.unit.test_layer_probability import _cell, _Db, _row, _sp
from tests.unit.test_point_series import TODAY

OLD = TODAY - timedelta(days=150)
EXCELLENT = "probability-excellent"
SPECIES = "probability?species=esp-1"


class FakeAnswers:
    """The table, in memory. `fail` makes every call raise."""

    def __init__(self):
        self.rows, self.gets, self.puts, self.fail = {}, 0, [], False

    async def get(self, layer_name, species_id, answer_date, key_hash):
        self.gets += 1
        if self.fail:
            raise RuntimeError("table down")
        return self.rows.get((layer_name, species_id, answer_date, key_hash))

    async def put(self, layer_name, species_id, answer_date, key_hash, model_version, answer,
                  *, final=True):
        if self.fail:
            raise RuntimeError("table down")
        self.puts.append((layer_name, species_id, answer_date, key_hash, final))
        self.rows[(layer_name, species_id, answer_date, key_hash)] = copy.deepcopy(answer)
        return 1


class _Store:
    """Cells with 300 archive days and a fresh forecast; counts what the scoring reads."""

    def __init__(self):
        self.cells = [
            _cell(f"c{i}{j}", 41.60 + 0.07 * i, 2.00 + 0.127 * j, 600.0 + 100 * j, _history())
            for i in range(2) for j in range(3)
        ]
        self.version = "v1"

    async def data_signature(self):
        return (self.version,)

    async def list_cells(self):
        return [CellInfo(c.id, c.lat, c.lon, c.elevation_m, loaded_to=TODAY - timedelta(days=1))
                for c in self.cells]

    async def rows_fingerprint(self, since, until):
        rows = [(c.id, r) for c in self.cells for r in c.rows if since <= r.date <= until]
        return RowsFingerprint(
            len(rows),
            max((r.date for _, r in rows), default=None),
            any(r.source == "forecast" for _, r in rows),
            sum(hash((cid, r.date, r.temp_max_c, r.temp_min_c, r.temp_avg_c, r.soil_temp_c,
                      r.precipitation_mm, r.humidity_pct, r.wind_kmh)) for cid, r in rows),
        )

    async def loaded_cells_climate(self, since, *, until=None, recent_from=None, cell_ids=None):
        out = []
        for c in self.cells:
            rows = [r for r in c.rows if r.date >= since]
            if until is not None:
                rows = [r for r in rows if r.date <= until
                        or (recent_from is not None and r.date >= recent_from)]
            out.append((SimpleNamespace(
                id=c.id, lat=c.lat, lon=c.lon, elevation_m=c.elevation_m), rows))
        return out


def _recent_days_as_forecast(store, days=6):
    """As in production: the last days are stored as `forecast` until the archive confirms them
    (about a week later), so the last day with data is not final."""
    for c in store.cells:
        for r in c.rows:
            if TODAY - timedelta(days=days) <= r.date < TODAY:
                r.source = "forecast"


@pytest.fixture(autouse=True)
def _fresh_cache():
    layer_cache.answers.clear()
    yield
    layer_cache.answers.clear()


@pytest.fixture
def scored(monkeypatch):
    """Counts the real scoring calls of both layers."""
    calls = {"n": 0}
    for name in ("excellent_layer", "species_layer"):
        real = getattr(layer, name)

        def counting(*a, _real=real, **k):
            calls["n"] += 1
            return _real(*a, **k)

        monkeypatch.setattr(layer, name, counting)
    return calls


async def _get(url, on, store, answers, monkeypatch, today=TODAY):
    app = FastAPI()
    app.include_router(layer.router, prefix="/api/v1")
    app.dependency_overrides[get_db] = lambda: _Db(_row(_sp(
        edibility="excelente", fruiting_months=())))
    app.dependency_overrides[layer.get_layer_store] = lambda: store
    app.dependency_overrides[layer.get_layer_answers] = lambda: answers
    app.dependency_overrides[get_current_user] = lambda: SimpleNamespace(id=1)
    monkeypatch.setattr(layer, "_today", lambda: today)
    sep = "&" if "?" in url else "?"
    query = "" if on is None else f"{sep}date={on.isoformat()}"
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app), base_url="http://t/api/v1"
    ) as c:
        r = await c.get(f"/observatory/layer/{url}{query}")
    assert r.status_code == 200
    return r.json()


class TestTheAnswerSplit:
    def _computed(self):
        store = _Store()
        cells = [SimpleNamespace(id=c.id, lat=c.lat, lon=c.lon, elevation_m=c.elevation_m,
                                 rows=c.rows) for c in store.cells]
        return cells, excellent_layer(cells, TODAY, [_sp(fruiting_months=())], OLD)

    def test_what_depends_on_today_is_not_stored(self):
        _, answer = self._computed()
        stored = path.split_answer(answer)
        assert not set(path.WINDOW_KEYS) & set(stored)
        assert "cells" in stored and "species" in stored

    def test_joined_back_it_is_the_computed_answer_in_the_same_order(self):
        _, answer = self._computed()
        fields = {k: answer[k] for k in path.WINDOW_KEYS}
        joined = path.join_answer(path.split_answer(answer), fields)
        assert joined == answer and list(joined) == list(answer)

    def test_the_reference_dates_are_those_the_layer_reports(self):
        cells, answer = self._computed()
        last, reach = reference_dates(cells, TODAY, None)
        assert (last.isoformat(), reach.isoformat()) == (
            answer["last_data_date"], answer["max_date"])


@pytest.mark.parametrize("url", [EXCELLENT, SPECIES])
class TestReadPath:
    async def test_the_first_ask_computes_and_stores_what_does_not_depend_on_today(
        self, url, monkeypatch, scored
    ):
        answers = FakeAnswers()
        got = await _get(url, OLD, _Store(), answers, monkeypatch)
        assert scored["n"] == 1 and len(answers.puts) == 1
        (stored,) = answers.rows.values()
        assert not set(path.WINDOW_KEYS) & set(stored)
        assert got["date"] == OLD.isoformat() and got["basis"] == "real"

    async def test_after_a_restart_the_table_answers_without_computing(
        self, url, monkeypatch, scored
    ):
        answers, store = FakeAnswers(), _Store()
        first = await _get(url, OLD, store, answers, monkeypatch)
        layer_cache.answers.clear()  # a restart empties the memory
        scored["n"] = 0
        again = await _get(url, OLD, store, answers, monkeypatch)
        assert scored["n"] == 0 and again == first and list(again) == list(first)

    async def test_memory_answers_before_the_table(self, url, monkeypatch, scored):
        answers, store = FakeAnswers(), _Store()
        await _get(url, OLD, store, answers, monkeypatch)
        gets = answers.gets
        await _get(url, OLD, store, answers, monkeypatch)
        assert answers.gets == gets

    async def test_a_table_hit_is_kept_in_memory_for_the_next_ask(self, url, monkeypatch, scored):
        answers, store = FakeAnswers(), _Store()
        await _get(url, OLD, store, answers, monkeypatch)
        layer_cache.answers.clear()
        await _get(url, OLD, store, answers, monkeypatch)
        gets = answers.gets
        await _get(url, OLD, store, answers, monkeypatch)
        assert answers.gets == gets

    async def test_a_day_corrected_later_is_not_served_from_the_old_answer(
        self, url, monkeypatch, scored
    ):
        answers, store = FakeAnswers(), _Store()
        await _get(url, OLD, store, answers, monkeypatch)
        row = next(r for r in store.cells[0].rows if r.date == OLD - timedelta(days=3))
        row.precipitation_mm += 20
        store.version = "v2"  # the rewrite stamps `fetched_at`, which is in the data signature
        await _get(url, OLD, store, answers, monkeypatch)
        assert scored["n"] == 2 and len(answers.puts) == 2

    async def test_a_forecast_row_in_the_window_makes_it_a_slot_not_a_final_answer(
        self, url, monkeypatch, scored
    ):
        answers, store = FakeAnswers(), _Store()
        row = next(r for r in store.cells[0].rows if r.date == OLD - timedelta(days=3))
        row.source = "forecast"
        got = await _get(url, OLD, store, answers, monkeypatch)
        (put,) = answers.puts
        assert put[4] is False  # not final
        (stored,) = answers.rows.values()
        assert stored == got  # a slot keeps the whole answer: its key already holds the day

    async def test_the_default_date_is_kept_and_survives_a_restart(self, url, monkeypatch, scored):
        answers, store = FakeAnswers(), _Store()
        _recent_days_as_forecast(store)
        first = await _get(url, None, store, answers, monkeypatch)
        (put,) = answers.puts
        assert put[2] == TODAY - timedelta(days=1) and put[4] is False
        layer_cache.answers.clear()  # a restart
        scored["n"] = 0
        again = await _get(url, None, store, answers, monkeypatch)
        assert scored["n"] == 0 and again == first

    async def test_the_default_date_is_the_answer_of_the_last_day_with_data(
        self, url, monkeypatch, scored
    ):
        by_default = await _get(url, None, _Store(), FakeAnswers(), monkeypatch)
        layer_cache.answers.clear()
        by_date = await _get(
            url, TODAY - timedelta(days=1), _Store(), FakeAnswers(), monkeypatch)
        assert by_default == by_date

    async def test_it_is_the_same_answer_as_without_the_table(self, url, monkeypatch, scored):
        for on in (None, TODAY + timedelta(days=2), TODAY - timedelta(days=3)):
            layer_cache.answers.clear()
            want = await _get(url, on, _Store(), None, monkeypatch)
            layer_cache.answers.clear()
            got = await _get(url, on, _Store(), FakeAnswers(), monkeypatch)
            assert got == want and list(got) == list(want)

    async def test_a_day_ahead_is_kept_and_survives_a_restart(self, url, monkeypatch, scored):
        answers, store = FakeAnswers(), _Store()
        ahead = TODAY + timedelta(days=2)
        first = await _get(url, ahead, store, answers, monkeypatch)
        assert first["basis"] == "forecast" and answers.puts[0][4] is False
        layer_cache.answers.clear()
        scored["n"] = 0
        assert await _get(url, ahead, store, answers, monkeypatch) == first
        assert scored["n"] == 0

    async def test_new_data_is_not_served_the_old_slot(self, url, monkeypatch, scored):
        answers, store = FakeAnswers(), _Store()
        _recent_days_as_forecast(store)
        await _get(url, None, store, answers, monkeypatch)
        store.version = "v2"  # the nightly refresh
        layer_cache.answers.clear()
        scored["n"] = 0
        await _get(url, None, store, answers, monkeypatch)
        assert scored["n"] == 1 and len(answers.puts) == 2

    async def test_a_default_date_the_archive_has_confirmed_is_final_and_ignores_a_refresh(
        self, url, monkeypatch, scored
    ):
        answers, store = FakeAnswers(), _Store()  # every past day is archive
        await _get(url, None, store, answers, monkeypatch)
        assert answers.puts[0][4] is True
        store.version = "v2"  # a refresh that changes no value
        layer_cache.answers.clear()
        scored["n"] = 0
        await _get(url, None, store, answers, monkeypatch)
        assert scored["n"] == 0

    async def test_the_next_day_is_not_served_the_old_slot(self, url, monkeypatch, scored):
        answers, store = FakeAnswers(), _Store()
        _recent_days_as_forecast(store)
        await _get(url, None, store, answers, monkeypatch)
        layer_cache.answers.clear()
        scored["n"] = 0
        await _get(url, None, store, answers, monkeypatch, today=TODAY + timedelta(days=1))
        assert scored["n"] == 1

    async def test_an_answer_with_nothing_scored_is_not_stored(self, url, monkeypatch, scored):
        # before the first stored day no cell is scored: nothing worth keeping, and it is
        # cheap to work out again
        answers, store = FakeAnswers(), _Store()
        got = await _get(url, TODAY - timedelta(days=800), store, answers, monkeypatch)
        assert "scored" not in {c["status"] for c in got["cells"]}
        assert answers.puts == []

    async def test_a_table_that_fails_never_breaks_the_layer(self, url, monkeypatch, scored):
        answers = FakeAnswers()
        answers.fail = True
        got = await _get(url, OLD, _Store(), answers, monkeypatch)
        assert got["date"] == OLD.isoformat() and scored["n"] == 1

    async def test_without_a_table_it_is_the_layer_as_before(self, url, monkeypatch, scored):
        got = await _get(url, OLD, _Store(), None, monkeypatch)
        assert got["date"] == OLD.isoformat() and scored["n"] == 1

    async def test_a_stored_answer_read_another_day_carries_that_day_s_fields(
        self, url, monkeypatch, scored
    ):
        answers, store = FakeAnswers(), _Store()
        first = await _get(url, OLD, store, answers, monkeypatch)
        layer_cache.answers.clear()
        scored["n"] = 0
        tomorrow = TODAY + timedelta(days=1)
        again = await _get(url, OLD, store, answers, monkeypatch, today=tomorrow)
        assert scored["n"] == 0
        assert again["forecast_from"] == tomorrow.isoformat()
        assert {k: v for k, v in again.items() if k not in path.WINDOW_KEYS} == {
            k: v for k, v in first.items() if k not in path.WINDOW_KEYS}


async def test_the_excellent_set_and_a_species_are_stored_apart(monkeypatch, scored):
    answers, store = FakeAnswers(), _Store()
    await _get(EXCELLENT, OLD, store, answers, monkeypatch)
    await _get(SPECIES, OLD, store, answers, monkeypatch)
    assert sorted((p[0], p[1]) for p in answers.puts) == [("excellent", None), ("species", "esp-1")]


class _CountingStore(_Store):
    def __init__(self):
        super().__init__()
        self.listed = self.fingerprinted = 0

    async def list_cells(self):
        self.listed += 1
        return await super().list_cells()

    async def rows_fingerprint(self, since, until):
        self.fingerprinted += 1
        return await super().rows_fingerprint(since, until)


async def test_a_hit_reads_the_cells_and_the_fingerprint_once_per_state_of_the_data(
    monkeypatch, scored
):
    answers, store = FakeAnswers(), _CountingStore()
    await _get(EXCELLENT, OLD, store, answers, monkeypatch)
    layer_cache.answers.clear()  # the answer itself gone: it comes from the table
    await _get(EXCELLENT, OLD, store, answers, monkeypatch)
    assert (store.listed, store.fingerprinted) == (1, 1) and scored["n"] == 1
    store.version = "v2"  # new data: the key is worked out again
    await _get(EXCELLENT, OLD, store, answers, monkeypatch)
    assert (store.listed, store.fingerprinted) == (2, 2)


class _ClimateCountingStore(_Store):
    def __init__(self):
        super().__init__()
        self.climate_reads = 0

    async def loaded_cells_climate(self, since, **kw):
        self.climate_reads += 1
        return await super().loaded_cells_climate(since, **kw)


async def test_a_run_of_other_answers_does_not_push_out_the_last_day_with_data(
    monkeypatch, scored
):
    # a backfill or a scrub fills the 64 answers; the default map must not read the 30 days again
    answers, store = FakeAnswers(), _ClimateCountingStore()
    _recent_days_as_forecast(store)
    await _get(EXCELLENT, None, store, answers, monkeypatch)
    for i in range(layer_cache.MAX_ENTRIES):
        layer_cache.answers.put(("other", i), {})
    store.climate_reads = 0
    await _get(EXCELLENT, None, store, answers, monkeypatch)
    assert store.climate_reads == 0 and scored["n"] == 1  # from the table, key from memory
