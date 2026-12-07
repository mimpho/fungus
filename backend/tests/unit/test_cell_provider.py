"""Per-cell provider: resolution, on-demand loading, cache, budget. No DB, no network.

Scenarios follow memory/observatory-plan.md, «Update 2026-10-14».
"""
import asyncio
from datetime import UTC, date, datetime, timedelta

import httpx
import pytest

from app.connectors.base import DailyWeatherData, ProviderUnavailable
from app.connectors.open_meteo import ARCHIVE_CUTOFF_DAYS, OpenMeteoConnector
from app.models.climate_cell import cell_id as make_cell_id
from app.models.climate_cell import lookup_key
from app.services.cell_provider import (
    FORECAST_DAYS,
    HISTORY_DAYS,
    MAX_HEAL_DAYS,
    REFRESH_WINDOW_DAYS,
    CellBudgetExceeded,
    CellInfo,
    CellProvider,
    UserCellLimitExceeded,
    build_rows,
    should_overwrite,
)

TODAY = date(2026, 10, 14)
NOW = datetime(2026, 10, 14, 18, 0, tzinfo=UTC)

# Santa Fe del Montseny and a point ~15 km away in a different cell.
SANTA_FE = (41.7745, 2.4350)
SANTA_FE_NEAR = (41.7800, 2.4400)  # a different 500 m bucket, same cell
FAR = (42.2000, 1.8000)
THIRD = (41.0000, 1.0000)  # a third cell, far from both


def _day(d: date, tag: str = "x") -> DailyWeatherData:
    return DailyWeatherData(
        zone_id=tag, date=d, temp_max_c=20.0, temp_min_c=10.0, temp_avg_c=15.0,
        soil_temp_c=14.0, precipitation_mm=1.0, humidity_pct=80, wind_kmh=10,
        source="open-meteo",
    )


class FakeConnector:
    """Stands in for OpenMeteoConnector; counts calls shared through `log`."""

    def __init__(self, log, cell_id, lat, lon, elevation, fail=False):
        self.log, self.cell_id, self.fail = log, cell_id, fail
        self.lat, self.lon, self.elevation = lat, lon, elevation

    async def resolve_grid(self):
        self.log["resolve"].append((self.lat, self.lon))
        await asyncio.sleep(0)
        # Everything within 0.2 degrees snaps to the same grid cell.
        return (round(self.lat * 5) / 5, round(self.lon * 5) / 5, 667.0)

    async def fetch_range_and_forecast(self, start, end, forecast_days=0):
        self.log["fetch"].append((self.cell_id, self.lat, self.lon, self.elevation, start, end))
        await asyncio.sleep(0)
        if self.fail:
            raise ProviderUnavailable("down")
        days = (end - start).days + 1
        history = [_day(start + timedelta(days=i)) for i in range(days)]
        forecast = [_day(TODAY + timedelta(days=i)) for i in range(forecast_days)]
        return history, forecast


class FakeStore:
    def __init__(self):
        self.lookups, self.cells, self.rows = {}, {}, {}
        self.created_at: dict[str, datetime] = {}

    async def get_lookup(self, key):
        return self.lookups.get(key)

    async def save_lookup(self, key, cell_id):
        self.lookups[key] = cell_id

    async def get_cell(self, cell_id):
        return self.cells.get(cell_id)

    async def list_cells(self):
        return sorted(self.cells.values(), key=lambda c: c.id)

    async def create_cell(self, cell):
        self.cells[cell.id] = cell
        self.created_at[cell.id] = NOW

    async def count_cells_created_since(self, since):
        return sum(1 for t in self.created_at.values() if t >= since)

    async def count_cells_created_by_since(self, user_id, since):
        return sum(
            1 for cid, t in self.created_at.items()
            if t >= since and self.cells[cid].created_by == user_id
        )

    async def upsert_rows(self, rows):
        for r in rows:
            key = (r["cell_id"], r["date"])
            old = self.rows.get(key)
            if should_overwrite(old["source"] if old else None, r["source"]):
                self.rows[key] = r

    async def oldest_forecast_date(self, cell_id, before):
        days = [d for (cid, d), r in self.rows.items()
                if cid == cell_id and r["source"] == "forecast" and d < before]
        return min(days) if days else None

    async def mark_loaded(self, cell_id, loaded_from, loaded_to, at):
        c = self.cells[cell_id]
        c.loaded_from, c.loaded_to = loaded_from, loaded_to
        c.refreshed_at = at


