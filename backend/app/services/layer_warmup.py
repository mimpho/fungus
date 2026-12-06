"""Works out the map's default layers once the data is fresh, so nobody pays for them.

The first map load of a day (or after a deploy) costs 25-37 s on Render: the in-memory answer
cache (see layer_cache) is empty, and `scoring_v2` over every cell has to run. The data only
changes when the nightly cell refresh finishes, so right after it (and after a start-up) the
answers the map asks first are worked out here, with the very same functions the endpoints use
and `request=None` (nobody to disconnect). One at a time and each on its own: one failing does
not stop the next, and a failure is only logged.
"""

import logging
import time

from app.database import AsyncSessionLocal
from app.services.cell_store import SqlCellStore
from app.services.layer_rain import DEFAULT_RAIN_WINDOW

log = logging.getLogger(__name__)


async def warm_default_layers() -> dict[str, float | None]:
    """The default day (no date: the one the page asks first) of the layers the map opens with:
    the excellent edibles, then rain (7 d), temperature and wind. Returns seconds per layer
    (None for one that failed)."""
    # Imported here: the router module imports half the app, and main imports this module
    from app.routers import observatory_layer as layers

    took: dict[str, float | None] = {}
    async with AsyncSessionLocal() as db:
        store = SqlCellStore(db)
        steps = {
            "excellent": lambda: layers.probability_excellent_layer(
                request=None, on=None, db=db, store=store
            ),
            "rain": lambda: layers.rain(window=DEFAULT_RAIN_WINDOW, on=None, store=store),
            "temperature": lambda: layers.temperature(on=None, store=store),
            "wind": lambda: layers.wind(on=None, store=store),
        }
        for name, run in steps.items():
            started = time.monotonic()
            try:
                await run()
                took[name] = round(time.monotonic() - started, 1)
            except Exception as exc:
                took[name] = None
                log.warning("Layer warm-up: %s failed: %s", name, exc)
    log.info("Layer warm-up finished: %s", took)
    return took
