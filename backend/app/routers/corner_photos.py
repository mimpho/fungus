"""Photos of a saved point ("corner"): up to `corner_photos_max_per_corner` (15) per corner, two
WebP copies each in a private bucket, shown through short-lived signed URLs. Login required;
someone else's corner is a 404. An administrator also manages the photos of a public zone of
interest (the other users' reading of them is cut 2 of the zones epic).
"""
from fastapi import APIRouter, Depends, File, Form, HTTPException, Response, UploadFile, status

from app.config import settings
from app.dependencies import get_current_user
from app.models.user import User
from app.routers.saved_points import (
    _found,
    _is_admin,
    daily_limit_error,
    get_photo_storage,
    get_photo_store,
    get_saved_point_store,
    get_usage_log,
    no_store,
    storage_error,
)
from app.schemas.corner_photo import PhotoOut, PhotoUpdate, clean_species_ids, to_out
from app.services.corner_photos import (
    EVENT_PHOTO_UPLOAD,
    DailyLimitExceeded,
    PhotoLimitReached,
    PhotoRecord,
    PhotoStore,
    UsageLog,
    check_daily_limit,
    store_photo,
)
from app.services.photo_images import ImageTooLarge, InvalidImage
from app.services.photo_storage import PhotoStorage, StorageError
from app.services.saved_points import SavedPointStore

router = APIRouter(
    prefix="/observatory/saved-points",
    tags=["Observatory"],
    dependencies=[Depends(get_current_user), Depends(no_store)],
)


async def _check_species(store: SavedPointStore, ids: list[str]) -> None:
    unknown = sorted(set(ids) - await store.known_species(ids))
    if unknown:
        raise HTTPException(422, detail=f"Unknown species: {unknown}")


async def _sync_corner(
    points: SavedPointStore, photos: PhotoStore, user: User, point_id: int,
    gained: list[str], lost: list[str],
) -> None:
    """The corner's species follow its photos': what a photo gains is tagged on the corner too
    (kept in the order they came); what it loses leaves the corner unless another photo of the
    corner still has it."""
    corner = await _found(points, user, point_id, public=_is_admin(user))
    still = {s for p in await photos.list_photos(point_id) for s in p.species_ids}
    dropped = {s for s in lost if s not in still}
    current = [s for s in corner.species_ids if s not in dropped]
    wanted = current + [s for s in dict.fromkeys(gained) if s not in current]
    if wanted != list(corner.species_ids):
        await points.update(
            user.id, point_id, {"species_ids": wanted}, public=_is_admin(user)
        )


async def _signed(storage: PhotoStorage | None, records: list[PhotoRecord]) -> list[PhotoOut]:
    keys = [k for r in records for k in (r.thumb_key, r.large_key)]
    if not keys:
        return []
    if storage is None:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, detail="Photos are not enabled")
    try:
        urls = await storage.signed_urls(keys, expires_in=settings.corner_photo_url_ttl_seconds)
    except StorageError as exc:
        raise storage_error(exc) from exc
    return [to_out(r, urls) for r in records]


@router.get("/{point_id}/photos", response_model=list[PhotoOut])
async def list_photos(
    point_id: int,
    user: User = Depends(get_current_user),
    points: SavedPointStore = Depends(get_saved_point_store),
    photos: PhotoStore = Depends(get_photo_store),
    storage: PhotoStorage | None = Depends(get_photo_storage),
) -> list[PhotoOut]:
    # A public zone's photos are read by every signed-in user; changing them is the owner's or,
    # for a zone, the administrator's (the other endpoints)
    await _found(points, user, point_id, public=True)
    return await _signed(storage, await photos.list_photos(point_id))


