"""
Saved points ("corners"): create with a server-side default name, store protocol, species tags.

The client sends coordinates, name, notes, kind and tagged species. The server only looks up
what it needs to fill in: the nearest toponym (the default name) and the elevation. A service
that fails leaves its field null: it never blocks the save. Nothing else a service or a model
derives is stored (see app.models.saved_point).
"""
import re
import unicodedata
from collections.abc import Awaitable, Callable, Iterable
from dataclasses import dataclass
from datetime import datetime
from typing import Protocol

from app.models.saved_point import DEFAULT_KIND, KINDS, PUBLIC_KIND
from app.services.corner_photos import EVENT_CORNER_CREATE, UsageLog, check_daily_limit
from app.services.point_forest import Toponym

NAME_MAX = 80
NOTES_MAX = 10000  # the description is markdown, written like a short article
SPECIES_MAX = 50  # tagged species per corner, an abuse guard rather than a product limit
COORD_DECIMALS = 5  # ~1 m
LABEL_MAX_LEN = 30  # characters of one label
LABELS_MAX = 10  # labels per corner
LABEL_VOCABULARY_MAX = 200  # distinct labels per user, an abuse guard

__all__ = [
    "LABELS_MAX", "LABEL_MAX_LEN", "LABEL_VOCABULARY_MAX", "canonical_labels", "clean_label",
    "label_key",
    "COORD_DECIMALS", "DEFAULT_KIND", "KINDS", "NAME_MAX", "NOTES_MAX", "PUBLIC_KIND",
    "SPECIES_MAX",
    "DuplicatePoint", "NewPoint", "PointContext", "SavedPointLimitExceeded", "SavedPointRecord",
    "SavedPointStore", "all_species_ids", "create_saved_point",
]


class DuplicatePoint(Exception):
    """The user already saved a point at these coordinates (or, for a zone, there is one)."""

    def __init__(self, existing_id: int) -> None:
        super().__init__("Point already saved")
        self.existing_id = existing_id


class SavedPointLimitExceeded(Exception):
    def __init__(self, limit: int) -> None:
        super().__init__(f"Limit of {limit} saved points reached")
        self.limit = limit


@dataclass(frozen=True)
class SavedPointRecord:
    user_id: int | None  # None only on a public row whose owner deleted their account
    lat: float
    lon: float
    name: str
    notes: str | None = None
    kind: str = DEFAULT_KIND
    elevation_m: float | None = None
    is_public: bool = False  # a zone of interest, seen by every signed-in user (migration 030)
    source_point_id: int | None = None  # the public zone this private row was copied from
    # Species the user tagged on the corner itself (what a change writes) ...
    species_ids: tuple[str, ...] = ()
    # The user's own labels, as written (their comparison keys are the store's business)
    labels: tuple[str, ...] = ()
    # ... and the ones tagged on its photos (read only here)
    photo_species_ids: tuple[str, ...] = ()
    photo_count: int = 0  # read only here; the photos themselves are /{id}/photos
    has_header: bool = False  # read only here: one of its photos is marked as the header
    id: int | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None


@dataclass(frozen=True)
class NewPoint:
    lat: float
    lon: float
    name: str | None
    notes: str | None
    kind: str = DEFAULT_KIND
    species_ids: tuple[str, ...] = ()
    labels: tuple[str, ...] = ()
    is_public: bool = False  # a zone of interest: only an administrator, only of that kind
    source_point_id: int | None = None  # the zone a private corner is copied from


@dataclass(frozen=True)
class PointContext:
    """What the server learns about a point when it is saved."""

    toponym: Toponym | None
    elevation_m: float | None


