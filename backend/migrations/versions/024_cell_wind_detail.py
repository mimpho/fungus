"""Add the daily mean wind, maximum gust and dominant direction to the cells' climate

Revision ID: 024
Revises: 023
Create Date: 2026-11-29

Three nullable columns in climate_cell_history; no row is rewritten. They fill from the cell
refresh on (and for a cell loaded later, over its whole history); `wind_kmh` stays the day's
maximum, which the scoring reads.
"""

import sqlalchemy as sa
from alembic import op

revision = "024"
down_revision = "023"
branch_labels = None
depends_on = None

_COLUMNS = ("wind_mean_kmh", "wind_gust_kmh", "wind_dir_deg")


def upgrade() -> None:
    for name in _COLUMNS:
        op.add_column("climate_cell_history", sa.Column(name, sa.Integer(), nullable=True))


def downgrade() -> None:
    for name in reversed(_COLUMNS):
        op.drop_column("climate_cell_history", name)
