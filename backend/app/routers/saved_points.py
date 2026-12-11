"""Saved points ("corners") of the free-map Observatory: coordinates a user named and keeps.

Login required; every point is private to its owner (someone else's id is a 404). The only
public rows are the zones of interest (kind «point of interest», `is_public`), which an
administrator alone writes; they never show in these endpoints for anyone else. What is
stored is what the user writes (name, notes, kind, tagged species) plus the coordinates and
the elevation; the climate, the forest, the soil and the toponym are never stored: they come
from /observatory/point/* when the corner is opened.
"""
import asyncio
import logging
import math
from datetime import date
from functools import lru_cache

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.database import get_db
from app.dependencies import get_current_user
from app.models.user import User
from app.routers import observatory as obs
from app.schemas.saved_point import (
    LabelOut,
    SavedPointCreate,
    SavedPointOut,
    SavedPointUpdate,
    to_out,
)
from app.services.cell_provider import CellProvider, CellStore
from app.services.corner_photo_store import SqlPhotoStore, SqlUsageLog
from app.services.corner_photos import (
    DailyLimitExceeded,
    PhotoStore,
    UsageLog,
    purge_point_photos,
)
from app.services.photo_storage import PhotoStorage, StorageError, SupabasePhotoStorage
from app.services.point_elevation import point_elevation
from app.services.point_forest import fetch_toponym
from app.services.saved_point_store import SqlSavedPointStore
from app.services.saved_points import (
    LABEL_VOCABULARY_MAX,
    PUBLIC_KIND,
    DuplicatePoint,
    NewPoint,
    PointContext,
    SavedPointLimitExceeded,
    SavedPointRecord,
    SavedPointStore,
    canonical_labels,
    create_saved_point,
    default_name,
    label_key,
)

log = logging.getLogger(__name__)

def no_store(response: Response) -> None:
    """A corner and its photos are the user's and change as they are used (a tag added from a
    photo must show at once): never cached, unlike the public hour the middleware gives every
    GET."""
    response.headers["Cache-Control"] = "private, no-store"


router = APIRouter(
    prefix="/observatory/saved-points",
    tags=["Observatory"],
    dependencies=[Depends(get_current_user), Depends(no_store)],
)


def get_saved_point_store(db: AsyncSession = Depends(get_db)) -> SavedPointStore:
    return SqlSavedPointStore(db)


def get_photo_store(db: AsyncSession = Depends(get_db)) -> PhotoStore:
    return SqlPhotoStore(db)


def get_usage_log(db: AsyncSession = Depends(get_db)) -> UsageLog:
    return SqlUsageLog(db)


@lru_cache
def _supabase_storage(url: str, key: str, bucket: str) -> SupabasePhotoStorage:
    return SupabasePhotoStorage(url, key, bucket)  # one HTTP client for the whole process


def get_photo_storage() -> PhotoStorage | None:
    """The private bucket, or None when SUPABASE_URL / SUPABASE_SERVICE_KEY are not set."""
    if not settings.has_photo_storage:
        return None
    return _supabase_storage(
        settings.supabase_url, settings.supabase_service_key, settings.corner_photos_bucket
    )


def daily_limit_error(exc: DailyLimitExceeded) -> HTTPException:
    what = "photo uploads" if exc.kind == "photo_upload" else "new corners"
    return HTTPException(
        status.HTTP_429_TOO_MANY_REQUESTS,
        detail=f"Daily limit of {exc.limit} {what} reached; try again after midnight UTC",
        headers={"Retry-After": str(exc.retry_after)},
    )


def storage_error(exc: StorageError) -> HTTPException:
    log.warning("Photo storage failed: %s", exc)
    return HTTPException(
        status.HTTP_502_BAD_GATEWAY, detail="The photo storage is not available; try again later"
    )


def _is_admin(user: User) -> bool:
    return user.role == "admin"


def _admin_only(what: str) -> HTTPException:
    return HTTPException(
        status.HTTP_403_FORBIDDEN, detail=f"Only an administrator can {what}"
    )


async def _found(
    store: SavedPointStore, user: User, point_id: int, *, public: bool = False
) -> SavedPointRecord:
    record = await store.get(user.id, point_id, public=public)
    if record is None:  # someone else's point looks the same as a missing one
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Saved point not found")
    return record


@router.get("", response_model=list[SavedPointOut])
async def list_saved_points(
    user: User = Depends(get_current_user),
    store: SavedPointStore = Depends(get_saved_point_store),
) -> list[SavedPointOut]:
    return [to_out(r) for r in await store.list_for_user(user.id)]


