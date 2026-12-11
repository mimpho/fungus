"""Saved points / corners (feat/observatory-corners-model): CRUD, kind, tagged species.

No DB, no network. Scenarios follow the proposal agreed on 2026-10-22: a corner stores only
what the user writes (name, notes, kind, tagged species) and the coordinates, plus the
elevation; the toponym, the land cover, the climate cell and the like are never stored.
"""
import dataclasses
import importlib.util
from datetime import UTC, datetime, timedelta
from pathlib import Path
from types import SimpleNamespace

import httpx
import pytest
from fastapi import FastAPI

from app.config import Settings
from app.database import get_db
from app.dependencies import get_current_user
from app.models import (
    SavedPoint,
    SavedPointLabel,
    SavedPointPhoto,
    SavedPointPhotoSpecies,
    SavedPointSpecies,
)
from app.routers import observatory as obs
from app.routers import saved_points as sp
from app.services.point_forest import LandCover, Toponym
from app.services.saved_points import (
    KINDS,
    DuplicatePoint,
    NewPoint,
    PointContext,
    SavedPointRecord,
    all_species_ids,
    canonical_labels,
    clean_label,
    create_saved_point,
    label_key,
)
from tests.unit.fakes import FakePhotoStore, FakeUsageLog
from tests.unit.test_cell_provider import TODAY, _provider
from tests.unit.test_observatory_router import SANTA_FE, _StoreWithHistory

BASE = "/observatory/saved-points"
RETRIEVED = "2026-10-16T21:00:00+00:00"

FOREST = LandCover(4, "Bosc dens d'aciculifolis", "conifera", True, fetched_at=RETRIEVED)
URBAN = LandCover(31, "Eixample", None, False, fetched_at=RETRIEVED)
TOPONYM = Toponym(
    name="Santa Fe del Montseny", label="Santa Fe del Montseny (Fogars de Montclús)",
    kind="Disseminat", layer="topo2", municipality="Fogars de Montclús", comarca="Vallès",
    distance_km=0.2,
)

# The catalogue ids a corner can be tagged with in these tests
KNOWN_SPECIES = {"esp-001", "esp-002", "esp-003", "pinar-sp", "encinar-sp", "hayedo-sp", "any-sp"}


def _species(sid, forest_types, edibility="good"):
    return SimpleNamespace(
        id=sid, scientific_name=f"Species {sid}", edibility=edibility,
        temp_min_c=5, temp_opt_c=14, temp_max_c=22, rain_min_mm=30, rain_opt_mm=80,
        cycle_days=10, forest_types=forest_types, fruiting_months=[9, 10, 11],
        elevation_min_m=400, elevation_max_m=1500,
    )


CATALOGUE = [
    _species("pinar-sp", ["pinar"]),
    _species("encinar-sp", ["encinar"]),
    _species("hayedo-sp", ["hayedo"]),
    _species("any-sp", ["mixto"]),
]


class FakeSavedStore:
    """In-memory SavedPointStore; a clock that ticks one minute per write."""

    def __init__(self):
        self.rows: dict[int, SavedPointRecord] = {}
        self._next = 1
        self._clock = datetime(2026, 10, 22, 19, 0, tzinfo=UTC)
        self.race_on_add = False
        self.catalogue = set(KNOWN_SPECIES)

    def _tick(self):
        self._clock += timedelta(minutes=1)
        return self._clock

    def _mine(self, user_id):
        return [r for r in self.rows.values() if r.user_id == user_id and not r.is_public]

    async def count_for_user(self, user_id):
        return len(self._mine(user_id))

    async def list_for_user(self, user_id):
        return sorted(self._mine(user_id), key=lambda r: r.created_at, reverse=True)

    async def get(self, user_id, point_id, *, public=False):
        row = self.rows.get(point_id)
        if row is None:
            return None
        return row if (row.user_id == user_id and not row.is_public) or (
            public and row.is_public
        ) else None

    async def find_at(self, user_id, lat, lon):
        return next(
            (r for r in self._mine(user_id) if (r.lat, r.lon) == (lat, lon)), None
        )

    async def get_public(self, point_id):
        row = self.rows.get(point_id)
        return row if row and row.is_public else None

    async def find_public_at(self, lat, lon, *, except_point=None):
        return next(
            (r for r in self.rows.values()
             if r.is_public and (r.lat, r.lon) == (lat, lon) and r.id != except_point),
            None,
        )

    async def list_public_in(self, south, west, north, east):
        found = [
            r for r in self.rows.values()
            if r.is_public and south <= r.lat <= north and west <= r.lon <= east
        ]
        return sorted(found, key=lambda r: (r.created_at, r.id))

    async def add(self, record):
        if self.race_on_add:
            raise DuplicatePoint(0)
        now = self._tick()
        saved = dataclasses.replace(record, id=self._next, created_at=now, updated_at=now)
        self.rows[saved.id] = saved
        self._next += 1
        return saved

    async def update(self, user_id, point_id, changes, *, public=False):
        row = await self.get(user_id, point_id, public=public)
        if row is None:
            return None
        changes = dict(changes)
        if "species_ids" in changes:
            changes["species_ids"] = tuple(changes["species_ids"])
        if "labels" in changes:
            changes["labels"] = tuple(changes["labels"])
        self.rows[point_id] = dataclasses.replace(row, **changes, updated_at=self._tick())
        return self.rows[point_id]

    async def delete(self, user_id, point_id, *, public=False):
        if await self.get(user_id, point_id, public=public) is None:
            return False
        del self.rows[point_id]
        return True

    async def delete_private_for_user(self, user_id):
        gone = [r.id for r in self._mine(user_id)]
        for point_id in gone:
            del self.rows[point_id]
        return len(gone)

    async def known_species(self, ids):
        return set(ids) & self.catalogue

    async def label_vocabulary(self, user_id, *, except_point=None):
        first: dict[str, str] = {}
        count: dict[str, int] = {}
        for row in sorted(self.rows.values(), key=lambda r: r.created_at):
            if row.user_id != user_id or row.is_public or row.id == except_point:
                continue
            for label in row.labels:
                key = label_key(label)
                first.setdefault(key, label)
                count[key] = count.get(key, 0) + 1
        found = [(first[k], n) for k, n in count.items()]
        return sorted(found, key=lambda x: (-x[1], x[0].casefold()))


class _Db:
    """get_db stand-in: the first `scalars` call is the species catalogue, the rest are empty."""

    def __init__(self):
        self.calls = 0

    async def get(self, model, key):
        return None

    async def scalars(self, statement):
        self.calls += 1
        rows = CATALOGUE if self.calls == 1 else []
        return SimpleNamespace(all=lambda: rows)


