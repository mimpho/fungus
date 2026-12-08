"""Read path of the map's scoring layers: memory, then the table, then the computation (the
lookup order decided on 2026-12-06).

A **final** date (no forecast row in its window) is stored for good, without the fields that
depend on `today` and on the rows after the date (`WINDOW_KEYS`): they are worked out when the
answer is read, from the last days only, so an answer read tomorrow says what is true tomorrow.
Any other date (the default one, the last week, the days ahead) is stored whole in a **slot**
whose key holds the day and the state of the data: it is only served while neither has changed,
so the nightly refresh retires it, and a restart or a deploy does not. Everything here is an
optimisation: when the table or the fingerprint fails the layer is computed as before.
"""
import asyncio
import logging
from collections.abc import Awaitable, Callable
from datetime import date, timedelta

from app.services import layer_cache
from app.services.forecast_window import forecast_fresh_since, window_fields
from app.services.layer_answer_key import answer_key, fingerprint_window, is_final, slot_key
from app.services.layer_probability import CellClimate, reference_dates
from app.services.scoring_v2 import MODEL_VERSION

log = logging.getLogger(__name__)

# The fields of an answer that say what the data and the calendar allow (forecast_window)
WINDOW_KEYS = ("date", "last_data_date", "max_date", "forecast_from", "basis", "clamped")
# The window fields sit right before this key in the layers' answers
_AFTER_WINDOW = "in_season"
RECENT_DAYS = 30


def split_answer(answer: dict) -> dict:
    """The part of an answer that is kept."""
    return {k: v for k, v in answer.items() if k not in WINDOW_KEYS}


def join_answer(stored: dict, fields: dict) -> dict:
    """A new answer: `stored` with the window fields where the layers put them."""
    out: dict = {}
    for key, value in stored.items():
        if key == _AFTER_WINDOW:
            out.update(fields)
        out[key] = value
    return out


async def _recent_reference(store, today: date) -> tuple[date | None, date | None]:
    """(last observed day, last day that can be asked) from the recent days only. Worked out
    once per day and state of the data, whatever the date or species asked, and kept in
    `layer_cache.keys`: in the answers' cache a run of dates (a backfill, a scrub) pushed it out,
    and the default map paid the 30 days' read again (1-2.5 s on Render, 2026-12-08)."""
    key = ("window", today, await store.data_signature())
    ref = layer_cache.keys.get(key)
    if ref is None:
        recent_from = today - timedelta(days=RECENT_DAYS)
        stored = await store.loaded_cells_climate(recent_from)
        cells = [CellClimate(c.id, c.lat, c.lon, c.elevation_m, rows) for c, rows in stored]
        last, reach = await asyncio.to_thread(
            reference_dates, cells, today, forecast_fresh_since(today))
        ref = layer_cache.keys.put(key, {"last": last, "reach": reach})
    return ref["last"], ref["reach"]


async def _window_fields(store, today: date, on: date) -> dict:
    """The window fields of the answer for the past day `on`."""
    last, reach = await _recent_reference(store, today)
    shown = None if reach is None else min(on, reach)
    return {k: window_fields(shown, last, reach, today, on)[k] for k in WINDOW_KEYS}


async def serve(
    *,
    layer: str,
    species_id: str | None,
    species: list,
    on: date | None,
    today: date,
    store,
    answers,
    request,
    background,
    compute: Callable[[], Awaitable[dict]],
    stages=None,
) -> dict | None:
    """The answer from memory, the table or `compute` (which returns the whole answer), or None
    when nothing here applies (no table, or its pieces failed): the caller then goes on as
    before. Raises layer_cache.Abandoned when the client left while waiting for its turn.

    No date asked is the last day with data, the one `/probability*` answers by default.
    `stages` (layer_timing.Stages), when given, gets a mark once the key is known."""
    if answers is None:
        return None
    try:
        asked = on
        if asked is None:
            asked, _ = await _recent_reference(store, today)
            if asked is None:
                return None
        # The cells and the rows only change when the data signature does (it holds the latest
        # write of either), so both are remembered under it: a hit costs no scan of the table.
        signature = await store.data_signature()
        fp = cells = None
        if asked < today:
            cells = await _remembered(("cells", signature), lambda: _loaded_cells(store))
            window = fingerprint_window(today, asked)
            fp = await _remembered(
                ("fingerprint", window, signature), lambda: store.rows_fingerprint(*window))
        final = fp is not None and is_final(fp, today, asked)
        if stages is not None:
            stages.mark("key")
    except Exception as exc:  # the stored answers are an optimisation, never a dependency
        log.warning("Stored answers: no key for %s on %s: %s", layer, on, exc)
        return None
    if final:
        return await _serve_final(
            layer, species_id, species, asked, today, store, answers, request, background,
            compute, answer_key(species, cells, fp))
    return await _serve_slot(
        layer, species_id, asked, answers, request, background, compute,
        slot_key(species, today, signature))


