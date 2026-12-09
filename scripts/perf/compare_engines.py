"""Both scoring engines over a real database: the same layer answers, and how long each takes.

F4 of memory/observatory-free-speed-plan.md. Reads only (the cells, their climate, the species);
it writes nothing. Uses the DATABASE_URL of backend/.env (the local one), never printed.

Run from backend/:
    .venv/bin/python ../scripts/perf/compare_engines.py
    .venv/bin/python ../scripts/perf/compare_engines.py --species esp-001,esp-035 --days 40,75

Each engine reads the cells as the router does for it: rows for Python, one row of arrays per
cell for numpy (F4b); the seconds of each read are printed first. Then, for the excellent layer
and each species asked, at the default date and at each `--days` back from the last loaded day
(plus three days ahead): whether both answers are equal, the seconds of each engine and how many
cells are scored. Last, the curve of the day bar of each species asked (`species_daily`), as
both engines compute it when asked (the read included). Exit code 1 if any answer differs.
"""
import argparse
import asyncio
import logging
import sys
import time
from datetime import timedelta

sys.path.insert(0, ".")
logging.disable(logging.CRITICAL)

from sqlalchemy import select  # noqa: E402

from app.database import AsyncSessionLocal  # noqa: E402
from app.models.species import Species  # noqa: E402
from app.services.cell_store import SqlCellStore  # noqa: E402
from app.services.day_series import species_daily  # noqa: E402
from app.services.day_series_store import excellent_species  # noqa: E402
from app.services.layer_probability import (  # noqa: E402
    CellClimate,
    excellent_layer,
    history_start,
    species_layer,
)
from app.services.point_species import SpeciesRecord  # noqa: E402


def _timed(fn, *args, **kw):
    start = time.perf_counter()
    answer = fn(*args, **kw)
    return answer, time.perf_counter() - start


async def main(species_ids: list[str], days_back: list[int]) -> int:
    async with AsyncSessionLocal() as db:
        store = SqlCellStore(db)
        last_loaded = (await store.data_signature())[2]
        today = last_loaded + timedelta(days=1)
        excellent = await excellent_species(db)
        rows = (await db.scalars(select(Species).where(Species.id.in_(species_ids)))).all()
        others = [SpeciesRecord.from_row(r) for r in rows]
        dates = [None, *(today - timedelta(days=d) for d in days_back), today + timedelta(days=3)]
        oldest = min(d for d in dates if d is not None)
        since = history_start(today, oldest)
        start = time.perf_counter()
        stored = await store.loaded_cells_climate(since)
        t_rows = time.perf_counter() - start
        start = time.perf_counter()
        arrays = await store.loaded_cells_climate_arrays(since)
        t_arrays = time.perf_counter() - start
        cells = [CellClimate(c.id, c.lat, c.lon, c.elevation_m, r) for c, r in stored]
        as_arrays = [CellClimate(c.id, c.lat, c.lon, c.elevation_m, a) for c, a in arrays]
    print(f"{len(cells)} cells, {len(excellent)} excellent species, today {today}")
    print(f"read: rows={t_rows:.2f}s arrays={t_arrays:.2f}s")
    differ = 0
    jobs = [("excellent", excellent_layer, excellent)]
    jobs += [(sp.id, species_layer, sp) for sp in others]
    for name, layer, species in jobs:
        for on in dates:
            python, t_python = _timed(layer, cells, today, species, on, None)
            numpy, t_numpy = _timed(layer, as_arrays, today, species, on, None, engine="numpy")
            scored = sum(1 for c in python["cells"] if c["status"] == "scored")
            same = python == numpy
            differ += not same
            print(f"{name:>10} {str(on):>10}: equal={same} python={t_python:.2f}s "
                  f"numpy={t_numpy:.2f}s scored={scored}")
    async with AsyncSessionLocal() as db:
        store = SqlCellStore(db)
        for sp in others:
            start = time.perf_counter()
            python = await species_daily(store, today, sp)
            t_python = time.perf_counter() - start
            start = time.perf_counter()
            numpy = await species_daily(store, today, sp, engine="numpy")
            t_numpy = time.perf_counter() - start
            same = python == numpy
            differ += not same
            print(f"{sp.id:>10}      curve: equal={same} python={t_python:.2f}s "
                  f"numpy={t_numpy:.2f}s days={len(python)}")
    return 1 if differ else 0


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--species", default="esp-001,esp-035,esp-049")
    parser.add_argument("--days", default="40,75")
    args = parser.parse_args()
    sys.exit(asyncio.run(main(args.species.split(","), [int(d) for d in args.days.split(",")])))
