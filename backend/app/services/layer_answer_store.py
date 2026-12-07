"""Stored answers of the map's scoring layers: the table behind the in-memory layer_cache.

An answer is the layer's JSON, gzip-compressed (pinned header, so the same answer is always the
same bytes). The store only keeps and returns them; deciding that a date is final and what goes
in the key hash is app.services (S2), and the read path is the router's (S3). A failure here
must never break a layer: callers catch it and compute, as before.
"""
import gzip
import json
import logging
from collections.abc import Iterable
from datetime import UTC, date, datetime, timedelta

from sqlalchemy import delete, func, or_, select, update
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.layer_answer import LayerAnswer

logger = logging.getLogger(__name__)

LAYER_EXCELLENT = "excellent"
LAYER_SPECIES = "species"
GZIP_LEVEL = 6
TOUCH_EVERY = timedelta(days=1)  # `last_used_at` is written at most once a day per row
# A slot (the answer of a date that is not final) is only served while the data and the day are
# the same, and the nightly refresh changes them: one nobody has read for this long is dead
STALE_SLOT_AFTER = timedelta(days=2)


def encode_answer(answer: dict) -> bytes:
    # allow_nan=False: a NaN would be stored as invalid JSON; better to fail and compute
    raw = json.dumps(answer, separators=(",", ":"), ensure_ascii=False, allow_nan=False)
    return gzip.compress(raw.encode("utf-8"), compresslevel=GZIP_LEVEL, mtime=0)


def decode_answer(payload: bytes) -> dict:
    return json.loads(gzip.decompress(payload).decode("utf-8"))


def decode_or_none(payload: bytes) -> dict | None:
    """The answer, or None when the row cannot be read (a miss: the next put replaces it)."""
    try:
        answer = decode_answer(payload)
    except (OSError, EOFError, ValueError):
        logger.warning("Stored layer answer is unreadable; treating it as a miss")
        return None
    return answer if isinstance(answer, dict) else None


def needs_touch(last_used_at: datetime, now: datetime) -> bool:
    return now - last_used_at >= TOUCH_EVERY


def _not_protected(species_ids: list[str]):
    # a null species id is the excellent set: it is not protected here, it has no cap at all
    return or_(LayerAnswer.species_id.is_(None), LayerAnswer.species_id.not_in(species_ids))


def _species_clause(species_id: str | None):
    return LayerAnswer.species_id.is_(None) if species_id is None else (
        LayerAnswer.species_id == species_id)


def get_statement(layer: str, species_id: str | None, answer_date: date, key_hash: str):
    return select(LayerAnswer.id, LayerAnswer.payload, LayerAnswer.last_used_at).where(
        LayerAnswer.layer == layer,
        _species_clause(species_id),
        LayerAnswer.answer_date == answer_date,
        LayerAnswer.key_hash == key_hash,
    )


def put_statement(
    layer: str, species_id: str | None, answer_date: date, key_hash: str, model_version: str,
    payload: bytes, *, final: bool, now: datetime,
):
    values = {
        "layer": layer, "species_id": species_id, "answer_date": answer_date,
        "key_hash": key_hash, "model_version": model_version, "payload": payload,
        "size_bytes": len(payload), "final": final, "created_at": now, "last_used_at": now,
    }
    stmt = pg_insert(LayerAnswer).values(values)
    return stmt.on_conflict_do_update(
        index_elements=["layer", "species_id", "answer_date", "key_hash"],
        set_={c: stmt.excluded[c] for c in (
            "model_version", "payload", "size_bytes", "final", "last_used_at")},
    )


def touch_statement(row_id: int, now: datetime):
    # the guard repeats needs_touch, so two requests reading at once write once
    return (
        update(LayerAnswer)
        .where(LayerAnswer.id == row_id, LayerAnswer.last_used_at <= now - TOUCH_EVERY)
        .values(last_used_at=now)
    )


def replace_slot_statement(
    layer: str, species_id: str | None, answer_date: date, key_hash: str
):
    """A date that is not final keeps one answer per layer and species: the one just written
    replaces those of other keys (older data, another day)."""
    return delete(LayerAnswer).where(
        LayerAnswer.final.is_(False),
        LayerAnswer.layer == layer,
        _species_clause(species_id),
        LayerAnswer.answer_date == answer_date,
        LayerAnswer.key_hash != key_hash,
    )


def purge_slots_statement(now: datetime):
    """Slots nobody has read for STALE_SLOT_AFTER (final answers are never dropped here)."""
    return delete(LayerAnswer).where(
        LayerAnswer.final.is_(False), LayerAnswer.last_used_at < now - STALE_SLOT_AFTER)