@pytest.fixture
def env(monkeypatch):
    provider, log = _provider()
    cells, points = _StoreWithHistory(), FakeSavedStore()
    app = FastAPI()
    app.include_router(sp.router, prefix="/api/v1")
    app.dependency_overrides[get_db] = lambda: _Db()
    app.dependency_overrides[obs.get_cell_store] = lambda: cells
    app.dependency_overrides[obs.get_cell_provider] = lambda: provider
    app.dependency_overrides[sp.get_saved_point_store] = lambda: points
    app.dependency_overrides[sp.get_photo_store] = FakePhotoStore
    app.dependency_overrides[sp.get_photo_storage] = lambda: None
    app.dependency_overrides[sp.get_usage_log] = FakeUsageLog
    monkeypatch.setattr(obs, "_today", lambda: TODAY)
    monkeypatch.setattr(sp.settings, "observatory_max_saved_points_per_user", 0)

    env = SimpleNamespace(
        app=app, provider=provider, cells=cells, points=points, log=log,
        cover=None, toponym=None, elevation=1167.0, calls=[],
    )

    async def cover(lat, lon):
        env.calls.append("cover")
        return env.cover

    async def toponym(lat, lon):
        env.calls.append("toponym")
        return env.toponym

    async def elevation(lat, lon):
        env.calls.append("elevation")
        return env.elevation

    monkeypatch.setattr(obs, "land_cover", cover)
    for module in (sp, obs):
        monkeypatch.setattr(module, "point_elevation", elevation)
    monkeypatch.setattr(sp, "fetch_toponym", toponym)
    return env


def _client(app):
    return httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://t/api/v1")


def _login(env, user_id=1):
    env.app.dependency_overrides[get_current_user] = lambda: SimpleNamespace(
        id=user_id, role="user"
    )


async def _save(env, user_id=1, **body):
    _login(env, user_id)
    async with _client(env.app) as c:
        return await c.post(BASE, json={**SANTA_FE, **body})


# ── Login ─────────────────────────────────────────────────────────────────────

class TestLogin:
    @pytest.mark.parametrize(
        ("method", "path"),
        [
            ("GET", BASE), ("POST", BASE), ("GET", f"{BASE}/1"), ("PATCH", f"{BASE}/1"),
            ("DELETE", f"{BASE}/1"), ("GET", f"{BASE}/1/species"), ("GET", f"{BASE}/labels"),
        ],
    )
    async def test_without_a_token_every_endpoint_answers_401(self, env, method, path):
        async with _client(env.app) as c:
            r = await c.request(method, path, json={} if method in ("POST", "PATCH") else None)
        assert r.status_code == 401
        assert env.calls == [] and env.log["fetch"] == []


# ── Create ────────────────────────────────────────────────────────────────────

class TestCreate:
    async def test_it_saves_what_the_user_wrote_and_the_elevation(self, env):
        env.cover, env.toponym = FOREST, TOPONYM
        r = await _save(env, name="Mi fageda", notes="buen año")
        body = r.json()
        assert r.status_code == 201 and body["id"] >= 1
        assert (body["name"], body["notes"]) == ("Mi fageda", "buen año")
        assert (body["lat"], body["lon"]) == (SANTA_FE["lat"], SANTA_FE["lon"])
        assert body["elevation_m"] == 1167.0

    async def test_it_stores_nothing_a_service_or_a_model_derives(self, env):
        env.cover, env.toponym = FOREST, TOPONYM
        body = (await _save(env)).json()
        record = env.points.rows[body["id"]]
        derived = (
            "land_cover", "toponym", "cell_id", "composition", "forest_types", "macrotype",
            "forest", "raw",
        )
        for name in derived:
            assert name not in body and not hasattr(record, name)

    async def test_the_land_cover_is_not_even_asked_when_saving(self, env):
        env.cover, env.toponym = FOREST, TOPONYM
        await _save(env)
        assert "cover" not in env.calls and env.log["resolve"] == [] and env.log["fetch"] == []

    @pytest.mark.parametrize(
        "extra",
        [
            {"land_cover_code": 4}, {"elevation_m": 10}, {"cell_id": "x"},
            {"composition": {"items": []}}, {"toponym_name": "x"}, {"forest_types": ["pinar"]},
            {"forest_type": "pinar"}, {"photos": []},
        ],
    )
    async def test_data_the_server_derives_or_that_is_gone_is_rejected(self, env, extra):
        assert (await _save(env, **extra)).status_code == 422
        assert env.points.rows == {}

    async def test_without_a_name_it_uses_the_toponym_and_with_one_the_user_wins(self, env):
        env.toponym = TOPONYM
        assert (await _save(env)).json()["name"] == TOPONYM.name
        assert (await _save(env, lat=41.80, name="Mi sitio")).json()["name"] == "Mi sitio"

    async def test_a_blank_name_is_the_same_as_none(self, env):
        env.toponym = TOPONYM
        assert (await _save(env, name="   ")).json()["name"] == TOPONYM.name
        assert (await _save(env, lat=41.80, name="")).json()["name"] == TOPONYM.name

    async def test_without_a_name_nor_toponym_it_uses_the_coordinates(self, env):
        assert (await _save(env)).json()["name"] == "41.7745, 2.4350"

    async def test_failing_services_never_block_the_save(self, env):
        env.elevation = None
        r = await _save(env)
        assert r.status_code == 201 and r.json()["elevation_m"] is None

    async def test_coordinates_are_rounded_to_five_decimals(self, env):
        body = (await _save(env, lat=41.774512345, lon=2.435049999)).json()
        assert (body["lat"], body["lon"]) == (41.77451, 2.43505)

    @pytest.mark.parametrize(
        "bad",
        [
            {"lat": 48.85, "lon": 2.35}, {"lat": 41.7, "lon": -3.7},
            {"name": "x" * 81}, {"notes": "x" * 10001},
        ],
    )
    async def test_invalid_input_is_422(self, env, bad):
        assert (await _save(env, **bad)).status_code == 422
        assert env.points.rows == {}

    async def test_the_same_place_twice_is_409_and_the_services_are_not_asked_again(self, env):
        assert (await _save(env)).status_code == 201
        asked = len(env.calls)
        assert (await _save(env)).status_code == 409
        assert len(env.calls) == asked and len(env.points.rows) == 1
        assert (await _save(env, user_id=2)).status_code == 201  # another user's place

    async def test_a_race_on_the_unique_key_is_409(self, env):
        env.points.race_on_add = True
        assert (await _save(env)).status_code == 409


class TestLimit:
    def test_there_is_no_limit_by_default(self):
        default = Settings.model_fields["observatory_max_saved_points_per_user"].default
        assert default == 0

    async def test_over_the_limit_is_409_before_asking_any_service(self, env, monkeypatch):
        monkeypatch.setattr(sp.settings, "observatory_max_saved_points_per_user", 2)
        assert (await _save(env, lat=41.1)).status_code == 201
        assert (await _save(env, lat=41.2)).status_code == 201
        asked = len(env.calls)
        r = await _save(env, lat=41.3)
        assert r.status_code == 409 and "limit" in r.json()["detail"].lower()
        assert len(env.calls) == asked
        assert (await _save(env, user_id=2, lat=41.3)).status_code == 201  # per user

    async def test_zero_means_no_limit(self, env):
        codes = [(await _save(env, lat=41.0 + i / 10)).status_code for i in range(1, 6)]
        assert codes == [201] * 5


