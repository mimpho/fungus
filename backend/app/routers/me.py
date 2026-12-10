"""Me router — followed zones and favourite species for the authenticated user."""
from datetime import date

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, field_validator
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import get_current_user
from app.models.user import User, UserFavSpecies, UserFollowedZone
from app.routers.saved_points import get_photo_storage, get_photo_store, get_saved_point_store
from app.schemas.auth import UserOut
from app.services.corner_photos import PhotoStore, purge_user_photos
from app.services.photo_storage import PhotoStorage, StorageError
from app.services.saved_points import SavedPointStore

router = APIRouter(prefix="/me", tags=["me"])


# ── Schemas (local, simple) ────────────────────────────────────────────────────

class ZoneIdBody(BaseModel):
    zone_id: str


class SpeciesIdBody(BaseModel):
    species_id: str


class UpdateProfileBody(BaseModel):
    first_name: str
    last_name: str
    birth_date: date | None = None

    @field_validator("first_name", "last_name")
    @classmethod
    def name_not_empty(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("Field cannot be empty")
        return v.strip()


class FollowedZoneOut(BaseModel):
    zone_id: str
    model_config = {"from_attributes": True}


class FavSpeciesOut(BaseModel):
    species_id: str
    model_config = {"from_attributes": True}


# ── Profile ────────────────────────────────────────────────────────────────────

@router.patch("/profile", response_model=UserOut)
async def update_profile(
    body: UpdateProfileBody,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> User:
    """Update editable profile fields (name, birth date). Email is immutable."""
    current_user.first_name = body.first_name
    current_user.last_name  = body.last_name
    current_user.birth_date = body.birth_date
    await db.commit()
    await db.refresh(current_user)
    return current_user


# ── Account ────────────────────────────────────────────────────────────────────

@router.delete("/account", status_code=status.HTTP_204_NO_CONTENT)
async def delete_account(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    photos: PhotoStore = Depends(get_photo_store),
    storage: PhotoStorage | None = Depends(get_photo_storage),
    points: SavedPointStore = Depends(get_saved_point_store),
) -> None:
    """Permanently delete the authenticated user and all associated data, the objects of their
    corner photos included (the database cascade does not reach the storage). If the storage
    fails nothing is deleted: the call can be repeated. The public zones of interest they wrote
    stay, with no owner: their private rows go first (a row needs an owner unless it is public),
    then the account."""
    try:
        await purge_user_photos(photos, storage, current_user.id)
    except StorageError as exc:
        raise HTTPException(
            status.HTTP_502_BAD_GATEWAY,
            detail="Your photos could not be removed; try deleting the account again later",
        ) from exc
    await points.delete_private_for_user(current_user.id)
    await db.delete(current_user)
    await db.commit()


# ── Followed zones ─────────────────────────────────────────────────────────────

@router.get("/followed-zones", response_model=list[FollowedZoneOut])
async def get_followed_zones(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[UserFollowedZone]:
    result = await db.execute(
        select(UserFollowedZone).where(UserFollowedZone.user_id == current_user.id)
    )
    return list(result.scalars().all())


@router.post("/followed-zones", status_code=status.HTTP_201_CREATED)
async def follow_zone(
    body: ZoneIdBody,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    # Idempotent — ignore if already following
    existing = await db.execute(
        select(UserFollowedZone).where(
            UserFollowedZone.user_id == current_user.id,
            UserFollowedZone.zone_id == body.zone_id,
        )
    )
    if existing.scalar_one_or_none() is not None:
        return {"zone_id": body.zone_id, "followed": True}

    db.add(UserFollowedZone(user_id=current_user.id, zone_id=body.zone_id))
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        # FK violation: zone_id doesn't exist in zones table — treat as no-op
        return {"zone_id": body.zone_id, "followed": False}
    return {"zone_id": body.zone_id, "followed": True}


@router.delete("/followed-zones/{zone_id}", status_code=status.HTTP_204_NO_CONTENT)
async def unfollow_zone(
    zone_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> None:
    result = await db.execute(
        select(UserFollowedZone).where(
            UserFollowedZone.user_id == current_user.id,
            UserFollowedZone.zone_id == zone_id,
        )
    )
    entry = result.scalar_one_or_none()
    if entry is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Zone not followed")
    await db.delete(entry)
    await db.commit()


# ── Favourite species ──────────────────────────────────────────────────────────

@router.get("/fav-species", response_model=list[FavSpeciesOut])
async def get_fav_species(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[UserFavSpecies]:
    result = await db.execute(
        select(UserFavSpecies).where(UserFavSpecies.user_id == current_user.id)
    )
    return list(result.scalars().all())


@router.post("/fav-species", status_code=status.HTTP_201_CREATED)
async def add_fav_species(
    body: SpeciesIdBody,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    # Idempotent — ignore if already favourited
    existing = await db.execute(
        select(UserFavSpecies).where(
            UserFavSpecies.user_id == current_user.id,
            UserFavSpecies.species_id == body.species_id,
        )
    )
    if existing.scalar_one_or_none() is not None:
        return {"species_id": body.species_id, "favourited": True}

    db.add(UserFavSpecies(user_id=current_user.id, species_id=body.species_id))
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        # FK violation: species_id doesn't exist in species table — treat as no-op
        return {"species_id": body.species_id, "favourited": False}
    return {"species_id": body.species_id, "favourited": True}


@router.delete("/fav-species/{species_id}", status_code=status.HTTP_204_NO_CONTENT)
async def remove_fav_species(
    species_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> None:
    result = await db.execute(
        select(UserFavSpecies).where(
            UserFavSpecies.user_id == current_user.id,
            UserFavSpecies.species_id == species_id,
        )
    )
    entry = result.scalar_one_or_none()
    if entry is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Species not favourited"
        )
    await db.delete(entry)
    await db.commit()
