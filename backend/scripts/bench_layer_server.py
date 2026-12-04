"""Bench of the conditions layer on the server: `excellent_layer` over synthetic data.

423 cells (real cell size), 153 days each, 36 species. Writes nothing to any database and
calls no external service. Measures the whole map, a viewport subset (1/4 and 1/16 of the
cells) and a cProfile of the whole map, and checks that scoring a subset gives exactly the
same score and bands per cell as the whole map (the claim behind tiles by area).

Run from backend/ (Python 3.11+ with the project installed):
    python scripts/bench_layer_server.py [layer.json]
The optional path receives the whole-map answer, which bench_layer_client.test.js reads.
Context: memory/observatory-layer-speed-prd.md, «Local measurements». Synthetic climate: it
says nothing about Render's CPU, cold start or Supabase.
"""
import cProfile
import json
import math
import pstats
import random
import sys
import time
from datetime import date, timedelta
from types import SimpleNamespace

sys.path.insert(0, ".")  # run from backend/
from app.services.layer_probability import CellClimate, excellent_layer  # noqa: E402
from app.services.point_species import SpeciesRecord  # noqa: E402

TODAY = date(2026, 10, 14)
random.seed(7)


def rows_for(lat, lon, elev, n=153):
    out = []
    last = TODAY - timedelta(days=1)
    for i in range(n):
        d = last - timedelta(days=n - 1 - i)
        season = math.cos((d.timetuple().tm_yday - 200) / 365 * 2 * math.pi)
        base = 14 + 9 * season - 0.0065 * elev + random.uniform(-3, 3)
        rain = random.choice([0, 0, 0, 2, 8, 15, 30]) * (1.3 if elev > 800 else 1)
        out.append(SimpleNamespace(
            date=d, temp_max_c=base + 5, temp_min_c=base - 5, temp_avg_c=base,
            soil_temp_c=base - 1, precipitation_mm=rain, humidity_pct=random.randint(50, 95),
            wind_kmh=random.randint(3, 30),
        ))
    return out


# 423 cells on Catalonia's real cell size (~0.0703 x 0.1272 deg), elevations 0-2500 m
cells = []
k = 0
for i in range(37):
    for j in range(25):
        if len(cells) >= 423:
            break
        lat, lon = 40.55 + 0.0703 * i, 0.2 + 0.1272 * j
        elev = max(0, 200 + 2300 * max(0, (lat - 41.6)) / 1.2 * random.uniform(0.2, 1.0))
        cells.append(CellClimate(f"c{k}", lat, lon, elev, rows_for(lat, lon, elev)))
        k += 1

species = []
for s in range(36):
    species.append(SpeciesRecord(
        id=f"esp-{s}", scientific_name=f"Sp {s}", edibility="excelente",
        temp_min_c=3.0 + s % 5, temp_opt_c=12.0 + s % 6, temp_max_c=22.0 + s % 4,
        rain_min_mm=25.0 + s, rain_opt_mm=70.0 + s, cycle_days=7 + s % 8,
        forest_types=("pinar",), fruiting_months=(9, 10, 11),
        elevation_min_m=100 * (s % 6), elevation_max_m=1200 + 50 * s,
    ))


def run(cs):
    t = time.perf_counter()
    r = excellent_layer(cs, TODAY, species)
    return r, time.perf_counter() - t


print(f"cells={len(cells)} species={len(species)} days/cell={len(cells[0].rows)}")
full, t_full = run(cells)
print(f"full map: {t_full:.2f} s ({1000 * t_full / len(cells):.1f} ms per cell)")

# viewport subsets: a block of the grid covering ~1/4 and ~1/16 of the cells
lats = sorted({c.lat for c in cells})
lons = sorted({c.lon for c in cells})
for frac, name in ((2, "1/4"), (4, "1/16")):
    la0, la1 = lats[0], lats[len(lats) // frac]
    lo0, lo1 = lons[0], lons[len(lons) // frac]
    sub = [c for c in cells if la0 <= c.lat <= la1 and lo0 <= c.lon <= lo1]
    r, t = run(sub)
    full_by = {c["id"]: c for c in full["cells"]}
    same = all(
        c["score"] == full_by[c["id"]]["score"] and c["bands"] == full_by[c["id"]]["bands"]
        for c in r["cells"]
    )
    print(f"subset {name}: {len(sub)} cells, {t:.2f} s, same score/bands as full map: {same}")

pr = cProfile.Profile()
pr.enable()
excellent_layer(cells, TODAY, species)
pr.disable()
print("\nTop by cumulative time:")
pstats.Stats(pr).sort_stats("cumulative").print_stats(14)

if len(sys.argv) > 1:
    with open(sys.argv[1], "w") as f:
        json.dump(full, f)
    print("wrote", sys.argv[1], len(json.dumps(full)) // 1024, "KB raw")
