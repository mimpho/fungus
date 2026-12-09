"""numpy engine of the v2 index for the map's layers: the score of many (cell, elevation) places
and several species on one date, at once. F4 of memory/observatory-free-speed-plan.md.

It is `scoring_v2` (the reference: same constants, same model), written over arrays: one row per
place, one column per day, and the species as a short loop over vector operations. The scores
must be the same integers, so every float is worked out in the order `scoring_v2` does it:
sums from the left, the same products, the elevation correction before the gaps are filled. The
two exponentials (the temperature bells and the frost decay) go through `math.exp` one by one,
because `numpy.exp` may round the last bit differently from one machine to another.

Only scores: the last day of each window for the layers (`score_matrix`), every day of a long
series for the curve of the day bar (`score_series`). No factors, no pending rains, no
`estimated` flag (neither shows them); those stay in `scoring_v2`.
"""
from __future__ import annotations

import math
from collections.abc import Sequence
from dataclasses import dataclass
from datetime import date, timedelta

import numpy as np

from app.services import scoring_v2 as v2
from app.services.elevation_correction import HUMIDITY_PTS_PER_100M, TEMP_LAPSE_C_PER_100M
from app.services.layer_arrays import FIELDS, CellDays
from app.services.scoring_v2 import ClimateDay, SpeciesParams

NO_SCORE = -1  # no model answer for the place (no day, or the window does not reach the date)

_TEMPS = ("temp_max_c", "temp_min_c", "temp_avg_c", "soil_temp_c")


@dataclass(frozen=True)
class Place:
    """One place to score: the cell's days (at the cell's own elevation, up to the date asked,
    gaps allowed; a list of ClimateDay or a layer_arrays.CellDays), how many metres above the
    cell's mean it is seen from, and the elevation its season is judged at. Places of one cell
    share the same `days`."""

    days: Sequence[ClimateDay] | CellDays
    delta_m: float
    elevation_m: float | None


def score_matrix(
    places: Sequence[Place], species: Sequence[SpeciesParams | None], ref: date
) -> np.ndarray:
    """The v2 score (0-100) of every species at every place on `ref`, as `compute_v2_multi` gives
    it for that place's days seen from its elevation: shape (places, species), NO_SCORE where
    there is no answer. A None species is the generic model."""
    out = np.full((len(places), len(species)), NO_SCORE, dtype=np.int64)
    if not places or not species:
        return out
    # The days of each cell, read once however many places share them
    calendars: dict[int, _Calendar | None] = {}
    groups: dict[int, list[int]] = {}  # number of days of the window -> places
    for j, place in enumerate(places):
        key = id(place.days)
        if key not in calendars:
            calendars[key] = _Calendar.of(place.days, ref)
        cal = calendars[key]
        if cal is not None:
            groups.setdefault(cal.n, []).append(j)
    for idx in groups.values():
        arrays = _arrays([places[j] for j in idx], [calendars[id(places[j].days)] for j in idx])
        climate = _Climate.of(arrays)
        season = _Season([places[j].elevation_m for j in idx])
        out[idx] = _scores(climate, climate.n - 1, ref, season.on(ref), species)
    return out


def score_series(
    places: Sequence[Place], species: SpeciesParams | None, output_from: date
) -> list[tuple[list[date], np.ndarray]]:
    """`compute_v2_series(days seen from the place's elevation, elevation, species, output_from)`
    for every place: per place, the days from `output_from` to its last one (the gaps filled) and
    the score of each. ([], empty) for a place without days. The days of a place start where its
    history starts, so its warm state is the one `compute_v2_series` builds over them."""
    out: list[tuple[list[date], np.ndarray]] = [([], np.empty(0, dtype=np.int64))] * len(places)
    groups: dict[tuple[date, int], list[int]] = {}  # (first day, number of days) -> places
    calendars: dict[int, _Calendar] = {}
    for j, place in enumerate(places):
        if not len(place.days):
            continue
        last = place.days.dates[-1] if isinstance(place.days, CellDays) else max(
            d.date for d in place.days)
        cal = _Calendar.of(place.days, last)
        calendars[j] = cal
        groups.setdefault((last - timedelta(days=cal.n - 1), cal.n), []).append(j)
    for (first, n), idx in groups.items():
        climate = _Climate.of(_arrays([places[j] for j in idx], [calendars[j] for j in idx]))
        season = _Season([places[j].elevation_m for j in idx])
        start = max(0, (output_from - first).days)
        dates = [first + timedelta(days=k) for k in range(start, n)]
        scores = np.empty((len(idx), len(dates)), dtype=np.int64)
        for col, k in enumerate(range(start, n)):
            scores[:, col] = _scores(climate, k, dates[col], season.on(dates[col]), [species])[:, 0]
        for row, j in enumerate(idx):
            out[j] = (dates, scores[row])
    return out


