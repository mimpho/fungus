"""
Probability layer of the interactive map: one species scored over the stored cells.

Pure functions. Every cell is scored like a point of /point/species would be (v2 index with the
species' own thermal range, times the altitude factor), but at the cell's mean elevation: there
is no per-cell DEM or forest cover, so the layer says nothing about forest type and a point inside
the cell can be higher or lower than the cell's mean. A species without thermal range in the
catalogue uses the generic model, as in /point/species.
The reference day can go up to FORECAST_LAYER_DAYS after today: the days from today on come from
the cell's stored forecast (see point_series.forecast_chain), only while it is continuous from
today and recent (FORECAST_MAX_AGE_DAYS). Where it is not, the cell has no score for that day.
The backend returns numbers and codes; the front paints and writes the sentences.
"""
import math
from bisect import bisect_left
from collections.abc import Sequence
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from typing import Any

from app.services.altitude_fit import altitude_fit, zone_band
from app.services.cell_discovery import Grid, build_grid
from app.services.elevation_correction import correct_days, elevation_delta_m
from app.services.forecast_window import FORECAST_LAYER_DAYS as FORECAST_LAYER_DAYS
from app.services.forecast_window import FORECAST_MAX_AGE_DAYS as FORECAST_MAX_AGE_DAYS
from app.services.forecast_window import forecast_fresh_since as forecast_fresh_since
from app.services.forecast_window import forecast_limit, window_fields
from app.services.forest_classes import class_weights_for
from app.services.layer_arrays import CellArrays, CellDays, prepare_arrays
from app.services.point_series import prepare_climate
from app.services.point_species import SpeciesRecord
from app.services.scoring_v2 import compute_v2_multi, compute_v2_series, round_half_up
from app.services.scoring_v2_np import NO_SCORE, Place, score_matrix
from app.services.substrate_classes import SUBSTRATE_CLASSES, ph_fit
from app.services.zone_scores import V2_WINDOW_DAYS

HISTORY_MARGIN_DAYS = 7  # a few days more than the model's window, so no day is cut

# Relief bands. A cell is ~8 x 11 km and in a mountain region it spans hundreds of metres, so its
# mean elevation hides where a species can fruit. Each cell is also scored at fixed elevations
# (multiples of BAND_STEP_M, the same for every cell), with the climate shifted to each one; the
# map then gives every pixel the score of its own elevation (read from a DEM that is never drawn).
BAND_STEP_M = 300
# How far from the cell's mean elevation a pixel may lie. A stand-in until the DEM gives each
# cell's real range; it keeps the bands that are scored to a handful per cell.
BAND_SPREAD_M = 900

# Which code scores the layers (settings.scoring_engine): "python" is scoring_v2, the reference;
# "numpy" is scoring_v2_np, the same scores worked out over arrays (F4 of the free speed plan).
ENGINES = ("python", "numpy")


@dataclass(frozen=True)
class CellClimate:
    """A stored cell with its daily rows (any objects with the climate_cell_history columns)."""

    id: str
    lat: float
    lon: float
    elevation_m: float
    rows: Sequence[Any]


def _classes(sp) -> list[str] | None:
    """Forest classes a species fits (its keys in `forest_class_weights`); None = unjudged."""
    weights = class_weights_for(sp.forest_types, sp.forest_affinity)
    return None if weights is None else list(weights)


def history_start(today: date, on: date | None) -> date:
    """First day of history worth reading to score `on` (default: the last day with data)."""
    return min(on or today, today) - timedelta(days=V2_WINDOW_DAYS + HISTORY_MARGIN_DAYS)


def _real_last(days: Sequence[Any] | CellDays, today: date) -> date:
    """Last observed day of a prepared climate (the forecast, if any, comes after it)."""
    if isinstance(days, CellDays):
        return days.dates[bisect_left(days.dates, today) - 1]
    return max(d.date for d in days if d.date < today)


def _last_date(days: Sequence[Any] | CellDays) -> date:
    return days.dates[-1] if isinstance(days, CellDays) else days[-1].date


