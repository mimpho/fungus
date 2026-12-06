"""Final-date rule and key of the stored layer answers (S2 of feat/stored-answers). No DB: the
fingerprint's SQL is compiled and the rest is pure."""
import dataclasses
from datetime import date, timedelta

from sqlalchemy.dialects import postgresql

from app.services import layer_answer_key as key
from app.services.cell_provider import CellInfo
from app.services.cell_store import RowsFingerprint, rows_fingerprint_statement
from app.services.point_species import SpeciesRecord

TODAY = date(2026, 12, 6)
ON = date(2026, 11, 20)


def _sql(statement) -> str:
    return str(statement.compile(dialect=postgresql.dialect()))


def _fp(**kw) -> RowsFingerprint:
    base = dict(count=45000, last_date=ON, has_forecast=False, digest=123456789)
    return RowsFingerprint(**{**base, **kw})


def _sp(**kw) -> SpeciesRecord:
    base = dict(
        id="esp-1", scientific_name="Boletus edulis", edibility="excelente",
        temp_min_c=5.0, temp_opt_c=14.0, temp_max_c=22.0, rain_min_mm=30.0, rain_opt_mm=80.0,
        cycle_days=10, forest_types=("pinar",), fruiting_months=(9, 10, 11),
        elevation_min_m=400, elevation_max_m=1500,
    )
    return SpeciesRecord(**{**base, **kw})


def _cell(cid="41.7743_2.4482", elevation=667.0, **kw) -> CellInfo:
    return CellInfo(cid, 41.7743, 2.4482, elevation, **kw)


class TestWindow:
    def test_it_is_the_history_the_layer_reads_up_to_the_date(self):
        since, until = key.fingerprint_window(TODAY, ON)
        assert until == ON and since < ON

    def test_it_does_not_move_with_today(self):
        assert key.fingerprint_window(TODAY, ON) == key.fingerprint_window(
            TODAY + timedelta(days=30), ON)


class TestFingerprintSql:
    SQL = _sql(rows_fingerprint_statement(date(2026, 8, 1), ON))

    def test_it_reads_only_loaded_cells_inside_the_window(self):
        assert "JOIN cells" in self.SQL and "loaded_to IS NOT NULL" in self.SQL
        assert "climate_cell_history.date >=" in self.SQL
        assert "climate_cell_history.date <=" in self.SQL

    def test_it_says_whether_any_row_is_a_forecast_and_the_last_day(self):
        assert "bool_or(climate_cell_history.source =" in self.SQL
        assert "max(climate_cell_history.date)" in self.SQL

    def test_it_digests_what_the_model_reads(self):
        assert "hashtextextended" in self.SQL
        for column in ("temp_max_c", "temp_min_c", "temp_avg_c", "soil_temp_c",
                       "precipitation_mm", "humidity_pct", "wind_kmh"):
            assert f"climate_cell_history.{column}" in self.SQL

    def test_a_download_of_the_same_values_does_not_change_it(self):
        # the nightly refresh rewrites the last 10 days with a new fetched_at; the model does not
        # read it, nor the wind detail
        assert "fetched_at" not in self.SQL and "wind_mean_kmh" not in self.SQL


class TestIsFinal:
    def test_an_old_date_with_archive_rows_only_is_final(self):
        assert key.is_final(_fp(), TODAY, ON)

    def test_a_forecast_row_inside_the_window_is_not_final(self):
        assert not key.is_final(_fp(has_forecast=True), TODAY, ON)

    def test_today_and_the_days_ahead_are_never_final(self):
        for on in (TODAY, TODAY + timedelta(days=3)):
            assert not key.is_final(_fp(last_date=on), TODAY, on)

    def test_a_date_the_data_does_not_reach_is_not_final(self):
        # asked for ON, the last stored day is earlier: the answer would be for another day
        assert not key.is_final(_fp(last_date=ON - timedelta(days=2)), TODAY, ON)

    def test_no_rows_is_not_final(self):
        assert not key.is_final(_fp(count=0, last_date=None, digest=0), TODAY, ON)