# ── Kind ──────────────────────────────────────────────────────────────────────

class TestKind:
    def test_the_five_kinds_and_the_default(self):
        assert KINDS == (
            "unspecified", "mushroom_site", "prospect", "parking", "point_of_interest"
        )

    async def test_a_corner_is_unspecified_unless_the_user_says_otherwise(self, env):
        assert (await _save(env)).json()["kind"] == "unspecified"

    @pytest.mark.parametrize("kind", ["unspecified", "mushroom_site", "prospect", "parking"])
    async def test_every_kind_can_be_chosen_when_saving(self, env, kind):
        assert (await _save(env, kind=kind)).json()["kind"] == kind

    @pytest.mark.parametrize("bad", ["setal", "", "PARKING", None, 3])
    async def test_an_unknown_kind_is_422(self, env, bad):
        assert (await _save(env, kind=bad)).status_code == 422
        assert env.points.rows == {}

    async def test_the_kind_is_not_computed_from_the_tagged_species(self, env):
        body = (await _save(env, species_ids=["esp-001"])).json()
        assert body["kind"] == "unspecified"  # tagging a mushroom never turns it into a setal


# ── Tagged species ────────────────────────────────────────────────────────────

class TestSpecies:
    async def test_a_corner_can_be_saved_with_species_from_the_catalogue(self, env):
        body = (await _save(env, species_ids=["esp-002", "esp-001"])).json()
        assert body["species_ids"] == ["esp-002", "esp-001"]
        assert body["all_species_ids"] == ["esp-002", "esp-001"]

    async def test_without_species_the_lists_are_empty(self, env):
        body = (await _save(env)).json()
        assert (body["species_ids"], body["all_species_ids"]) == ([], [])

    async def test_duplicates_are_dropped_and_the_order_is_kept(self, env):
        body = (await _save(env, species_ids=["esp-002", "esp-001", "esp-002"])).json()
        assert body["species_ids"] == ["esp-002", "esp-001"]

    async def test_an_unknown_species_is_422_and_nothing_is_saved(self, env):
        r = await _save(env, species_ids=["esp-001", "esp-999"])
        assert r.status_code == 422 and "esp-999" in r.json()["detail"]
        assert env.points.rows == {} and env.calls == []

    async def test_there_is_a_ceiling_on_tags_per_corner(self, env):
        env.points.catalogue = {f"s{i}" for i in range(60)}
        assert (await _save(env, species_ids=[f"s{i}" for i in range(50)])).status_code == 201
        assert (
            await _save(env, lat=41.9, species_ids=[f"s{i}" for i in range(51)])
        ).status_code == 422

    def test_the_species_of_the_photos_join_the_corners_own_without_repeats(self):
        record = SavedPointRecord(
            1, 41.0, 2.0, "x", species_ids=("esp-001", "esp-002"),
            photo_species_ids=("esp-002", "esp-003"),
        )
        assert all_species_ids(record) == ["esp-001", "esp-002", "esp-003"]

    def test_a_corner_with_only_tagged_photos_lists_those(self):
        record = SavedPointRecord(1, 41.0, 2.0, "x", photo_species_ids=("esp-003",))
        assert all_species_ids(record) == ["esp-003"]

    async def test_the_response_says_whether_a_photo_is_the_header(self, env):
        pid = (await _save(env)).json()["id"]
        _login(env)
        async with _client(env.app) as c:
            assert (await c.get(f"{BASE}/{pid}")).json()["has_header"] is False
            env.points.rows[pid] = dataclasses.replace(env.points.rows[pid], has_header=True)
            assert (await c.get(f"{BASE}/{pid}")).json()["has_header"] is True

    async def test_the_response_unites_both_lists(self, env):
        pid = (await _save(env, species_ids=["esp-001"])).json()["id"]
        env.points.rows[pid] = dataclasses.replace(
            env.points.rows[pid], photo_species_ids=("esp-001", "esp-003")
        )
        _login(env)
        async with _client(env.app) as c:
            body = (await c.get(f"{BASE}/{pid}")).json()
        assert body["species_ids"] == ["esp-001"]
        assert body["all_species_ids"] == ["esp-001", "esp-003"]


# ── Labels (T8) ───────────────────────────────────────────────────────────────

