from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.database import get_db
from app.routers import health


def _client() -> TestClient:
    app = FastAPI()
    app.include_router(health.router, prefix="/api/v1")

    def no_database():
        raise AssertionError("the liveness probe must not open a database session")

    app.dependency_overrides[get_db] = no_database
    return TestClient(app)


def test_live_answers_ok_without_a_database():
    res = _client().get("/api/v1/live")
    assert res.status_code == 200
    assert res.json() == {"status": "ok"}
    assert res.headers["cache-control"] == "no-store"


def test_live_answers_head_too():
    res = _client().head("/api/v1/live")
    assert res.status_code == 200


def test_live_is_async_so_it_does_not_wait_for_the_thread_pool():
    import inspect

    assert inspect.iscoroutinefunction(health.live)