def _provider(log=None, fail=False, max_new=60, max_per_user=10):
    log = log if log is not None else {"resolve": [], "fetch": []}
    provider = CellProvider(
        connector_factory=lambda cid, lat, lon, elev: FakeConnector(log, cid, lat, lon, elev, fail),
        max_new_cells_per_day=max_new,
        max_new_cells_per_user_per_day=max_per_user,
        today=lambda: TODAY,
        now=lambda: NOW,
    )
    return provider, log


# ── Pure helpers ──────────────────────────────────────────────────────────────

def test_the_archive_is_never_replaced_by_the_forecast():
    assert should_overwrite("archive", "forecast") is False
    assert should_overwrite("forecast", "archive") is True
    assert should_overwrite("forecast", "forecast") is True
    assert should_overwrite(None, "forecast") is True


def test_rows_are_final_only_up_to_the_archive_cutoff():
    cutoff = TODAY - timedelta(days=ARCHIVE_CUTOFF_DAYS)
    history = [_day(cutoff - timedelta(days=1)), _day(cutoff), _day(cutoff + timedelta(days=1)),
               _day(TODAY - timedelta(days=1))]
    forecast = [_day(TODAY), _day(TODAY + timedelta(days=1))]
    rows = {r["date"]: r["source"] for r in build_rows("c", history, forecast, TODAY)}
    assert rows[cutoff - timedelta(days=1)] == "archive"
    assert rows[cutoff] == "archive"
    assert rows[cutoff + timedelta(days=1)] == "forecast"
    assert rows[TODAY - timedelta(days=1)] == "forecast"
    assert rows[TODAY] == rows[TODAY + timedelta(days=1)] == "forecast"


def test_nearby_clicks_share_a_bucket_and_far_ones_do_not():
    assert lookup_key(41.7741, 2.4349) == lookup_key(41.7744, 2.4352)
    assert lookup_key(*SANTA_FE) != lookup_key(*SANTA_FE_NEAR)
    assert lookup_key(*SANTA_FE) != lookup_key(*FAR)


# ── Scenarios ─────────────────────────────────────────────────────────────────

class TestFirstRequestLoadsTheCell:
    async def test_it_fetches_the_cell_with_its_own_coordinates_and_mean_elevation(self):
        provider, log = _provider()
        store = FakeStore()
        result = await provider.get(store, *SANTA_FE)
        assert result.source == "live"
        (cid, lat, lon, elev, start, end), = log["fetch"]
        cell = store.cells[cid]
        assert (lat, lon, elev) == (cell.lat, cell.lon, 667.0)  # the cell, not the click
        assert (start, end) == (TODAY - timedelta(days=HISTORY_DAYS), TODAY - timedelta(days=1))

    async def test_rows_are_stored_with_archive_or_forecast_and_the_cell_is_marked_loaded(self):
        provider, _ = _provider()
        store = FakeStore()
        await provider.get(store, *SANTA_FE)
        sources = {r["source"] for r in store.rows.values()}
        assert sources == {"archive", "forecast"}
        assert max(d for _, d in store.rows) == TODAY + timedelta(days=FORECAST_DAYS - 1)
        cell = next(iter(store.cells.values()))
        assert cell.loaded_to == TODAY - timedelta(days=1)

    async def test_a_failure_leaves_the_cell_unloaded_so_the_next_click_retries(self):
        provider, _ = _provider(fail=True)
        store = FakeStore()
        with pytest.raises(ProviderUnavailable):
            await provider.get(store, *SANTA_FE)
        assert next(iter(store.cells.values())).loaded_to is None
        assert store.rows == {}
        provider2, log2 = _provider()
        again = await provider2.get(store, *SANTA_FE)
        assert again.source == "live" and len(log2["fetch"]) == 1


