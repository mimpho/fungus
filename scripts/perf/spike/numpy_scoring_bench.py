"""Spike bench: current scoring_v2 (pure Python) vs a numpy port of the same model, for one date
of the excellent layer (every cell x every relief band x 36 species). Synthetic climate.
Spike of 2026-12-08 (memory/observatory-speed-spike.md). numpy is not a dependency of the API yet.
Run from backend/:  .venv/bin/python ../scripts/perf/spike/numpy_scoring_bench.py"""
import math
import random
import sys
import time
from datetime import date, timedelta

import numpy as np

sys.path.insert(0, ".")
from app.services import scoring_v2 as v2  # noqa: E402
from app.services.elevation_correction import (  # noqa: E402
    HUMIDITY_PTS_PER_100M, TEMP_LAPSE_C_PER_100M, correct_days,
)
from app.services.layer_probability import band_elevations  # noqa: E402

random.seed(7)
N_CELLS, N_DAYS, N_SPECIES = 423, 101, 36
REF = date(2026, 10, 20)
START = REF - timedelta(days=N_DAYS - 1)


def synth_cell():
    elev = random.uniform(50, 2400)
    base = 17 - elev * 0.0065
    days = []
    for i in range(N_DAYS):
        d = START + timedelta(days=i)
        tavg = base + 6 * math.cos((i + 40) / 58) + random.gauss(0, 2.5)
        rain = 0.0 if random.random() < 0.68 else random.expovariate(1 / 9)
        days.append(v2.ClimateDay(
            d, tavg + 5 + random.gauss(0, 1), tavg - 5 + random.gauss(0, 1), tavg,
            tavg + random.gauss(0, 1.5), rain, min(100, max(25, random.gauss(72, 14))),
            max(0, random.gauss(17, 8)),
        ))
    return elev, days


def synth_species():
    out = []
    for _ in range(N_SPECIES):
        lo = random.uniform(3, 12)
        opt = lo + random.uniform(3, 8)
        hmin = random.choice([None, random.uniform(50, 65)])
        hopt = None if hmin is None else random.choice([None, hmin + random.uniform(10, 25)])
        out.append(v2.SpeciesParams(
            lo, opt, opt + random.uniform(4, 10),
            months=tuple(sorted(random.sample(range(1, 13), random.randint(3, 8)))),
            humidity_min_pct=hmin, humidity_opt_pct=hopt,
            needs_frost=random.random() < 0.15, needs_shock=random.random() < 0.15,
        ))
    return out


cells = [synth_cell() for _ in range(N_CELLS)]
species = synth_species()
jobs = [(elev, days, e) for elev, days in cells for e in [elev, *band_elevations(elev)]]
print(f"{len(cells)} cells, {len(jobs)} cell-elevations, {len(species)} species, {N_DAYS} days")

# ── Reference: today's code path (correct the window to each elevation, compute_v2_multi) ──
t0 = time.perf_counter()
ref_scores = []
for elev, days, e in jobs:
    shifted = correct_days(days, e - elev)
    series = v2.compute_v2_multi(shifted, e, species, output_from=REF)
    ref_scores.append([s[-1].score if s and s[-1].date == REF else -1 for s in series])
t_ref = time.perf_counter() - t0
ref_scores = np.array(ref_scores)