def _bbox(value: str) -> tuple[float, float, float, float]:
    """`west,south,east,north` in degrees (the order Leaflet's `toBBoxString()` gives)."""
    try:
        west, south, east, north = (float(x) for x in value.split(","))
    except ValueError:
        raise HTTPException(
            422, detail="bbox must be four numbers: west,south,east,north"
        ) from None
    if not all(map(math.isfinite, (west, south, east, north))) or west > east or south > north:
        raise HTTPException(
            422, detail="bbox needs west <= east and south <= north, finite numbers"
        )
    return south, west, north, east


@router.get("/interest", response_model=list[SavedPointOut])
async def list_zones_of_interest(
    bbox: str = Query(..., description="west,south,east,north, in degrees"),
    user: User = Depends(get_current_user),
    store: SavedPointStore = Depends(get_saved_point_store),
) -> list[SavedPointOut]:
    """The public zones of interest inside the visible area, for any signed-in user. Only
    `is_public` rows, whoever wrote them; an administrator's private drafts are never here (they
    are in the administrator's own list)."""
    return [to_out(r) for r in await store.list_public_in(*_bbox(bbox))]


@router.get("/labels", response_model=list[LabelOut])
async def list_labels(
    user: User = Depends(get_current_user),
    store: SavedPointStore = Depends(get_saved_point_store),
) -> list[LabelOut]:
    """The user's vocabulary: the labels their corners hold, with how many corners each, most
    used first. It is what the form suggests and what the list filters by."""
    return [LabelOut(label=label, count=n) for label, n in await store.label_vocabulary(user.id)]


async def _canonical_labels(
    store: SavedPointStore, user: User, labels: list[str], except_point: int | None = None
) -> tuple[str, ...]:
    """A label already in the user's vocabulary keeps its first spelling; a corner cannot bring
    the vocabulary over its ceiling (an abuse guard)."""
    vocabulary = await store.label_vocabulary(user.id, except_point=except_point)
    known = {label_key(label): label for label, _ in vocabulary}
    result = canonical_labels(labels, known)
    if len(known.keys() | {label_key(x) for x in result}) > LABEL_VOCABULARY_MAX:
        raise HTTPException(422, detail=f"At most {LABEL_VOCABULARY_MAX} different labels")
    return result


def _duplicate_error(public: bool) -> HTTPException:
    what = "There is already a zone of interest" if public else "You already saved a point"
    return HTTPException(status.HTTP_409_CONFLICT, detail=f"{what} at these coordinates")


async def _check_species(store: SavedPointStore, ids: list[str]) -> None:
    """Every tagged species must exist in the catalogue: an unknown id is a 422."""
    unknown = sorted(set(ids) - await store.known_species(ids))
    if unknown:
        raise HTTPException(422, detail=f"Unknown species: {unknown}")


@router.post("", response_model=SavedPointOut, status_code=status.HTTP_201_CREATED)
async def create_point(
    body: SavedPointCreate,
    user: User = Depends(get_current_user),
    store: SavedPointStore = Depends(get_saved_point_store),
    usage: UsageLog = Depends(get_usage_log),
) -> SavedPointOut:
    """Save a point. Toponym and elevation are looked up here, never taken from the client. The
    name defaults to the nearest toponym. The kind «point of interest» and publishing are the
    administrator's (403 for anyone else); a public row needs that kind (422) and counts in none
    of the user's limits."""
    if (body.kind == PUBLIC_KIND or body.is_public) and not _is_admin(user):
        raise _admin_only("create a point of interest or a public zone")
    if body.is_public and body.kind != PUBLIC_KIND:
        raise HTTPException(
            422, detail=f"Only the kind {PUBLIC_KIND!r} can be public, not {body.kind!r}"
        )
    if body.source_point_id is not None:
        if body.is_public or await store.get_public(body.source_point_id) is None:
            raise HTTPException(
                422, detail="source_point_id must be a public zone, and a copy is private"
            )
    await _check_species(store, body.species_ids)
    labels = await _canonical_labels(store, user, body.labels)

    async def context(lat: float, lon: float) -> PointContext:
        toponym, elevation = await asyncio.gather(
            fetch_toponym(lat, lon), point_elevation(lat, lon)
        )
        return PointContext(toponym, elevation)

    try:
        record = await create_saved_point(
            store, user.id,
            NewPoint(
                body.lat, body.lon, body.name, body.notes, body.kind, tuple(body.species_ids),
                labels, body.is_public, body.source_point_id,
            ),
            context, max_per_user=settings.observatory_max_saved_points_per_user,
            usage=usage, max_new_per_day=settings.observatory_max_new_corners_per_user_per_day,
        )
    except DailyLimitExceeded as exc:
        raise daily_limit_error(exc) from exc
    except DuplicatePoint as exc:
        raise _duplicate_error(body.is_public) from exc
    except SavedPointLimitExceeded as exc:
        raise HTTPException(
            status.HTTP_409_CONFLICT, detail=f"Limit of {exc.limit} saved points reached"
        ) from exc
    return to_out(record)


