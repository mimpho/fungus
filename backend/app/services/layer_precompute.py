"""The species whose answers are precomputed, and when.

The excellent edibles are stored together for every date (layer_answer_path). One species alone
is stored when someone asks for it, up to a cap, except these: the ones people look at most, in
the (at most four) months they fruit. Their answers are worked out ahead (the start-up warm-up
for the newest day, scripts/perf/backfill-answers.mjs for the past) and the cap leaves them alone:
about 11 KB a date, 1.3 MB a species and year. Outside its months a species is still scored
(dimmed on the map, `in_season` false; since 2026-12-09), but those dates are not worked out
ahead: the first visit computes and stores them, under the cap.

The list lives in app/data/precomputed_species.json, which the backfill script reads too.
"""
import json
from collections.abc import Iterator
from datetime import date, timedelta
from pathlib import Path

_FILE = Path(__file__).resolve().parent.parent / "data" / "precomputed_species.json"

PRECOMPUTED: dict[str, tuple[int, ...]] = {
    species_id: tuple(item["months"])
    for species_id, item in json.loads(_FILE.read_text(encoding="utf-8")).items()
}


def in_window(species_id: str, on: date) -> bool:
    return on.month in PRECOMPUTED.get(species_id, ())


def window_dates(species_id: str, first: date, last: date) -> Iterator[date]:
    """The days from `first` to `last` that fall in the species' window."""
    day = first
    while day <= last:
        if in_window(species_id, day):
            yield day
        day += timedelta(days=1)


def species_in_window(on: date) -> list[str]:
    return [species_id for species_id in PRECOMPUTED if in_window(species_id, on)]