# ── The days of a cell as arrays, gaps filled as fill_gaps does ───────────────


@dataclass(frozen=True)
class _Calendar:
    """A cell's window: its real days as arrays and, for every day from the first to `ref`,
    where its value comes from (a real day, or the mean of the real days around a gap)."""

    n: int
    values: dict[str, np.ndarray]  # field -> its value on each real day, in date order
    real: np.ndarray  # (n,) bool: the day exists
    at: np.ndarray  # (n,) index of the real day (real days)
    prev: np.ndarray  # (n,) real day before the gap (filled days)
    next: np.ndarray  # (n,) real day after the gap (filled days)

    @classmethod
    def of(cls, days: Sequence[ClimateDay] | CellDays, ref: date) -> _Calendar | None:
        if isinstance(days, CellDays):  # already one per date, in order
            dates, values = days.dates, days.values
        else:
            by_date: dict[date, ClimateDay] = {}
            for d in days:
                by_date[d.date] = d
            dates = sorted(by_date)
            ordered = [by_date[k] for k in dates]
            values = {
                f: np.array([getattr(d, f) for d in ordered], dtype=float) for f in FIELDS
            }
        if not dates or dates[-1] != ref:
            return None  # compute_v2_series gives nothing for `ref`
        first = dates[0]
        n = (ref - first).days + 1
        positions = [(d - first).days for d in dates]
        real = np.zeros(n, dtype=bool)
        real[positions] = True
        at = np.zeros(n, dtype=np.int64)
        at[positions] = np.arange(len(dates))
        # the real day before / after each day: a running max / a running min from the right
        last_real = np.where(real, np.arange(n), -1)
        prev_pos = np.maximum.accumulate(last_real)
        next_real = np.where(real, np.arange(n), n)
        next_pos = np.minimum.accumulate(next_real[::-1])[::-1]
        rank = np.cumsum(real) - 1  # index of the real day at or before each position
        prev = rank[prev_pos]
        next_ = np.minimum(rank[np.minimum(next_pos, n - 1)], len(dates) - 1)
        return cls(n, values, real, at, prev, next_)


def _arrays(places: list[Place], cals: list[_Calendar]) -> dict[str, np.ndarray]:
    """(places, days) arrays of every field, each place's days corrected to its elevation and
    then gap-filled, in that order, as correct_days and fill_gaps do."""
    rows: dict[str, list[np.ndarray]] = {f: [] for f in (*_TEMPS, "rain", "hum", "wind")}
    for place, cal in zip(places, cals, strict=True):
        delta = place.delta_m
        corrected = {}
        if delta == 0:  # correct_day returns the day untouched (humidity not clamped either)
            for f in _TEMPS:
                corrected[f] = cal.values[f]
            corrected["hum"] = cal.values["humidity_pct"]
        else:
            dt = TEMP_LAPSE_C_PER_100M * delta / 100
            dh = HUMIDITY_PTS_PER_100M * delta / 100
            for f in _TEMPS:
                corrected[f] = cal.values[f] - dt
            corrected["hum"] = np.minimum(100.0, np.maximum(0.0, cal.values["humidity_pct"] - dh))
        corrected["wind"] = cal.values["wind_kmh"]
        for f, v in corrected.items():
            rows[f].append(np.where(cal.real, v[cal.at], (v[cal.prev] + v[cal.next]) / 2))
        rows["rain"].append(np.where(cal.real, cal.values["precipitation_mm"][cal.at], 0.0))
    return {f: np.vstack(v) for f, v in rows.items()}


# ── The model ─────────────────────────────────────────────────────────────────


def _buckets(tavg, hum, wind, rain) -> tuple[np.ndarray, np.ndarray]:
    b, n = tavg.shape

    def run(factor: float) -> np.ndarray:
        level = np.full(b, v2.BUCKET_CAPACITY_MM * v2.BUCKET_START_FRACTION)
        out = np.empty((b, n))
        for i in range(n):
            et = (
                factor
                * v2.EVAPORATION_RATE
                * np.maximum(0.0, tavg[:, i])
                * np.maximum(0.05, 1.15 - hum[:, i] / 100)
                * (1 + wind[:, i] / v2.WIND_DRYING_KMH)
            )
            level = np.minimum(v2.BUCKET_CAPACITY_MM, np.maximum(0.0, level - et) + rain[:, i])
            out[:, i] = level
        return out

    return run(1.0), run(v2.SHADE_EVAPORATION_FACTOR)