@router.get("/{point_id}", response_model=SavedPointOut)
async def get_point(
    point_id: int,
    user: User = Depends(get_current_user),
    store: SavedPointStore = Depends(get_saved_point_store),
) -> SavedPointOut:
    return to_out(await _found(store, user, point_id, public=_is_admin(user)))


@router.patch("/{point_id}", response_model=SavedPointOut)
async def update_point(
    point_id: int,
    body: SavedPointUpdate,
    user: User = Depends(get_current_user),
    store: SavedPointStore = Depends(get_saved_point_store),
    photos: PhotoStore = Depends(get_photo_store),
) -> SavedPointOut:
    """Edit a corner. A species taken off its tags is taken off its photos too (they stay).

    An administrator also edits the public zones, of anyone; the kind «point of interest» and
    publishing are theirs alone (403). A kind other than that one makes the corner private (the
    server does it), and asking it to be public with another kind is a 422."""
    changes = body.model_dump(exclude_unset=True)
    if not changes:
        raise HTTPException(
            422,
            detail="Send at least one of name, notes, kind, species_ids, labels, is_public",
        )
    admin = _is_admin(user)
    if not admin and (changes.get("kind") == PUBLIC_KIND or changes.get("is_public")):
        raise _admin_only("make a corner a point of interest or publish it")
    if "kind" in changes or "is_public" in changes:
        current = await _found(store, user, point_id, public=admin)
        if changes.get("kind", current.kind) != PUBLIC_KIND:
            if changes.get("is_public"):
                raise HTTPException(
                    422, detail=f"Only the kind {PUBLIC_KIND!r} can be public"
                )
            if current.is_public:
                changes["is_public"] = False  # leaving the kind unpublishes it
        elif changes.get("is_public") and not current.is_public and await store.find_public_at(
            current.lat, current.lon, except_point=point_id
        ):
            raise _duplicate_error(True)
    if "labels" in changes:
        changes["labels"] = await _canonical_labels(
            store, user, changes["labels"], except_point=point_id
        )
    dropped: set[str] = set()
    if "species_ids" in changes:
        await _check_species(store, changes["species_ids"])
        before = await _found(store, user, point_id, public=admin)
        dropped = set(before.species_ids) - set(changes["species_ids"])
    if changes.get("name") == "":  # blank name: the default one again, as when it was saved
        current = await _found(store, user, point_id, public=admin)
        changes["name"] = default_name(
            current.lat, current.lon, await fetch_toponym(current.lat, current.lon)
        )
    record = await store.update(user.id, point_id, changes, public=admin)
    if record is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Saved point not found")
    if dropped:
        await photos.remove_species(point_id, dropped)
        record = await store.get(user.id, point_id, public=admin) or record
    return to_out(record)


@router.delete("/{point_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_point(
    point_id: int,
    user: User = Depends(get_current_user),
    store: SavedPointStore = Depends(get_saved_point_store),
    photos: PhotoStore = Depends(get_photo_store),
    storage: PhotoStorage | None = Depends(get_photo_storage),
) -> Response:
    """Delete a corner. Its photos' objects go first (the database cascade does not reach the
    storage); if that fails nothing is deleted and the call can simply be repeated. An
    administrator also deletes public zones, of anyone."""
    admin = _is_admin(user)
    await _found(store, user, point_id, public=admin)
    try:
        await purge_point_photos(photos, storage, point_id)
    except StorageError as exc:
        raise storage_error(exc) from exc
    if not await store.delete(user.id, point_id, public=admin):
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Saved point not found")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/{point_id}/species")
async def saved_point_species(
    point_id: int,
    on: date | None = Query(None, alias="date", description=obs.DATE_UP_TO_A_WEEK_AHEAD),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    points: SavedPointStore = Depends(get_saved_point_store),
    cells: CellStore = Depends(obs.get_cell_store),
    provider: CellProvider = Depends(obs.get_cell_provider),
) -> dict:
    """Same as /observatory/point/species, for the saved coordinates, judged by the same map
    sources as any other point (forest and soil rasters, ICGC land cover asked now)."""
    record = await _found(points, user, point_id)
    return await obs.build_species_response(
        obs.PointQuery(lat=record.lat, lon=record.lon), on, user, db, cells, provider
    )