class TestLabels:
    async def _patch(self, env, pid, body, user_id=1):
        _login(env, user_id)
        async with _client(env.app) as c:
            return await c.patch(f"{BASE}/{pid}", json=body)

    async def _vocabulary(self, env, user_id=1):
        _login(env, user_id)
        async with _client(env.app) as c:
            r = await c.get(f"{BASE}/labels")
        assert r.status_code == 200
        return r.json()

    async def test_a_corner_is_saved_with_its_labels_in_the_order_given(self, env):
        body = (await _save(env, labels=["cerca de casa", "pinar"])).json()
        assert body["labels"] == ["cerca de casa", "pinar"]

    async def test_without_labels_the_list_is_empty(self, env):
        assert (await _save(env)).json()["labels"] == []

    async def test_labels_are_trimmed_and_lose_the_hash_and_blanks(self, env):
        body = (await _save(env, labels=["  #pinar ", "   ", "", "fin   de  semana"])).json()
        assert body["labels"] == ["pinar", "fin de semana"]

    async def test_case_accents_and_repeats_make_one_label_and_the_first_form_stays(self, env):
        body = (await _save(env, labels=["Pinar", "pínar", "PINAR", "Casa"])).json()
        assert body["labels"] == ["Pinar", "Casa"]

    async def test_the_case_the_user_wrote_is_kept(self, env):
        body = (await _save(env, labels=["Fageda del Montseny"])).json()
        assert body["labels"] == ["Fageda del Montseny"]

    async def test_a_label_of_thirty_characters_fits_and_one_of_thirty_one_does_not(self, env):
        assert (await _save(env, labels=["a" * 30])).status_code == 201
        r = await _save(env, lat=41.9, labels=["a" * 31])
        assert r.status_code == 422 and len(env.points.rows) == 1

    async def test_ten_labels_fit_and_eleven_do_not(self, env):
        assert (await _save(env, labels=[f"e{i}" for i in range(10)])).status_code == 201
        assert (await _save(env, lat=41.9, labels=[f"e{i}" for i in range(11)])).status_code == 422

    async def test_eleven_spellings_of_ten_labels_still_fit(self, env):
        names = [f"e{i}" for i in range(10)] + ["E0"]
        assert (await _save(env, labels=names)).status_code == 201

    async def test_a_label_the_user_has_keeps_its_first_spelling_on_another_corner(self, env):
        await _save(env, labels=["Pinar"])
        body = (await _save(env, lat=41.9, labels=["pínar", "casa"])).json()
        assert body["labels"] == ["Pinar", "casa"]

    async def test_another_users_spelling_is_not_taken(self, env):
        await _save(env, user_id=2, labels=["Pinar"])
        body = (await _save(env, user_id=1, labels=["pinar"])).json()
        assert body["labels"] == ["pinar"]

    async def test_labels_are_replaced_as_a_whole_and_an_empty_list_clears_them(self, env):
        pid = (await _save(env, labels=["a", "b"])).json()["id"]
        assert (await self._patch(env, pid, {"labels": ["c"]})).json()["labels"] == ["c"]
        assert (await self._patch(env, pid, {"labels": []})).json()["labels"] == []

    async def test_a_name_change_leaves_the_labels_alone(self, env):
        pid = (await _save(env, labels=["a"])).json()["id"]
        assert (await self._patch(env, pid, {"name": "B"})).json()["labels"] == ["a"]

    async def test_a_corner_can_change_the_spelling_of_a_label_only_it_holds(self, env):
        pid = (await _save(env, labels=["Pinar"])).json()["id"]
        assert (await self._patch(env, pid, {"labels": ["pinar"]})).json()["labels"] == ["pinar"]

    async def test_null_labels_in_a_patch_are_422(self, env):
        pid = (await _save(env)).json()["id"]
        assert (await self._patch(env, pid, {"labels": None})).status_code == 422

    async def test_a_patch_with_only_labels_is_accepted_and_bumps_updated_at(self, env):
        first = (await _save(env)).json()
        body = (await self._patch(env, first["id"], {"labels": ["a"]})).json()
        assert body["updated_at"] != first["updated_at"]

    async def test_someone_elses_corner_is_404_for_a_label_patch(self, env):
        pid = (await _save(env, user_id=2)).json()["id"]
        assert (await self._patch(env, pid, {"labels": ["a"]}, user_id=1)).status_code == 404

    async def test_the_list_and_the_single_read_carry_the_labels(self, env):
        pid = (await _save(env, labels=["a", "b"])).json()["id"]
        _login(env)
        async with _client(env.app) as c:
            assert (await c.get(f"{BASE}/{pid}")).json()["labels"] == ["a", "b"]
            assert (await c.get(BASE)).json()[0]["labels"] == ["a", "b"]

    async def test_the_vocabulary_counts_corners_most_used_first(self, env):
        await _save(env, labels=["Pinar", "casa"])
        await _save(env, lat=41.9, labels=["pinar"])
        await _save(env, lat=41.8, labels=["Pinar", "Alto"])
        assert await self._vocabulary(env) == [
            {"label": "Pinar", "count": 3},
            {"label": "Alto", "count": 1},
            {"label": "casa", "count": 1},
        ]

    async def test_the_vocabulary_is_the_users_own(self, env):
        await _save(env, user_id=2, labels=["secreto"])
        assert await self._vocabulary(env, user_id=1) == []

    async def test_a_label_nobody_holds_any_more_leaves_the_vocabulary(self, env):
        pid = (await _save(env, labels=["a"])).json()["id"]
        await self._patch(env, pid, {"labels": []})
        assert await self._vocabulary(env) == []

    async def test_the_vocabulary_has_a_ceiling(self, env, monkeypatch):
        monkeypatch.setattr(sp, "LABEL_VOCABULARY_MAX", 3)
        assert (await _save(env, labels=["a", "b", "c"])).status_code == 201
        assert (await _save(env, lat=41.9, labels=["a", "b"])).status_code == 201
        r = await _save(env, lat=41.8, labels=["d"])
        assert r.status_code == 422 and "different labels" in r.json()["detail"]


class TestLabelHelpers:
    @pytest.mark.parametrize(
        ("raw", "clean"),
        [("  pinar ", "pinar"), ("#pinar", "pinar"), ("a   b", "a b"), ("  # ", ""), ("ñu", "ñu")],
    )
    def test_clean_label(self, raw, clean):
        assert clean_label(raw) == clean

    @pytest.mark.parametrize(
        ("a", "b"),
        [("Pinar", "pínar"), ("Fageda  Montseny", "fageda montseny"), ("#Casa", "casa"),
         ("ÇAMÓ", "camo")],
    )
    def test_labels_that_differ_only_in_case_accents_or_spaces_share_a_key(self, a, b):
        assert label_key(a) == label_key(b)

    def test_different_words_do_not_share_a_key(self):
        assert label_key("pinar") != label_key("pinares")

    def test_canonical_labels_use_the_known_form_once_per_key_in_order(self):
        known = {"pinar": "Pinar"}
        assert canonical_labels(["casa", "pínar", "PINAR"], known) == ("casa", "Pinar")

    def test_canonical_labels_drop_blanks(self):
        assert canonical_labels(["", " # "], {}) == ()


# ── Service: create ───────────────────────────────────────────────────────────

class TestCreateService:
    async def test_the_service_keeps_kind_and_species_as_given(self):
        store = FakeSavedStore()

        async def context(lat, lon):
            return PointContext(None, 950.0)

        record = await create_saved_point(
            store, 1, NewPoint(41.7745, 2.435, "Fageda", None, "mushroom_site", ("esp-001",)),
            context, max_per_user=0,
        )
        assert (record.kind, record.species_ids, record.elevation_m) == (
            "mushroom_site", ("esp-001",), 950.0
        )
        assert store.rows[record.id] == record


# ── Read ──────────────────────────────────────────────────────────────────────

class TestRead:
    async def test_an_empty_list(self, env):
        _login(env)
        async with _client(env.app) as c:
            assert (await c.get(BASE)).json() == []

    async def test_the_list_is_mine_only_and_newest_first(self, env):
        a = (await _save(env, lat=41.1)).json()["id"]
        b = (await _save(env, lat=41.2)).json()["id"]
        await _save(env, user_id=2, lat=41.3)
        _login(env, 1)
        async with _client(env.app) as c:
            ids = [p["id"] for p in (await c.get(BASE)).json()]
        assert ids == [b, a]

    async def test_the_detail_is_mine_only(self, env):
        pid = (await _save(env, name="Mío", kind="parking")).json()["id"]
        _login(env, 1)
        async with _client(env.app) as c:
            mine = await c.get(f"{BASE}/{pid}")
            _login(env, 2)
            theirs = await c.get(f"{BASE}/{pid}")
            missing = await c.get(f"{BASE}/999")
            bad = await c.get(f"{BASE}/abc")
        assert mine.json()["name"] == "Mío" and mine.json()["kind"] == "parking"
        assert (theirs.status_code, missing.status_code, bad.status_code) == (404, 404, 422)


# ── Update ────────────────────────────────────────────────────────────────────

