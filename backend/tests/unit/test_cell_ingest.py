"""Server-side cell ingestion: discover, load, refresh. Fakes for the store, resolver, loader."""

from datetime import UTC, date, datetime, timedelta

import httpx

from app.connectors.base import ProviderUnavailable
from app.models.climate_cell import cell_id as make_cell_id
from app.models.climate_cell import lookup_key
from app.services.cell_discovery import probe_lattice
from app.services.cell_ingest import (
    BACKFILL_FROM,
    LOAD_COST,
    PROBE_BATCH,
    REFRESH_COST,
    backfill_cost,
    backfill_end,
    backfill_pending,
    catalonia_cells,
    discover,
    holes,
    load_pending,
    refresh_all,
    refresh_due,
    startup_refresh,
)
from app.services.cell_provider import CellInfo

NOW = datetime(2026, 10, 18, 5, 45, tzinfo=UTC)


async def no_sleep(_seconds: float) -> None:
    return None


class FakeStore:
    def __init__(self, cells: list[CellInfo] | None = None) -> None:
        self.cells = {c.id: c for c in cells or []}
        self.lookups: dict[tuple[int, int], str] = {}

    async def known_lookup_keys(self, keys):
        return set(keys) & set(self.lookups)

    async def get_cell(self, cell_id):
        return self.cells.get(cell_id)

    async def create_cell(self, cell):
        self.cells.setdefault(cell.id, cell)

    async def save_lookup(self, key, cell_id):
        self.lookups[key] = cell_id

    async def list_cells(self):
        return sorted(self.cells.values(), key=lambda c: c.id)


GRID_LAT, GRID_LON = 0.0703, 0.1272  # cell size measured on 2026-10-18


def snap(lat: float, lon: float) -> tuple[float, float]:
    return round(round(lat / GRID_LAT) * GRID_LAT, 4), round(round(lon / GRID_LON) * GRID_LON, 4)


def grid_resolver():
    """A regular grid with Open-Meteo's cell size, as a stand-in; records every request."""
    requests: list[int] = []

    async def resolve(points):
        requests.append(len(points))
        return [(*snap(lat, lon), 500.0) for lat, lon in points]

    resolve.requests = requests
    return resolve


def catalonia_grid_cells(loaded: bool = False) -> list[CellInfo]:
    centres = {snap(lat, lon) for lat, lon in probe_lattice(0.02, 0.02, margin=0.15)}
    done = date(2026, 10, 17) if loaded else None
    return [
        CellInfo(make_cell_id(la, lo), la, lo, 500.0, loaded_to=done) for la, lo in sorted(centres)
    ]


class FakeLoader:
    def __init__(self, fail: dict[str, Exception] | None = None) -> None:
        self.loaded: list[str] = []
        self.refreshed: list[str] = []
        self.backfilled: list[tuple[str, date, date]] = []
        self.fail = fail or {}

    async def load(self, store, cell_id):
        if cell_id in self.fail:
            raise self.fail[cell_id]
        self.loaded.append(cell_id)

    async def refresh_recent(self, store, cell_id):
        if cell_id in self.fail:
            raise self.fail[cell_id]
        self.refreshed.append(cell_id)

    async def backfill(self, store, cell_id, start, end):
        if cell_id in self.fail:
            raise self.fail[cell_id]
        self.backfilled.append((cell_id, start, end))
        store.cells[cell_id].loaded_from = start  # what the real one does when it finishes


def too_many_requests() -> httpx.HTTPStatusError:
    req = httpx.Request("GET", "https://archive-api.open-meteo.com/v1/archive")
    return httpx.HTTPStatusError("429", request=req, response=httpx.Response(429, request=req))


