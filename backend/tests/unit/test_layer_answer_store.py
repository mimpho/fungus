"""Stored layer answers (S1 of feat/stored-answers): the table, its migration, the codec and the
SQL of the store. No DB: statements are compiled, as in test_day_series_storage."""
import gzip
import json
from datetime import UTC, date, datetime, timedelta

import pytest
from sqlalchemy.dialects import postgresql

from app.models import LayerAnswer
from app.services import layer_answer_store as store
from tests.unit.test_climate_cell_model import VERSIONS, _load_migration

DAY = date(2026, 10, 1)
NOW = datetime(2026, 12, 6, 12, 0, tzinfo=UTC)


def _sql(statement) -> str:
    return str(statement.compile(dialect=postgresql.dialect()))


class TestCodec:
    ANSWER = {"cells": [{"id": "41.7743_2.4482", "score": 63.25, "band": None}], "n": 1,
              "text": "bosque ñ"}

    def test_round_trip_is_identical(self):
        assert store.decode_answer(store.encode_answer(self.ANSWER)) == self.ANSWER

    def test_the_payload_is_gzip_and_smaller_than_the_json(self):
        big = {"cells": [{"id": f"c{i}", "score": 50.5} for i in range(500)]}
        payload = store.encode_answer(big)
        assert payload[:2] == b"\x1f\x8b"
        assert len(payload) < len(json.dumps(big))

    def test_the_same_answer_always_gives_the_same_bytes(self):
        # the gzip header carries a timestamp unless it is pinned
        assert store.encode_answer(self.ANSWER) == store.encode_answer(dict(self.ANSWER))

    def test_floats_come_back_exactly(self):
        answer = {"v": [0.1 + 0.2, 1e-7, 63.333333333333336]}
        assert store.decode_answer(store.encode_answer(answer)) == answer

    def test_nan_is_refused_instead_of_stored_as_invalid_json(self):
        with pytest.raises(ValueError):
            store.encode_answer({"v": float("nan")})

    def test_a_corrupt_payload_reads_as_a_miss(self):
        assert store.decode_or_none(b"not gzip") is None
        assert store.decode_or_none(gzip.compress(b"{broken")) is None
        assert store.decode_or_none(gzip.compress(b"[1, 2]")) is None  # an answer is an object

    def test_a_good_payload_decodes(self):
        assert store.decode_or_none(store.encode_answer({"a": 1})) == {"a": 1}


class TestTouch:
    def test_a_row_used_today_is_not_touched(self):
        assert not store.needs_touch(NOW - timedelta(hours=23), NOW)

    def test_a_row_last_used_a_day_ago_is_touched(self):
        assert store.needs_touch(NOW - timedelta(days=1), NOW)

    def test_the_statement_repeats_the_rule_so_two_requests_cannot_both_write(self):
        sql = _sql(store.touch_statement(7, NOW))
        assert "UPDATE layer_answers SET last_used_at" in sql
        # the same boundary as needs_touch: exactly a day old is touched
        assert "last_used_at <=" in sql


class TestTable:
    def test_the_columns(self):
        assert set(LayerAnswer.__table__.c.keys()) == {
            "id", "layer", "species_id", "answer_date", "model_version", "key_hash", "payload",
            "size_bytes", "final", "created_at", "last_used_at"}

    def test_the_payload_is_bytes(self):
        assert LayerAnswer.__table__.c.payload.type.python_type is bytes

    def test_only_the_species_may_have_a_species_id(self):
        checks = [c for c in LayerAnswer.__table__.constraints if c.__class__.__name__ ==
                  "CheckConstraint"]
        text = " ".join(str(c.sqltext) for c in checks)
        assert "excellent" in text and "species_id IS NULL" in text

    def test_one_answer_per_layer_species_date_and_key_even_without_species(self):
        unique = next(c for c in LayerAnswer.__table__.constraints
                      if c.__class__.__name__ == "UniqueConstraint")
        assert [c.name for c in unique.columns] == [
            "layer", "species_id", "answer_date", "key_hash"]
        # the excellent set has no species id: NULLs must still collide
        assert unique.dialect_options["postgresql"]["nulls_not_distinct"] is True

    def test_eviction_reads_the_last_use(self):
        assert any(i.name == "ix_layer_answers_last_used_at" for i in LayerAnswer.__table__.indexes)


class TestMigration:
    def _migration(self):
        return _load_migration(VERSIONS / "029_layer_answers.py")

    def test_follows_028(self):
        m = self._migration()
        assert (m.revision, m.down_revision) == ("029", "028")

    def test_builds_the_model_and_enables_rls(self, monkeypatch):
        m = self._migration()
        made, executed, indexes = {}, [], []
        monkeypatch.setattr(m.op, "create_table", lambda name, *items: made.update({name: items}))
        monkeypatch.setattr(m.op, "create_index", lambda *a, **k: indexes.append(a))
        monkeypatch.setattr(m.op, "execute", executed.append)
        m.upgrade()
        columns = {i.name for i in made["layer_answers"] if hasattr(i, "type")}
        assert columns == set(LayerAnswer.__table__.c.keys())
        assert executed == ["ALTER TABLE layer_answers ENABLE ROW LEVEL SECURITY"]
        assert indexes[0][0] == "ix_layer_answers_last_used_at"

    def test_downgrade_drops_the_table(self, monkeypatch):
        m = self._migration()
        dropped = []
        monkeypatch.setattr(m.op, "drop_table", dropped.append)
        monkeypatch.setattr(m.op, "drop_index", lambda *a, **k: None)
        m.downgrade()
        assert dropped == ["layer_answers"]


