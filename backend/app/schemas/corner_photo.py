"""Pydantic schemas of the corner photos endpoints."""
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.services.corner_photos import PHOTO_DESCRIPTION_MAX, PHOTO_SPECIES_MAX, PhotoRecord


def clean_species_ids(value: list[str]) -> list[str]:
    if len(value) > PHOTO_SPECIES_MAX:
        raise ValueError(f"at most {PHOTO_SPECIES_MAX} species per photo")
    return list(dict.fromkeys(value))  # no duplicates, order kept


class PhotoUpdate(BaseModel):
    """What can change on a photo, at least one of: `species_ids` replaces the species tagged on it
    (an empty list clears them); `is_header` marks it as the corner's header (the previous one is
    unmarked) or clears its mark; `description` is its caption (blank or null clears it)."""

    model_config = ConfigDict(extra="forbid")

    species_ids: list[str] | None = None
    is_header: bool | None = None
    description: str | None = None

    @field_validator("species_ids")
    @classmethod
    def _check(cls, value: list[str] | None) -> list[str]:
        if value is None:
            raise ValueError("species_ids cannot be null; send [] to clear it")
        return clean_species_ids(value)

    @field_validator("is_header")
    @classmethod
    def _check_header(cls, value: bool | None) -> bool:
        if value is None:
            raise ValueError("is_header cannot be null")
        return value

    @field_validator("description")
    @classmethod
    def _check_description(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.strip()
        if len(value) > PHOTO_DESCRIPTION_MAX:
            raise ValueError(f"at most {PHOTO_DESCRIPTION_MAX} characters")
        return value or None

    @model_validator(mode="after")
    def _something_to_change(self) -> "PhotoUpdate":
        if not self.model_fields_set:
            raise ValueError("send species_ids, is_header, description or several")
        return self


class PhotoOut(BaseModel):
    """The storage keys never leave the server: the client gets short-lived signed URLs, which
    are null for an object that could not be signed."""

    id: int
    position: int
    thumb_url: str | None
    large_url: str | None
    species_ids: list[str] = Field(description="Catalogue species tagged on the photo")
    is_header: bool = Field(False, description="The corner's header; at most one photo per corner")
    description: str | None = Field(None, description="The photo's caption, in the owner's words")


def to_out(record: PhotoRecord, urls: dict[str, str]) -> PhotoOut:
    return PhotoOut(
        id=record.id, position=record.position,
        thumb_url=urls.get(record.thumb_key), large_url=urls.get(record.large_key),
        species_ids=list(record.species_ids), is_header=record.is_header,
        description=record.description,
    )