class TestUpdate:
    async def _patch(self, env, pid, body, user_id=1):
        _login(env, user_id)
        async with _client(env.app) as c:
            return await c.patch(f"{BASE}/{pid}", json=body)

    async def test_name_notes_kind_and_species_change_and_the_rest_does_not(self, env):
        first = (await _save(env, name="A", notes="n")).json()
        r = await self._patch(
            env, first["id"],
            {"name": "B", "notes": "m", "kind": "mushroom_site", "species_ids": ["esp-001"]},
        )
        body = r.json()
        assert r.status_code == 200
        assert (body["name"], body["notes"], body["kind"]) == ("B", "m", "mushroom_site")
        assert body["species_ids"] == ["esp-001"]
        assert body["created_at"] == first["created_at"]
        assert body["updated_at"] != first["updated_at"]
        assert (body["lat"], body["lon"], body["elevation_m"]) == (
            first["lat"], first["lon"], first["elevation_m"]
        )

    async def test_the_kind_changes_on_its_own(self, env):
        pid = (await _save(env, kind="prospect", species_ids=["esp-001"])).json()["id"]
        body = (await self._patch(env, pid, {"kind": "mushroom_site"})).json()
        assert body["kind"] == "mushroom_site" and body["species_ids"] == ["esp-001"]

    async def test_species_are_replaced_as_a_whole_and_an_empty_list_clears_them(self, env):
        pid = (await _save(env, species_ids=["esp-001", "esp-002"])).json()["id"]
        body = (await self._patch(env, pid, {"species_ids": ["esp-003"]})).json()
        assert body["species_ids"] == ["esp-003"]
        body = (await self._patch(env, pid, {"species_ids": []})).json()
        assert body["species_ids"] == [] and body["all_species_ids"] == []

    async def test_a_name_change_leaves_the_species_alone(self, env):
        pid = (await _save(env, species_ids=["esp-001"])).json()["id"]
        assert (await self._patch(env, pid, {"name": "B"})).json()["species_ids"] == ["esp-001"]

    async def test_a_blank_name_puts_the_toponym_back(self, env):
        env.toponym = TOPONYM
        pid = (await _save(env, name="Mi sitio")).json()["id"]
        for blank in ("", "   "):
            await self._patch(env, pid, {"name": "Otro"})
            body = (await self._patch(env, pid, {"name": blank})).json()
            assert body["name"] == TOPONYM.name

    async def test_a_blank_name_without_toponym_puts_the_coordinates_back(self, env):
        pid = (await _save(env, name="Mi sitio")).json()["id"]
        assert (await self._patch(env, pid, {"name": ""})).json()["name"] == "41.7745, 2.4350"

    async def test_null_clears_notes(self, env):
        pid = (await _save(env, notes="n")).json()["id"]
        assert (await self._patch(env, pid, {"notes": None})).json()["notes"] is None

    @pytest.mark.parametrize(
        "bad",
        [
            {}, {"lat": 41.0}, {"land_cover_code": 1}, {"name": None}, {"name": "x" * 81},
            {"kind": None}, {"kind": "setal"}, {"species_ids": None},
            {"species_ids": ["esp-999"]}, {"forest_types": ["pinar"]}, {"notes": "x" * 10001},
        ],
    )
    async def test_invalid_changes_are_422_and_nothing_changes(self, env, bad):
        pid = (await _save(env, name="A", species_ids=["esp-001"])).json()["id"]
        before = env.points.rows[pid]
        assert (await self._patch(env, pid, bad)).status_code == 422
        assert env.points.rows[pid] == before

    async def test_someone_else_s_point_is_404_and_untouched(self, env):
        pid = (await _save(env, name="A")).json()["id"]
        assert (await self._patch(env, pid, {"name": "B"}, user_id=2)).status_code == 404
        assert env.points.rows[pid].name == "A"


# ── Delete ────────────────────────────────────────────────────────────────────

class TestDelete:
    async def test_it_deletes_once(self, env):
        pid = (await _save(env)).json()["id"]
        _login(env)
        async with _client(env.app) as c:
            first = await c.delete(f"{BASE}/{pid}")
            second = await c.delete(f"{BASE}/{pid}")
        assert (first.status_code, second.status_code) == (204, 404) and env.points.rows == {}

    async def test_someone_else_s_point_is_404_and_still_there(self, env):
        pid = (await _save(env)).json()["id"]
        _login(env, 2)
        async with _client(env.app) as c:
            assert (await c.delete(f"{BASE}/{pid}")).status_code == 404
        assert pid in env.points.rows


# ── Species that fit a saved point ────────────────────────────────────────────

class TestSpeciesOfASavedPoint:
    async def _species(self, env, pid, user_id=1):
        _login(env, user_id)
        async with _client(env.app) as c:
            return await c.get(f"{BASE}/{pid}/species")

    @staticmethod
    def _ids(r):
        return sorted(i["id"] for i in r.json()["species"])

    async def test_the_land_cover_is_asked_now_and_decides(self, env):
        pid = (await _save(env)).json()["id"]
        env.cover = FOREST  # conifer: pinar
        r = await self._species(env, pid)
        assert self._ids(r) == ["any-sp", "pinar-sp"]
        assert r.json()["forest_source"] == "land_cover" and env.calls.count("cover") == 1

    async def test_a_non_forest_class_means_no_forest(self, env):
        pid = (await _save(env)).json()["id"]
        env.cover = URBAN
        body = (await self._species(env, pid)).json()
        assert body["species"] == [] and body["reason"] == "no_forest"
        assert body["land_cover"]["code"] == 31

    async def test_a_corner_s_own_species_do_not_change_what_fits_there(self, env):
        env.cover = FOREST
        pid = (await _save(env, species_ids=["hayedo-sp"])).json()["id"]
        assert self._ids(await self._species(env, pid)) == ["any-sp", "pinar-sp"]

    async def test_when_the_icgc_does_not_answer_nobody_is_excluded_by_forest(self, env):
        pid = (await _save(env)).json()["id"]
        env.cover = None
        r = await self._species(env, pid)
        assert r.json()["forest_source"] is None and len(self._ids(r)) == len(CATALOGUE)

    async def test_it_answers_for_the_saved_coordinates(self, env):
        pid = (await _save(env, lat=41.80, lon=2.40)).json()["id"]
        body = (await self._species(env, pid)).json()
        assert (body["point"]["lat"], body["point"]["lon"]) == (41.8, 2.4)

    async def test_someone_else_s_or_unknown_point_is_404(self, env):
        pid = (await _save(env)).json()["id"]
        assert (await self._species(env, pid, user_id=2)).status_code == 404
        assert (await self._species(env, 999)).status_code == 404


# ── Model and migration ───────────────────────────────────────────────────────

VERSIONS = Path(__file__).parents[2] / "migrations" / "versions"
MIGRATION = VERSIONS / "020_corners.py"
DROPPED = {
    "forest_types", "cell_id", "land_cover_layer", "land_cover_code", "land_cover_name",
    "land_cover_retrieved_at", "toponym_name", "toponym_label", "composition",
}