class TestDiscover:
    async def test_stores_each_distinct_cell_once_and_every_probed_bucket(self):
        store, resolve = FakeStore(), grid_resolver()
        points = probe_lattice()
        stats = await discover(store, resolve, points, max_calls=10_000, sleep=no_sleep, pace=False)
        assert stats.probed == len(points)
        assert 0 < stats.new_cells == len(store.cells) <= len(points)
        assert all(lookup_key(*p) in store.lookups for p in points)
        assert all(n <= PROBE_BATCH for n in resolve.requests)
        assert stats.stopped is None and stats.pending == 0

    async def test_second_run_probes_nothing(self):
        store, resolve = FakeStore(), grid_resolver()
        points = probe_lattice()
        await discover(store, resolve, points, 10_000, sleep=no_sleep, pace=False)
        again = await discover(store, resolve, points, 10_000, sleep=no_sleep, pace=False)
        assert again.probed == 0 and again.calls == 0 and again.new_cells == 0

    async def test_stops_at_the_budget_and_resumes_where_it_left(self):
        store, resolve = FakeStore(), grid_resolver()
        points = probe_lattice()
        first = await discover(store, resolve, points, 120, sleep=no_sleep, pace=False)
        assert first.stopped == "budget" and first.calls <= 120 and first.pending > 0
        second = await discover(store, resolve, points, 10_000, sleep=no_sleep, pace=False)
        assert first.probed + second.probed == len(points)
        assert second.stopped is None

    async def test_rate_limit_stops_without_losing_what_was_stored(self):
        store = FakeStore()
        calls = 0

        async def flaky(points):
            nonlocal calls
            calls += 1
            if calls == 2:
                raise too_many_requests()
            return await grid_resolver()(points)

        stats = await discover(
            store, flaky, probe_lattice(), 10_000, sleep=no_sleep, pace=False
        )
        assert stats.stopped == "rate-limit"
        assert stats.probed == PROBE_BATCH and len(store.lookups) == PROBE_BATCH

    async def test_provider_error_stops_as_failure(self):
        async def down(points):
            raise ProviderUnavailable("down")

        stats = await discover(
            FakeStore(), down, probe_lattice(), 10_000, sleep=no_sleep, pace=False
        )
        assert stats.stopped == "failures" and stats.probed == 0


class TestCataloniaCells:
    def test_border_cells_in_the_sea_or_france_are_left_out(self):
        cells = catalonia_grid_cells()
        chosen = catalonia_cells(
            cells + [CellInfo("far", 38.0, -3.0, 600.0), CellInfo("far2", 44.0, 2.0, 600.0)]
        )
        ids = {c.id for c in chosen}
        assert "far" not in ids and "far2" not in ids
        assert 340 <= len(chosen) <= 440

    def test_too_few_cells_select_nothing(self):
        assert catalonia_cells([CellInfo("a", 41.5, 1.5, 500.0)]) == []


class TestLoad:
    async def test_loads_only_unloaded_cells_in_catalonia(self):
        cells = catalonia_grid_cells()
        cells[0].loaded_to = date(2026, 10, 17)
        cells.append(CellInfo("far", 38.0, -3.0, 600.0))
        loader = FakeLoader()
        stats = await load_pending(FakeStore(cells), loader, 10**6, sleep=no_sleep, pace=False)
        inside = {c.id for c in catalonia_cells(cells)}
        assert set(loader.loaded) == inside - {cells[0].id}
        assert stats.loaded == len(loader.loaded) and stats.calls == stats.loaded * LOAD_COST

    async def test_budget_stops_before_overspending(self):
        cells = catalonia_grid_cells()
        loader = FakeLoader()
        stats = await load_pending(
            FakeStore(cells), loader, LOAD_COST * 10 + 5, sleep=no_sleep, pace=False
        )
        assert stats.loaded == 10 and stats.stopped == "budget" and stats.calls == LOAD_COST * 10
        assert stats.pending > 0

    async def test_limit_caps_the_cells_of_a_run(self):
        loader = FakeLoader()
        stats = await load_pending(
            FakeStore(catalonia_grid_cells()), loader, 10**6, limit=10, sleep=no_sleep, pace=False
        )
        assert stats.loaded == 10 and stats.stopped is None

    async def test_rate_limit_stops_the_run(self):
        cells = catalonia_grid_cells()
        first = catalonia_cells(cells)[1].id
        loader = FakeLoader({first: too_many_requests()})
        stats = await load_pending(FakeStore(cells), loader, 10**6, sleep=no_sleep, pace=False)
        assert stats.stopped == "rate-limit" and stats.loaded == 1 and stats.failed == 0

    async def test_one_failing_cell_does_not_stop_the_rest(self):
        cells = catalonia_grid_cells()
        bad = catalonia_cells(cells)[2].id
        loader = FakeLoader({bad: ProviderUnavailable("boom")})
        stats = await load_pending(
            FakeStore(cells), loader, 10**6, limit=6, sleep=no_sleep, pace=False
        )
        assert stats.failed == 1 and stats.loaded == 5 and bad not in loader.loaded

    async def test_five_failures_in_a_row_stop_the_run(self):
        cells = catalonia_grid_cells()
        chosen = catalonia_cells(cells)
        loader = FakeLoader({c.id: ProviderUnavailable("down") for c in chosen})
        stats = await load_pending(FakeStore(cells), loader, 10**6, sleep=no_sleep, pace=False)
        assert stats.failed == 5 and stats.stopped == "failures"


