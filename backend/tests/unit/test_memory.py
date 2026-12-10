"""The process' memory around the nightly jobs: measured, given back and, as a safety net, a clean
restart before the cell refresh (2026-12-10: Render killed the process half way)."""

import logging
import signal
from types import SimpleNamespace

import httpx
import pytest

from app import main
from app.connectors import open_meteo
from app.services import layer_cache, memory


@pytest.fixture
def trims(monkeypatch):
    calls = []
    monkeypatch.setattr(memory, "_trim", calls.append)
    return calls


def _readings(monkeypatch, *values):
    """`memory_mb` answers these (resident, peak) pairs, in order."""
    left = list(values)
    monkeypatch.setattr(memory, "memory_mb", lambda: left.pop(0))


class TestJob:
    async def test_it_logs_what_the_job_left_and_what_was_given_back(
        self, monkeypatch, caplog, trims
    ):
        _readings(monkeypatch, (206, 210), (464, 475), (231, 475))
        with caplog.at_level(logging.INFO):
            async with memory.job("cell refresh"):
                assert trims == []
        assert trims == [0]
        assert ("Job memory: cell refresh 206 -> 464 MB, 231 MB once released (peak 475)"
                in caplog.text)

    async def test_a_job_that_fails_is_measured_too_and_still_fails(
        self, monkeypatch, caplog, trims
    ):
        _readings(monkeypatch, (206, 210), (300, 300), (250, 300))
        with caplog.at_level(logging.INFO), pytest.raises(RuntimeError):
            async with memory.job("ingest"):
                raise RuntimeError("quota")
        assert trims == [0] and "Job memory: ingest" in caplog.text

    async def test_where_the_memory_cannot_be_read_or_given_back_nothing_happens(
        self, monkeypatch, caplog
    ):
        monkeypatch.setattr(memory, "_trim", None)
        monkeypatch.setattr(memory, "memory_mb", lambda: (None, 100))
        with caplog.at_level(logging.INFO):
            async with memory.job("ingest"):
                pass
        assert "Job memory" not in caplog.text


async def test_a_computed_layer_gives_its_memory_back_and_a_remembered_one_does_not(trims):
    async def compute():
        return {"ok": True}

    await layer_cache.compute_once("memory-test", None, compute)
    await layer_cache.compute_once("memory-test", None, compute)
    assert trims == [0]


class TestRestartBeforeTheCellRefresh:
    @pytest.fixture
    def night(self, monkeypatch, trims):
        """The night's job with its work replaced: what it did, in order."""
        done = []

        async def refresh(*_a, **_kw):
            done.append("refresh")
            return SimpleNamespace(summary=lambda: "ok", stopped=None, refreshed=1)

        async def nothing():
            pass

        class _Session:
            async def __aenter__(self):
                return None

            async def __aexit__(self, *_):
                pass

        monkeypatch.setattr(main, "AsyncSessionLocal", _Session)
        monkeypatch.setattr(main, "refresh_all", refresh)
        monkeypatch.setattr(main, "_update_day_series", nothing)
        monkeypatch.setattr(main, "_warm_layers", nothing)
        monkeypatch.setattr(main.settings, "environment", "production")
        monkeypatch.setattr(main.settings, "observatory_cell_refresh_budget", 100)
        monkeypatch.setattr(main.settings, "cell_refresh_restart_above_mb", 400)
        monkeypatch.setattr(main, "memory_mb", lambda: (450, 460))
        monkeypatch.setattr(main.os, "kill", lambda _pid, sig: done.append(sig))
        return done

    async def test_above_the_limit_it_stops_the_process_and_leaves_the_refresh(
        self, night, trims
    ):
        await main._scheduled_cell_refresh()
        assert night == [signal.SIGTERM]
        assert trims == [0]  # measured once the free memory was given back

    @pytest.mark.parametrize("rss", [400, None])
    async def test_up_to_the_limit_it_refreshes(self, night, monkeypatch, rss):
        monkeypatch.setattr(main, "memory_mb", lambda: (rss, 460))
        await main._scheduled_cell_refresh()
        assert night == ["refresh"]

    async def test_a_retry_never_restarts(self, night):
        """After a restart every cell is refreshed again: a retry would spend the calls twice."""
        await main._scheduled_cell_refresh(attempt=2)
        assert night == ["refresh"]

    @pytest.mark.parametrize(
        ("setting", "value"),
        [("environment", "development"), ("cell_refresh_restart_above_mb", 0)],
    )
    async def test_only_in_production_and_with_a_limit(self, night, monkeypatch, setting, value):
        monkeypatch.setattr(main.settings, setting, value)
        await main._scheduled_cell_refresh()
        assert night == ["refresh"]


class TestSharedClient:
    @pytest.fixture
    def opened(self, monkeypatch):
        opened = []

        class _Client:
            def __init__(self, timeout):
                self.timeout, self.closed = timeout, False
                opened.append(self)

            async def get(self, url, params):
                return httpx.Response(200, json={"ok": True})

            async def aclose(self):
                self.closed = True

        monkeypatch.setattr(open_meteo.httpx, "AsyncClient", _Client)
        return opened

    async def test_the_requests_share_one_client(self, opened):
        for _ in range(5):
            await open_meteo._get_json("http://t", {}, "zone", timeout=15.0)
        assert [c.timeout for c in opened] == [15.0] and not opened[0].closed

    async def test_after_closing_the_next_request_opens_another(self, opened):
        await open_meteo._get_json("http://t", {}, "zone", timeout=15.0)
        await open_meteo.close_clients()
        assert opened[0].closed
        await open_meteo._get_json("http://t", {}, "zone", timeout=15.0)
        assert len(opened) == 2

    async def test_another_event_loop_opens_its_own(self, opened, monkeypatch):
        await open_meteo._get_json("http://t", {}, "zone", timeout=15.0)
        monkeypatch.setattr(open_meteo, "_clients_loop", object())
        await open_meteo._get_json("http://t", {}, "zone", timeout=15.0)
        assert len(opened) == 2