def _migration():
    spec = importlib.util.spec_from_file_location("m_020", MIGRATION)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class TestModel:
    def test_it_belongs_to_a_user_and_loses_the_owner_when_the_user_is_deleted(self):
        fk = next(iter(SavedPoint.__table__.c.user_id.foreign_keys))
        assert fk.column.table.name == "users" and fk.ondelete == "SET NULL"
        assert SavedPoint.__table__.c.user_id.nullable

    def test_a_row_is_private_by_default_and_remembers_the_zone_it_was_copied_from(self):
        table = SavedPoint.__table__
        assert not table.c.is_public.nullable
        assert str(table.c.is_public.server_default.arg) == "false"
        fk = next(iter(table.c.source_point_id.foreign_keys))
        assert fk.column.table.name == "saved_points" and fk.ondelete == "SET NULL"
        assert table.c.source_point_id.nullable

    def test_the_checks_tie_public_to_the_kind_and_private_to_an_owner(self):
        checks = {
            k.name: str(k.sqltext)
            for k in SavedPoint.__table__.constraints
            if k.__class__.__name__ == "CheckConstraint"
        }
        assert checks["ck_saved_points_public_kind"] == (
            "NOT is_public OR kind = 'point_of_interest'"
        )
        assert checks["ck_saved_points_owner"] == "is_public OR user_id IS NOT NULL"

    def test_a_partial_index_serves_the_query_by_area(self):
        index = next(
            i for i in SavedPoint.__table__.indexes if i.name == "ix_saved_points_public_lat_lon"
        )
        assert [c.name for c in index.columns] == ["lat", "lon"]
        assert str(index.dialect_options["postgresql"]["where"]) == "is_public"

    def test_one_point_per_user_and_place(self):
        uniques = [
            [c.name for c in k.columns]
            for k in SavedPoint.__table__.constraints
            if k.__class__.__name__ == "UniqueConstraint"
        ]
        assert ["user_id", "lat", "lon"] in uniques

    def test_only_what_the_user_writes_the_coordinates_and_the_elevation_are_stored(self):
        names = {c.name for c in SavedPoint.__table__.columns}
        assert names == {
            "id", "user_id", "lat", "lon", "name", "notes", "kind", "elevation_m", "is_public",
            "source_point_id", "created_at", "updated_at",
        }
        assert not names & DROPPED

    def test_the_kind_is_closed_to_the_five_values_and_defaults_to_unspecified(self):
        kind = SavedPoint.__table__.c.kind
        assert not kind.nullable and kind.server_default.arg == "unspecified"
        checks = [str(k.sqltext) for k in SavedPoint.__table__.constraints
                  if k.__class__.__name__ == "CheckConstraint"]
        assert any(all(f"'{v}'" in text for v in KINDS) for text in checks)

    @pytest.mark.parametrize(
        ("model", "parent", "column"),
        [
            (SavedPointSpecies, "saved_points", "saved_point_id"),
            (SavedPointSpecies, "species", "species_id"),
            (SavedPointPhoto, "saved_points", "saved_point_id"),
            (SavedPointPhotoSpecies, "saved_point_photos", "photo_id"),
            (SavedPointPhotoSpecies, "species", "species_id"),
        ],
    )
    def test_tags_and_photos_follow_the_deletion_of_what_they_hang_from(
        self, model, parent, column
    ):
        fk = next(iter(model.__table__.c[column].foreign_keys))
        assert fk.column.table.name == parent and fk.ondelete == "CASCADE"

    def test_a_species_is_tagged_once_per_corner_and_once_per_photo(self):
        assert [c.name for c in SavedPointSpecies.__table__.primary_key.columns] == [
            "saved_point_id", "species_id"
        ]
        assert [c.name for c in SavedPointPhotoSpecies.__table__.primary_key.columns] == [
            "photo_id", "species_id"
        ]

    def test_a_photo_position_is_unique_within_its_corner(self):
        uniques = [
            [c.name for c in k.columns]
            for k in SavedPointPhoto.__table__.constraints
            if k.__class__.__name__ == "UniqueConstraint"
        ]
        assert ["saved_point_id", "position"] in uniques

    def test_the_migration_follows_019_enables_rls_and_drops_the_provenance(self):
        module = _migration()
        assert (module.revision, module.down_revision) == ("020", "019")
        assert tuple(module.KINDS) == KINDS[:4]  # the fifth came with migration 030
        assert {name for name, _ in module.DROPPED} == DROPPED
        text = MIGRATION.read_text()
        assert "ENABLE ROW LEVEL SECURITY" in text
        assert (
            'for table in ("saved_point_species", "saved_point_photos", '
            '"saved_point_photo_species")'
        ) in text

    def test_a_label_is_once_per_corner_by_its_key_and_follows_its_deletion(self):
        table = SavedPointLabel.__table__
        assert [c.name for c in table.primary_key.columns] == ["saved_point_id", "label_key"]
        fk = next(iter(table.c.saved_point_id.foreign_keys))
        assert fk.column.table.name == "saved_points" and fk.ondelete == "CASCADE"
        assert table.c.label.type.length == 30 and not table.c.label.nullable

    def test_migration_028_follows_027_creates_the_table_and_enables_rls(self):
        path = VERSIONS / "028_corner_labels.py"
        spec = importlib.util.spec_from_file_location("m_028", path)
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        assert (module.revision, module.down_revision) == ("028", "027")
        text = path.read_text()
        assert '"saved_point_labels"' in text and "ENABLE ROW LEVEL SECURITY" in text
        assert len(list(VERSIONS.glob("028_*.py"))) == 1

    def test_migration_030_follows_029_adds_the_fifth_kind_and_keeps_rls(self):
        path = VERSIONS / "030_zones_of_interest.py"
        spec = importlib.util.spec_from_file_location("m_030", path)
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        assert (module.revision, module.down_revision) == ("030", "029")
        assert tuple(module.KINDS_AFTER) == KINDS and tuple(module.KINDS_BEFORE) == KINDS[:4]
        assert "ENABLE ROW LEVEL SECURITY" in path.read_text()
        assert len(list(VERSIONS.glob("030_*.py"))) == 1

    def test_the_migration_is_the_next_after_019_and_nothing_else_claims_020(self):
        revisions = {p.name[:3] for p in VERSIONS.glob("0*.py")}
        assert "019" in revisions and "020" in revisions
        assert len([p for p in VERSIONS.glob("020_*.py")]) == 1


# ── A saved point's species up to a week ahead (T1 of the zone's date) ────────

class TestSpeciesOfASavedPointUpToAWeekAhead:
    @pytest.mark.parametrize(
        ("ahead", "answered", "basis", "clamped"),
        [(-5, -5, "real", False), (3, 3, "forecast", False), (12, 7, "forecast", True)],
    )
    async def test_1_8_it_takes_a_date_with_the_same_fields_and_rules(
        self, env, ahead, answered, basis, clamped
    ):
        env.cover = FOREST
        pid = (await _save(env)).json()["id"]

        def iso(n):
            return (TODAY + timedelta(days=n)).isoformat()

        async with _client(env.app) as c:
            r = await c.get(f"{BASE}/{pid}/species", params={"date": iso(ahead)})
        body = r.json()
        assert r.status_code == 200 and r.headers["Cache-Control"] == "private, no-store"
        assert {k: body[k] for k in (
            "date", "last_data_date", "max_date", "forecast_from", "basis", "clamped")
        } == {
            "date": iso(answered), "last_data_date": iso(-1), "max_date": iso(7),
            "forecast_from": iso(0), "basis": basis, "clamped": clamped,
        }