END = date(2026, 11, 19)


def loaded_since(day: date, n: int = 6) -> list[CellInfo]:
    cells = catalonia_cells(catalonia_grid_cells(loaded=True))[:n]  # backfill skips the rest
    for c in cells:
        c.loaded_from = day
    return cells


class TestBackfillCost:
    def test_one_request_per_280_days_each_weighted_by_its_length(self):
        # 2025-01-01 .. 2026-11-19 is 688 days: 280 + 280 + 128 -> 20 + 20 + 10 calls
        assert (END - BACKFILL_FROM).days + 1 == 688
        assert backfill_cost(BACKFILL_FROM, END) == 50

    def test_a_range_of_exactly_one_chunk_is_one_request(self):
        assert backfill_cost(date(2026, 1, 1), date(2026, 1, 1) + timedelta(days=279)) == 20

    def test_a_day_costs_at_least_one_call(self):
        assert backfill_cost(date(2026, 1, 1), date(2026, 1, 1)) == 1

    def test_ends_the_day_before_the_refresh_window(self):
        # the refresh rewrites today-10 .. yesterday (REFRESH_WINDOW_DAYS = 10)
        assert backfill_end(date(2026, 11, 30)) == date(2026, 11, 19)


class TestBackfill:
    async def test_only_cells_that_start_after_the_first_day_are_fetched(self):
        cells = loaded_since(date(2026, 1, 29))
        cells[0].loaded_from = date(2024, 12, 1)  # already reaches it
        cells.append(CellInfo("unloaded", 41.6, 2.0, 500.0))  # never loaded: `load` does it
        cells[1].loaded_to = None
        loader = FakeLoader()
        stats = await backfill_pending(
            FakeStore(cells), loader, 10**6, BACKFILL_FROM, END, sleep=no_sleep, pace=False
        )
        done = {cid for cid, _, _ in loader.backfilled}
        assert cells[0].id not in done and cells[1].id not in done
        assert stats.backfilled == len(done) == 4

    async def test_each_cell_gets_the_whole_range_and_costs_what_the_estimate_says(self):
        cells = loaded_since(date(2026, 1, 29), 3)
        loader = FakeLoader()
        stats = await backfill_pending(
            FakeStore(cells), loader, 10**6, BACKFILL_FROM, END, sleep=no_sleep, pace=False
        )
        assert {(s, e) for _, s, e in loader.backfilled} == {(BACKFILL_FROM, END)}
        assert stats.calls == 3 * backfill_cost(BACKFILL_FROM, END)

    async def test_budget_stops_before_overspending_and_a_second_run_resumes(self):
        cells = loaded_since(date(2026, 1, 29), 6)
        store, loader = FakeStore(cells), FakeLoader()
        cost = backfill_cost(BACKFILL_FROM, END)
        first = await backfill_pending(
            store, loader, cost * 4 + 7, BACKFILL_FROM, END, sleep=no_sleep, pace=False
        )
        assert first.backfilled == 4 and first.stopped == "budget" and first.pending == 2
        second = await backfill_pending(
            store, loader, 10**6, BACKFILL_FROM, END, sleep=no_sleep, pace=False
        )
        assert second.backfilled == 2 and second.stopped is None
        ids = [cid for cid, _, _ in loader.backfilled]
        assert len(ids) == len(set(ids)) == 6  # nothing fetched twice

    async def test_limit_caps_the_cells_of_a_run(self):
        loader = FakeLoader()
        stats = await backfill_pending(
            FakeStore(loaded_since(date(2026, 1, 29))), loader, 10**6, BACKFILL_FROM, END,
            limit=2, sleep=no_sleep, pace=False,
        )
        assert stats.backfilled == 2

    async def test_a_429_stops_the_run_and_the_cell_stays_pending(self):
        cells = loaded_since(date(2026, 1, 29), 4)
        second = catalonia_cells(cells)[1].id
        store = FakeStore(cells)
        stats = await backfill_pending(
            store, FakeLoader({second: too_many_requests()}), 10**6, BACKFILL_FROM, END,
            sleep=no_sleep, pace=False,
        )
        assert stats.stopped == "rate-limit" and stats.backfilled == 1
        assert store.cells[second].loaded_from == date(2026, 1, 29)

    async def test_nothing_to_do_when_every_cell_reaches_the_first_day(self):
        stats = await backfill_pending(
            FakeStore(loaded_since(BACKFILL_FROM)), FakeLoader(), 10**6, BACKFILL_FROM, END,
            sleep=no_sleep, pace=False,
        )
        assert stats.backfilled == 0 and stats.stopped is None and stats.pending == 0


