"""Add layer_answers (stored answers of the map's scoring layers)

Revision ID: 029
Revises: 028
Create Date: 2026-12-06

One row per layer ('excellent' or 'species'), species id (null for the excellent set), date
scored and key hash: the answer's JSON, gzip-compressed, in a bytea column. A cache, filled by
the API itself the first time a final date is asked (app.services.layer_answer_store): it starts
empty and can be emptied at any time. Unique on the four key columns with NULLS NOT DISTINCT
(Postgres 15+; Supabase runs 17), so the excellent set, which has no species id, is one row.
Same policy as the other tables (migrations 012, 019, 020, 023): row level security on, no
public policies.
"""

import sqlalchemy as sa
from alembic import op

revision = "029"
down_revision = "028"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "layer_answers",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("layer", sa.String(16), nullable=False),
        sa.Column("species_id", sa.String(), nullable=True),
        sa.Column("answer_date", sa.Date(), nullable=False),
        sa.Column("model_version", sa.String(), nullable=False),
        sa.Column("key_hash", sa.String(), nullable=False),
        sa.Column("payload", sa.LargeBinary(), nullable=False),
        sa.Column("size_bytes", sa.Integer(), nullable=False),
        sa.Column("final", sa.Boolean(), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "last_used_at", sa.DateTime(timezone=True), server_default=sa.func.now(),
            nullable=False,
        ),
        sa.UniqueConstraint(
            "layer", "species_id", "answer_date", "key_hash",
            name="uq_layer_answers_key", postgresql_nulls_not_distinct=True,
        ),
        sa.CheckConstraint(
            "(layer = 'excellent' AND species_id IS NULL)"
            " OR (layer = 'species' AND species_id IS NOT NULL)",
            name="ck_layer_answers_species",
        ),
    )
    op.create_index("ix_layer_answers_last_used_at", "layer_answers", ["last_used_at"])
    op.execute("ALTER TABLE layer_answers ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    op.drop_index("ix_layer_answers_last_used_at", table_name="layer_answers")
    op.drop_table("layer_answers")
