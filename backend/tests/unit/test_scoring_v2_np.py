"""numpy engine of the v2 index (F4): the same integer as `scoring_v2` for every place, species
and date. `scoring_v2` is the reference; these tests compare, they do not restate the model.
Pure, no DB."""
import math
import random
from datetime import date, timedelta

import pytest

from app.services.elevation_correction import correct_days
from app.services.scoring_v2 import ClimateDay, SpeciesParams, compute_v2_multi
from app.services.scoring_v2_np import NO_SCORE, Place, score_matrix
from tests.unit.test_scoring_v2 import BALANCE_START, load_zone

REF = date(2026, 10, 20)

SPECIES = [
    None,  # the generic model
    SpeciesParams(5.0, 14.0, 22.0, months=(9, 10, 11)),
    SpeciesParams(8.0, 13.0, 19.0, months=(3, 4, 5)),  # out of its months on REF
    SpeciesParams(2.0, 8.0, 15.0, needs_frost=True),
    SpeciesParams(6.0, 15.0, 24.0, needs_shock=True, humidity_min_pct=60.0),
    SpeciesParams(4.0, 12.0, 20.0, humidity_min_pct=50.0, humidity_opt_pct=75.0),
    SpeciesParams(7.0, 16.0, 25.0, fit_parts=(("forest", 0.8), ("soil", 0.9))),
]


def _reference(place: Place, species, ref: date) -> list[int]:
    """What the layers get from scoring_v2 for this place: its days seen from its elevation."""
    days = correct_days(place.days, place.delta_m)
    out = []
    for series in compute_v2_multi(days, place.elevation_m, species, output_from=ref):
        out.append(series[-1].score if series and series[-1].date == ref else NO_SCORE)
    return out


def _synthetic_days(rng: random.Random, n: int, end: date = REF, gaps: int = 0) -> list:
    base = rng.uniform(4, 16)
    days = []
    for i in range(n):
        d = end - timedelta(days=n - 1 - i)
        tavg = base + 6 * math.cos(i / 15) + rng.gauss(0, 3)
        days.append(ClimateDay(
            d, tavg + 5 + rng.gauss(0, 1), tavg - 6 + rng.gauss(0, 2), tavg,
            tavg + rng.gauss(0, 1.5),
            0.0 if rng.random() < 0.6 else rng.expovariate(1 / 12),
            min(100.0, max(20.0, rng.gauss(70, 16))), max(0.0, rng.gauss(15, 10)),
        ))
    for _ in range(gaps):  # missing days inside the window (never the first or the last)
        days.pop(rng.randrange(1, len(days) - 1))
    return days


class TestSameScoresAsScoringV2:
    def test_random_places_with_gaps_short_history_and_shifted_elevations(self):
        rng = random.Random(11)
        places = []
        for c in range(60):
            n = rng.choice([101, 101, 101, 70, 40, 12, 1])
            days = _synthetic_days(rng, n, gaps=rng.choice([0, 0, 1, 4]) if n > 5 else 0)
            elevation = rng.uniform(100, 2300)
            places.append(Place(days, 0.0, elevation))  # the cell's own elevation
            for e in (300, 900, 1500, 2100):
                places.append(Place(days, e - elevation, e))
        got = score_matrix(places, SPECIES, REF)
        for j, place in enumerate(places):
            assert list(got[j]) == _reference(place, SPECIES, REF), j

    def test_the_golden_zones_over_a_season(self):
        for zone in ("zone-003", "zone-030", "zone-201", "zone-202"):
            elevation, days = load_zone(zone)
            days = [d for d in days if d.date >= BALANCE_START]
            refs = [d.date for d in days][40::5]
            for ref in refs:
                place = Place([d for d in days if d.date <= ref], 0.0, elevation)
                got = score_matrix([place], SPECIES, ref)
                assert list(got[0]) == _reference(place, SPECIES, ref), (zone, ref)

    def test_frost_heat_and_shock_are_scored_alike(self):
        rng = random.Random(3)
        places = []
        for _ in range(30):
            days = _synthetic_days(rng, 101)
            # a cold snap, a hot spell and a rain with a sharp drop, at random places
            k = rng.randrange(60, 100)
            days[k] = ClimateDay(days[k].date, 30.0, -3.5, 12.0, 8.0, 15.0, 80.0, 30.0)
            days[k + 1] = ClimateDay(days[k + 1].date, 21.0, -0.5, 9.0, 6.0, 0.0, 85.0, 25.0)
            places.append(Place(days, rng.uniform(-600, 600), rng.uniform(200, 2000)))
        got = score_matrix(places, SPECIES, REF)
        for j, place in enumerate(places):
            assert list(got[j]) == _reference(place, SPECIES, REF), j


