"""Works out the map's default layers once the data is fresh, so nobody pays for them.

The first map load of a day (or after a deploy) costs 25-37 s on Render: the in-memory answer
cache (see layer_cache) is empty, and `scoring_v2` over every cell has to run. The data only
changes when the nightly cell refresh finishes, so right after it (and after a start-up) the
answers the map asks first are worked out here, with the very same functions the endpoints use
and `request=None` (nobody to disconnect). One at a time and each on its own: one failing does
not stop the next, and a failure is only logged.

The excellent edibles go through the table of stored answers (layer_answer_path): when its slot
for the default date is there and the data has not changed, as after a restart, it is read and
nothing is computed; otherwise it is computed and stored, and the write is awaited here (the
endpoint queues it for after the response, and nobody sends one).
"""

import logging
import time

from fastapi import BackgroundTasks

from app.database import AsyncSessionLocal
from app.services.cell_store import SqlCellStore
from app.services.layer_precompute import species_in_window
from app.services.layer_rain import DEFAULT_RAIN_WINDOW

log = logging.getLogger(__name__)


async def warm_default_layers() -> dict[str, float | None]:
    """The default day (no date: the one the page asks first) of the layers the map opens with:
    the excellent edibles, then rain (7 d), temperature and wind, then each species of
    layer_precompute whose strong season it is. Returns seconds per layer
    (None for one that failed)."""
    # Imported here: the router module imports half the app, and main imports this module
    from app.routers import observatory_layer as layers

    took: dict[str, float | None] = {}
    answers = layers.get_layer_answers()  # None when the table is switched off
    async with AsyncSessionLocal() as db:
        store = SqlCellStore(db)

        async def excellent():
            background = BackgroundTasks()
            await layers.probability_excellent_layer(
                request=None, on=None, db=db, store=store, answers=answers,
                background=background,
            )
            await background()

        def species(species_id):
            async def run():
                background = BackgroundTasks()
                await layers.probability_layer(
                    request=None, species=species_id, on=None, db=db, store=store,
                    answers=answers, background=background,
                )
                await background()
            return run

        steps = {
            "excellent": excellent,
            "rain": lambda: layers.rain(window=DEFAULT_RAIN_WINDOW, on=None, store=store),
            "temperature": lambda: layers.temperature(on=None, store=store),
            "wind": lambda: layers.wind(on=None, store=store),
        }
        # then the species of the list whose window holds the day the page opens on
        # (with the table off nothing would be kept)
        for species_id in (species_in_window(layers._today()) if answers is not None else []):
            steps[f"species:{species_id}"] = species(species_id)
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