class TestTheCacheMakesLaterRequestsFree:
    async def test_the_second_request_makes_no_http_call(self):
        provider, log = _provider()
        store = FakeStore()
        await provider.get(store, *SANTA_FE)
        calls = (len(log["resolve"]), len(log["fetch"]))
        again = await provider.get(store, *SANTA_FE)
        assert again.source == "stored"
        assert (len(log["resolve"]), len(log["fetch"])) == calls

    async def test_a_new_process_resolves_from_the_lookup_table_with_no_http_call(self):
        store = FakeStore()
        first, _ = _provider()
        await first.get(store, *SANTA_FE)
        restarted, log = _provider()  # empty memory cache
        result = await restarted.get(store, *SANTA_FE)
        assert result.source == "stored"
        assert log == {"resolve": [], "fetch": []}

    async def test_another_bucket_in_a_known_cell_resolves_once_and_does_not_reload(self):
        provider, log = _provider()
        store = FakeStore()
        await provider.get(store, *SANTA_FE)
        result = await provider.get(store, *SANTA_FE_NEAR)
        assert result.source == "stored"
        assert len(log["resolve"]) == 2 and len(log["fetch"]) == 1
        assert len(store.cells) == 1 and len(store.lookups) == 2


class TestSimultaneousRequests:
    async def test_two_first_requests_for_the_same_point_call_open_meteo_once(self):
        provider, log = _provider()
        store = FakeStore()
        a, b = await asyncio.gather(
            provider.get(store, *SANTA_FE), provider.get(store, *SANTA_FE)
        )
        assert len(log["resolve"]) == 1 and len(log["fetch"]) == 1
        assert a.cell.id == b.cell.id

    async def test_two_different_buckets_of_one_new_cell_load_it_once(self):
        provider, log = _provider()
        store = FakeStore()
        await asyncio.gather(provider.get(store, *SANTA_FE), provider.get(store, *SANTA_FE_NEAR))
        assert len(log["fetch"]) == 1 and len(store.cells) == 1


class TestDailyBudget:
    async def test_a_new_cell_over_the_budget_is_refused_with_a_retry_time(self):
        provider, _ = _provider(max_new=1)
        store = FakeStore()
        await provider.get(store, *SANTA_FE)
        with pytest.raises(CellBudgetExceeded) as exc:
            await provider.get(store, *FAR)
        assert exc.value.retry_after == 6 * 3600  # 18:00 UTC -> next midnight

    async def test_cached_cells_keep_working_when_the_budget_is_spent(self):
        provider, _ = _provider(max_new=1)
        store = FakeStore()
        await provider.get(store, *SANTA_FE)
        with pytest.raises(CellBudgetExceeded):
            await provider.get(store, *FAR)
        assert (await provider.get(store, *SANTA_FE)).source == "stored"
        assert (await provider.get(store, *SANTA_FE_NEAR)).source == "stored"


