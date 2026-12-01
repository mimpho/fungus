"""Add the forecast's daily rain probability to the cells' climate

Revision ID: 025
Revises: 024
Create Date: 2026-12-01

One nullable column in climate_cell_history; no row is rewritten. Open-Meteo's forecast gives the
day's maximum chance of rain (0-100); the archive has none, so a past day keeps it empty. The
cell refresh already asked for it (it was left out of the stored figures), so it fills from the
first refresh after the deploy, for the forecast days.
"""

import sqlalchemy as sa
from alembic import op

revision = "025"
down_revision = "024"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("climate_cell_history", sa.Column("precip_prob_pct", sa.Integer(), nullable=True))


def downgrade() -> None:
    op.drop_column("climate_cell_history", "precip_prob_pct")
