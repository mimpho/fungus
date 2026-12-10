"""Zones of interest, T2: who sees and who writes them, and what deleting an account does, against
a real Postgres at the latest revision (the checks and the foreign keys are the database's, not a
fake's).

Each test works on its own scratch database, cloned from a template migrated once; same rules as
test_zones_of_interest_migration: a non-local `DATABASE_URL` skips the module.
"""
import uuid
from types import SimpleNamespace

import asyncpg
import httpx
import pytest
from fastapi import Depends, FastAPI
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.database import get_db
from app.dependencies import get_current_user
from app.models.user import User
from app.routers import me
from app.routers import saved_points as sp
from tests.integration.test_zones_of_interest_migration import (
    SERVER,
    _alembic,
    _create,
    _drop,
    _dsn,
    pytestmark,  # noqa: F401  (the same skip for a server that is not local)
)

POI = "point_of_interest"
HERE = {"lat": 41.7, "lon": 2.4}
THERE = {"lat": 42.1, "lon": 1.9}


@pytest.fixture(scope="module")
async def template_head():
    name = f"fungus_t2_tpl_{uuid.uuid4().hex[:8]}"
    await _create(name)
    try:
        done = _alembic(name, "upgrade", "head")
        assert done.returncode == 0, done.stderr
        yield name
    finally:
        await _drop(name)


@pytest.fixture
async def world(template_head, monkeypatch):
    """An app on a scratch database with two administrators and two normal users; `call` acts as
    whoever is asked. The rows are written through the API, so the checks are really exercised."""
    name = f"fungus_t2_{uuid.uuid4().hex[:8]}"
    await _create(name, template_head)
    url = SERVER.set(drivername="postgresql+asyncpg", database=name)
    engine = create_async_engine(url.render_as_string(hide_password=False))
    sessions = async_sessionmaker(engine, expire_on_commit=False)
    conn = await asyncpg.connect(_dsn(name))

    async def db():
        async with sessions() as session:
            yield session

    app = FastAPI()
    app.include_router(sp.router, prefix="/api/v1")
    app.include_router(me.router, prefix="/api/v1")
    app.dependency_overrides[get_db] = db
    app.dependency_overrides[sp.get_photo_storage] = lambda: None

    async def point_elevation(lat, lon):
        return 1000.0

    async def toponym(lat, lon):
        return None

    monkeypatch.setattr(sp, "point_elevation", point_elevation)
    monkeypatch.setattr(sp, "fetch_toponym", toponym)
    monkeypatch.setattr(sp.settings, "observatory_max_saved_points_per_user", 0)
    monkeypatch.setattr(sp.settings, "observatory_max_new_corners_per_user_per_day", 0)

    ids = {}
    for who_, role in (("root", "admin"), ("boss", "admin"), ("ana", "user"), ("ben", "user")):
        ids[who_] = await conn.fetchval(
            "INSERT INTO users (email, auth_provider, plan, role, email_verified) "
            f"VALUES ('{who_}@example.test', 'local', 'free', '{role}', true) RETURNING id"
        )

    def sign_in(user):
        # The signed-in user, loaded in the request's own session (the account deletion needs it)
        async def current(session=Depends(get_db)):
            return await session.get(User, ids[user])

        app.dependency_overrides[get_current_user] = current

    async def request(user, method, path):
        sign_in(user)
        return httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://t/api/v1")

    async def call(user, method, path="", **kwargs):
        async with await request(user, method, path) as c:
            return await c.request(method, f"/observatory/saved-points{path}", **kwargs)

    async def delete_account(user):
        async with await request(user, "DELETE", "") as c:
            return await c.delete("/me/account")

    try:
        yield SimpleNamespace(call=call, delete_account=delete_account, conn=conn, ids=ids)
    finally:
        await conn.close()
        await engine.dispose()
        await _drop(name)


async def _zone(world, user="root", **where):
    r = await world.call(
        user, "POST", json={**(where or HERE), "kind": POI, "is_public": True, "name": "Zone"}
    )
    assert r.status_code == 201, r.text
    return r.json()["id"]


async def _corner(world, user, **body):
    r = await world.call(user, "POST", json={**HERE, "name": "Mine", **body})
    assert r.status_code == 201, r.text
    return r.json()["id"]


async def _rows(world):
    return {
        r["id"]: dict(r)
        for r in await world.conn.fetch("SELECT id, user_id, is_public FROM saved_points")
    }


