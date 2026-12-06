import pytest

from app.routers import observatory_layer as layers
from app.services import layer_warmup


class _Session:
    async def __aenter__(self):
        return object()

    async def __aexit__(self, *exc):
        return False


@pytest.fixture
def calls(monkeypatch):
    seen: list[tuple] = []

    async def excellent(request, on, db, store):
        seen.append(("excellent", request, on))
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