# ── Zones of interest: who may write them, who may see them (T2) ───────────────

ADMIN, OTHER_ADMIN, ANA, BEN = 1, 2, 3, 4  # two administrators and two normal users
POI = "point_of_interest"
ELSEWHERE = {"lat": 41.8, "lon": 2.4}


def _as(env, user_id):
    role = "admin" if user_id in (ADMIN, OTHER_ADMIN) else "user"
    env.app.dependency_overrides[get_current_user] = lambda: SimpleNamespace(
        id=user_id, role=role
    )


async def _call(env, user_id, method, path="", **kwargs):
    _as(env, user_id)
    async with _client(env.app) as c:
        return await c.request(method, f"{BASE}{path}", **kwargs)


async def _zone(env, user_id=ADMIN, **body):
    """A public zone written by an administrator."""
    r = await _call(
        env, user_id, "POST", json={**SANTA_FE, "kind": POI, "is_public": True, **body}
    )
    assert r.status_code == 201, r.text
    return r.json()


class TestZonesWrite:
    async def test_a_normal_user_cannot_create_a_point_of_interest(self, env):
        r = await _call(env, ANA, "POST", json={**SANTA_FE, "kind": POI})
        assert r.status_code == 403 and env.points.rows == {}

    async def test_a_normal_user_cannot_publish(self, env):
        r = await _call(env, ANA, "POST", json={**SANTA_FE, "kind": POI, "is_public": True})
        assert r.status_code == 403 and env.points.rows == {}

    async def test_a_normal_user_cannot_turn_a_corner_into_one(self, env):
        pid = (await _call(env, ANA, "POST", json=SANTA_FE)).json()["id"]
        for body in ({"kind": POI}, {"is_public": True}, {"kind": POI, "is_public": True}):
            r = await _call(env, ANA, "PATCH", f"/{pid}", json=body)
            assert r.status_code == 403, body
        assert env.points.rows[pid].kind == "unspecified" and not env.points.rows[pid].is_public

    async def test_an_administrator_creates_a_public_zone(self, env):
        body = await _zone(env, name="Artiga de Lin")
        assert (body["is_public"], body["kind"], body["source_point_id"]) == (True, POI, None)
        assert env.points.rows[body["id"]].user_id == ADMIN

    async def test_an_administrator_can_keep_a_point_of_interest_private(self, env):
        r = await _call(env, ADMIN, "POST", json={**SANTA_FE, "kind": POI})
        assert r.status_code == 201 and r.json()["is_public"] is False

    async def test_only_that_kind_can_be_public(self, env):
        r = await _call(
            env, ADMIN, "POST", json={**SANTA_FE, "kind": "prospect", "is_public": True}
        )
        assert r.status_code == 422 and env.points.rows == {}

    async def test_two_zones_cannot_share_a_place_even_from_two_administrators(self, env):
        await _zone(env, ADMIN)
        r = await _call(
            env, OTHER_ADMIN, "POST", json={**SANTA_FE, "kind": POI, "is_public": True}
        )
        assert r.status_code == 409 and len(env.points.rows) == 1

    async def test_a_zone_does_not_stop_someone_saving_a_corner_at_the_same_place(self, env):
        await _zone(env)
        r = await _call(env, ANA, "POST", json=SANTA_FE)
        assert r.status_code == 201

    async def test_a_public_zone_counts_in_no_limit(self, env, monkeypatch):
        monkeypatch.setattr(sp.settings, "observatory_max_saved_points_per_user", 1)
        monkeypatch.setattr(sp.settings, "observatory_max_new_corners_per_user_per_day", 1)
        await _zone(env)
        await _zone(env, **ELSEWHERE)
        assert (await _call(env, ADMIN, "POST", json={**SANTA_FE, "lat": 42.0})).status_code == 201
        assert (await _call(env, ADMIN, "POST", json={**SANTA_FE, "lat": 42.1})).status_code == 409


class TestZonesPrivacy:
    async def test_a_zone_is_in_nobodys_list_not_even_its_authors(self, env):
        await _zone(env)
        mine = await _call(env, ADMIN, "POST", json={**SANTA_FE, **ELSEWHERE})
        for user in (ADMIN, OTHER_ADMIN, ANA):
            listed = (await _call(env, user, "GET")).json()
            assert [p["is_public"] for p in listed] == ([False] if user == ADMIN else [])
        assert [p["id"] for p in (await _call(env, ADMIN, "GET")).json()] == [mine.json()["id"]]

    async def test_a_normal_user_gets_404_for_a_zone_by_id(self, env):
        pid = (await _zone(env))["id"]
        for method, kwargs in (
            ("GET", {}), ("PATCH", {"json": {"name": "mine"}}), ("DELETE", {}),
            ("GET", {"path": "/species"}),
        ):
            path = f"/{pid}" + kwargs.pop("path", "")
            r = await _call(env, ANA, method, path, **kwargs)
            assert r.status_code == 404, (method, path)
        assert pid in env.points.rows and env.points.rows[pid].name != "mine"

    async def test_a_private_point_of_interest_is_only_its_authors(self, env):
        pid = (await _call(env, ADMIN, "POST", json={**SANTA_FE, "kind": POI})).json()["id"]
        assert (await _call(env, ADMIN, "GET", f"/{pid}")).status_code == 200
        for user in (OTHER_ADMIN, ANA):
            assert (await _call(env, user, "GET", f"/{pid}")).status_code == 404
            assert (await _call(env, user, "GET")).json() == []

    async def test_a_zone_leaves_the_vocabulary_and_the_count_of_its_author(self, env):
        await _zone(env, labels=["Hayedo"])
        assert (await _call(env, ADMIN, "GET", "/labels")).json() == []
        assert await env.points.count_for_user(ADMIN) == 0

    async def test_a_corner_keeps_its_own_coordinates_apart_from_a_zone_there(self, env):
        zone = await _zone(env)
        mine = (await _call(env, ANA, "POST", json=SANTA_FE)).json()
        assert mine["id"] != zone["id"] and mine["is_public"] is False


