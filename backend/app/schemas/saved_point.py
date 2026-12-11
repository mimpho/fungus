"""Pydantic schemas of the saved points ("corners") endpoints."""
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.services.geo_bounds import LAT_RANGE, LON_RANGE
from app.services.saved_points import (
    DEFAULT_KIND,
    KINDS,
    LABEL_MAX_LEN,
    LABELS_MAX,
    NAME_MAX,
    NOTES_MAX,
    PUBLIC_KIND,
    SPECIES_MAX,
    SavedPointRecord,
    all_species_ids,
    clean_label,
    label_key,
)


def _name(value: str) -> str:
    """Trimmed name. Blank is allowed: it asks for the default one (the nearest toponym)."""
    value = value.strip()
    if len(value) > NAME_MAX:
        raise ValueError(f"name must have at most {NAME_MAX} characters")
    return value


def _kind(value: str) -> str:
    if value not in KINDS:
        raise ValueError(f"unknown kind {value!r}; valid: {list(KINDS)}")
    return value


def _species_ids(value: list[str]) -> list[str]:
    if len(value) > SPECIES_MAX:
        raise ValueError(f"at most {SPECIES_MAX} species per corner")
    return list(dict.fromkeys(value))  # no duplicates, order kept


def _labels(value: list[str]) -> list[str]:
    """Cleaned, blank ones dropped, once per key (the first spelling wins), order kept."""
    out: dict[str, str] = {}
    for raw in value:
        label = clean_label(raw)
        if len(label) > LABEL_MAX_LEN:
            raise ValueError(f"a label has at most {LABEL_MAX_LEN} characters")
        if label:
            out.setdefault(label_key(label), label)
    if len(out) > LABELS_MAX:
        raise ValueError(f"at most {LABELS_MAX} labels per corner")
    return list(out.values())


class SavedPointCreate(BaseModel):
    """What the client sends. The elevation is filled in by the server: sending it (or anything
    else not listed here) is a 422."""

    model_config = ConfigDict(extra="forbid")

    lat: float = Field(ge=LAT_RANGE[0], le=LAT_RANGE[1])
    lon: float = Field(ge=LON_RANGE[0], le=LON_RANGE[1])
    name: str | None = Field(None, description="Default (also when blank): the nearest toponym")
    notes: str | None = Field(None, max_length=NOTES_MAX)
    kind: str = Field(DEFAULT_KIND, description=f"One of {list(KINDS)}")
    species_ids: list[str] = Field(
        default_factory=list, description="Catalogue species tagged on the corner"
    )
    labels: list[str] = Field(
        default_factory=list,
        description=f"The user's own labels: up to {LABELS_MAX}, {LABEL_MAX_LEN} characters each",
    )
    is_public: bool = Field(
        False,
        description=f"Publish it as a zone of interest: administrator only, kind {PUBLIC_KIND!r}",
    )
    source_point_id: int | None = Field(
        None, ge=1,
        description="The public zone of interest this private corner is copied from (a 422 if it "
        "is not one); the map then draws the zone once",
    )

    @field_validator("name")
    @classmethod
    def _check_name(cls, value: str | None) -> str | None:
        return None if value is None else (_name(value) or None)

    @field_validator("kind")
    @classmethod
    def _check_kind(cls, value: str) -> str:
        return _kind(value)

    @field_validator("species_ids")
    @classmethod
    def _check_species(cls, value: list[str]) -> list[str]:
        return _species_ids(value)

    @field_validator("labels")
    @classmethod
    def _check_labels(cls, value: list[str]) -> list[str]:
        return _labels(value)


class SavedPointUpdate(BaseModel):
    """Only these can change. Coordinates cannot: moving a point means saving another one.
    A blank `name` puts the default one back (the nearest toponym). `species_ids` replaces the
    whole list (an empty list clears it)."""

    model_config = ConfigDict(extra="forbid")

    name: str | None = None
    notes: str | None = Field(None, max_length=NOTES_MAX)
    kind: str | None = None
    species_ids: list[str] | None = None
    labels: list[str] | None = None
    is_public: bool | None = Field(
        None,
        description="Publish (true) or unpublish (false) a zone of interest: administrator only. "
        "A kind other than the point of interest makes the corner private by itself",
    )

    @field_validator("is_public")
    @classmethod
    def _check_public(cls, value: bool | None) -> bool:
        if value is None:
            raise ValueError("is_public cannot be null")
        return value

    @field_validator("name")
    @classmethod
    def _check_name(cls, value: str | None) -> str:
        if value is None:
            raise ValueError("name cannot be null")
        return _name(value)

    @field_validator("kind")
    @classmethod
    def _check_kind(cls, value: str | None) -> str:
        if value is None:
            raise ValueError("kind cannot be null")
        return _kind(value)

    @field_validator("species_ids")
    @classmethod
    def _check_species(cls, value: list[str] | None) -> list[str]:
        if value is None:
            raise ValueError("species_ids cannot be null; send [] to clear it")
        return _species_ids(value)

    @field_validator("labels")
    @classmethod
    def _check_labels(cls, value: list[str] | None) -> list[str]:
        if value is None:
            raise ValueError("labels cannot be null; send [] to clear them")
        return _labels(value)


class SavedPointOut(BaseModel):
    id: int
    lat: float
    lon: float
    name: str
    notes: str | None
    kind: str
    elevation_m: float | None
    is_public: bool = Field(False, description="A zone of interest, seen by every signed-in user")
    source_point_id: int | None = Field(
        None, description="The public zone this corner was copied from, if any"
    )
    species_ids: list[str] = Field(description="Tagged on the corner itself (what a change writes)")
    labels: list[str] = Field([], description="The user's own labels, in the order given")
    all_species_ids: list[str] = Field(
        description="Those plus the ones tagged on its photos, once each"
    )
    photo_count: int = Field(0, description="Photos of the corner; the list is /{id}/photos")
    has_header: bool = Field(
        False, description="A photo of it is marked as the header (a view reserves its place)"
    )
    created_at: datetime
    updated_at: datetime


def to_out(r: SavedPointRecord) -> SavedPointOut:
    return SavedPointOut(
        id=r.id, lat=r.lat, lon=r.lon, name=r.name, notes=r.notes, kind=r.kind,
        elevation_m=r.elevation_m, is_public=r.is_public, source_point_id=r.source_point_id,
        species_ids=list(r.species_ids), labels=list(r.labels),
        all_species_ids=all_species_ids(r), photo_count=r.photo_count,
        has_header=r.has_header, created_at=r.created_at, updated_at=r.updated_at,
    )


class LabelOut(BaseModel):
    label: str
    count: int = Field(description="Corners of the user that hold it")