class TestNoAnswer:
    def test_a_window_that_stops_before_the_date_has_no_score(self):
        days = _synthetic_days(random.Random(1), 50, end=REF - timedelta(days=2))
        assert (score_matrix([Place(days, 0.0, 800)], SPECIES, REF) == NO_SCORE).all()

    def test_an_empty_window_has_no_score(self):
        assert (score_matrix([Place([], 0.0, 800)], SPECIES, REF) == NO_SCORE).all()

    def test_no_places_or_no_species_is_an_empty_matrix(self):
        assert score_matrix([], SPECIES, REF).shape == (0, len(SPECIES))
        days = _synthetic_days(random.Random(2), 30)
        assert score_matrix([Place(days, 0.0, 800)], [], REF).shape == (1, 0)


@pytest.mark.parametrize("humidity", [100.4, -0.3])
def test_a_humidity_out_of_range_is_left_as_stored_at_the_cells_own_elevation(humidity):
    # correct_day returns the day untouched when the shift is 0: no clamping there
    days = _synthetic_days(random.Random(5), 60)
    days = [ClimateDay(d.date, d.temp_max_c, d.temp_min_c, d.temp_avg_c, d.soil_temp_c,
                       d.precipitation_mm, humidity, d.wind_kmh) for d in days]
    places = [Place(days, 0.0, 800), Place(days, 150.0, 950)]
    got = score_matrix(places, SPECIES, REF)
    for j, place in enumerate(places):
        assert list(got[j]) == _reference(place, SPECIES, REF)


class TestTheLayersGiveTheSameAnswer:
    """The whole answer of both layers, with either engine."""

    def _species(self):
        from tests.unit.test_layer_probability import _sp

        return [
            _sp(),
            _sp(id="warm", temp_opt_c=17.0, temp_min_c=8.0, temp_max_c=25.0),
            _sp(id="generic", temp_min_c=None, temp_opt_c=None, temp_max_c=None),
            _sp(id="high", elevation_min_m=900, elevation_max_m=3000),
            _sp(id="late", fruiting_months=(3,)),
        ]

    def test_over_the_stored_days(self):
        from app.services.layer_probability import excellent_layer, species_layer
        from tests.unit.test_layer_probability import CELLS, REF, TODAY

        species = self._species()
        assert species[2].params is None  # the generic model is among them
        for on in (None, REF - timedelta(days=20), REF - timedelta(days=60)):
            assert excellent_layer(CELLS, TODAY, species, on) == excellent_layer(
                CELLS, TODAY, species, on, engine="numpy")
            for sp in species:
                assert species_layer(CELLS, TODAY, sp, on) == species_layer(
                    CELLS, TODAY, sp, on, engine="numpy"), (sp.id, on)

    def test_over_the_forecast(self):
        from app.services.layer_probability import excellent_layer, species_layer
        from tests.unit.test_layer_forecast import FROM, _cells, _forecast
        from tests.unit.test_point_series import TODAY

        cells, species = _cells(_forecast()), self._species()
        for on in (TODAY, TODAY + timedelta(days=4), TODAY + timedelta(days=9)):
            assert excellent_layer(cells, TODAY, species, on, FROM) == excellent_layer(
                cells, TODAY, species, on, FROM, engine="numpy")
            assert species_layer(cells, TODAY, species[0], on, FROM) == species_layer(
                cells, TODAY, species[0], on, FROM, engine="numpy")