class TestPerUserLimit:
    async def test_a_new_cell_over_the_users_limit_is_refused_with_a_retry_time(self):
        provider, log = _provider(max_per_user=1)
        store = FakeStore()
        await provider.get(store, *SANTA_FE, user_id=1)
        with pytest.raises(UserCellLimitExceeded) as exc:
            await provider.get(store, *FAR, user_id=1)
        assert exc.value.retry_after == 6 * 3600  # 18:00 UTC -> next midnight
        assert exc.value.limit == 1
        assert len(store.cells) == 1 and len(log["fetch"]) == 1  # the refused cell was not created

    async def test_the_cell_remembers_who_created_it(self):
        provider, _ = _provider()
        store = FakeStore()
        await provider.get(store, *SANTA_FE, user_id=7)
        assert next(iter(store.cells.values())).created_by == 7

    async def test_stored_cells_keep_working_for_a_user_over_the_limit(self):
        provider, _ = _provider(max_per_user=1)
        store = FakeStore()
        await provider.get(store, *SANTA_FE, user_id=1)
        with pytest.raises(UserCellLimitExceeded):
            await provider.get(store, *FAR, user_id=1)
        assert (await provider.get(store, *SANTA_FE, user_id=1)).source == "stored"
        assert (await provider.get(store, *SANTA_FE_NEAR, user_id=1)).source == "stored"

    async def test_a_cell_created_by_someone_else_is_free_for_everybody(self):
        provider, log = _provider(max_per_user=1)
        store = FakeStore()
        await provider.get(store, *SANTA_FE, user_id=1)
        result = await provider.get(store, *SANTA_FE, user_id=2)
        assert result.source == "stored" and len(log["fetch"]) == 1

    async def test_the_limit_is_per_user(self):
        provider, _ = _provider(max_per_user=1)
        store = FakeStore()
        await provider.get(store, *SANTA_FE, user_id=1)
        assert (await provider.get(store, *FAR, user_id=2)).source == "live"

    async def test_zero_disables_the_limit(self):
        provider, _ = _provider(max_per_user=0)
        store = FakeStore()
        for point in (SANTA_FE, FAR, THIRD):
            assert (await provider.get(store, *point, user_id=1)).source == "live"
        assert len(store.cells) == 3

    async def test_a_call_without_a_user_is_never_limited(self):
        provider, _ = _provider(max_per_user=1)
        store = FakeStore()
        for point in (SANTA_FE, FAR, THIRD):
            await provider.get(store, *point)
        assert len(store.cells) == 3

    async def test_cells_created_before_midnight_utc_do_not_count(self):
        provider, _ = _provider(max_per_user=1)
        store = FakeStore()
        await provider.get(store, *SANTA_FE, user_id=1)
        store.created_at[next(iter(store.cells))] = NOW - timedelta(days=1)  # yesterday
        assert (await provider.get(store, *FAR, user_id=1)).source == "live"

    async def test_the_user_limit_is_checked_before_the_global_budget(self):
        provider, _ = _provider(max_new=1, max_per_user=1)
        store = FakeStore()
        await provider.get(store, *SANTA_FE, user_id=1)
        with pytest.raises(UserCellLimitExceeded):
            await provider.get(store, *FAR, user_id=1)  # both limits are spent

    async def test_the_global_budget_still_applies_to_users_under_their_limit(self):
        provider, _ = _provider(max_new=1, max_per_user=5)
        store = FakeStore()
        await provider.get(store, *SANTA_FE, user_id=1)
        with pytest.raises(CellBudgetExceeded):
            await provider.get(store, *FAR, user_id=2)

    async def test_a_retry_after_an_outage_is_not_a_second_new_cell(self):
        down, _ = _provider(fail=True, max_per_user=1)
        store = FakeStore()
        with pytest.raises(ProviderUnavailable):
            await down.get(store, *SANTA_FE, user_id=1)  # the cell exists, unloaded
        up, _ = _provider(max_per_user=1)
        assert (await up.get(store, *SANTA_FE, user_id=1)).source == "live"
        assert len(store.cells) == 1

    async def test_two_simultaneous_new_cells_of_one_user_respect_the_limit(self):
        provider, _ = _provider(max_per_user=1)
        store = FakeStore()
        results = await asyncio.gather(
            provider.get(store, *SANTA_FE, user_id=1),
            provider.get(store, *FAR, user_id=1),
            return_exceptions=True,
        )
        assert sum(isinstance(r, UserCellLimitExceeded) for r in results) == 1
        assert len(store.cells) == 1

    async def test_a_refused_user_does_not_refuse_another_asking_for_the_same_new_point(self):
        provider, _ = _provider(max_per_user=1)
        store = FakeStore()
        await provider.get(store, *SANTA_FE, user_id=1)  # user 1 is at the limit
        mine, theirs = await asyncio.gather(
            provider.get(store, *FAR, user_id=1),
            provider.get(store, *FAR, user_id=2),
            return_exceptions=True,
        )
        assert isinstance(mine, UserCellLimitExceeded)
        assert theirs.source == "live" and next(
            c for c in store.cells.values() if c.created_by == 2
        )


class TestDailyRefresh:
    async def test_archive_days_replace_provisional_ones(self):
        provider, _ = _provider()
        store = FakeStore()
        await provider.get(store, *SANTA_FE)
        cid = next(iter(store.cells))
        # The days that were provisional are now final in Open-Meteo's archive.
        recent = [(cid, TODAY - timedelta(days=i)) for i in range(1, 4)]
        assert all(store.rows[k]["source"] == "forecast" for k in recent)
        await store.upsert_rows([{**store.rows[k], "source": "archive"} for k in recent])
        assert all(store.rows[k]["source"] == "archive" for k in recent)

    async def test_the_refresh_never_downgrades_final_days_and_extends_the_window(self):
        provider, _ = _provider()
        store = FakeStore()
        await provider.get(store, *SANTA_FE)
        cid = next(iter(store.cells))
        final = (cid, TODAY - timedelta(days=100))
        assert store.rows[final]["source"] == "archive"
        store.rows[final] = {**store.rows[final], "precipitation_mm": 99.0}
        await provider.refresh_recent(store, cid)
        assert store.rows[final]["precipitation_mm"] == 99.0  # outside the refresh window
        assert store.cells[cid].loaded_to == TODAY - timedelta(days=1)


