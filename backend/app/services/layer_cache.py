"""Remembers the answers of the map layers while the data they come from has not changed.

A layer answer depends on the day, the stored climate, and the species. It costs seconds to
compute (the excellent edibles together ~3 s) and is asked again by everyone who opens the layer
or moves the day slider, so the last few answers are kept in memory (per server process). The key
carries a signature of the stored data (SqlCellStore.data_signature), so new climate rows, a
reloaded cell or an edited species make a new key and the old answers simply age out.
"""

import asyncio
import weakref
from collections import OrderedDict
from collections.abc import Awaitable, Callable, Hashable

from app.services import memory

MAX_ENTRIES = 64  # a day slider of ~40 positions per species fills 24 at once


class LayerCache:
    def __init__(self, max_entries: int = MAX_ENTRIES) -> None:
        self._max = max_entries
        self._items: OrderedDict[Hashable, dict] = OrderedDict()

    def get(self, key: Hashable) -> dict | None:
        value = self._items.get(key)
        if value is not None:
            self._items.move_to_end(key)
        return value

    def put(self, key: Hashable, value: dict) -> dict:
        self._items[key] = value
        self._items.move_to_end(key)
        while len(self._items) > self._max:
            self._items.popitem(last=False)
        return value

    def clear(self) -> None:
        self._items.clear()


answers = LayerCache()
# Small values worked out to build the keys of the stored answers (the loaded cells, the rows'
# fingerprint of a date's window, the last day with data), under the data signature: apart from
# `answers`, so a scrub of the day bar neither pushes the answers out nor is pushed out by them
keys = LayerCache(max_entries=256)


class Abandoned(Exception):
    """The client that asked has gone: its answer is not worked out."""


# The scoring layers cost seconds of CPU each. On a small instance two at once finish later than
# one after the other, and a day bar dragged back asks for many dates of which only the last
# matters: one at a time, and a request whose client has already gone is dropped when its
# turn comes.
# One turn per event loop (a loop of its own per test; the server has one)
_heavy: weakref.WeakKeyDictionary = weakref.WeakKeyDictionary()


def _turn() -> asyncio.Semaphore:
    loop = asyncio.get_running_loop()
    if loop not in _heavy:
        _heavy[loop] = asyncio.Semaphore(1)
    return _heavy[loop]


async def compute_once(key: Hashable, request, compute: Callable[[], Awaitable[dict]]) -> dict:
    """The remembered answer, or `compute()` once for everyone asking the same key.

    Requests for a key that is being computed wait their turn and find the answer remembered, so
    the same date is never worked out twice. `request` (Starlette's) lets a request whose client
    disconnected while waiting raise Abandoned instead of computing; None never skips."""
    if (hit := answers.get(key)) is not None:
        return hit
    async with _turn():
        if (hit := answers.get(key)) is not None:
            return hit
        if request is not None and await request.is_disconnected():
            raise Abandoned
        answer = answers.put(key, await compute())
        await memory.release()  # what the computation used, before the next one takes its turn
        return answer