class TestRefresh:
    async def test_least_recently_refreshed_go_first(self):
        base = catalonia_grid_cells(loaded=True)[:4]
        base[0].refreshed_at = NOW - timedelta(days=1)
        base[1].refreshed_at = NOW - timedelta(days=5)
        base[2].refreshed_at = None
        base[3].refreshed_at = NOW - timedelta(days=3)
        loader = FakeLoader()
        await refresh_all(FakeStore(base), loader, 10**6, sleep=no_sleep)
        assert loader.refreshed == [base[2].id, base[1].id, base[3].id, base[0].id]

    async def test_budget_rotates_instead_of_starving(self):
        cells = catalonia_grid_cells(loaded=True)[:6]
        loader = FakeLoader()
        stats = await refresh_all(FakeStore(cells), loader, REFRESH_COST * 2, sleep=no_sleep)
        assert stats.refreshed == 2 and stats.stopped == "budget" and stats.pending == 4

    async def test_unloaded_cells_are_not_refreshed(self):
        cells = catalonia_grid_cells(loaded=False)[:5]
        loader = FakeLoader()
        stats = await refresh_all(FakeStore(cells), loader, 10**6, sleep=no_sleep)
        assert loader.refreshed == [] and stats.refreshed == 0

    async def test_zero_budget_does_nothing(self):
        cells = catalonia_grid_cells(loaded=True)[:3]
        stats = await refresh_all(FakeStore(cells), FakeLoader(), 0, sleep=no_sleep)
        assert stats.refreshed == 0 and stats.stopped == "budget"


class TestHoles:
    async def test_probing_the_holes_completes_the_grid(self):
        store, resolve = FakeStore(), grid_resolver()
        await discover(store, resolve, probe_lattice(), 10_000, sleep=no_sleep, pace=False)
        for _ in range(3):  # a ring of holes per round; the lattice leaves at most a few
            todo = holes(await store.list_cells())
            if not todo:
                break
            await discover(store, resolve, todo, 10_000, sleep=no_sleep, pace=False)
        assert holes(await store.list_cells()) == []
        truth = {c.id for c in catalonia_cells(catalonia_grid_cells())}
        assert {c.id for c in catalonia_cells(await store.list_cells())} == truth


# The daily slot is 00:40 UTC; Render restarted at 00:45 on 2026-11-17 and nothing recovered it.
AFTER_SLOT = datetime(2026, 11, 17, 0, 45, tzinfo=UTC)
BEFORE_SLOT = datetime(2026, 11, 17, 0, 10, tzinfo=UTC)
YESTERDAY = datetime(2026, 11, 16, 0, 41, tzinfo=UTC)
TODAY_RUN = datetime(2026, 11, 17, 0, 42, tzinfo=UTC)


def loaded_cells(refreshed_at, n: int = 4) -> list[CellInfo]:
    cells = catalonia_grid_cells(loaded=True)[:n]
    for c in cells:
        c.refreshed_at = refreshed_at
    return cells