# ── numpy port: every (cell, elevation) is a row; days are columns; species a 3rd axis ──
def numpy_layer(jobs, species):
    B, n = len(jobs), N_DAYS
    elev_cell = np.array([j[0] for j in jobs])
    elev = np.array([j[2] for j in jobs], dtype=float)
    delta = elev - elev_cell
    col = lambda f: np.array([[f(d) for d in j[1]] for j in jobs])  # noqa: E731
    dt = (TEMP_LAPSE_C_PER_100M * delta / 100)[:, None]
    dh = (HUMIDITY_PTS_PER_100M * delta / 100)[:, None]
    tmax = col(lambda d: d.temp_max_c) - dt
    tmin = col(lambda d: d.temp_min_c) - dt
    tavg = col(lambda d: d.temp_avg_c) - dt
    soil = col(lambda d: d.soil_temp_c) - dt
    rain = col(lambda d: d.precipitation_mm)
    hum = np.minimum(100.0, np.maximum(0.0, col(lambda d: d.humidity_pct) - dh))
    wind = col(lambda d: d.wind_kmh)
    t_conv = time.perf_counter()

    # buckets
    def run(factor):
        level = np.full(B, v2.BUCKET_CAPACITY_MM * v2.BUCKET_START_FRACTION)
        out = np.empty((B, n))
        for i in range(n):
            et = (factor * v2.EVAPORATION_RATE * np.maximum(0.0, tavg[:, i])
                  * np.maximum(0.05, 1.15 - hum[:, i] / 100) * (1 + wind[:, i] / v2.WIND_DRYING_KMH))
            level = np.minimum(v2.BUCKET_CAPACITY_MM, np.maximum(0.0, level - et) + rain[:, i])
            out[:, i] = level
        return out
    sun, shade = run(1.0), run(v2.SHADE_EVAPORATION_FACTOR)

    # activation (same lag order as the Python loop, so the sums are the same floats)
    eff = np.maximum(0.0, rain - v2.INTERCEPTION_MM)
    moist = (shade >= v2.BUCKET_CAPACITY_MM * v2.SHADE_MOIST_FRACTION).astype(int)
    mp = np.zeros((B, n + 1), dtype=int)
    mp[:, 1:] = np.cumsum(moist, axis=1)
    cw, cc = np.array(v2._CURVE_WARM), np.array(v2._CURVE_COLD)
    act = np.zeros((B, n))
    warm = np.zeros((B, n), dtype=bool)
    for k in range(n):
        if k:
            warm[:, k] = act[:, max(0, k - v2.WARM_LOOKBACK_DAYS):k].max(axis=1) >= v2.WARM_ACTIVATION
        total = np.zeros(B)
        for lag in range(v2.ACTIVATION_MIN_LAG, v2.ACTIVATION_MAX_LAG + 1):
            e = k - lag
            if e < 0:
                break
            w = np.where(warm[:, e], cw[lag], cc[lag])
            alive = mp[:, k + 1] - mp[:, e + 1]
            total = total + eff[:, e] * w * (alive / lag)
        act[:, k] = np.minimum(100.0, total / v2.ACTIVATION_FULL_MM * 100)

    # the one date asked (k = n - 1): species-independent part
    k = n - 1

    def mean_back(a, days):
        s = np.zeros(B)
        for x in range(max(0, k - days + 1), k + 1):
            s = s + a[:, x]
        return s / min(days, k + 1)
    water = (sun[:, k] + shade[:, k]) / 2
    moistp = np.minimum(100.0, water / v2.BUCKET_CAPACITY_MM * 100)
    soil7, air20, hum7 = mean_back(soil, 7), mean_back(tavg, 20), mean_back(hum, 7)
    heat = np.zeros(B)
    for x in range(k - v2.HEAT_DAYS + 1, k + 1):
        heat = heat + np.maximum(0.0, tmax[:, x] - v2.HEAT_THRESHOLD_C)
    f_heat = np.maximum(v2.FACTOR_FLOOR, 1 - v2.HEAT_PER_DEGREE * heat)
    f_frost = np.ones(B)
    for i in range(v2.FROST_DAYS):
        t = tmin[:, k - i]
        pen = np.where(t < v2.HARD_FROST_C, v2.HARD_FROST_PENALTY, v2.FROST_PENALTY)
        f_frost = np.where(t < 0, np.minimum(f_frost, 1 - pen * math.exp(-i / v2.FROST_DECAY_DAYS)), f_frost)
    shock = np.zeros(B, dtype=bool)
    for lag in range(v2.SHOCK_MIN_LAG, v2.SHOCK_MAX_LAG + 1):
        e = k - lag
        if e < 2:
            continue
        before = np.maximum(tmax[:, e - 1], tmax[:, e - 2])
        hit = np.zeros(B, dtype=bool)
        for x in range(e, min(e + 3, n - 1) + 1):
            hit |= before - tmax[:, x] >= v2.SHOCK_DROP_C
        shock |= (rain[:, e] >= v2.SHOCK_RAIN_MM) & hit
    f_shock = np.where(shock, v2.SHOCK_BONUS, 1.0)
    frost30 = (tmin[:, max(0, k - v2.FROST_NEED_DAYS + 1):k + 1] < 0).any(axis=1)
    windy = wind[:, k - 4:k + 1] >= v2.WINDY_KMH
    h5 = hum[:, k - 4:k + 1]
    season = np.array([v2.season_factor(REF, e) for e in elev])
    base = act[:, k] * (0.5 + 0.5 * moistp / 100)

    # species part: a handful of vector ops per species
    out = np.empty((B, len(species)), dtype=int)
    for s, sp in enumerate(species):
        spread = (sp.temp_max_c - sp.temp_min_c) / 2
        air = 100 * np.exp(-0.5 * ((air20 - sp.temp_opt_c) / (spread + 1)) ** 2)
        soil_s = np.where(soil7 < v2.COLD_SOIL_C, 0.0,
                          100 * np.exp(-0.5 * ((soil7 - sp.temp_opt_c) / (spread + 2)) ** 2))
        temp = v2.AIR_WEIGHT * air + v2.SOIL_WEIGHT * soil_s
        below = sp.humidity_min_pct if sp.humidity_min_pct is not None else v2.DRY_HUMIDITY_PCT
        dry = ((h5 < below) | (windy & (h5 < v2.WINDY_HUMIDITY_PCT))).sum(axis=1)
        f_dry = np.maximum(v2.FACTOR_FLOOR, 1 - v2.DRY_PER_DAY * dry)
        ff = np.ones(B) if sp.needs_frost else f_frost
        needs = np.ones(B)
        if sp.needs_frost:
            needs = needs * np.where(frost30, 1.0, v2.MISSING_FROST_FACTOR)
        if sp.needs_shock:
            needs = needs * np.where(shock, 1.0, v2.MISSING_SHOCK_FACTOR)
        lo, opt = sp.humidity_min_pct, sp.humidity_opt_pct
        if lo is not None and opt is not None and opt > lo:
            fit = np.minimum(1.0, np.maximum(0.0, (hum7 - lo) / (opt - lo)))
            needs = needs * (1 - v2.HUMIDITY_OPT_WEIGHT * (1 - fit))
        sea = season * (1.0 if not sp.months or REF.month in sp.months else v2.OUT_OF_MONTHS_SEASON)
        raw = base * (temp / 100) * (0.4 + 0.6 * sea) * f_dry * ff * f_heat * f_shock * needs * 1.0
        out[:, s] = np.minimum(100, np.floor(raw + 0.5))
    return out, t_conv


t0 = time.perf_counter()
np_scores, t_conv = numpy_layer(jobs, species)
t_np = time.perf_counter() - t0
t_np_math = time.perf_counter() - t_conv

diff = np.abs(np_scores - ref_scores)
print(f"pure Python (today's path): {t_ref:6.2f} s")
print(f"numpy, incl. building arrays from ClimateDay objects: {t_np:6.2f} s  "
      f"(maths only {t_np_math:.2f} s)")
print(f"speed-up: {t_ref / t_np:.0f}x total, {t_ref / t_np_math:.0f}x on the maths")
print(f"scores compared: {diff.size}; different: {(diff > 0).sum()}; max diff: {diff.max()}")