def _reference(
    prepared: dict, today: date, on: date | None
) -> tuple[date | None, date | None, date | None]:
    """(reference day, last observed day, last day any cell can be scored) over the prepared
    cells. The reference is `on` limited to the last scorable day; without `on`, the last
    observed day, as before the forecast existed."""
    ready = [p[0] for p in prepared.values() if p is not None]
    if not ready:
        return None, None, None
    last = max(_real_last(days, today) for days in ready)
    reach = max(_last_date(days) for days in ready)
    return (min(on, reach) if on else last), last, reach


def reference_dates(
    cells: Sequence[CellClimate], today: date, fresh_since: datetime | None = None
) -> tuple[date | None, date | None]:
    """(last observed day, last day that can be asked) as a layer's answer reports them, from
    cells that carry at least the recent days: all a stored answer needs to say about `today`."""
    limit = forecast_limit(today)
    prepared = {
        c.id: prepare_climate(c.rows, today, c.elevation_m, None, limit, fresh_since)
        for c in cells
    }
    _, last, reach = _reference(prepared, today, None)
    return last, reach


def band_elevations(
    cell_elevation_m: float, spread_m: float = BAND_SPREAD_M, step_m: int = BAND_STEP_M
) -> list[int]:
    """Elevations (multiples of `step_m`, never below sea level) within `spread_m` of the cell's
    mean. The grid is absolute so neighbouring cells share their bands."""
    low = max(0, math.ceil((cell_elevation_m - spread_m) / step_m) * step_m)
    high = math.floor((cell_elevation_m + spread_m) / step_m) * step_m
    return list(range(low, high + 1, step_m))


def _prepare(
    c: CellClimate,
    today: date,
    elevation_m: float | None,
    ref: date | None,
    fresh_since: datetime | None,
):
    """The cell's climate at `elevation_m`, with the forecast when `ref` is not an observed day."""
    until = forecast_limit(today) if ref is None or ref >= today else None
    return prepare_climate(c.rows, today, c.elevation_m, elevation_m, until, fresh_since)


def _cell_window(prepared, ref: date) -> list | None:
    """The days of a cell's prepared climate (at its own elevation) that the model reads for the
    date `ref`. Done once per cell: every elevation band of the cell shifts the same days."""
    if prepared is None:
        return None
    start = ref - timedelta(days=V2_WINDOW_DAYS)
    if isinstance(prepared[0], CellDays):
        return prepared[0].window(start, ref)
    return [d for d in prepared[0] if start <= d.date <= ref]


def _prepared(
    cells: Sequence[CellClimate], today: date, fresh_since: datetime | None, engine: str
) -> dict:
    """Each cell's usable climate at its own elevation, with the forecast (None without observed
    days): ClimateDay lists for the Python engine; `layer_arrays.CellDays` for the numpy one,
    from the cell's `CellArrays` (or from its rows, converted)."""
    limit = forecast_limit(today)
    if engine != "numpy":
        return {
            c.id: prepare_climate(c.rows, today, c.elevation_m, None, limit, fresh_since)
            for c in cells
        }
    out = {}
    for c in cells:
        arrays = c.rows if isinstance(c.rows, CellArrays) else CellArrays.from_rows(c.rows)
        days = prepare_arrays(arrays, today, limit, fresh_since)
        out[c.id] = None if days is None else (days, c.elevation_m)
    return out


def _at_elevation(c: CellClimate, window: list, elevation_m: float) -> list:
    """The cell's window seen from `elevation_m` (the same days when it is the cell's own)."""
    return correct_days(window, elevation_delta_m(elevation_m, c.elevation_m))


