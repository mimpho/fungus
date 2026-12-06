"""
Stored answers of the map's scoring layers (app.services.layer_answer_store): one row per
layer, species, date and key. A cache: it is rebuilt by asking the layer again, so it can be
emptied at any time. The payload is the answer's JSON, gzip-compressed.
"""
from datetime import date, datetime

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    Index,
    Integer,
    LargeBinary,
    String,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class LayerAnswer(Base):
    __tablename__ = "layer_answers"
    __table_args__ = (
        # NULLS NOT DISTINCT: the excellent set has no species id and must still be one row
        UniqueConstraint(
            "layer", "species_id", "answer_date", "key_hash",
            name="uq_layer_answers_key", postgresql_nulls_not_distinct=True,
        ),
        CheckConstraint(
            "(layer = 'excellent' AND species_id IS NULL)"
            " OR (layer = 'species' AND species_id IS NOT NULL)",
            name="ck_layer_answers_species",
        ),
        Index("ix_layer_answers_last_used_at", "last_used_at"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    # 'excellent' (the excellent edibles together) or 'species'
    layer: Mapped[str] = mapped_column(String(16), nullable=False)
    species_id: Mapped[str | None] = mapped_column(String, nullable=True)
    answer_date: Mapped[date] = mapped_column(Date, nullable=False)  # the date scored
    model_version: Mapped[str] = mapped_column(String, nullable=False)
    # hash of everything the answer was computed from (scoring version, rows read, species, cells)
    key_hash: Mapped[str] = mapped_column(String, nullable=False)
    payload: Mapped[bytes] = mapped_column(LargeBinary, nullable=False)  # gzip JSON
    size_bytes: Mapped[int] = mapped_column(Integer, nullable=False)
    # false: the latest-slot of the default date, replaced when the data changes
    final: Mapped[bool] = mapped_column(Boolean, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now())
    last_used_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now())