def _activation(rain, shade) -> np.ndarray:
    """Activation of every day, with the warm state of the days before it, as
    scoring_v2._activation."""
    b, n = rain.shape
    eff = np.maximum(0.0, rain - v2.INTERCEPTION_MM)
    moist = (shade >= v2.BUCKET_CAPACITY_MM * v2.SHADE_MOIST_FRACTION).astype(np.int64)
    moist_prefix = np.zeros((b, n + 1), dtype=np.int64)
    moist_prefix[:, 1:] = np.cumsum(moist, axis=1)
    warm_curve, cold_curve = np.array(v2._CURVE_WARM), np.array(v2._CURVE_COLD)
    act = np.zeros((b, n))
    warm = np.zeros((b, n), dtype=bool)
    for k in range(n):
        if k:
            recent = act[:, max(0, k - v2.WARM_LOOKBACK_DAYS):k]
            warm[:, k] = recent.max(axis=1) >= v2.WARM_ACTIVATION
        total = np.zeros(b)
        for lag in range(v2.ACTIVATION_MIN_LAG, v2.ACTIVATION_MAX_LAG + 1):
            e = k - lag
            if e < 0:
                break
            w = np.where(warm[:, e], warm_curve[lag], cold_curve[lag])
            alive = moist_prefix[:, k + 1] - moist_prefix[:, e + 1]
            # a zero term leaves the sum as it is, as the skipped terms of scoring_v2 do
            total = total + eff[:, e] * w * (alive / lag)
        act[:, k] = np.minimum(100.0, total / v2.ACTIVATION_FULL_MM * 100)
    return act


def _mean_back(a: np.ndarray, k: int, days: int) -> np.ndarray:
    """scoring_v2._mean_back for every row: summed from the left, then divided."""
    first = max(0, k - days + 1)
    total = np.zeros(a.shape[0])
    for x in range(first, k + 1):
        total = total + a[:, x]
    return total / (k + 1 - first)


def _bell(x: np.ndarray, optimum: float, sigma: float) -> np.ndarray:
    """scoring_v2.bell element by element: the same float for every x."""
    z = ((x - optimum) / sigma).tolist()
    return np.array([100 * math.exp(-0.5 * v ** 2) for v in z])


@dataclass(frozen=True)
class _Climate:
    """The arrays of a group of places, with what the model works out from the climate alone over
    every day (the soil buckets and the activation): what any day's score reads."""

    a: dict[str, np.ndarray]
    sun: np.ndarray
    shade: np.ndarray
    act: np.ndarray
    n: int

    @classmethod
    def of(cls, a: dict[str, np.ndarray]) -> _Climate:
        sun, shade = _buckets(a["temp_avg_c"], a["hum"], a["wind"], a["rain"])
        return cls(a, sun, shade, _activation(a["rain"], shade), a["temp_avg_c"].shape[1])


class _Season:
    """season_factor of each place on a day. It depends on the elevation only through its band,
    so it is worked out once per band and day (the same float)."""

    def __init__(self, elevations: Sequence[float | None]):
        bands = [v2.season_band(e) for e in elevations]
        self._first = {}  # band -> an elevation of it
        for band, e in zip(bands, elevations, strict=True):
            self._first.setdefault(band, e)
        order = list(self._first)
        self._index = np.array([order.index(band) for band in bands], dtype=np.int64)

    def on(self, day: date) -> np.ndarray:
        by_band = np.array([v2.season_factor(day, e) for e in self._first.values()])
        return by_band[self._index]