def _score_at(
    c: CellClimate,
    today: date,
    sp: SpeciesRecord,
    ref: date,
    elevation_m: float,
    fresh_since: datetime | None = None,
    window: list | None = None,
) -> tuple[int | None, bool]:
    """Score of the species in the cell's climate seen from `elevation_m`, and whether the
    species reaches that altitude at all. (None, True) when there is no model answer.

    `window` is the cell's `_cell_window` when the caller has it; without it the climate is
    prepared here (the same answer, slower when asked for many bands)."""
    fit = altitude_fit(zone_band(round(elevation_m), None, None),
                       sp.elevation_min_m, sp.elevation_max_m)
    if not fit.compatible:
        return None, False
    if window is None:
        prepared = _prepare(c, today, elevation_m, ref, fresh_since)
        if prepared is None:
            return None, True
        corrected, elevation = prepared
        window = [d for d in corrected if ref - timedelta(days=V2_WINDOW_DAYS) <= d.date <= ref]
    else:
        corrected, elevation = _at_elevation(c, window, elevation_m), elevation_m
        window = corrected
    series = compute_v2_series(window, elevation, sp.params, output_from=ref)
    if not series or series[-1].date != ref:
        return None, True
    return min(100, round_half_up(series[-1].score * fit.score_factor)), True


def _raw_scores(
    cells: Sequence[CellClimate], prepared: dict, ref: date, params: Sequence
) -> dict:
    """The numpy engine's v2 scores (before the altitude factor) of `params` at every cell's mean
    elevation ("mean", id) and at each of its bands ("band", id, elevation), on `ref`: one
    pass over every place of the layer instead of one model run per place."""
    places, keys = [], []
    for c in cells:
        window = _cell_window(prepared[c.id], ref)
        if window is None:
            continue
        places.append(Place(window, elevation_delta_m(c.elevation_m, c.elevation_m),
                            c.elevation_m))
        keys.append(("mean", c.id))
        for e in band_elevations(c.elevation_m):
            places.append(Place(window, elevation_delta_m(e, c.elevation_m), e))
            keys.append(("band", c.id, e))
    return dict(zip(keys, score_matrix(places, params, ref), strict=True))


def _fitted(
    raw: int, sp: SpeciesRecord, elevation_m: float, fits: dict
) -> tuple[int | None, bool]:
    """A raw score of the numpy engine as `_score_at` returns it: times the altitude factor, or
    (None, False) where the species does not reach the elevation. `fits` remembers the altitude
    fit per (species, rounded elevation) over one layer."""
    key = (sp.id, round(elevation_m))
    if key not in fits:
        fits[key] = altitude_fit(zone_band(key[1], None, None),
                                 sp.elevation_min_m, sp.elevation_max_m)
    fit = fits[key]
    if not fit.compatible:
        return None, False
    if raw == NO_SCORE:
        return None, True
    return min(100, round_half_up(int(raw) * fit.score_factor)), True


def prepared_climate(
    cells: Sequence[CellClimate], today: date, fresh_since: datetime | None, engine: str
) -> dict:
    """Each cell's usable climate, prepared once for several dates (see `_prepared`)."""
    return _prepared(cells, today, fresh_since, engine)


def mean_scores_np(
    cells: Sequence[CellClimate],
    prepared: dict,
    ref: date,
    species: Sequence[SpeciesRecord],
    in_season: Sequence[bool],
) -> dict[str, list[int | None]]:
    """`scores_at_many` at each cell's mean elevation on `ref`, with the numpy engine, for every
    cell whose climate reaches `ref` (`prepared` from `prepared_climate(..., "numpy")`): one pass
    over all the cells. Cells without climate are left out."""
    todo = [i for i, season in enumerate(in_season) if season]
    kept, places = [], []
    for c in cells:
        window = _cell_window(prepared[c.id], ref)
        if window is None:
            continue
        kept.append(c)
        places.append(Place(window, 0.0, c.elevation_m))
    raw = score_matrix(places, [species[i].params for i in todo], ref)
    fits: dict = {}
    out = {}
    for row, c in zip(raw, kept, strict=True):
        scores: list[int | None] = [None] * len(species)
        for col, i in enumerate(todo):
            scores[i] = _fitted(row[col], species[i], c.elevation_m, fits)[0]
        out[c.id] = scores
    return out

def cell_dict(cell: CellClimate, grid: Grid | None, **fields) -> dict:
    return {
        "id": cell.id,
        "lat": cell.lat,
        "lon": cell.lon,
        "half_lat": None if grid is None else round(grid.half_lat, 5),
        "half_lon": None if grid is None else round(grid.half_lon(cell.lat), 5),
        "elevation_m": round(cell.elevation_m),
        **fields,
    }