class TestStaleForecastRows:
    """A day downloaded while still provisional stays `forecast` when the cell is not refreshed
    in the days after it (found 2026-12-07: 86 rows from 29 Oct, 2 Nov and 7 Nov). The refresh
    goes back to the oldest one, so every date after it can be final again."""

    async def _loaded(self):
        provider, log = _provider()
        store = FakeStore()
        await provider.get(store, *SANTA_FE)
        cid = next(iter(store.cells))
        return provider, log, store, cid

    async def test_the_refresh_goes_back_to_the_oldest_forecast_row_outside_its_window(self):
        provider, log, store, cid = await self._loaded()
        stale = TODAY - timedelta(days=39)
        store.rows[(cid, stale)] = {**store.rows[(cid, stale)], "source": "forecast"}
        log["fetch"].clear()
        await provider.refresh_recent(store, cid)
        assert log["fetch"][-1][4] == stale  # the start of the archive request
        assert store.rows[(cid, stale)]["source"] == "archive"

    async def test_without_stale_rows_the_window_is_the_usual_one(self):
        provider, log, store, cid = await self._loaded()
        log["fetch"].clear()
        await provider.refresh_recent(store, cid)
        assert log["fetch"][-1][4] == TODAY - timedelta(days=REFRESH_WINDOW_DAYS)

    async def test_recent_provisional_rows_do_not_widen_the_window(self):
        # the last days are forecast on purpose: they are inside the usual window already
        provider, log, store, cid = await self._loaded()
        assert store.rows[(cid, TODAY - timedelta(days=3))]["source"] == "forecast"
        log["fetch"].clear()
        await provider.refresh_recent(store, cid)
        assert log["fetch"][-1][4] == TODAY - timedelta(days=REFRESH_WINDOW_DAYS)

    async def test_it_never_goes_back_further_than_the_limit(self):
        provider, log, store, cid = await self._loaded()
        stale = TODAY - timedelta(days=200)
        store.rows[(cid, stale)] = {**store.rows[(cid, stale)], "source": "forecast"}
        log["fetch"].clear()
        await provider.refresh_recent(store, cid)
        assert log["fetch"][-1][4] == TODAY - timedelta(days=MAX_HEAL_DAYS)


# ── Connector: elevation parameter and grid resolution ────────────────────────

class TestConnector:
    async def test_elevation_is_sent_only_when_set(self, monkeypatch):
        seen = []

        def _Resp():
            return httpx.Response(200, json={"daily": {"time": []}, "hourly": {}})

        class _Client:
            def __init__(self, *a, **k): ...
            async def __aenter__(self): return self
            async def __aexit__(self, *a): ...
            async def get(self, url, params):
                seen.append(params)
                return _Resp()

        monkeypatch.setattr("app.connectors.open_meteo.httpx.AsyncClient", _Client)
        await OpenMeteoConnector("z", 42.0, 2.0)._request(TODAY, TODAY)
        await OpenMeteoConnector("c", 42.0, 2.0, elevation=667.0)._request(TODAY, TODAY)
        assert "elevation" not in seen[0]
        assert seen[1]["elevation"] == 667.0

    async def test_resolve_grid_returns_the_cell_and_restores_the_elevation(self, monkeypatch):
        seen = []

        async def fake_request(self, s, e, archive=False):
            seen.append((self.elevation, archive, s, e))
            return {"latitude": 41.78, "longitude": 2.44, "elevation": 667.0}

        monkeypatch.setattr(OpenMeteoConnector, "_request", fake_request)
        conn = OpenMeteoConnector("r", 41.7745, 2.435, elevation=500.0)
        assert await conn.resolve_grid() == (41.78, 2.44, 667.0)
        assert seen == [("nan", True, seen[0][2], seen[0][2])]  # one archive day, elevation=nan
        assert conn.elevation == 500.0
        assert make_cell_id(41.78, 2.44) == "41.7800_2.4400"

    async def test_resolve_grid_fails_cleanly_when_the_response_has_no_cell(self, monkeypatch):
        async def fake_request(self, s, e, archive=False):
            return {"daily": {}}

        monkeypatch.setattr(OpenMeteoConnector, "_request", fake_request)
        with pytest.raises(ProviderUnavailable):
            await OpenMeteoConnector("r", 41.7, 2.4).resolve_grid()


def test_cellinfo_defaults_to_unloaded():
    assert CellInfo("c", 1.0, 2.0, 3.0).loaded_to is None


