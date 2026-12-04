"""The user's own labels on a corner

Revision ID: 028
Revises: 027
Create Date: 2026-12-04

A new table, saved_point_labels: one row per label on a corner, as the user wrote it (`label`,
up to 30 characters) and its comparison key (`label_key`: lower case, no accents, single
spaces), so «Pinar» and «pínar» are the same label. A label is once per corner (primary key
`(saved_point_id, label_key)`), in the order given (`position`). No table of labels apart: the
user's vocabulary is what their corners hold. Nothing existing is rewritten. Same policy as the
other tables (migrations 012, 019, 020): row level security on, no public policies.
"""

import sqlalchemy as sa
from alembic import op

revision = "028"
down_revision = "027"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "saved_point_labels",
        sa.Column(
            "saved_point_id",
            sa.Integer(),
            sa.ForeignKey("saved_points.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("label_key", sa.String(64), nullable=False),
        sa.Column("label", sa.String(30), nullable=False),
        sa.Column("position", sa.SmallInteger(), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.PrimaryKeyConstraint("saved_point_id", "label_key"),
    )
    op.create_index("ix_saved_point_labels_label_key", "saved_point_labels", ["label_key"])
    op.execute("ALTER TABLE saved_point_labels ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    op.drop_index("ix_saved_point_labels_label_key", table_name="saved_point_labels")
    op.drop_table("saved_point_labels")
