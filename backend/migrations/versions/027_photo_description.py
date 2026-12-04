"""A description (caption) on each photo of a corner

Revision ID: 027
Revises: 026
Create Date: 2026-12-04

One nullable text column in saved_point_photos: NULL for every photo that exists, and for a photo
whose owner has not written one. Nothing is rewritten. The table keeps its row level security
from 020.
"""

import sqlalchemy as sa
from alembic import op

revision = "027"
down_revision = "026"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("saved_point_photos", sa.Column("description", sa.String(300), nullable=True))


def downgrade() -> None:
    op.drop_column("saved_point_photos", "description")
