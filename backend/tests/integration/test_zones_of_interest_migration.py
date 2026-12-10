"""Migration 030 (zones of interest) against a real Postgres: the checks, the private default, what
happens to the rows that already existed, and the downgrade.

Each test works on its own scratch database, cloned from a template that Alembic brought to 029,
and drops it afterwards. The server is the one DATABASE_URL points at, never one of its databases
and never a remote host: a URL that is not local skips the whole module.
"""
import os
import subprocess
import sys
import uuid
from pathlib import Path

import asyncpg
import pytest
from sqlalchemy.engine import make_url

from app.config import settings

BACKEND = Path(__file__).parents[2]
LOCAL_HOSTS = ("localhost", "127.0.0.1", "::1")
SERVER = make_url(settings.database_url)

pytestmark = pytest.mark.skipif(
    SERVER.host not in LOCAL_HOSTS,
    reason="needs a local Postgres server (DATABASE_URL on localhost) to create scratch databases",
)


def _dsn(database: str) -> str:
    return SERVER.set(drivername="postgresql", database=database).render_as_string(
        hide_password=False
    )


def _alembic(database: str, *args: str) -> subprocess.CompletedProcess:
    url = SERVER.set(database=database).render_as_string(hide_password=False)
    return subprocess.run(
        [sys.executable, "-m", "alembic", *args],
        cwd=BACKEND, env={**os.environ, "DATABASE_URL": url},
        capture_output=True, text=True, timeout=300,
    )


async def _admin():
    return await asyncpg.connect(_dsn(SERVER.database or "postgres"))


async def _create(name: str, template: str | None = None) -> None:
    conn = await _admin()
    try:
        suffix = f' TEMPLATE "{template}"' if template else ""
        await conn.execute(f'CREATE DATABASE "{name}"{suffix}')
    finally:
        await conn.close()


async def _drop(name: str) -> None:
    conn = await _admin()
    try:
        await conn.execute(f'DROP DATABASE IF EXISTS "{name}" WITH (FORCE)')
    finally:
        await conn.close()


@pytest.fixture(scope="module")
async def template_029():
    """A database at revision 029, built once and cloned per test."""
    name = f"fungus_t030_tpl_{uuid.uuid4().hex[:8]}"
    await _create(name)
    try:
        done = _alembic(name, "upgrade", "029")
        assert done.returncode == 0, done.stderr
        yield name
    finally:
        await _drop(name)


@pytest.fixture
async def scratch(template_029):
    """A fresh clone at 029, as (name, connection)."""
    name = f"fungus_t030_{uuid.uuid4().hex[:8]}"
    await _create(name, template_029)
    conn = await asyncpg.connect(_dsn(name))
    try:
        yield name, conn
    finally:
        await conn.close()
        await _drop(name)


def _up(name: str) -> None:
    done = _alembic(name, "upgrade", "030")
    assert done.returncode == 0, done.stderr


def _down(name: str) -> subprocess.CompletedProcess:
    return _alembic(name, "downgrade", "029")


async def _user(conn, email: str, role: str = "user") -> int:
    return await conn.fetchval(
        "INSERT INTO users (email, auth_provider, plan, role, email_verified) "
        "VALUES ($1, 'local', 'free', $2, true) RETURNING id",
        email, role,
    )


async def _point(conn, user_id, lat, lon, kind="unspecified", **extra) -> int:
    columns = ["user_id", "lat", "lon", "name", "kind", *extra]
    values = [user_id, lat, lon, "Test", kind, *extra.values()]
    holders = ", ".join(f"${i + 1}" for i in range(len(values)))
    return await conn.fetchval(
        f"INSERT INTO saved_points ({', '.join(columns)}) VALUES ({holders}) RETURNING id", *values
    )


async def _columns(conn) -> set[str]:
    rows = await conn.fetch(
        "SELECT column_name FROM information_schema.columns WHERE table_name = 'saved_points'"
    )
    return {r["column_name"] for r in rows}