class TestAccountDeletion:
    async def test_it_deletes_the_private_rows_and_keeps_the_public_ones_without_owner(
        self, world
    ):
        zone = await _zone(world)
        draft = (
            await world.call("root", "POST", json={**THERE, "kind": POI, "name": "Draft"})
        ).json()["id"]
        theirs = await _corner(world, "ana", lat=41.0, lon=1.5)
        r = await world.delete_account("root")
        assert r.status_code == 204, r.text
        rows = await _rows(world)
        assert draft not in rows  # private: gone with the account
        assert rows[zone] == {"id": zone, "user_id": None, "is_public": True}
        assert theirs in rows  # someone else's: untouched

    async def test_a_user_with_only_private_corners_can_delete_their_account(self, world):
        mine = await _corner(world, "ana")
        await world.conn.execute(
            "INSERT INTO saved_point_labels (saved_point_id, label_key, label, position) "
            "VALUES ($1, 'hayedo', 'Hayedo', 0)", mine,
        )
        r = await world.delete_account("ana")
        assert r.status_code == 204, r.text
        assert mine not in await _rows(world)
        assert await world.conn.fetchval("SELECT count(*) FROM saved_point_labels") == 0

    async def test_the_zone_of_a_deleted_account_still_blocks_a_duplicate(self, world):
        await _zone(world, "root")
        assert (await world.delete_account("root")).status_code == 204
        r = await world.call(
            "boss", "POST", json={**HERE, "kind": POI, "is_public": True, "name": "Again"}
        )
        assert r.status_code == 409  # the database cannot see it (null owner), the code does

    async def test_an_orphan_zone_can_still_be_edited_and_deleted_by_an_administrator(
        self, world
    ):
        zone = await _zone(world, "root")
        await world.delete_account("root")
        r = await world.call("boss", "PATCH", f"/{zone}", json={"notes": "still here"})
        assert r.status_code == 200 and r.json()["notes"] == "still here"
        assert (await world.call("boss", "DELETE", f"/{zone}")).status_code == 204
        assert zone not in await _rows(world)

    async def test_an_orphan_zone_cannot_be_made_private(self, world):
        """Unpublishing a row with no owner would break «public or owned»: the rule is the
        database's, so it must say no rather than leave a ghost."""
        zone = await _zone(world, "root")
        await world.delete_account("root")
        with pytest.raises(asyncpg.CheckViolationError):
            await world.conn.execute(
                "UPDATE saved_points SET is_public = false WHERE id = $1", zone
            )


class TestPrivacy:
    async def test_a_normal_user_sees_no_zone_in_any_personal_endpoint(self, world):
        zone = await _zone(world)
        draft = (
            await world.call("root", "POST", json={**THERE, "kind": POI, "name": "Draft"})
        ).json()["id"]
        for user in ("ana", "ben", "boss"):
            assert (await world.call(user, "GET")).json() == []
        for user in ("ana", "ben"):
            for point in (zone, draft):
                assert (await world.call(user, "GET", f"/{point}")).status_code == 404
        # another administrator reaches the public zone (to edit it), never someone's draft
        assert (await world.call("boss", "GET", f"/{zone}")).status_code == 200
        assert (await world.call("boss", "GET", f"/{draft}")).status_code == 404
        listed = (await world.call("root", "GET")).json()
        assert [p["id"] for p in listed] == [draft]  # the author's list holds the draft only

    async def test_a_normal_user_cannot_write_a_zone_nor_touch_one(self, world):
        zone = await _zone(world)
        mine = await _corner(world, "ana", lat=41.2, lon=1.6)
        for body in ({"kind": POI}, {"is_public": True}):
            assert (await world.call("ana", "PATCH", f"/{mine}", json=body)).status_code == 403
        assert (await world.call("ana", "POST", json={**THERE, "kind": POI})).status_code == 403
        assert (await world.call("ana", "PATCH", f"/{zone}", json={"name": "x"})).status_code == 404
        assert (await world.call("ana", "DELETE", f"/{zone}")).status_code == 404
        rows = await _rows(world)
        assert zone in rows and rows[mine]["is_public"] is False

    async def test_two_users_do_not_see_each_others_corners(self, world):
        mine = await _corner(world, "ana")
        assert (await world.call("ben", "GET", f"/{mine}")).status_code == 404
        assert (await world.call("ben", "GET")).json() == []

    async def test_a_corner_at_a_zone_place_is_the_users_own(self, world):
        await _zone(world)
        mine = await _corner(world, "ana")  # the same coordinates: no clash
        assert mine in await _rows(world)

    async def test_the_database_refuses_a_row_that_is_neither_public_nor_owned(self, world):
        with pytest.raises(asyncpg.CheckViolationError):
            await world.conn.execute(
                "INSERT INTO saved_points (user_id, lat, lon, name, kind) "
                "VALUES (NULL, 41, 2, 'Ghost', 'unspecified')"
            )


class TestInterestArea:
    BOX = {"bbox": "1.5,41.0,2.5,42.0"}

    async def test_it_serves_only_the_public_zones_inside_the_box(self, world):
        inside = await _zone(world, lat=41.7, lon=2.4)
        await _zone(world, "boss", lat=42.5, lon=1.0)  # outside the box
        await world.call("root", "POST", json={"lat": 41.8, "lon": 2.2, "kind": POI})  # draft
        await _corner(world, "ana", lat=41.9, lon=2.1)  # someone's corner
        for user in ("ana", "ben", "root"):
            r = await world.call(user, "GET", "/interest", params=self.BOX)
            assert r.status_code == 200, r.text
            assert [z["id"] for z in r.json()] == [inside]

    async def test_a_zone_without_owner_is_still_served(self, world):
        zone = await _zone(world, "root", lat=41.7, lon=2.4)
        await world.delete_account("root")
        r = await world.call("ana", "GET", "/interest", params=self.BOX)
        assert [z["id"] for z in r.json()] == [zone]
