"""Zones of interest: public corners in saved_points

Revision ID: 030
Revises: 029
Create Date: 2026-12-10

A zone of interest is a public corner the administrator creates (`epic/observatory-zones-of-
interest`). One table, as decided on 2026-12-10:

- the kind's check admits a fifth value, `point_of_interest`;
- `is_public boolean NOT NULL DEFAULT false`: every existing row stays private;
- `source_point_id`: the zone a private copy comes from (self reference, `ON DELETE SET NULL`);
- `user_id` becomes nullable and its foreign key goes to `ON DELETE SET NULL`, so a public zone
  outlives the account of whoever made it;
- two checks tie it together: a row is public only if its kind is `point_of_interest`, and a
  private row always has an owner;
- a partial index on `(lat, lon) WHERE is_public` for the query by area.

No new table, so no new policy: `saved_points` keeps the row level security of migrations 012
and 019 (on, no public policies; only the API reads it).

Account deletion (the service deletes the user's private rows first) is task T2 of the epic.
Until it lands, deleting a user who still has private rows fails on the owner check instead of
cascading.

Downgrade: the public rows become private rows of the first administrator (`users.role =
'admin'`, lowest id) and every `point_of_interest` row goes back to `unspecified`, a kind the
old check accepts; then the index, checks and columns go. If a public row exists and there is
no administrator to take it, or the first administrator already has a corner at the same
coordinates, it refuses with a message instead of deleting or leaving rows without an owner.
"""

import sqlalchemy as sa
from alembic import op

revision = "030"
down_revision = "029"
branch_labels = None
depends_on = None

KINDS_BEFORE = ("unspecified", "mushroom_site", "prospect", "parking")
KINDS_AFTER = (*KINDS_BEFORE, "point_of_interest")

# The name Postgres gave the foreign key of migration 019 (table_column_fkey)
USER_FK = "saved_points_user_id_fkey"


def _kind_check(kinds: tuple[str, ...]) -> str:
    return "kind IN (" + ", ".join(f"'{k}'" for k in kinds) + ")"


def upgrade() -> None:
    op.drop_constraint("ck_saved_points_kind", "saved_points", type_="check")
    op.create_check_constraint("ck_saved_points_kind", "saved_points", _kind_check(KINDS_AFTER))

    op.add_column(
        "saved_points",
        sa.Column("is_public", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.add_column("saved_points", sa.Column("source_point_id", sa.Integer(), nullable=True))
    op.create_foreign_key(
        "fk_saved_points_source_point_id",
        "saved_points",
        "saved_points",
        ["source_point_id"],
        ["id"],
        ondelete="SET NULL",
    )

    op.alter_column("saved_points", "user_id", existing_type=sa.Integer(), nullable=True)
    op.drop_constraint(USER_FK, "saved_points", type_="foreignkey")
    op.create_foreign_key(
        USER_FK, "saved_points", "users", ["user_id"], ["id"], ondelete="SET NULL"
    )

    op.create_check_constraint(
        "ck_saved_points_public_kind", "saved_points", "NOT is_public OR kind = 'point_of_interest'"
    )
    op.create_check_constraint(
        "ck_saved_points_owner", "saved_points", "is_public OR user_id IS NOT NULL"
    )
    op.create_index(
        "ix_saved_points_public_lat_lon",
        "saved_points",
        ["lat", "lon"],
        postgresql_where=sa.text("is_public"),
    )
    op.execute("ALTER TABLE saved_points ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    bind = op.get_bind()

    public = bind.execute(sa.text("SELECT count(*) FROM saved_points WHERE is_public")).scalar()
    admin_id = None
    if public:
        admin_id = bind.execute(
            sa.text("SELECT id FROM users WHERE role = 'admin' ORDER BY id LIMIT 1")
        ).scalar()
        if admin_id is None:
            raise RuntimeError(
                f"Cannot downgrade 030: {public} public zone(s) of interest exist and there is "
                "no administrator (users.role = 'admin') to take them as private corners. "
                "Make a user an administrator first, or delete those rows on purpose."
            )
        clashes = bind.execute(
            sa.text(
                "SELECT count(*) FROM saved_points p JOIN saved_points a "
                "ON a.user_id = :admin AND a.lat = p.lat AND a.lon = p.lon AND a.id <> p.id "
                "WHERE p.is_public"
            ),
            {"admin": admin_id},
        ).scalar()
        if clashes:
            raise RuntimeError(
                f"Cannot downgrade 030: {clashes} public zone(s) share their coordinates with a "
                "corner the first administrator already has, and one user cannot hold two "
                "corners at the same place. Move or delete one of each pair first."
            )

    # Public rows become the first administrator's private ones, with a kind the old check knows
    if public:
        bind.execute(
            sa.text(
                "UPDATE saved_points SET is_public = false, user_id = :admin, "
                "kind = 'unspecified' WHERE is_public"
            ),
            {"admin": admin_id},
        )
    # Private drafts of the new kind keep their owner and lose the kind
    bind.execute(
        sa.text("UPDATE saved_points SET kind = 'unspecified' WHERE kind = 'point_of_interest'")
    )

    op.drop_index("ix_saved_points_public_lat_lon", table_name="saved_points")
    op.drop_constraint("ck_saved_points_owner", "saved_points", type_="check")
    op.drop_constraint("ck_saved_points_public_kind", "saved_points", type_="check")

    op.drop_constraint(USER_FK, "saved_points", type_="foreignkey")
    op.alter_column("saved_points", "user_id", existing_type=sa.Integer(), nullable=False)
    op.create_foreign_key(
        USER_FK, "saved_points", "users", ["user_id"], ["id"], ondelete="CASCADE"
    )

    op.drop_constraint("fk_saved_points_source_point_id", "saved_points", type_="foreignkey")
    op.drop_column("saved_points", "source_point_id")
    op.drop_column("saved_points", "is_public")

    op.drop_constraint("ck_saved_points_kind", "saved_points", type_="check")
    op.create_check_constraint("ck_saved_points_kind", "saved_points", _kind_check(KINDS_BEFORE))