class TestUpgrade:
    async def test_the_rows_that_existed_stay_private_and_keep_their_owner(self, scratch):
        name, conn = scratch
        owner = await _user(conn, "a@example.test")
        old = await _point(conn, owner, 41.1, 2.1, "parking")
        _up(name)
        row = await conn.fetchrow("SELECT * FROM saved_points WHERE id = $1", old)
        assert row["is_public"] is False and row["user_id"] == owner
        assert row["source_point_id"] is None and row["kind"] == "parking"

    async def test_a_new_row_is_private_unless_it_says_otherwise(self, scratch):
        name, conn = scratch
        _up(name)
        owner = await _user(conn, "a@example.test")
        pid = await _point(conn, owner, 41.1, 2.1)
        assert await conn.fetchval("SELECT is_public FROM saved_points WHERE id = $1", pid) is False

    async def test_the_new_kind_is_admitted_and_an_unknown_one_is_not(self, scratch):
        name, conn = scratch
        _up(name)
        owner = await _user(conn, "a@example.test")
        await _point(conn, owner, 41.1, 2.1, "point_of_interest")  # a private draft
        with pytest.raises(asyncpg.CheckViolationError, match="ck_saved_points_kind"):
            await _point(conn, owner, 41.2, 2.2, "nonsense")

    async def test_a_public_row_of_another_kind_is_rejected(self, scratch):
        name, conn = scratch
        _up(name)
        owner = await _user(conn, "a@example.test")
        with pytest.raises(asyncpg.CheckViolationError, match="ck_saved_points_public_kind"):
            await _point(conn, owner, 41.1, 2.1, "parking", is_public=True)

    async def test_a_public_row_without_an_owner_is_valid(self, scratch):
        name, conn = scratch
        _up(name)
        pid = await _point(conn, None, 41.1, 2.1, "point_of_interest", is_public=True)
        row = await conn.fetchrow("SELECT is_public, user_id FROM saved_points WHERE id = $1", pid)
        assert row["is_public"] is True and row["user_id"] is None

    async def test_a_private_row_without_an_owner_is_rejected(self, scratch):
        name, conn = scratch
        _up(name)
        with pytest.raises(asyncpg.CheckViolationError, match="ck_saved_points_owner"):
            await _point(conn, None, 41.1, 2.1, "point_of_interest")

    async def test_the_unique_place_does_not_stop_two_ownerless_rows_at_the_same_coordinates(
        self, scratch
    ):
        # NULL owners never collide in the unique (user_id, lat, lon): the database will not
        # catch a duplicate zone, so T2 must check for it in code.
        name, conn = scratch
        _up(name)
        await _point(conn, None, 41.1, 2.1, "point_of_interest", is_public=True)
        await _point(conn, None, 41.1, 2.1, "point_of_interest", is_public=True)

    async def test_deleting_the_owner_leaves_a_public_row_without_one(self, scratch):
        name, conn = scratch
        _up(name)
        owner = await _user(conn, "admin@example.test", "admin")
        pid = await _point(conn, owner, 41.1, 2.1, "point_of_interest", is_public=True)
        await conn.execute("DELETE FROM users WHERE id = $1", owner)
        row = await conn.fetchrow("SELECT user_id FROM saved_points WHERE id = $1", pid)
        assert row is not None and row["user_id"] is None

    async def test_deleting_a_zone_keeps_the_private_copies_made_from_it(self, scratch):
        name, conn = scratch
        _up(name)
        admin = await _user(conn, "admin@example.test", "admin")
        user = await _user(conn, "a@example.test")
        zone = await _point(conn, admin, 41.1, 2.1, "point_of_interest", is_public=True)
        copy = await _point(conn, user, 41.1, 2.1, source_point_id=zone)
        assert await conn.fetchval(
            "SELECT source_point_id FROM saved_points WHERE id = $1", copy
        ) == zone
        await conn.execute("DELETE FROM saved_points WHERE id = $1", zone)
        row = await conn.fetchrow("SELECT source_point_id FROM saved_points WHERE id = $1", copy)
        assert row is not None and row["source_point_id"] is None

    async def test_the_partial_index_and_row_level_security_are_there(self, scratch):
        name, conn = scratch
        _up(name)
        definition = await conn.fetchval(
            "SELECT indexdef FROM pg_indexes WHERE indexname = 'ix_saved_points_public_lat_lon'"
        )
        assert definition is not None
        assert "(lat, lon)" in definition and "WHERE is_public" in definition
        assert await conn.fetchval(
            "SELECT relrowsecurity FROM pg_class WHERE relname = 'saved_points'"
        ) is True


