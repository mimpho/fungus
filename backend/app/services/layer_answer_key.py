"""When a layer answer can be stored for good, and what makes its key.

A date's answer is final when no row of the window the layer reads is still a forecast: the rows
carry `source`, and the upsert never replaces an archive row with a forecast one, so a past day
that is archive is history. The key is a hash of everything the answer is computed from, so a day
filled or corrected later, an edited species, a new cell or a new scoring version make a new key
by themselves and the old rows simply age out. Not in the key: `today` (a final answer does not
depend on it; the fields that do are added when it is read) and `refreshed_at` (rewritten by
every refresh, it would invalidate everything every night).
"""
import hashlib
from collections.abc import Sequence
from datetime import date

from app.services.cell_provider import CellInfo
from app.services.cell_store import RowsFingerprint
from app.services.layer_probability import (
    BAND_SPREAD_M,
    BAND_STEP_M,
    HISTORY_MARGIN_DAYS,
    history_start,
)
from app.services.point_species import SpeciesRecord
from app.services.scoring_v2 import MODEL_VERSION
from app.services.zone_scores import V2_WINDOW_DAYS

# Raise it when the layer's answer is computed differently without MODEL_VERSION changing (the
# forest or substrate tables, the altitude fit, the shape of the answer): stored answers of the
# old version are no longer served.
ANSWER_VERSION = 1


def fingerprint_window(today: date, on: date) -> tuple[date, date]:
    """The days whose rows the answer for `on` is made of. For a past date it does not move with
    `today`."""
    return history_start(today, on), on


def is_final(fp: RowsFingerprint, today: date, on: date) -> bool:
    """The answer for `on` will not change: it is a past day, the data reaches it, and no row of
    its window is a forecast."""
    return on < today and fp.count > 0 and fp.last_date == on and not fp.has_forecast


def _digest(*parts) -> str:
    return hashlib.sha256(repr(parts).encode()).hexdigest()[:32]


def cells_digest(cells: Sequence[CellInfo]) -> str:
    """Id, position and mean elevation of each cell, whatever their order."""
    return _digest(sorted((c.id, c.lat, c.lon, c.elevation_m) for c in cells))


def answer_key(
    species: Sequence[SpeciesRecord], cells: Sequence[CellInfo], fp: RowsFingerprint
) -> str:
    """The key hash of an answer: the species in the order the answer lists them, the loaded
    cells, the fingerprint of the window and the constants the layer is built from."""
    return _digest(
        ANSWER_VERSION, MODEL_VERSION,
        (V2_WINDOW_DAYS, HISTORY_MARGIN_DAYS, BAND_STEP_M, BAND_SPREAD_M),
        tuple(species), cells_digest(cells),
        (fp.count, fp.last_date, fp.digest),
    )


def slot_key(species: Sequence[SpeciesRecord], today: date, signature: tuple) -> str:
    """The key hash of the answer of a date that is not final. Those answers depend on the day
    (the forecast that counts starts at `today`) and on the whole state of the data, which the
    layers already summarise in `SqlCellStore.data_signature`; both change every night, so a
    slot is never served after the refresh."""
    return _digest(
        "slot", ANSWER_VERSION, MODEL_VERSION,
        (V2_WINDOW_DAYS, HISTORY_MARGIN_DAYS, BAND_STEP_M, BAND_SPREAD_M),
        tuple(species), today, signature,
    )
