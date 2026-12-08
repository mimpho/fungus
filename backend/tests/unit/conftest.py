"""Unit tests never read the developer's local class rasters (local-data/): without them the
species of a point are judged as before, and the tests that want a habitat pass one in."""
import pytest

from app.config import settings
from app.connectors import open_meteo
from app.services import cell_store, day_series_store, layer_cache


@pytest.fixture(autouse=True)
def _no_local_rasters(monkeypatch, tmp_path):
    monkeypatch.setattr(settings, "forest_raster_dir", str(tmp_path / "no-forest"))
    monkeypatch.setattr(settings, "substrate_raster_dir", str(tmp_path / "no-substrate"))


@pytest.fixture(autouse=True)
def _no_open_meteo_pause():
    """The pause after a 429 is process-wide: one test's 429 must not block the next test."""
    open_meteo.reset_rate_limit_pause()
    yield
    open_meteo.reset_rate_limit_pause()


@pytest.fixture(autouse=True)
def _nothing_remembered_between_tests():
    """The data signature and the excellent species are remembered per process for a minute, and
    the pieces of the stored answers' keys under the signature (fakes often share one): one
    test's database must not answer the next test's."""
    def forget():
        cell_store.forget_data_signature()
        day_series_store.forget_excellent_species()
        layer_cache.keys.clear()

    forget()
    yield
    forget()


@pytest.fixture(autouse=True)
def _no_stored_answers(monkeypatch):
    """The layers' table of stored answers is off unless a test hands one in."""
    monkeypatch.setattr(settings, "layer_answers_enabled", False)