def species_layer(
    cells: Sequence[CellClimate],
    today: date,
    sp: SpeciesRecord,
    on: date | None = None,
    fresh_since: datetime | None = None,
    engine: str = "python",
) -> dict:
    """Score of `sp` in every cell on a date (default: the last day with data; up to
    FORECAST_LAYER_DAYS after `today`, from the stored forecast).

    Each cell has `status`: "scored" (score 0-100 at the cell's mean elevation), "altitude" (the
    species does not reach that elevation, no score) or "no_data", and `bands`: [[elevation_m,
    score], ...] at the elevations the species does reach inside the cell (see BAND_STEP_M).
    Out of the species' fruiting months the cells are still scored, as the observed zone scores
    them (the model's season factor ×0.3), and `in_season` is false so the map shows them dimmed
    (decided 2026-12-09: an empty map read as the species vanishing). `engine` is one of
    ENGINES: the same answer from either."""
    prepared = _prepared(cells, today, fresh_since, engine)
    ref, last_data, reach = _reference(prepared, today, on)

    in_season = ref is not None and (not sp.fruiting_months or ref.month in sp.fruiting_months)
    raw = _raw_scores(cells, prepared, ref, [sp.params]) if engine == "numpy" and ref is not None \
        else None
    fits: dict = {}
    grid = build_grid((c.lat, c.lon) for c in cells)
    out = []
    for c in cells:
        if prepared[c.id] is None or ref is None:
            out.append(cell_dict(c, grid, status="no_data", score=None, bands=[]))
            continue
        if raw is not None:
            score, reaches = _fitted(raw[("mean", c.id)][0], sp, c.elevation_m, fits)
        else:
            window = _cell_window(prepared[c.id], ref)
            score, reaches = _score_at(c, today, sp, ref, c.elevation_m, fresh_since, window)
        status = "scored" if score is not None else ("altitude" if not reaches else "no_data")
        bands = []
        for e in band_elevations(c.elevation_m):
            if raw is not None:
                band_score, _ = _fitted(raw[("band", c.id, e)][0], sp, e, fits)
            else:
                band_score, _ = _score_at(c, today, sp, ref, e, fresh_since, window)
            if band_score is not None:
                bands.append([e, band_score])
        out.append(cell_dict(c, grid, status=status, score=score, bands=bands))

    return {
        "species": {
            "id": sp.id,
            "scientific_name": sp.scientific_name,
            "fruiting_months": list(sp.fruiting_months),
            "elevation_min_m": sp.elevation_min_m,
            "elevation_max_m": sp.elevation_max_m,
            "generic_model": sp.params is None,
            # forest classes it fits (forest_classes.py); None = the forest cannot judge it
            "forest_classes": _classes(sp),
            # weight of each of them (1 unless the species has a forest_affinity), same keys
            "forest_class_weights": class_weights_for(sp.forest_types, sp.forest_affinity),
            # how well its soil pH range fits each substrate class (in that order); None = unknown
            "substrate_classes": list(SUBSTRATE_CLASSES),
            "substrate_factors": ph_fit(sp.ph_min, sp.ph_max),
        },
        **window_fields(ref, last_data, reach, today, on),
        "in_season": bool(in_season),
        "band_step_m": BAND_STEP_M,
        "cells": out,
    }


# ── All the excellent edibles at once ─────────────────────────────────────────

