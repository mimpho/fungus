from datetime import UTC, datetime, timedelta

from app.routers.health import STARTED_AT, uptime_seconds
from app.schemas.health import HealthResponse


def test_started_at_is_the_process_start_in_utc():
    assert STARTED_AT.tzinfo is not None
    assert STARTED_AT <= datetime.now(UTC)


def test_uptime_counts_seconds_since_start_and_never_goes_negative():
    assert uptime_seconds(STARTED_AT + timedelta(seconds=90, milliseconds=900)) == 90
    assert uptime_seconds(STARTED_AT - timedelta(seconds=5)) == 0


def test_the_response_carries_started_at_and_uptime():
    res = HealthResponse(
        status="ok", version="x", environment="t", last_ingest=None, active_zones=0,
        providers={}, db_reachable=True, started_at=STARTED_AT, uptime_s=3,
    )
    dumped = res.model_dump(mode="json")
    assert dumped["started_at"] and dumped["uptime_s"] == 3