async def _remembered(key, read: Callable[[], Awaitable]):
    """`read()` once per key, kept in `layer_cache.keys` (the key carries the data signature, so
    a change of the data makes a new key and the old value ages out)."""
    value = layer_cache.keys.get(key)
    if value is None:
        value = layer_cache.keys.put(key, {"value": await read()})
    return value["value"]


async def _loaded_cells(store) -> list:
    return [c for c in await store.list_cells() if c.loaded_to is not None]


async def _from_table(answers, layer, species_id, asked, key_hash, memory_key) -> dict | None:
    stored = layer_cache.answers.get(memory_key)
    if stored is None:
        try:
            stored = await answers.get(layer, species_id, asked, key_hash)
        except Exception as exc:
            log.warning("Stored answers: reading %s on %s failed: %s", layer, asked, exc)
        if stored is not None:
            log.info("Stored answers: %s on %s read from the table", layer, asked)
            layer_cache.answers.put(memory_key, stored)
    return stored


async def _serve_final(
    layer, species_id, species, on, today, store, answers, request, background, compute, key_hash
) -> dict:
    memory_key = ("stored", layer, species_id, on, key_hash)
    stored = await _from_table(answers, layer, species_id, on, key_hash, memory_key)
    if stored is not None:
        return join_answer(stored, await _window_fields(store, today, on))

    computed: dict = {}

    async def compute_stored() -> dict:
        log.info("Stored answers: %s on %s computed (final, to be stored)", layer, on)
        full = await compute()
        computed.update(full)
        return split_answer(full)

    stored = await layer_cache.compute_once(memory_key, request, compute_stored)
    if not computed:  # another request computed it while this one waited
        return join_answer(stored, await _window_fields(store, today, on))
    # only an answer for the date asked is the answer of that date (the data may stop before it)
    if computed.get("date") == on.isoformat() and _has_scores(computed) and background is not None:
        background.add_task(_write, answers, layer, species_id, on, key_hash, stored, True)
    return computed


async def _serve_slot(
    layer, species_id, on, answers, request, background, compute, key_hash
) -> dict:
    memory_key = ("slot", layer, species_id, on, key_hash)
    hit = await _from_table(answers, layer, species_id, on, key_hash, memory_key)
    if hit is not None:
        return hit

    mine = False

    async def compute_slot() -> dict:
        nonlocal mine
        mine = True
        log.info("Stored answers: %s on %s computed (slot, to be stored)", layer, on)
        return await compute()

    answer = await layer_cache.compute_once(memory_key, request, compute_slot)
    if mine and _has_scores(answer) and background is not None:
        background.add_task(_write, answers, layer, species_id, on, key_hash, answer, False)
    return answer


def _has_scores(answer: dict) -> bool:
    """Before the first stored day no cell is scored: nothing worth keeping, and cheap to work
    out again."""
    return any(c.get("status") == "scored" for c in answer.get("cells", ()))


async def _write(answers, layer, species_id, on, key_hash, stored, final) -> None:
    try:
        await answers.put(layer, species_id, on, key_hash, MODEL_VERSION, stored, final=final)
    except Exception as exc:
        log.warning("Stored answers: writing %s on %s failed: %s", layer, on, exc)