def total_bytes_statement(layer: str | None = None, exclude: Iterable[str] = ()):
    """Bytes stored, of one layer if given, leaving out the species in `exclude` (the ones the
    cap does not touch)."""
    stmt = select(func.coalesce(func.sum(LayerAnswer.size_bytes), 0))
    if layer is not None:
        stmt = stmt.where(LayerAnswer.layer == layer)
    if exclude := list(exclude):
        stmt = stmt.where(_not_protected(exclude))
    return stmt


def evict_statement(layer: str, limit_bytes: int, keep: Iterable[str] = ()):
    """Deletes the least recently used rows of a layer once the most recently used ones fill the
    limit: each row's running total is the size of itself and of every row used after it. The
    species in `keep` neither count nor go."""
    keep = list(keep)
    running = func.sum(LayerAnswer.size_bytes).over(
        order_by=(LayerAnswer.last_used_at.desc(), LayerAnswer.id.desc()))
    ranked = (
        select(LayerAnswer.id, running.label("running"))
        .where(LayerAnswer.layer == layer, *([_not_protected(keep)] if keep else []))
        .subquery()
    )
    return delete(LayerAnswer).where(
        LayerAnswer.id.in_(select(ranked.c.id).where(ranked.c.running > limit_bytes)))


class SqlLayerAnswerStore:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def get(
        self, layer: str, species_id: str | None, answer_date: date, key_hash: str,
        now: datetime | None = None,
    ) -> dict | None:
        row = (await self.db.execute(
            get_statement(layer, species_id, answer_date, key_hash))).first()
        if row is None:
            return None
        answer = decode_or_none(row.payload)
        if answer is not None:
            now = now or datetime.now(UTC)
            if needs_touch(row.last_used_at, now):
                await self.db.execute(touch_statement(row.id, now))
                await self.db.commit()
        return answer

    async def put(
        self, layer: str, species_id: str | None, answer_date: date, key_hash: str,
        model_version: str, answer: dict, *, final: bool = True, now: datetime | None = None,
    ) -> int:
        """Stores (or replaces) an answer; returns its size in bytes."""
        payload = encode_answer(answer)
        now = now or datetime.now(UTC)
        await self.db.execute(put_statement(
            layer, species_id, answer_date, key_hash, model_version, payload,
            final=final, now=now))
        if not final:
            await self.db.execute(
                replace_slot_statement(layer, species_id, answer_date, key_hash))
            await self.db.execute(purge_slots_statement(now))
        await self.db.commit()
        return len(payload)

    async def total_bytes(
        self, layer: str | None = None, exclude: Iterable[str] = ()
    ) -> int:
        return int(await self.db.scalar(total_bytes_statement(layer, exclude)))

    async def evict_to(
        self, limit_bytes: int, layer: str = LAYER_SPECIES, keep: Iterable[str] = ()
    ) -> int:
        """Deletes the least recently used rows of a layer until it fits; returns how many."""
        result = await self.db.execute(evict_statement(layer, limit_bytes, keep))
        await self.db.commit()
        return result.rowcount


    async def enforce_cap(
        self, limit_bytes: int, layer: str = LAYER_SPECIES, keep: Iterable[str] = ()
    ) -> int:
        """Evicts only when the layer is over the limit; returns how many rows went. The species
        in `keep` are outside the cap."""
        keep = list(keep)
        if await self.total_bytes(layer, keep) <= limit_bytes:
            return 0
        return await self.evict_to(limit_bytes, layer, keep)


class LayerAnswers:
    """The table for the layers' read path: every call on a session of its own, because a write
    runs after the response, when the request's session is already closed."""

    def __init__(
        self, session_factory=None, cap_bytes: int | None = None, protected: Iterable[str] = ()
    ) -> None:
        self._cap = cap_bytes  # of the species' layer; the excellent set is outside it
        self._protected = list(protected)  # species the cap neither counts nor evicts
        if session_factory is None:
            from app.database import AsyncSessionLocal
            session_factory = AsyncSessionLocal
        self._session = session_factory

    async def get(
        self, layer: str, species_id: str | None, answer_date: date, key_hash: str
    ) -> dict | None:
        async with self._session() as db:
            return await SqlLayerAnswerStore(db).get(layer, species_id, answer_date, key_hash)

    async def put(
        self, layer: str, species_id: str | None, answer_date: date, key_hash: str,
        model_version: str, answer: dict, *, final: bool = True,
    ) -> int:
        async with self._session() as db:
            sql = SqlLayerAnswerStore(db)
            size = await sql.put(
                layer, species_id, answer_date, key_hash, model_version, answer, final=final)
            if layer == LAYER_SPECIES and self._cap is not None:
                await sql.enforce_cap(self._cap, keep=self._protected)
            return size