class TestDowngrade:
    async def test_public_rows_become_the_first_admins_private_corners(self, scratch):
        name, conn = scratch
        first = await _user(conn, "admin1@example.test", "admin")
        await _user(conn, "admin2@example.test", "admin")
        user = await _user(conn, "a@example.test")
        mine = await _point(conn, user, 41.3, 2.3, "prospect")
        _up(name)
        zone = await _point(conn, None, 41.1, 2.1, "point_of_interest", is_public=True)
        owned_zone = await _point(conn, user, 41.2, 2.2, "point_of_interest", is_public=True)
        draft = await _point(conn, user, 41.4, 2.4, "point_of_interest")

        done = _down(name)
        assert done.returncode == 0, done.stderr

        assert await _columns(conn) >= {"user_id", "kind"}
        assert not await _columns(conn) & {"is_public", "source_point_id"}
        rows = {r["id"]: r for r in await conn.fetch("SELECT id, user_id, kind FROM saved_points")}
        assert (rows[zone]["user_id"], rows[zone]["kind"]) == (first, "unspecified")
        assert (rows[owned_zone]["user_id"], rows[owned_zone]["kind"]) == (first, "unspecified")
        assert (rows[draft]["user_id"], rows[draft]["kind"]) == (user, "unspecified")
        assert (rows[mine]["user_id"], rows[mine]["kind"]) == (user, "prospect")

    async def test_the_old_rules_are_back(self, scratch):
        name, conn = scratch
        owner = await _user(conn, "a@example.test")
        _up(name)
        assert _down(name).returncode == 0
        with pytest.raises(asyncpg.CheckViolationError, match="ck_saved_points_kind"):
            await _point(conn, owner, 41.1, 2.1, "point_of_interest")
        with pytest.raises(asyncpg.NotNullViolationError):
            await _point(conn, None, 41.1, 2.1)
        await conn.execute("DELETE FROM users WHERE id = $1", owner)  # cascades again
        await _point(conn, await _user(conn, "b@example.test"), 41.5, 2.5)
        pid = await conn.fetchval("SELECT id FROM saved_points LIMIT 1")
        user_id = await conn.fetchval("SELECT user_id FROM saved_points WHERE id = $1", pid)
        await conn.execute("DELETE FROM users WHERE id = $1", user_id)
        assert await conn.fetchval("SELECT count(*) FROM saved_points") == 0

    async def test_it_refuses_when_a_public_row_exists_and_there_is_no_administrator(
        self, scratch
    ):
        name, conn = scratch
        _up(name)
        await _point(conn, None, 41.1, 2.1, "point_of_interest", is_public=True)
        done = _down(name)
        assert done.returncode != 0
        assert "no administrator" in done.stderr
        # Nothing was dropped, deleted or left without an owner
        assert "is_public" in await _columns(conn)
        assert await conn.fetchval("SELECT count(*) FROM saved_points WHERE is_public") == 1

    async def test_it_refuses_when_the_first_admin_already_has_a_corner_at_the_same_place(
        self, scratch
    ):
        name, conn = scratch
        admin = await _user(conn, "admin@example.test", "admin")
        await _point(conn, admin, 41.1, 2.1)
        _up(name)
        await _point(conn, None, 41.1, 2.1, "point_of_interest", is_public=True)
        done = _down(name)
        assert done.returncode != 0 and "same place" in done.stderr
        assert "is_public" in await _columns(conn)
        assert await conn.fetchval("SELECT count(*) FROM saved_points") == 2

    async def test_with_no_public_row_it_needs_no_administrator(self, scratch):
        name, conn = scratch
        owner = await _user(conn, "a@example.test")
        _up(name)
        draft = await _point(conn, owner, 41.1, 2.1, "point_of_interest")
        assert _down(name).returncode == 0
        assert await conn.fetchval("SELECT kind FROM saved_points WHERE id = $1", draft) == (
            "unspecified"
        )

    async def test_it_can_go_up_again(self, scratch):
        name, conn = scratch
        admin = await _user(conn, "admin@example.test", "admin")
        _up(name)
        await _point(conn, None, 41.1, 2.1, "point_of_interest", is_public=True)
        assert _down(name).returncode == 0
        _up(name)
        row = await conn.fetchrow("SELECT is_public, user_id, kind FROM saved_points")
        assert (row["is_public"], row["user_id"], row["kind"]) == (False, admin, "unspecified")