class TestStartupRefresh:
    async def test_runs_when_the_slot_passed_and_cells_are_from_yesterday(self):
        cells, loader = loaded_cells(YESTERDAY), FakeLoader()
        stats = await startup_refresh(
            FakeStore(cells), loader, 10**6, AFTER_SLOT, 0, 40, sleep=no_sleep
        )
        assert stats is not None and stats.refreshed == 4 and len(loader.refreshed) == 4

    async def test_a_cell_never_refreshed_counts_as_stale(self):
        cells = loaded_cells(None, n=2)
        assert refresh_due(cells, AFTER_SLOT, 0, 40)

    async def test_skipped_when_every_cell_was_refreshed_today(self):
        cells, loader = loaded_cells(TODAY_RUN), FakeLoader()
        stats = await startup_refresh(FakeStore(cells), loader, 10**6, AFTER_SLOT, 0, 40)
        assert stats is None and loader.refreshed == []

    async def test_one_stale_cell_is_enough_even_if_another_was_loaded_today(self):
        cells = loaded_cells(YESTERDAY)
        cells[0].refreshed_at = AFTER_SLOT  # a click loaded this one a moment ago
        assert refresh_due(cells, AFTER_SLOT, 0, 40)

    async def test_skipped_before_the_slot_so_the_budget_is_not_spent_twice(self):
        cells, loader = loaded_cells(YESTERDAY), FakeLoader()
        stats = await startup_refresh(FakeStore(cells), loader, 10**6, BEFORE_SLOT, 0, 40)
        assert stats is None and loader.refreshed == []

    async def test_skipped_while_the_provider_is_paused(self):
        cells, loader = loaded_cells(YESTERDAY), FakeLoader()
        stats = await startup_refresh(
            FakeStore(cells), loader, 10**6, AFTER_SLOT, 0, 40, paused_for=300
        )
        assert stats is None and loader.refreshed == []

    async def test_skipped_with_no_budget(self):
        cells, loader = loaded_cells(YESTERDAY), FakeLoader()
        assert await startup_refresh(FakeStore(cells), loader, 0, AFTER_SLOT, 0, 40) is None

    async def test_unloaded_cells_never_make_a_refresh_due(self):
        assert not refresh_due(catalonia_grid_cells(loaded=False)[:5], AFTER_SLOT, 0, 40)

    async def test_stays_within_the_budget(self):
        cells = loaded_cells(YESTERDAY, n=6)
        stats = await startup_refresh(
            FakeStore(cells), FakeLoader(), REFRESH_COST * 2, AFTER_SLOT, 0, 40, sleep=no_sleep
        )
        assert stats.refreshed == 2 and stats.stopped == "budget"

    async def test_a_quota_429_ends_the_run_without_raising(self):
        cells = loaded_cells(YESTERDAY)
        loader = FakeLoader({c.id: too_many_requests() for c in cells})
        stats = await startup_refresh(
            FakeStore(cells), loader, 10**6, AFTER_SLOT, 0, 40, sleep=no_sleep
        )
        assert stats.stopped == "rate-limit" and stats.refreshed == 0


class TestRefreshSince:
    async def test_only_the_cells_not_refreshed_since_are_refreshed(self):
        cells = loaded_cells(TODAY_RUN, n=4)
        cells[0].refreshed_at = YESTERDAY
        cells[1].refreshed_at = None
        loader = FakeLoader()
        midnight = datetime(2026, 11, 17, 0, 0, tzinfo=UTC)
        stats = await refresh_all(FakeStore(cells), loader, 10**6, sleep=no_sleep, since=midnight)
        assert stats.refreshed == 2 and len(loader.refreshed) == 2

    async def test_without_since_every_cell_is_refreshed_as_before(self):
        cells = loaded_cells(TODAY_RUN, n=4)
        stats = await refresh_all(FakeStore(cells), FakeLoader(), 10**6, sleep=no_sleep)
        assert stats.refreshed == 4


class TestNextRetry:
    def test_it_is_five_minutes_into_the_next_hour(self):
        from app.services.cell_ingest import next_retry_at

        assert next_retry_at(datetime(2026, 12, 7, 1, 10, tzinfo=UTC), 1199) == datetime(
            2026, 12, 7, 2, 5, tzinfo=UTC)

    def test_a_pause_longer_than_that_wins(self):
        from app.services.cell_ingest import next_retry_at

        # 01:50 + 4000 s is 02:56:40, later than 02:05
        assert next_retry_at(datetime(2026, 12, 7, 1, 50, tzinfo=UTC), 4000) == datetime(
            2026, 12, 7, 2, 56, 40, tzinfo=UTC)
