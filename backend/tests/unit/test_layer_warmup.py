from datetime import date

import pytest

from app.routers import observatory_layer as layers
from app.services import layer_warmup


class _Session:
    async def __aenter__(self):
        return object()

    async def __aexit__(self, *exc):
        return False


_stored: list = []
seen_args: list = []
queued: list = []
TABLE = object()


async def _write():
    _stored.append("written")


async def _broken_write():
    raise RuntimeError("table down")


@pytest.fixture(autouse=True)
def _reset(monkeypatch):
    _stored.clear()
    seen_args.clear()
    queued.clear()
    monkeypatch.setattr(layers, "get_layer_answers", lambda: TABLE)
    # a day no species' window holds: the species step is its own tests
    monkeypatch.setattr(layers, "_today", lambda: date(2026, 2, 1))


broken_species: set = set()


@pytest.fixture
def calls(monkeypatch):
    broken_species.clear()
    seen: list[tuple] = []

    async def excellent(request, on, db, store, answers, background):
        seen.append(("excellent", request, on))
        seen_args.append((answers, background))
        for task in queued:  # what the endpoint does when it computed: queue its write
            background.add_task(task)
        return {}

    async def species(request, species, on, db, store, answers, background):
        if species in broken_species:
            raise RuntimeError("boom")
        seen.append(("species", species, on))
        seen_args.append((answers, background))
        for task in queued:
            background.add_task(task)
        return {}

    async def rain(window, on, store):
        seen.append(("rain", window, on))
        return {}

    async def temperature(on, store):
        seen.append(("temperature", on))
        return {}

    async def wind(on, store):
        seen.append(("wind", on))
        return {}

    monkeypatch.setattr(layer_warmup, "AsyncSessionLocal", lambda: _Session())
    monkeypatch.setattr(layer_warmup, "SqlCellStore", lambda db: object())
    monkeypatch.setattr(layers, "probability_excellent_layer", excellent)
    monkeypatch.setattr(layers, "probability_layer", species)
    monkeypatch.setattr(layers, "rain", rain)
    monkeypatch.setattr(layers, "temperature", temperature)
    monkeypatch.setattr(layers, "wind", wind)
    return seen


async def test_warms_the_default_day_of_every_layer_without_a_request(calls):
    took = await layer_warmup.warm_default_layers()
    assert [c[0] for c in calls] == ["excellent", "rain", "temperature", "wind"]
    assert calls[0] == ("excellent", None, None)  # no request, no date: what the page asks first
    assert calls[1] == ("rain", "7d", None)
    assert set(took) == {"excellent", "rain", "temperature", "wind"}
    assert all(v is not None for v in took.values())


async def test_a_failing_layer_does_not_stop_the_next_ones(calls, monkeypatch):
    async def broken(window, on, store):
        raise RuntimeError("boom")

    monkeypatch.setattr(layers, "rain", broken)
    took = await layer_warmup.warm_default_layers()
    assert took["rain"] is None
    assert [c[0] for c in calls] == ["excellent", "temperature", "wind"]


async def test_the_default_answer_is_handed_the_table_and_written_before_the_next_layer(calls):
    queued.append(_write)
    await layer_warmup.warm_default_layers()
    answers, background = seen_args[0]
    assert answers is TABLE and background is not None
    assert _stored == ["written"]  # the write the endpoint queued has run when the warm start ends


async def test_with_the_table_off_the_endpoint_gets_none(calls, monkeypatch):
    monkeypatch.setattr(layers, "get_layer_answers", lambda: None)
    await layer_warmup.warm_default_layers()
    assert seen_args[0][0] is None


async def test_a_write_that_fails_does_not_stop_the_next_layers(calls):
    queued.append(_broken_write)
    await layer_warmup.warm_default_layers()
    assert [c[0] for c in calls] == ["excellent", "rain", "temperature", "wind"]


async def test_the_species_of_the_list_are_warmed_in_their_window_through_the_table(
    calls, monkeypatch
):
    monkeypatch.setattr(layers, "_today", lambda: date(2026, 7, 15))  # only the rossinyol's
    queued.append(_write)
    took = await layer_warmup.warm_default_layers()
    assert [c for c in calls if c[0] == "species"] == [("species", "esp-045", None)]
    assert "species:esp-045" in took
    answers, _ = seen_args[-1]
    assert answers is TABLE and _stored == ["written"] * 2  # excellent's and the species' write


async def test_in_the_middle_of_the_season_every_species_of_the_list_is_warmed(
    calls, monkeypatch
):
    monkeypatch.setattr(layers, "_today", lambda: date(2026, 10, 30))
    await layer_warmup.warm_default_layers()
    asked = [c[1] for c in calls if c[0] == "species"]
    assert asked == ["esp-001", "esp-035", "esp-036", "esp-045", "esp-049", "esp-050", "esp-091"]


async def test_out_of_every_window_no_species_is_asked(calls):
    await layer_warmup.warm_default_layers()
    assert not [c for c in calls if c[0] == "species"]


async def test_a_species_that_fails_does_not_stop_the_next_ones(calls, monkeypatch):
    monkeypatch.setattr(layers, "_today", lambda: date(2026, 10, 30))
    broken_species.add("esp-001")
    took = await layer_warmup.warm_default_layers()
    assert took["species:esp-001"] is None
    assert [c[1] for c in calls if c[0] == "species"][0] == "esp-035"


async def test_the_species_wait_for_the_main_layers(calls, monkeypatch):
    monkeypatch.setattr(layers, "_today", lambda: date(2026, 10, 30))
    await layer_warmup.warm_default_layers()
    assert [c[0] for c in calls][:4] == ["excellent", "rain", "temperature", "wind"]


async def test_with_the_table_off_no_species_is_warmed(calls, monkeypatch):
    # nothing would be kept: the work would be thrown away
    monkeypatch.setattr(layers, "_today", lambda: date(2026, 10, 30))
    monkeypatch.setattr(layers, "get_layer_answers", lambda: None)
    await layer_warmup.warm_default_layers()
    assert not [c for c in calls if c[0] == "species"]