def _scores(
    climate: _Climate,
    k: int,
    day: date,
    season: np.ndarray,
    species: Sequence[SpeciesParams | None],
) -> np.ndarray:
    """The score of every species at every place of the group on day index `k` (`day`), as
    scoring_v2._series gives it for that day: shape (places, species)."""
    a = climate.a
    tmax, tmin, tavg, soil = a["temp_max_c"], a["temp_min_c"], a["temp_avg_c"], a["soil_temp_c"]
    rain, hum, wind = a["rain"], a["hum"], a["wind"]
    b, n = tavg.shape
    sun, shade = climate.sun, climate.shade
    act = climate.act[:, k]
    water = (sun[:, k] + shade[:, k]) / 2
    moist = np.minimum(100.0, water / v2.BUCKET_CAPACITY_MM * 100)
    soil_7d = _mean_back(soil, k, v2.SOIL_TEMP_DAYS)
    air_20d = _mean_back(tavg, k, v2.AIR_TEMP_DAYS)
    humidity_7d = _mean_back(hum, k, v2.HUMIDITY_DAYS)

    heat = np.zeros(b)
    for x in range(max(0, k - v2.HEAT_DAYS + 1), k + 1):
        heat = heat + np.maximum(0.0, tmax[:, x] - v2.HEAT_THRESHOLD_C)
    f_heat = np.maximum(v2.FACTOR_FLOOR, 1 - v2.HEAT_PER_DEGREE * heat)

    f_frost = np.ones(b)
    for i in range(min(v2.FROST_DAYS, k + 1)):
        t = tmin[:, k - i]
        penalty = np.where(t < v2.HARD_FROST_C, v2.HARD_FROST_PENALTY, v2.FROST_PENALTY)
        decay = math.exp(-i / v2.FROST_DECAY_DAYS)
        f_frost = np.where(t < 0, np.minimum(f_frost, 1 - penalty * decay), f_frost)

    shock = np.zeros(b, dtype=bool)
    for lag in range(v2.SHOCK_MIN_LAG, v2.SHOCK_MAX_LAG + 1):
        e = k - lag
        if e < 2:
            continue
        before = np.maximum(tmax[:, e - 1], tmax[:, e - 2])
        drop = np.zeros(b, dtype=bool)
        for x in range(e, min(e + 3, n - 1) + 1):
            drop |= before - tmax[:, x] >= v2.SHOCK_DROP_C
        shock |= (rain[:, e] >= v2.SHOCK_RAIN_MM) & drop
    f_shock = np.where(shock, v2.SHOCK_BONUS, 1.0)

    frost_30d = (tmin[:, max(0, k - v2.FROST_NEED_DAYS + 1):k + 1] < 0).any(axis=1)
    last5 = slice(max(0, k - v2.DRY_DAYS + 1), k + 1)
    hum5, windy5 = hum[:, last5], wind[:, last5] >= v2.WINDY_KMH
    base = act * (0.5 + 0.5 * moist / 100)

    out = np.empty((b, len(species)), dtype=np.int64)
    for s, sp in enumerate(species):
        if sp is not None:
            t_opt = sp.temp_opt_c
            spread = (sp.temp_max_c - sp.temp_min_c) / 2
            air_sigma, soil_sigma = spread + 1, spread + 2
        else:
            t_opt = v2.GENERIC_TEMP_OPT_C
            air_sigma, soil_sigma = v2.GENERIC_AIR_SIGMA, v2.GENERIC_SOIL_SIGMA
        air_score = _bell(air_20d, t_opt, air_sigma)
        soil_score = np.where(soil_7d < v2.COLD_SOIL_C, 0.0, _bell(soil_7d, t_opt, soil_sigma))
        temp = v2.AIR_WEIGHT * air_score + v2.SOIL_WEIGHT * soil_score

        dry_below = (
            sp.humidity_min_pct
            if sp is not None and sp.humidity_min_pct is not None
            else v2.DRY_HUMIDITY_PCT
        )
        dry = ((hum5 < dry_below) | (windy5 & (hum5 < v2.WINDY_HUMIDITY_PCT))).sum(axis=1)
        f_dry = np.maximum(v2.FACTOR_FLOOR, 1 - v2.DRY_PER_DAY * dry)

        frost = f_frost
        needs = np.ones(b)
        fit = 1.0
        sp_season = season
        if sp is not None:
            if sp.needs_frost:
                frost = np.ones(b)  # frost is what it waits for, not a setback
                needs = needs * np.where(frost_30d, 1.0, v2.MISSING_FROST_FACTOR)
            if sp.needs_shock:
                needs = needs * np.where(shock, 1.0, v2.MISSING_SHOCK_FACTOR)
            low, opt = sp.humidity_min_pct, sp.humidity_opt_pct
            if low is not None and opt is not None and opt > low:
                h_fit = np.minimum(1.0, np.maximum(0.0, (humidity_7d - low) / (opt - low)))
                needs = needs * (1 - v2.HUMIDITY_OPT_WEIGHT * (1 - h_fit))
            if sp.months and day.month not in sp.months:
                sp_season = season * v2.OUT_OF_MONTHS_SEASON
            fit = sp.fit_factor
        m = 0.4 + 0.6 * sp_season

        raw = (
            base * (temp / 100) * m * f_dry * frost * f_heat * f_shock * needs * fit
        )
        out[:, s] = np.minimum(100, np.floor(raw + 0.5))
    return out
