"""The scoring layers are worked out one at a time and once per key (layer_cache.compute_once)."""
import asyncio

import pytest

from app.services import layer_cache


class _Request:
    def __init__(self, gone: bool = False) -> None:
        self.gone = gone

    async def is_disconnected(self) -> bool:
        return self.gone


@pytest.fixture(autouse=True)
def _fresh_cache():
    layer_cache.answers.clear()
    yield
    layer_cache.answers.clear()


async def test_the_same_key_is_computed_once_for_everyone():
    calls = 0

    async def compute():
        nonlocal calls
        calls += 1
        await asyncio.sleep(0.05)
        return {"n": calls}

    results = await asyncio.gather(
        *(layer_cache.compute_once("k", _Request(), compute) for _ in range(5))
    )
    assert calls == 1
    assert all(r == {"n": 1} for r in results)


async def test_different_keys_run_one_after_the_other():
    running = 0
    peak = 0

    async def compute():
        nonlocal running, peak
        running += 1
        peak = max(peak, running)
        await asyncio.sleep(0.02)
        running -= 1
        return {"ok": True}

    await asyncio.gather(*(layer_cache.compute_once(f"k{i}", None, compute) for i in range(4)))
    assert peak == 1


async def test_a_request_whose_client_left_is_dropped_when_its_turn_comes():
    computed = []

    def make(name):
        async def compute():
            computed.append(name)
            await asyncio.sleep(0.05)
            return {"name": name}

        return compute

    first = asyncio.create_task(layer_cache.compute_once("a", _Request(), make("a")))
    await asyncio.sleep(0)  # `a` holds the turn
    gone = _Request()
    middle = asyncio.create_task(layer_cache.compute_once("b", gone, make("b")))
    last = asyncio.create_task(layer_cache.compute_once("c", _Request(), make("c")))
    await asyncio.sleep(0.01)
    gone.gone = True  # the day bar moved on while `b` waited

    assert await first == {"name": "a"}
    with pytest.raises(layer_cache.Abandoned):
        await middle
    assert await last == {"name": "c"}
    assert computed == ["a", "c"]


async def test_a_failure_is_not_remembered_and_the_next_one_computes():
    async def boom():
        raise RuntimeError("db down")

    with pytest.raises(RuntimeError):
        await layer_cache.compute_once("k", None, boom)

    async def fine():
        return {"ok": True}

    assert await layer_cache.compute_once("k", None, fine) == {"ok": True}