class TestAnswerKey:
    SPECIES = [_sp()]
    CELLS = [_cell("a", 100.0), _cell("b", 900.0)]

    def _key(self, species=None, cells=None, fp=None) -> str:
        return key.answer_key(
            self.SPECIES if species is None else species,
            self.CELLS if cells is None else cells, _fp() if fp is None else fp)

    def test_it_is_stable(self):
        assert self._key() == self._key()
        assert len(self._key()) == 32

    def test_a_row_filled_or_corrected_later_makes_a_new_key(self):
        assert self._key(fp=_fp(digest=1)) != self._key()
        assert self._key(fp=_fp(count=45001)) != self._key()
        assert self._key(fp=_fp(last_date=ON + timedelta(days=1))) != self._key()

    def test_an_edited_species_makes_a_new_key(self):
        edited = [dataclasses.replace(self.SPECIES[0], temp_opt_c=15.0)]
        assert self._key(species=edited) != self._key()

    def test_the_excellent_set_changing_makes_a_new_key(self):
        assert self._key(species=self.SPECIES + [_sp(id="esp-2")]) != self._key()

    def test_the_order_of_the_species_counts_because_the_answer_lists_them_in_it(self):
        two = [_sp(id="esp-1"), _sp(id="esp-2")]
        assert self._key(species=two) != self._key(species=list(reversed(two)))

    def test_a_cell_changing_its_elevation_or_a_new_cell_makes_a_new_key(self):
        assert self._key(cells=[_cell("a", 100.0), _cell("b", 950.0)]) != self._key()
        assert self._key(cells=self.CELLS + [_cell("c")]) != self._key()

    def test_the_order_of_the_cells_does_not_matter(self):
        assert self._key(cells=list(reversed(self.CELLS))) == self._key()

    def test_what_changes_every_night_is_not_in_the_key(self):
        # `refreshed_at` is rewritten by every refresh and would invalidate everything
        from datetime import UTC, datetime
        refreshed = [dataclasses.replace(c, refreshed_at=datetime(2026, 12, 6, tzinfo=UTC))
                     for c in self.CELLS]
        assert self._key(cells=refreshed) == self._key()

    def test_a_new_scoring_version_makes_a_new_key(self, monkeypatch):
        before = self._key()
        monkeypatch.setattr(key, "MODEL_VERSION", "9.9")
        assert self._key() != before

    def test_a_new_answer_version_makes_a_new_key(self, monkeypatch):
        before = self._key()
        monkeypatch.setattr(key, "ANSWER_VERSION", key.ANSWER_VERSION + 1)
        assert self._key() != before

    def test_the_model_constants_the_answer_is_built_from_are_in_the_key(self, monkeypatch):
        before = self._key()
        monkeypatch.setattr(key, "BAND_STEP_M", 200)
        assert self._key() != before


class TestSlotKey:
    SPECIES = [_sp()]
    SIGNATURE = (424, "2026-12-06 00:44", "2026-12-05", "2026-12-06 00:45", "2026-12-06 00:45")

    def _key(self, signature=None, today=TODAY, species=None):
        return key.slot_key(self.SPECIES if species is None else species, today,
                            self.SIGNATURE if signature is None else signature)

    def test_it_is_stable(self):
        assert self._key() == self._key() and len(self._key()) == 32

    def test_new_data_makes_a_new_key(self):
        assert self._key(signature=self.SIGNATURE[:-1] + ("2026-12-06 07:00",)) != self._key()

    def test_the_next_day_makes_a_new_key(self):
        assert self._key(today=TODAY + timedelta(days=1)) != self._key()

    def test_an_edited_species_makes_a_new_key(self):
        assert self._key(species=[_sp(temp_opt_c=15.0)]) != self._key()

    def test_it_is_never_the_key_of_a_final_answer(self):
        assert self._key() != key.answer_key(self.SPECIES, [_cell()], _fp())