def test_cellinfo_defaults_to_no_creator():
    assert CellInfo("c", 1.0, 2.0, 3.0).created_by is None


# ── Local resolution against the stored cells ────────────────────────────────

# Rows 0.07 deg of latitude apart; the second row has wider cells and its own offset, as the
# real grid does (a width per row, never a fixed 0.1 deg lattice).
_ROW_A = (41.00, [1.000, 1.127, 1.254, 1.381])
_ROW_B = (41.07, [1.060, 1.200, 1.340])
_ROW_C = (41.14, [1.000, 1.127, 1.254, 1.381])


def _stored_grid(rows=(_ROW_A, _ROW_B, _ROW_C), loaded=True) -> FakeStore:
    store = FakeStore()
    for lat, lons in rows:
        for lon in lons:
            cid = make_cell_id(lat, lon)
            store.cells[cid] = CellInfo(
                cid, lat, lon, 500.0, loaded_to=TODAY - timedelta(days=1) if loaded else None
            )
    return store


class _RateLimitedConnector(FakeConnector):
    async def resolve_grid(self):
        from app.connectors.base import ProviderRateLimited

        self.log["resolve"].append((self.lat, self.lon))
        raise ProviderRateLimited("over its limit", retry_after=3600, reason="daily")


class TestLocalResolution:
    async def test_a_point_inside_a_stored_cell_makes_no_open_meteo_call(self):
        provider, log = _provider()
        store = _stored_grid()
        result = await provider.get(store, 41.012, 1.130)  # inside 41.0_1.127
        assert result.cell.id == make_cell_id(41.00, 1.127) and result.source == "stored"
        assert log == {"resolve": [], "fetch": []}

    async def test_it_works_with_the_quota_exhausted(self):
        log = {"resolve": [], "fetch": []}
        provider = CellProvider(
            connector_factory=lambda cid, lat, lon, el: _RateLimitedConnector(
                log, cid, lat, lon, el
            ),
            today=lambda: TODAY, now=lambda: NOW,
        )
        result = await provider.get(_stored_grid(), 41.075, 1.19)
        assert result.cell.id == make_cell_id(41.07, 1.200) and log["resolve"] == []

    async def test_the_width_of_each_row_is_its_own(self):
        provider, _ = _provider()
        store = _stored_grid()
        # Same longitude, two rows: 1.265 is 0.011 from row A's 1.254 and 0.065 from row B's
        # 1.200 (B's cells are wider: half width 0.07). Each row uses its own width.
        in_a = await provider.get(store, 41.001, 1.265)
        in_b = await provider.get(store, 41.069, 1.265)
        assert in_a.cell.id == make_cell_id(41.00, 1.254)
        assert in_b.cell.id == make_cell_id(41.07, 1.200)

    async def test_the_lookup_is_saved_so_the_next_process_skips_even_the_scan(self):
        provider, _ = _provider()
        store = _stored_grid()
        await provider.get(store, 41.012, 1.130)
        assert store.lookups[lookup_key(41.012, 1.130)] == make_cell_id(41.00, 1.127)

    async def test_no_new_cell_is_created_and_no_limit_applies(self):
        provider, _ = _provider(max_new=0, max_per_user=1)
        store = _stored_grid()
        before = set(store.cells)
        await provider.get(store, 41.012, 1.130, user_id=7)
        assert set(store.cells) == before

    async def test_a_point_outside_every_stored_cell_asks_open_meteo_as_a_last_resort(self):
        provider, log = _provider()
        store = _stored_grid()
        result = await provider.get(store, 41.60, 1.2)  # far north of the stored rows
        assert len(log["resolve"]) == 1 and result.source == "live"

    async def test_new_cells_keep_the_global_and_user_limits(self):
        store = _stored_grid()
        provider, _ = _provider(max_new=0)
        with pytest.raises(CellBudgetExceeded):
            await provider.get(store, 41.60, 1.2, user_id=1)
        provider, _ = _provider(max_per_user=0)  # 0 = no per-user limit
        provider._max_new_per_user = 1
        store.created_at["x"] = NOW
        store.cells["x"] = CellInfo("x", 0.0, 0.0, 1.0, created_by=1)
        with pytest.raises(UserCellLimitExceeded):
            await provider.get(store, 41.60, 1.2, user_id=1)

    async def test_with_too_few_cells_to_know_the_grid_it_asks_open_meteo(self):
        provider, log = _provider()
        store = _stored_grid(rows=(_ROW_A,))  # one row: no row spacing to infer
        await provider.get(store, 41.01, 1.13)
        assert len(log["resolve"]) == 1

    async def test_a_stored_but_unloaded_cell_is_still_resolved_locally_then_loaded(self):
        provider, log = _provider()
        store = _stored_grid(loaded=False)
        result = await provider.get(store, 41.012, 1.130)
        assert log["resolve"] == [] and len(log["fetch"]) == 1 and result.source == "live"