class TestZonesAdministration:
    async def test_any_administrator_edits_and_deletes_a_zone_of_anyone(self, env):
        pid = (await _zone(env, ADMIN))["id"]
        r = await _call(env, OTHER_ADMIN, "PATCH", f"/{pid}", json={"notes": "lovely"})
        assert r.status_code == 200 and r.json()["notes"] == "lovely" and r.json()["is_public"]
        assert (await _call(env, OTHER_ADMIN, "GET", f"/{pid}")).status_code == 200
        assert (await _call(env, OTHER_ADMIN, "DELETE", f"/{pid}")).status_code == 204
        assert pid not in env.points.rows

    async def test_publishing_a_draft_and_unpublishing_it(self, env):
        pid = (await _call(env, ADMIN, "POST", json={**SANTA_FE, "kind": POI})).json()["id"]
        r = await _call(env, ADMIN, "PATCH", f"/{pid}", json={"is_public": True})
        assert r.status_code == 200 and r.json()["is_public"] is True
        assert (await _call(env, ANA, "GET", f"/{pid}")).status_code == 404
        r = await _call(env, ADMIN, "PATCH", f"/{pid}", json={"is_public": False})
        assert r.json()["is_public"] is False and r.json()["kind"] == POI

    async def test_leaving_the_kind_makes_it_private(self, env):
        pid = (await _zone(env))["id"]
        r = await _call(env, ADMIN, "PATCH", f"/{pid}", json={"kind": "mushroom_site"})
        body = r.json()
        assert r.status_code == 200
        assert (body["kind"], body["is_public"]) == ("mushroom_site", False)
        assert (await _call(env, ADMIN, "GET")).json()[0]["id"] == pid  # now in their list

    async def test_asking_for_public_with_another_kind_is_a_422(self, env):
        pid = (await _call(env, ADMIN, "POST", json=SANTA_FE)).json()["id"]
        r = await _call(env, ADMIN, "PATCH", f"/{pid}", json={"is_public": True})
        assert r.status_code == 422 and not env.points.rows[pid].is_public

    async def test_publishing_over_another_zone_is_a_409(self, env):
        await _zone(env, OTHER_ADMIN)
        pid = (await _call(env, ADMIN, "POST", json={**SANTA_FE, "kind": POI})).json()["id"]
        r = await _call(env, ADMIN, "PATCH", f"/{pid}", json={"is_public": True})
        assert r.status_code == 409 and not env.points.rows[pid].is_public

    async def test_editing_a_zone_does_not_trip_over_itself(self, env):
        pid = (await _zone(env))["id"]
        r = await _call(env, ADMIN, "PATCH", f"/{pid}", json={"is_public": True, "notes": "x"})
        assert r.status_code == 200

    async def test_a_normal_user_can_still_unpublish_nothing_by_sending_false(self, env):
        pid = (await _call(env, ANA, "POST", json=SANTA_FE)).json()["id"]
        r = await _call(env, ANA, "PATCH", f"/{pid}", json={"is_public": False})
        assert r.status_code == 200 and r.json()["is_public"] is False


# ── Zones of interest: the area endpoint (T3) ──────────────────────────────────

AROUND = {"bbox": "2.0,41.5,2.8,42.0"}  # west, south, east, north (around SANTA_FE's lon)


class TestZonesInArea:
    async def test_without_a_token_it_answers_401(self, env):
        async with _client(env.app) as c:
            r = await c.get(f"{BASE}/interest", params=AROUND)
        assert r.status_code == 401

    async def test_any_signed_in_user_gets_the_public_zones_inside_the_box(self, env):
        inside = await _zone(env, name="In", lat=41.7, lon=2.4)
        await _zone(env, name="Out", lat=42.5, lon=1.0)
        for user in (ANA, BEN, ADMIN):
            r = await _call(env, user, "GET", "/interest", params=AROUND)
            assert r.status_code == 200, r.text
            assert [z["id"] for z in r.json()] == [inside["id"]]
        assert r.headers["Cache-Control"] == "private, no-store"

    async def test_what_it_answers_is_what_the_card_needs_and_no_owner(self, env):
        env.points.catalogue.add("esp-001")
        await _zone(env, name="Artiga", lat=41.7, lon=2.4, notes="n", species_ids=["esp-001"],
                    labels=["Hayedo"])
        zone = (await _call(env, ANA, "GET", "/interest", params=AROUND)).json()[0]
        assert zone["name"] == "Artiga" and zone["notes"] == "n" and zone["kind"] == POI
        assert zone["species_ids"] == ["esp-001"] and zone["labels"] == ["Hayedo"]
        assert (zone["lat"], zone["lon"], zone["has_header"]) == (41.7, 2.4, False)
        assert "user_id" not in zone

    async def test_private_rows_never_come_out_whoever_asks(self, env):
        await _call(env, ADMIN, "POST", json={"lat": 41.7, "lon": 2.4, "kind": POI})
        await _call(env, ANA, "POST", json={"lat": 41.71, "lon": 2.41})
        for user in (ADMIN, ANA, BEN):
            r = await _call(env, user, "GET", "/interest", params=AROUND)
            assert r.json() == []

    async def test_the_edges_of_the_box_are_inside(self, env):
        await _zone(env, lat=41.5, lon=2.0)
        r = await _call(env, ANA, "GET", "/interest", params=AROUND)
        assert len(r.json()) == 1

    async def test_it_is_not_a_corner_id(self, env):
        r = await _call(env, ANA, "GET", "/interest")  # no bbox: its own 422, not a 404/422 by id
        assert r.status_code == 422 and "bbox" in r.text

    @pytest.mark.parametrize(
        "bbox", ["", "1,2,3", "a,b,c,d", "3,1,2,2", "1,3,2,2", "nan,1,2,2", "1,1,inf,2"]
    )
    async def test_a_bad_box_is_a_422(self, env, bbox):
        r = await _call(env, ANA, "GET", "/interest", params={"bbox": bbox})
        assert r.status_code == 422, bbox


# ── Zones of interest: copying one as your own corner (T5) ─────────────────────

class TestCopyOfAZone:
    async def test_a_normal_user_copies_a_zone_and_the_copy_remembers_it(self, env):
        zone = await _zone(env, name="Artiga")
        r = await _call(
            env, ANA, "POST", json={**SANTA_FE, "name": "Artiga", "source_point_id": zone["id"]}
        )
        body = r.json()
        assert r.status_code == 201, r.text
        assert (body["source_point_id"], body["is_public"], body["kind"]) == (
            zone["id"], False, "unspecified"
        )
        assert [p["id"] for p in (await _call(env, ANA, "GET")).json()] == [body["id"]]

    async def test_it_must_point_at_a_public_zone(self, env):
        draft = (await _call(env, ADMIN, "POST", json={**ELSEWHERE, "kind": POI})).json()
        mine = (await _call(env, ANA, "POST", json={**SANTA_FE, "lat": 41.9})).json()
        for source in (draft["id"], mine["id"], 9999):
            r = await _call(
                env, BEN, "POST", json={**SANTA_FE, "lat": 41.95, "source_point_id": source}
            )
            assert r.status_code == 422, source

    async def test_a_zone_cannot_be_a_copy(self, env):
        zone = await _zone(env)
        r = await _call(
            env, ADMIN, "POST",
            json={**ELSEWHERE, "kind": POI, "is_public": True, "source_point_id": zone["id"]},
        )
        assert r.status_code == 422

    async def test_the_copy_counts_as_a_corner_in_the_limits(self, env, monkeypatch):
        monkeypatch.setattr(sp.settings, "observatory_max_saved_points_per_user", 1)
        zone = await _zone(env)
        ok = await _call(env, ANA, "POST", json={**SANTA_FE, "source_point_id": zone["id"]})
        again = await _call(env, ANA, "POST", json={**ELSEWHERE, "source_point_id": zone["id"]})
        assert (ok.status_code, again.status_code) == (201, 409)