def scores_at_many(
    c: CellClimate,
    today: date,
    species: Sequence[SpeciesRecord],
    ref: date,
    elevation_m: float,
    in_season: Sequence[bool],
    fresh_since: datetime | None = None,
    window: list | None = None,
) -> list[int | None]:
    """`_score_at` for several species at one elevation: one climate preparation and one pass
    over the part of the model that does not depend on the species. None for each species that
    does not reach the elevation, is out of season or has no answer. `window` as in `_score_at`."""
    out: list[int | None] = [None] * len(species)
    band = zone_band(round(elevation_m), None, None)
    fits = {
        i: altitude_fit(band, sp.elevation_min_m, sp.elevation_max_m)
        for i, sp in enumerate(species) if in_season[i]
    }
    todo = [i for i, fit in fits.items() if fit.compatible]
    if not todo:
        return out
    if window is None:
        prepared = _prepare(c, today, elevation_m, ref, fresh_since)
        if prepared is None:
            return out
        corrected, elevation = prepared
        days = [d for d in corrected if ref - timedelta(days=V2_WINDOW_DAYS) <= d.date <= ref]
    else:
        days, elevation = _at_elevation(c, window, elevation_m), elevation_m
    series = compute_v2_multi(days, elevation, [species[i].params for i in todo], output_from=ref)
    for i, rows in zip(todo, series, strict=True):
        if rows and rows[-1].date == ref:
            out[i] = min(100, round_half_up(rows[-1].score * fits[i].score_factor))
    return out


def excellent_layer(
    cells: Sequence[CellClimate],
    today: date,
    species: Sequence[SpeciesRecord],
    on: date | None = None,
    fresh_since: datetime | None = None,
    engine: str = "python",
) -> dict:
    """The scores of every given species (the excellent edibles) in every cell on a date, for the
    map to average where more than one grows: per cell, `score` (at its mean elevation) and
    `bands` ([[elevation_m, [score per species]], ...]), each list in the order of `species`
    and null where a species does not reach, is out of season or has no answer. Each species
    carries what the client needs to judge a pixel's forest and soil, as in `species_layer`.
    `engine` is one of ENGINES: the same answer from either."""
    prepared = _prepared(cells, today, fresh_since, engine)
    ref, last_data, reach = _reference(prepared, today, on)
    in_season = [
        ref is not None and (not sp.fruiting_months or ref.month in sp.fruiting_months)
        for sp in species
    ]
    grid = build_grid((c.lat, c.lon) for c in cells)
    none = [None] * len(species)
    raw = None
    if engine == "numpy" and any(in_season):
        todo = [i for i, season in enumerate(in_season) if season]
        raw = _raw_scores(cells, prepared, ref, [species[i].params for i in todo])
        column = {i: col for col, i in enumerate(todo)}
        fits: dict = {}

        def many(key, elevation_m):
            row = raw[key]
            return [
                _fitted(row[column[i]], sp, elevation_m, fits)[0] if in_season[i] else None
                for i, sp in enumerate(species)
            ]
    out = []
    for c in cells:
        if prepared[c.id] is None or not any(in_season):
            out.append(cell_dict(c, grid, status="no_data", score=none, bands=[]))
            continue
        if raw is not None:
            mean = many(("mean", c.id), c.elevation_m)
        else:
            window = _cell_window(prepared[c.id], ref)
            mean = scores_at_many(
                c, today, species, ref, c.elevation_m, in_season, fresh_since, window)
        bands = []
        for e in band_elevations(c.elevation_m):
            if raw is not None:
                scores = many(("band", c.id, e), e)
            else:
                scores = scores_at_many(c, today, species, ref, e, in_season, fresh_since, window)
            if any(v is not None for v in scores):
                bands.append([e, scores])
        status = "scored" if any(v is not None for v in mean) else (
            "altitude" if not bands else "no_data")
        out.append(cell_dict(c, grid, status=status, score=mean, bands=bands))
    return {
        "species": [
            {
                "id": sp.id,
                "scientific_name": sp.scientific_name,
                "elevation_min_m": sp.elevation_min_m,
                "elevation_max_m": sp.elevation_max_m,
                "in_season": bool(in_season[i]),
                "forest_classes": _classes(sp),
                "forest_class_weights": class_weights_for(sp.forest_types, sp.forest_affinity),
                "substrate_factors": ph_fit(sp.ph_min, sp.ph_max),
            }
            for i, sp in enumerate(species)
        ],
        "substrate_classes": list(SUBSTRATE_CLASSES),
        **window_fields(ref, last_data, reach, today, on),
        "in_season": bool(any(in_season)),
        "band_step_m": BAND_STEP_M,
        "cells": out,
    }