class TestBackfill:
    """Years before the first load and the days stored without the wind detail."""

    FIRST, LAST = date(2025, 1, 1), date(2026, 3, 31)  # 455 days: chunks of 280 + 175

    def _loaded_cell(self):
        provider, log = _provider()
        store = FakeStore()
        refreshed = datetime(2026, 10, 14, 0, 40, tzinfo=UTC)
        store.cells["c1"] = CellInfo(
            "c1", 41.7, 2.4, 600.0, loaded_from=date(2026, 1, 29), loaded_to=date(2026, 10, 13),
            refreshed_at=refreshed,
        )
        store.rows[("c1", date(2026, 2, 1))] = {"source": "archive", "date": date(2026, 2, 1)}
        return provider, log, store, refreshed

    async def test_fetches_the_range_in_chunks_of_a_first_load(self):
        provider, log, store, _ = self._loaded_cell()
        await provider.backfill(store, "c1", self.FIRST, self.LAST)
        spans = [(f[4], f[5]) for f in log["fetch"]]
        assert spans == [
            (date(2025, 1, 1), date(2025, 10, 7)),   # 280 days
            (date(2025, 10, 8), date(2026, 3, 31)),  # the rest
        ]
        assert {d for (_, d) in store.rows if d <= self.LAST} >= {self.FIRST, self.LAST}
        assert len([k for k in store.rows if k[1] <= self.LAST]) == 455  # one row a day

    async def test_the_days_are_stored_as_final_archive_days(self):
        provider, _, store, _ = self._loaded_cell()
        await provider.backfill(store, "c1", self.FIRST, self.LAST)
        fetched = {k: r for k, r in store.rows.items() if k[1] != date(2026, 2, 1)}
        assert {r["source"] for r in fetched.values()} == {"archive"}

    async def test_the_history_now_starts_at_the_first_day_and_the_end_is_kept(self):
        provider, _, store, _ = self._loaded_cell()
        await provider.backfill(store, "c1", self.FIRST, self.LAST)
        assert store.cells["c1"].loaded_from == self.FIRST
        assert store.cells["c1"].loaded_to == date(2026, 10, 13)

    async def test_it_does_not_count_as_a_refresh(self):
        provider, _, store, refreshed = self._loaded_cell()
        await provider.backfill(store, "c1", self.FIRST, self.LAST)
        assert store.cells["c1"].refreshed_at == refreshed

    async def test_a_failure_leaves_the_history_where_it_was(self):
        provider, _ = _provider(fail=True)
        store = FakeStore()
        store.cells["c1"] = CellInfo(
            "c1", 41.7, 2.4, 600.0, loaded_from=date(2026, 1, 29), loaded_to=date(2026, 10, 13)
        )
        with pytest.raises(ProviderUnavailable):
            await provider.backfill(store, "c1", self.FIRST, self.LAST)
        assert store.cells["c1"].loaded_from == date(2026, 1, 29)

    async def test_a_range_inside_the_stored_history_does_not_move_it_back(self):
        provider, _, store, _ = self._loaded_cell()
        await provider.backfill(store, "c1", date(2026, 2, 10), date(2026, 3, 1))
        assert store.cells["c1"].loaded_from == date(2026, 1, 29)


class TestOldestForecastDateSql:
    async def test_it_looks_for_the_cells_provisional_rows_before_a_day(self):
        from sqlalchemy.dialects import postgresql

        from app.services.cell_store import SqlCellStore

        seen = []

        class _Db:
            async def scalar(self, statement):
                seen.append(str(statement.compile(dialect=postgresql.dialect())))
                return date(2026, 10, 29)

        got = await SqlCellStore(_Db()).oldest_forecast_date("c1", date(2026, 11, 27))
        assert got == date(2026, 10, 29)
        sql = seen[0]
        assert "min(climate_cell_history.date)" in sql
        assert "cell_id =" in sql and "source =" in sql and "date <" in sql