@router.post("/{point_id}/photos", response_model=PhotoOut, status_code=status.HTTP_201_CREATED)
async def upload_photo(
    point_id: int,
    file: UploadFile = File(..., description="Any image format, HEIC included"),
    species_ids: list[str] = Form(default_factory=list, description="Species tagged on it"),
    user: User = Depends(get_current_user),
    points: SavedPointStore = Depends(get_saved_point_store),
    photos: PhotoStore = Depends(get_photo_store),
    storage: PhotoStorage | None = Depends(get_photo_storage),
    usage: UsageLog = Depends(get_usage_log),
) -> PhotoOut:
    """Upload a photo. The original is discarded after making the thumbnail (~600 px) and large
    (~1200 px) WebP copies, without EXIF/GPS. Checks, cheapest first: ownership, storage on,
    uploads of the day, species, size, full corner, readable image, pixels."""
    await _found(points, user, point_id, public=_is_admin(user))
    if storage is None:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, detail="Photos are not enabled")
    try:
        await check_daily_limit(
            usage, user.id, EVENT_PHOTO_UPLOAD, settings.corner_photo_uploads_per_user_per_day
        )
    except DailyLimitExceeded as exc:
        raise daily_limit_error(exc) from exc
    try:
        species = clean_species_ids(species_ids)
    except ValueError as exc:
        raise HTTPException(422, detail=str(exc)) from exc
    await _check_species(points, species)

    limit = settings.corner_photo_max_bytes
    data = await file.read(limit + 1 if limit > 0 else -1)  # never read more than the limit + 1
    if limit > 0 and len(data) > limit:
        raise HTTPException(
            status.HTTP_413_CONTENT_TOO_LARGE,
            detail=f"The photo is larger than {limit // (1024 * 1024)} MB",
        )
    try:
        record = await store_photo(
            photos, storage, usage, user_id=user.id, point_id=point_id, data=data,
            species_ids=species, max_photos=settings.corner_photos_max_per_corner,
            max_pixels=settings.corner_photo_max_pixels,
        )
    except PhotoLimitReached as exc:
        raise HTTPException(status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    except InvalidImage as exc:
        raise HTTPException(
            status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, detail="The file is not a readable image"
        ) from exc
    except ImageTooLarge as exc:
        raise HTTPException(
            status.HTTP_413_CONTENT_TOO_LARGE, detail="The image has too many pixels"
        ) from exc
    except StorageError as exc:
        raise storage_error(exc) from exc
    await _sync_corner(points, photos, user, point_id, species, [])
    return (await _signed(storage, [record]))[0]


@router.patch("/{point_id}/photos/{photo_id}", response_model=PhotoOut)
async def tag_photo(
    point_id: int,
    photo_id: int,
    body: PhotoUpdate,
    user: User = Depends(get_current_user),
    points: SavedPointStore = Depends(get_saved_point_store),
    photos: PhotoStore = Depends(get_photo_store),
    storage: PhotoStorage | None = Depends(get_photo_storage),
) -> PhotoOut:
    """Change a photo. `species_ids` replaces the species tagged on it: the corner follows, it
    gains the new ones and loses the ones no photo of it has any more. `is_header` marks it as the
    corner's header (the previous header is unmarked) or clears its mark. `description` writes the
    photo's caption (blank or null clears it)."""
    await _found(points, user, point_id, public=_is_admin(user))
    record = await photos.get_photo(point_id, photo_id)
    if record is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Photo not found")
    if body.species_ids is not None:
        await _check_species(points, body.species_ids)
        before = record
        record = await photos.set_photo_species(point_id, photo_id, body.species_ids)
        lost = [s for s in before.species_ids if s not in record.species_ids]
        await _sync_corner(points, photos, user, point_id, list(record.species_ids), lost)
    if body.is_header is not None and body.is_header != record.is_header:
        record = await photos.set_header(point_id, photo_id, body.is_header)
    if "description" in body.model_fields_set and body.description != record.description:
        record = await photos.set_description(point_id, photo_id, body.description)
    return (await _signed(storage, [record]))[0]


@router.delete("/{point_id}/photos/{photo_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_photo(
    point_id: int,
    photo_id: int,
    user: User = Depends(get_current_user),
    points: SavedPointStore = Depends(get_saved_point_store),
    photos: PhotoStore = Depends(get_photo_store),
    storage: PhotoStorage | None = Depends(get_photo_storage),
) -> Response:
    """Delete a photo: the objects first, then the row. If the storage fails the row stays and
    the call can be repeated (deleting a missing object is not an error)."""
    await _found(points, user, point_id, public=_is_admin(user))
    record = await photos.get_photo(point_id, photo_id)
    if record is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Photo not found")
    if storage is None:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, detail="Photos are not enabled")
    try:
        await storage.delete([record.thumb_key, record.large_key])
    except StorageError as exc:
        raise storage_error(exc) from exc
    await photos.delete_photo(point_id, photo_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
