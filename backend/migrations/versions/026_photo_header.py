"""Mark one photo of a corner as its header

Revision ID: 026
Revises: 025
Create Date: 2026-12-03

One boolean in saved_point_photos, false for every photo that exists. A partial unique index
allows at most one header per corner, so two requests that race cannot leave two. Nothing is
rewritten and no corner gets a header until its owner chooses one (the first photo uploaded to a
corner without photos is marked by the API from then on). The table keeps its row level
security from 020.
"""

import sqlalchemy as sa
from alembic import op

revision = "026"
down_revision = "025"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "saved_point_photos",
        sa.Column("is_header", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.create_index(
        "uq_saved_point_photos_header",
        "saved_point_photos",
        ["saved_point_id"],
        unique=True,
        postgresql_where=sa.text("is_header"),
    )


def downgrade() -> None:
    op.drop_index("uq_saved_point_photos_header", table_name="saved_point_photos")
    op.drop_column("saved_point_photos", "is_header")
