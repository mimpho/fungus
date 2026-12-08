"""What a map layer reads when its answer is already there (F2 of the free speed plan): the data
signature and the excellent species are remembered for a minute and forgotten when this process
writes; the answer is written without FastAPI's encoder. No DB."""
import json
from datetime import date, datetime
from types import SimpleNamespace

from app.routers import observatory_layer as layer
from app.services import cell_store, day_series_store
from app.services.cell_store import SqlCellStore
from app.services.day_series_store import excellent_species
from tests.unit.test_layer_probability import _row, _sp

AT = datetime(2026, 12, 8, 1, 10)


class _SignatureDb:
    """Counts the queries of `data_signature` (one execute, two scalars) and the writes."""

    def __init__(self):
        self.queries = 0
        self.fetched = AT

    async def execute(self, _statement):
        self.queries += 1
        return SimpleNamespace(one=lambda: (3, AT, date(2026, 12, 7)))

    async def scalar(self, _statement):
        return self.fetched

    async def commit(self):
        pass


class TestTheDataSignatureIsRemembered:
    async def test_a_second_ask_does_not_query(self):
        db = _SignatureDb()
        store = SqlCellStore(db)
        first = await store.data_signature()
        assert await store.data_signature() == first and db.queries == 1

    async def test_it_is_remembered_across_stores_of_the_same_process(self):
        db = _SignatureDb()
        await SqlCellStore(db).data_signature()
        await SqlCellStore(db).data_signature()  # each request gets its own store
        assert db.queries == 1

    async def test_it_asks_again_after_the_ttl(self):
        db = _SignatureDb()
        store = SqlCellStore(db)
        await store.data_signature()
        cell_store._signature["at"] -= cell_store.SIGNATURE_TTL_S + 1
        db.fetched = datetime(2026, 12, 8, 2, 0)  # written by a script from elsewhere
        assert (await store.data_signature())[3] == db.fetched and db.queries == 2

    async def test_writing_rows_forgets_it(self):
        db = _SignatureDb()
        store = SqlCellStore(db)
        await store.data_signature()
        await store.upsert_rows([])
        await store.data_signature()
        assert db.queries == 2

    async def test_marking_a_cell_loaded_forgets_it(self):
        db = _SignatureDb()
        store = SqlCellStore(db)
        await store.data_signature()
        await store.mark_loaded("c1", date(2025, 1, 1), date(2026, 12, 7), AT)
        queries = db.queries  # the update itself is an execute
        await store.data_signature()
        assert db.queries == queries + 1


class _SpeciesDb:
    def __init__(self):
        self.asks = 0
        self.species = _row(_sp(edibility="excelente"))

    async def scalars(self, _query):
        self.asks += 1
        return SimpleNamespace(all=lambda: [self.species])


class TestTheExcellentSpeciesAreRemembered:
    async def test_a_second_ask_does_not_query(self):
        db = _SpeciesDb()
        first = await excellent_species(db)
        assert await excellent_species(db) == first and db.asks == 1

    async def test_a_caller_changing_its_list_does_not_change_the_next_answer(self):
        db = _SpeciesDb()
        (await excellent_species(db)).clear()
        assert await excellent_species(db) == await excellent_species(_SpeciesDb())

    async def test_it_asks_again_after_the_ttl(self):
        db = _SpeciesDb()
        await excellent_species(db)
        day_series_store._excellent["at"] -= day_series_store.SPECIES_TTL_S + 1
        await excellent_species(db)
        assert db.asks == 2


class TestTheAnswerIsWrittenAsItIs:
    def test_the_body_is_the_json_of_the_answer(self):
        answer = {"date": "2026-12-07", "cells": [{"id": "c1", "score": 41.5, "f": None}]}
        response = layer._json(answer)
        assert json.loads(response.body) == answer
        assert response.media_type == "application/json"

    def test_a_value_json_cannot_write_goes_through_the_encoder(self):
        response = layer._json({"date": date(2026, 12, 7)})
        assert json.loads(response.body) == {"date": "2026-12-07"}
