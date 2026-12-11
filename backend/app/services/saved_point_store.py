"""SQL implementation of the SavedPointStore protocol of app.services.saved_points."""
from collections import defaultdict
from collections.abc import Iterable

from sqlalchemy import and_, delete, func, insert, or_, select, true
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.saved_point import (
    SavedPoint,
    SavedPointLabel,
    SavedPointPhoto,
    SavedPointPhotoSpecies,
    SavedPointSpecies,
)
from app.models.species import Species
from app.services.saved_points import DuplicatePoint, SavedPointRecord, label_key

_FIELDS = (
    "user_id", "lat", "lon", "name", "notes", "kind", "elevation_m", "is_public",
    "source_point_id", "id", "created_at", "updated_at",
)


def _record(
    row: SavedPoint, species: Iterable[str] = (), photo_species: Iterable[str] = (),
    photo_count: int = 0, has_header: bool = False, labels: Iterable[str] = (),
) -> SavedPointRecord:
    data = {f: getattr(row, f) for f in _FIELDS}
    return SavedPointRecord(
        **data, species_ids=tuple(species), photo_species_ids=tuple(photo_species),
        photo_count=photo_count, has_header=has_header, labels=tuple(labels),
    )


class SqlSavedPointStore:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def _tags(
        self, point_ids: list[int]
    ) -> tuple[dict[int, list[str]], dict[int, list[str]]]:
        """Species tagged on each point, and on its photos, in the order they were tagged."""
        direct: dict[int, list[str]] = defaultdict(list)
        via_photos: dict[int, list[str]] = defaultdict(list)
        if not point_ids:
            return direct, via_photos
        rows = await self.db.execute(
            select(SavedPointSpecies.saved_point_id, SavedPointSpecies.species_id)
            .where(SavedPointSpecies.saved_point_id.in_(point_ids))
            .order_by(SavedPointSpecies.created_at, SavedPointSpecies.species_id)
        )
        for point_id, species_id in rows:
            direct[point_id].append(species_id)
        rows = await self.db.execute(
            select(SavedPointPhoto.saved_point_id, SavedPointPhotoSpecies.species_id)
            .join(SavedPointPhoto, SavedPointPhoto.id == SavedPointPhotoSpecies.photo_id)
            .where(SavedPointPhoto.saved_point_id.in_(point_ids))
            .order_by(SavedPointPhoto.position, SavedPointPhotoSpecies.species_id)
        )
        for point_id, species_id in rows:
            if species_id not in via_photos[point_id]:
                via_photos[point_id].append(species_id)
        return direct, via_photos

    async def _with_tags(self, rows: list[SavedPoint]) -> list[SavedPointRecord]:
        ids = [r.id for r in rows]
        direct, via_photos = await self._tags(ids)
        counts = await self._photo_counts(ids)
        headers = await self._header_ids(ids)
        labels = await self._labels(ids)
        return [
            _record(
                r, direct[r.id], via_photos[r.id], counts.get(r.id, 0), r.id in headers,
                labels[r.id],
            )
            for r in rows
        ]

    async def _labels(self, point_ids: list[int]) -> dict[int, list[str]]:
        """The labels of each point, in the order the user gave."""
        found: dict[int, list[str]] = defaultdict(list)
        if not point_ids:
            return found
        rows = await self.db.execute(
            select(SavedPointLabel.saved_point_id, SavedPointLabel.label)
            .where(SavedPointLabel.saved_point_id.in_(point_ids))
            .order_by(SavedPointLabel.position)
        )
        for point_id, label in rows:
            found[point_id].append(label)
        return found

    async def _write_labels(self, point_id: int, labels: Iterable[str]) -> None:
        await self.db.execute(
            delete(SavedPointLabel).where(SavedPointLabel.saved_point_id == point_id)
        )
        rows: dict[str, str] = {}
        for label in labels:
            rows.setdefault(label_key(label), label)
        if rows:
            await self.db.execute(
                insert(SavedPointLabel),
                [
                    {"saved_point_id": point_id, "label_key": key, "label": label, "position": i}
                    for i, (key, label) in enumerate(rows.items())
                ],
            )

    async def label_vocabulary(
        self, user_id: int, *, except_point: int | None = None
    ) -> list[tuple[str, int]]:
        rows = await self.db.execute(
            select(SavedPointLabel.label_key, SavedPointLabel.label)
            .join(SavedPoint, SavedPoint.id == SavedPointLabel.saved_point_id)
            .where(
                SavedPoint.user_id == user_id,
                SavedPoint.is_public.is_(False),
                SavedPoint.id != except_point if except_point is not None else true(),
            )
            .order_by(SavedPointLabel.created_at, SavedPointLabel.label)
        )
        first: dict[str, str] = {}  # the form first used
        count: dict[str, int] = defaultdict(int)
        for key, label in rows:
            first.setdefault(key, label)
            count[key] += 1
        found = [(first[k], n) for k, n in count.items()]
        return sorted(found, key=lambda x: (-x[1], x[0].casefold()))

    async def _header_ids(self, point_ids: list[int]) -> set[int]:
        """The corners (of these) that have a photo marked as the header."""
        if not point_ids:
            return set()
        rows = await self.db.scalars(
            select(SavedPointPhoto.saved_point_id).where(
                SavedPointPhoto.saved_point_id.in_(point_ids), SavedPointPhoto.is_header.is_(True)
            )
        )
        return set(rows)

    async def _photo_counts(self, point_ids: list[int]) -> dict[int, int]:
        if not point_ids:
            return {}
        rows = await self.db.execute(
            select(SavedPointPhoto.saved_point_id, func.count())
            .where(SavedPointPhoto.saved_point_id.in_(point_ids))
            .group_by(SavedPointPhoto.saved_point_id)
        )
        return {point_id: count for point_id, count in rows}

    async def count_for_user(self, user_id: int) -> int:
        return await self.db.scalar(
            select(func.count())
            .select_from(SavedPoint)
            .where(SavedPoint.user_id == user_id, SavedPoint.is_public.is_(False))
        )

    async def list_for_user(self, user_id: int) -> list[SavedPointRecord]:
        rows = await self.db.scalars(
            select(SavedPoint)
            .where(SavedPoint.user_id == user_id, SavedPoint.is_public.is_(False))
            .order_by(SavedPoint.created_at.desc(), SavedPoint.id.desc())
        )
        return await self._with_tags(list(rows))

    async def _row(
        self, user_id: int, point_id: int, *, public: bool = False
    ) -> SavedPoint | None:
        """The user's own private row; with `public`, a public row of anyone as well."""
        reach = and_(SavedPoint.user_id == user_id, SavedPoint.is_public.is_(False))
        if public:
            reach = or_(reach, SavedPoint.is_public.is_(True))
        return await self.db.scalar(select(SavedPoint).where(SavedPoint.id == point_id, reach))

    async def get(
        self, user_id: int, point_id: int, *, public: bool = False
    ) -> SavedPointRecord | None:
        row = await self._row(user_id, point_id, public=public)
        return (await self._with_tags([row]))[0] if row else None

    async def find_at(self, user_id: int, lat: float, lon: float) -> SavedPointRecord | None:
        row = await self.db.scalar(
            select(SavedPoint).where(
                SavedPoint.user_id == user_id, SavedPoint.is_public.is_(False),
                SavedPoint.lat == lat, SavedPoint.lon == lon,
            )
        )
        return (await self._with_tags([row]))[0] if row else None

    async def get_public(self, point_id: int) -> SavedPointRecord | None:
        row = await self.db.scalar(
            select(SavedPoint).where(SavedPoint.id == point_id, SavedPoint.is_public.is_(True))
        )
        return (await self._with_tags([row]))[0] if row else None

    async def find_public_at(
        self, lat: float, lon: float, *, except_point: int | None = None
    ) -> SavedPointRecord | None:
        row = await self.db.scalar(
            select(SavedPoint).where(
                SavedPoint.is_public.is_(True), SavedPoint.lat == lat, SavedPoint.lon == lon,
                SavedPoint.id != except_point if except_point is not None else true(),
            )
        )
        return (await self._with_tags([row]))[0] if row else None

    async def list_public_in(
        self, south: float, west: float, north: float, east: float
    ) -> list[SavedPointRecord]:
        rows = await self.db.scalars(
            select(SavedPoint)
            .where(
                SavedPoint.is_public.is_(True),
                SavedPoint.lat.between(south, north),
                SavedPoint.lon.between(west, east),
            )
            .order_by(SavedPoint.created_at, SavedPoint.id)
        )
        return await self._with_tags(list(rows))

    async def add(self, record: SavedPointRecord) -> SavedPointRecord:
        generated = ("id", "created_at", "updated_at")
        values = {f: getattr(record, f) for f in _FIELDS if f not in generated}
        row = SavedPoint(**values)
        self.db.add(row)
        try:
            await self.db.flush()  # the id, to tag the species in the same transaction
            await self._write_species(row.id, record.species_ids)
            await self._write_labels(row.id, record.labels)
            await self.db.commit()
        except IntegrityError as exc:
            await self.db.rollback()
            if "uq_saved_points_user_place" in str(exc.orig):  # two saves at once
                raise DuplicatePoint(0) from exc
            raise
        await self.db.refresh(row)
        return (await self._with_tags([row]))[0]

    async def _write_species(self, point_id: int, species_ids: Iterable[str]) -> None:
        await self.db.execute(
            delete(SavedPointSpecies).where(SavedPointSpecies.saved_point_id == point_id)
        )
        ids = list(dict.fromkeys(species_ids))
        if ids:
            await self.db.execute(
                insert(SavedPointSpecies),
                [{"saved_point_id": point_id, "species_id": sid} for sid in ids],
            )

    async def update(
        self, user_id: int, point_id: int, changes: dict, *, public: bool = False
    ) -> SavedPointRecord | None:
        row = await self._row(user_id, point_id, public=public)
        if row is None:
            return None
        changes = dict(changes)
        species_ids = changes.pop("species_ids", None)
        labels = changes.pop("labels", None)
        for field, value in changes.items():
            setattr(row, field, value)
        if species_ids is not None:
            await self._write_species(row.id, species_ids)
        if labels is not None:
            await self._write_labels(row.id, labels)
        row.updated_at = func.now()  # also when only the tagged species changed
        await self.db.commit()
        await self.db.refresh(row)
        return (await self._with_tags([row]))[0]

    async def delete(self, user_id: int, point_id: int, *, public: bool = False) -> bool:
        row = await self._row(user_id, point_id, public=public)
        if row is None:
            return False
        await self.db.delete(row)
        await self.db.commit()
        return True

    async def delete_private_for_user(self, user_id: int) -> int:
        """The user's private rows (their species, labels and photos go with them by cascade).
        Their public rows stay: the foreign key leaves them without an owner."""
        done = await self.db.execute(
            delete(SavedPoint).where(
                SavedPoint.user_id == user_id, SavedPoint.is_public.is_(False)
            )
        )
        await self.db.commit()
        return done.rowcount

    async def known_species(self, ids: Iterable[str]) -> set[str]:
        wanted = set(ids)
        if not wanted:
            return set()
        found = await self.db.scalars(select(Species.id).where(Species.id.in_(wanted)))
        return set(found)