class TestSql:
    def test_the_excellent_set_is_looked_up_with_a_null_species(self):
        sql = _sql(store.get_statement("excellent", None, DAY, "h"))
        assert "species_id IS NULL" in sql and "answer_date" in sql and "key_hash" in sql

    def test_a_species_is_looked_up_by_its_id(self):
        sql = _sql(store.get_statement("species", "esp-001", DAY, "h"))
        assert "species_id =" in sql and "IS NULL" not in sql

    def test_putting_replaces_the_payload_of_the_same_key(self):
        sql = _sql(store.put_statement(
            "excellent", None, DAY, "h", "2.1", b"x", final=True, now=NOW))
        assert "ON CONFLICT (layer, species_id, answer_date, key_hash) DO UPDATE" in sql
        assert "payload" in sql and "size_bytes" in sql

    def test_total_bytes_is_zero_for_an_empty_table_and_can_be_one_layer(self):
        sql = _sql(store.total_bytes_statement("species"))
        assert "coalesce(sum(layer_answers.size_bytes)" in sql and "layer =" in sql

    def test_eviction_keeps_the_most_recently_used_up_to_the_limit(self):
        sql = _sql(store.evict_statement("species", 1000))
        assert sql.startswith("DELETE FROM layer_answers")
        assert "ORDER BY layer_answers.last_used_at DESC" in sql and "layer =" in sql
        assert "sum(layer_answers.size_bytes) OVER" in sql


class _Db:
    """Records the statements and answers the sum of the layer's bytes."""

    def __init__(self, total=0):
        self.sql, self.total, self.commits = [], total, 0

    async def execute(self, statement):
        self.sql.append(_sql(statement))
        return type("R", (), {"rowcount": 3})()

    async def scalar(self, statement):
        self.sql.append(_sql(statement))
        return self.total

    async def commit(self):
        self.commits += 1


class TestSlots:
    """The answers of the dates that are not final: one per layer, species and date, replaced
    when the data changes, and dropped when nobody asks for them any more."""

    def test_a_new_slot_replaces_the_other_keys_of_the_same_date(self):
        sql = _sql(store.replace_slot_statement("species", "esp-1", DAY, "new"))
        assert sql.startswith("DELETE FROM layer_answers")
        assert "final IS false" in sql and "key_hash !=" in sql and "answer_date =" in sql
        assert "species_id =" in sql

    def test_the_excellent_slot_is_matched_without_a_species(self):
        sql = _sql(store.replace_slot_statement("excellent", None, DAY, "new"))
        assert "species_id IS NULL" in sql

    def test_a_slot_nobody_used_for_two_days_is_dropped_final_answers_never(self):
        sql = _sql(store.purge_slots_statement(NOW))
        assert "final IS false" in sql and "last_used_at <" in sql

    async def test_putting_a_final_answer_is_one_write(self):
        db = _Db()
        await store.SqlLayerAnswerStore(db).put(
            "excellent", None, DAY, "k", "2.1", {"a": 1}, final=True, now=NOW)
        assert len(db.sql) == 1 and db.commits == 1

    async def test_putting_a_slot_also_replaces_the_old_one_and_purges(self):
        db = _Db()
        await store.SqlLayerAnswerStore(db).put(
            "excellent", None, DAY, "k", "2.1", {"a": 1}, final=False, now=NOW)
        assert len(db.sql) == 3 and db.commits == 1
        assert db.sql[1].startswith("DELETE") and db.sql[2].startswith("DELETE")


class TestCap:
    async def test_under_the_cap_nothing_is_evicted(self):
        db = _Db(total=900)
        assert await store.SqlLayerAnswerStore(db).enforce_cap(1000) == 0
        assert not any(q.startswith("DELETE") for q in db.sql)

    async def test_over_the_cap_the_least_recently_used_go(self):
        db = _Db(total=1500)
        assert await store.SqlLayerAnswerStore(db).enforce_cap(1000) == 3
        assert any(q.startswith("DELETE") for q in db.sql)

    async def test_the_species_are_capped_after_writing_and_the_excellent_set_is_not(self):
        db = _Db(total=10**9)

        class _Session:
            async def __aenter__(self):
                return db

            async def __aexit__(self, *exc):
                return False

        answers = store.LayerAnswers(lambda: _Session(), cap_bytes=1000)
        await answers.put("species", "esp-1", DAY, "k", "2.1", {"a": 1}, final=False)
        assert any(q.startswith("DELETE") and "ORDER BY" in q for q in db.sql)
        db.sql.clear()
        await answers.put("excellent", None, DAY, "k", "2.1", {"a": 1}, final=False)
        assert not any("ORDER BY" in q for q in db.sql)