class SavedPointStore(Protocol):
    """Every method without `public` is the user's own business: a public row never shows up in
    it, whoever owns it (it is no one's «corner», it counts in no limit and no vocabulary).
    `public=True` (an administrator) also reaches the public rows, of anyone."""

    async def count_for_user(self, user_id: int) -> int: ...
    async def list_for_user(self, user_id: int) -> list[SavedPointRecord]: ...
    async def get(
        self, user_id: int, point_id: int, *, public: bool = False
    ) -> SavedPointRecord | None: ...
    async def find_at(self, user_id: int, lat: float, lon: float) -> SavedPointRecord | None: ...
    async def get_public(self, point_id: int) -> SavedPointRecord | None:
        """The public zone with this id, whoever asks (it is for every signed-in user to copy)."""
        ...
    async def find_public_at(
        self, lat: float, lon: float, *, except_point: int | None = None
    ) -> SavedPointRecord | None:
        """The public zone at these coordinates, if any (two zones cannot share a place: the
        database's unique key does not see rows without an owner). `except_point`: leave that
        row out, the one being published."""
        ...
    async def list_public_in(
        self, south: float, west: float, north: float, east: float
    ) -> list[SavedPointRecord]:
        """The public zones inside the box (edges included), oldest first. Never the user's
        own corners: this is the one read that serves every signed-in user."""
        ...
    async def add(self, record: SavedPointRecord) -> SavedPointRecord: ...
    async def update(
        self, user_id: int, point_id: int, changes: dict, *, public: bool = False
    ) -> SavedPointRecord | None: ...
    async def delete(self, user_id: int, point_id: int, *, public: bool = False) -> bool: ...
    async def delete_private_for_user(self, user_id: int) -> int:
        """Delete every private row of the user (account deletion); their public rows stay."""
        ...
    async def known_species(self, ids: Iterable[str]) -> set[str]: ...
    async def label_vocabulary(
        self, user_id: int, *, except_point: int | None = None
    ) -> list[tuple[str, int]]:
        """The user's labels, one per comparison key, in the form first used, with the number
        of corners that hold each; most used first, then alphabetical. `except_point`: leave
        that corner out (the one being rewritten, so it can change a label's spelling)."""
        ...


def clean_label(value: str) -> str:
    """A label as it is kept: single spaces, no edge spaces, no leading «#» (the interface draws
    it). May come out empty."""
    return re.sub(r"\s+", " ", value.strip().lstrip("#")).strip()


def label_key(label: str) -> str:
    """What two labels are compared by: no accents, no case, single spaces."""
    plain = unicodedata.normalize("NFKD", clean_label(label))
    plain = "".join(c for c in plain if not unicodedata.combining(c))
    return plain.casefold()


def canonical_labels(labels: Iterable[str], known: dict[str, str]) -> tuple[str, ...]:
    """The labels of a corner as they will be stored: a label the user already has under another
    spelling takes the form first used (`known`: comparison key to that form), once per key, in
    the order given."""
    out: dict[str, str] = {}
    for label in labels:
        key = label_key(label)
        if key and key not in out:
            out[key] = known.get(key, clean_label(label))
    return tuple(out.values())


def all_species_ids(record: SavedPointRecord) -> list[str]:
    """Every species of a corner: the ones tagged on it and on its photos, once each, in the
    order they were first tagged (the corner's own first)."""
    return list(dict.fromkeys((*record.species_ids, *record.photo_species_ids)))


def default_name(lat: float, lon: float, toponym: Toponym | None) -> str:
    """Name for a corner whose owner gives none: the nearest toponym, else the coordinates."""
    return toponym.name if toponym else f"{lat:.4f}, {lon:.4f}"


async def create_saved_point(
    store: SavedPointStore,
    user_id: int,
    point: NewPoint,
    context: Callable[[float, float], Awaitable[PointContext]],
    *,
    max_per_user: int,
    usage: UsageLog | None = None,
    max_new_per_day: int = 0,
) -> SavedPointRecord:
    """Save a point. Duplicates and the limits are checked before asking any service. The daily
    limit counts corners created today, deleted ones included (`usage`); 0 = no limit. A public
    zone is no one's corner: it is checked against the other zones and counts in no limit."""
    lat, lon = round(point.lat, COORD_DECIMALS), round(point.lon, COORD_DECIMALS)
    existing = await store.find_at(user_id, lat, lon)
    if existing is None and point.is_public:
        existing = await store.find_public_at(lat, lon)
    if existing is not None:
        raise DuplicatePoint(existing.id)
    if not point.is_public:
        if max_per_user > 0 and await store.count_for_user(user_id) >= max_per_user:
            raise SavedPointLimitExceeded(max_per_user)
        if usage is not None:
            await check_daily_limit(usage, user_id, EVENT_CORNER_CREATE, max_new_per_day)

    ctx = await context(lat, lon)
    name = point.name or default_name(lat, lon, ctx.toponym)
    saved = await store.add(
        SavedPointRecord(
            user_id=user_id, lat=lat, lon=lon, name=name, notes=point.notes, kind=point.kind,
            elevation_m=ctx.elevation_m, species_ids=point.species_ids, labels=point.labels,
            is_public=point.is_public, source_point_id=point.source_point_id,
        )
    )
    if usage is not None and not point.is_public:
        await usage.record(user_id, EVENT_CORNER_CREATE)
    return saved
