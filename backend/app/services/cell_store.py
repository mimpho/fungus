"""SQL implementation of the CellStore protocol used by app.services.cell_provider."""
import time
from collections.abc import Sequence
from dataclasses import dataclass
from datetime import date, datetime

from sqlalchemy import Float, and_, cast, func, or_, select, update
from sqlalchemy.dialects.postgresql import aggregate_order_by
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.climate_cell import Cell, CellLookup, ClimateCellHistory
from app.services import layer_arrays
from app.services.cell_provider import CellInfo

_METRICS = (
    "temp_max_c", "temp_min_c", "temp_avg_c", "soil_temp_c",
    "precipitation_mm", "humidity_pct", "wind_kmh", "source",
)
# Written with the rest, but left out of `_METRICS`, which is also what the layers that read the
# whole map select: they have no use for these, and the memory of those reads counts on Render
_WIND_DETAIL = ("wind_mean_kmh", "wind_gust_kmh", "wind_dir_deg")
# The forecast's chance of rain: written with the rest, read only by the point's forecast
_FORECAST_EXTRAS = ("precip_prob_pct",)
_BATCH = 500  # rows per INSERT (asyncpg caps bind parameters at 32,767)


def upsert_rows_statement(rows: list[dict]):
    """INSERT ... ON CONFLICT DO UPDATE that never replaces an archive day with a forecast one."""
    stmt = pg_insert(ClimateCellHistory).values(rows)
    table = ClimateCellHistory.__table__
    return stmt.on_conflict_do_update(
        index_elements=["cell_id", "date"],
        set_={col: stmt.excluded[col] for col in (*_METRICS, *_WIND_DETAIL, *_FORECAST_EXTRAS)}
        | {"fetched_at": func.now()},
        where=~((table.c.source == "archive") & (stmt.excluded.source == "forecast")),
    )


# `data_signature` is asked by every request of the map's layers, cached answers included, and
# two of its three queries scan the whole history table: ~2 s on Render's 0.1 CPU (2026-12-05).
# The data only changes when this process writes it (the nightly refresh, a cell loaded by a
# click), which forgets the remembered value; the TTL covers writes from elsewhere (the scripts
# run from a Mac against production).
SIGNATURE_TTL_S = 60.0
_signature: dict = {"value": None, "at": 0.0}


def forget_data_signature() -> None:
    """The next `data_signature` asks the database again."""
    _signature["value"] = None


def forecast_signature_statement():
    """Latest download of forecast rows: the forecast changes the layers (future days) even when
    no cell is reloaded."""
    return select(func.max(ClimateCellHistory.fetched_at)).where(
        ClimateCellHistory.source == "forecast"
    )


# What the scoring model reads of a day (ClimateDay.from_row): the digest of a window covers these
# and nothing else, so a download of the same values (the nightly refresh rewrites the last 10
# days with a new fetched_at) does not change it
_MODEL_COLUMNS = (
    "temp_max_c", "temp_min_c", "temp_avg_c", "soil_temp_c",
    "precipitation_mm", "humidity_pct", "wind_kmh",
)


@dataclass(frozen=True)
class RowsFingerprint:
    """What the stored rows of a window say, for the stored layer answers."""

    count: int
    last_date: date | None  # last day with a row in the window
    has_forecast: bool  # some row of the window is still a forecast
    digest: int  # order-free sum of a hash of every row's values (what the model reads)


def rows_fingerprint_statement(since: date, until: date):
    """One aggregate over the rows of the loaded cells in [since, until]: how many, the last day,
    whether any is a forecast and a digest of the values the model reads."""
    h = ClimateCellHistory
    row_hash = func.hashtextextended(
        func.concat_ws("|", h.cell_id, h.date, *(getattr(h, c) for c in _MODEL_COLUMNS)), 0
    )
    return (
        select(
            func.count(),
            func.max(h.date),
            func.coalesce(func.bool_or(h.source == "forecast"), False),
            func.coalesce(func.sum(row_hash), 0),
        )
        .select_from(h)
        .join(Cell, Cell.id == h.cell_id)
        .where(Cell.loaded_to.is_not(None), h.date >= since, h.date <= until)
    )


def _up_to(stmt, until: date | None, recent_from: date | None):
    """`stmt` stopping at `until`, except for the days from `recent_from` on."""
    if until is None:
        return stmt
    bound = ClimateCellHistory.date <= until
    if recent_from is not None:
        bound = or_(bound, ClimateCellHistory.date >= recent_from)
    return stmt.where(bound)


def climate_statement(
    since: date,
    until: date | None = None,
    recent_from: date | None = None,
    cell_ids: Sequence[str] | None = None,
):
    """Climate rows from `since` on, ordered by cell and day. With `until` they stop there,
    except those from `recent_from` on (what tells the last day with data and the forecast)."""
    stmt = select(
        ClimateCellHistory.cell_id, ClimateCellHistory.date,
        *(getattr(ClimateCellHistory, m) for m in _METRICS if m != "source"),
        ClimateCellHistory.source, ClimateCellHistory.fetched_at,
    ).where(ClimateCellHistory.date >= since)
    stmt = _up_to(stmt, until, recent_from)
    if cell_ids is not None:
        stmt = stmt.where(ClimateCellHistory.cell_id.in_(cell_ids))
    return stmt.order_by(ClimateCellHistory.cell_id, ClimateCellHistory.date)


def climate_arrays_statement(
    since: date, until: date | None = None, recent_from: date | None = None
):
    """The rows of `climate_statement`, one per cell: every column an array in date order, the
    numeric ones cast to float8 (the same float as Python's `float(Decimal)`). Postgres does the
    grouping, so the API builds ~430 rows instead of ~65,000 (layer_arrays)."""
    h = ClimateCellHistory

    def agg(column, name: str):
        return func.array_agg(aggregate_order_by(column, h.date)).label(name)

    stmt = select(
        h.cell_id,
        agg(h.date, "date"),
        *(agg(cast(getattr(h, f), Float), f) for f in layer_arrays.FIELDS),
        agg(h.fetched_at, "fetched_at"),
    ).where(h.date >= since)
    return _up_to(stmt, until, recent_from).group_by(h.cell_id)


def rain_statement(since: date, before: date):
    """The days in [since, before) with only what the rain needs of a past day."""
    return select(
        ClimateCellHistory.cell_id, ClimateCellHistory.date, ClimateCellHistory.precipitation_mm,
        ClimateCellHistory.source, ClimateCellHistory.fetched_at,
    ).where(and_(ClimateCellHistory.date >= since, ClimateCellHistory.date < before))


def temperature_statement(since: date, before: date):
    """The days in [since, before) with only what the temperature needs of a past day."""
    return select(
        ClimateCellHistory.cell_id, ClimateCellHistory.date,
        ClimateCellHistory.temp_min_c, ClimateCellHistory.temp_avg_c,
        ClimateCellHistory.temp_max_c, ClimateCellHistory.source, ClimateCellHistory.fetched_at,
    ).where(and_(ClimateCellHistory.date >= since, ClimateCellHistory.date < before))


def _wind_columns():
    return [getattr(ClimateCellHistory, name) for name in _WIND_DETAIL]


def wind_statement(
    since: date, before: date, *, until: date | None = None, recent_from: date | None = None
):
    """The days in [since, before) with only what the wind needs of a past day; `until` and
    `recent_from` as in `climate_statement`."""
    stmt = select(
        ClimateCellHistory.cell_id, ClimateCellHistory.date, *_wind_columns(),
        ClimateCellHistory.source, ClimateCellHistory.fetched_at,
    ).where(and_(ClimateCellHistory.date >= since, ClimateCellHistory.date < before))
    return _up_to(stmt, until, recent_from)


def wind_ahead_statement(since: date):
    """The days from `since` on, whole (a forecast day counts only while the forecast is
    complete up to it), with the wind detail."""
    return climate_statement(since).add_columns(*_wind_columns())


def wind_data_from_statement(min_cells: int):
    """The first day on which at least `min_cells` cells have the three wind figures."""
    days = (
        select(ClimateCellHistory.date)
        .where(and_(*(column.is_not(None) for column in _wind_columns())))
        .group_by(ClimateCellHistory.date)
        .having(func.count() >= min_cells)
        .subquery()
    )
    return select(func.min(days.c.date))


def _info(cell: Cell) -> CellInfo:
    return CellInfo(
        cell.id, cell.lat, cell.lon, cell.elevation_m, cell.loaded_from, cell.loaded_to,
        cell.created_by, cell.refreshed_at,
    )


class SqlCellStore:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def get_lookup(self, key: tuple[int, int]) -> str | None:
        return await self.db.scalar(
            select(CellLookup.cell_id).where(
                CellLookup.lat_key == key[0], CellLookup.lon_key == key[1]
            )
        )

    async def save_lookup(self, key: tuple[int, int], cell_id: str) -> None:
        await self.db.execute(
            pg_insert(CellLookup)
            .values(lat_key=key[0], lon_key=key[1], cell_id=cell_id)
            .on_conflict_do_nothing()
        )
        await self.db.commit()

    async def known_lookup_keys(self, keys: list[tuple[int, int]]) -> set[tuple[int, int]]:
        """Which of these 500 m buckets already point to a cell (so they are not probed again)."""
        if not keys:
            return set()
        lat_keys = [k[0] for k in keys]
        rows = await self.db.execute(
            select(CellLookup.lat_key, CellLookup.lon_key).where(
                CellLookup.lat_key.between(min(lat_keys), max(lat_keys))
            )
        )
        return set(keys) & {(r[0], r[1]) for r in rows}

    async def list_cells(self) -> list[CellInfo]:
        """Every cell, loaded or not."""
        rows = await self.db.scalars(select(Cell).order_by(Cell.id))
        return [_info(c) for c in rows]

    async def get_cell(self, cell_id: str) -> CellInfo | None:
        cell = await self.db.get(Cell, cell_id)
        if cell is not None:
            await self.db.refresh(cell)  # another request may have loaded it meanwhile
        return _info(cell) if cell else None

    async def create_cell(self, cell: CellInfo) -> None:
        await self.db.execute(
            pg_insert(Cell)
            .values(
                id=cell.id, lat=cell.lat, lon=cell.lon, elevation_m=cell.elevation_m,
                created_by=cell.created_by,
            )
            .on_conflict_do_nothing()
        )
        await self.db.commit()

    async def count_cells_created_since(self, since: datetime) -> int:
        return await self.db.scalar(
            select(func.count()).select_from(Cell).where(Cell.created_at >= since)
        )

    async def count_cells_created_by_since(self, user_id: int, since: datetime) -> int:
        return await self.db.scalar(
            select(func.count())
            .select_from(Cell)
            .where(Cell.created_by == user_id, Cell.created_at >= since)
        )

    async def upsert_rows(self, rows: list[dict]) -> None:
        for i in range(0, len(rows), _BATCH):
            await self.db.execute(upsert_rows_statement(rows[i : i + _BATCH]))
        forget_data_signature()

    async def oldest_forecast_date(self, cell_id: str, before: date) -> date | None:
        """The oldest day of the cell before `before` still stored as provisional (`forecast`)."""
        return await self.db.scalar(
            select(func.min(ClimateCellHistory.date)).where(
                ClimateCellHistory.cell_id == cell_id,
                ClimateCellHistory.source == "forecast",
                ClimateCellHistory.date < before,
            )
        )

    async def history(self, cell_id: str) -> list[ClimateCellHistory]:
        """Every stored day of the cell, oldest first."""
        rows = await self.db.scalars(
            select(ClimateCellHistory)
            .where(ClimateCellHistory.cell_id == cell_id)
            .order_by(ClimateCellHistory.date)
        )
        return list(rows)

    async def data_signature(self) -> tuple:
        """Cheap fingerprint of what the layers read: it changes when a cell is loaded or
        refreshed or climate rows are written (the last download of the forecast included, which
        the layers show up to a week ahead), so cached layer answers can be told apart.

        Remembered for SIGNATURE_TTL_S, and forgotten when this store writes rows or cells."""
        remembered = _signature["value"]
        if remembered is not None and time.monotonic() - _signature["at"] < SIGNATURE_TTL_S:
            return remembered
        cells = (
            await self.db.execute(
                select(func.count(), func.max(Cell.refreshed_at), func.max(Cell.loaded_to))
                .where(Cell.loaded_to.is_not(None))
            )
        ).one()
        fetched = await self.db.scalar(select(func.max(ClimateCellHistory.fetched_at)))
        forecast_fetched = await self.db.scalar(forecast_signature_statement())
        value = (*cells, fetched, forecast_fetched)
        _signature.update(value=value, at=time.monotonic())
        return value

    async def rows_fingerprint(self, since: date, until: date) -> RowsFingerprint:
        """See `rows_fingerprint_statement`."""
        count, last, forecast, digest = (
            await self.db.execute(rows_fingerprint_statement(since, until))
        ).one()
        return RowsFingerprint(count, last, bool(forecast), int(digest))

    async def loaded_cells_climate(
        self,
        since: date,
        *,
        until: date | None = None,
        recent_from: date | None = None,
        cell_ids: Sequence[str] | None = None,
    ) -> list[tuple[CellInfo, list]]:
        """Every loaded cell (or those of `cell_ids`) with its days from `since` on (oldest
        first, the stored forecast included, with its `source` and `fetched_at`; see
        `climate_statement` for the bounds): one query for the cells and one for all the rows,
        for the layers that read the whole map at once."""
        cells = [
            c for c in await self.list_cells()
            if c.loaded_to is not None and (cell_ids is None or c.id in cell_ids)
        ]
        if not cells:
            return []
        rows = await self.db.execute(climate_statement(since, until, recent_from, cell_ids))
        return self._by_cell(cells, rows)

    async def loaded_cells_climate_arrays(
        self, since: date, *, until: date | None = None, recent_from: date | None = None
    ) -> list[tuple[CellInfo, layer_arrays.CellArrays]]:
        """`loaded_cells_climate` for the numpy engine: each loaded cell with its rows as arrays
        (`layer_arrays.CellArrays`; empty arrays for a cell without rows)."""
        cells = [c for c in await self.list_cells() if c.loaded_to is not None]
        if not cells:
            return []
        rows = await self.db.execute(climate_arrays_statement(since, until, recent_from))
        by_cell = {r.cell_id: layer_arrays.CellArrays.from_row(r) for r in rows}
        empty = layer_arrays.CellArrays.from_rows([])
        return [(c, by_cell.get(c.id, empty)) for c in cells]

    async def loaded_cells_rain(self, since: date, today: date) -> list[tuple[CellInfo, list]]:
        """Like `loaded_cells_climate`, for the weekly rain: the past days carry only the rain
        and where it came from; from `today` on they are whole, since a forecast day counts only
        when it is complete."""
        return await self._light_cells(rain_statement(since, today), today)

    async def loaded_cells_temperature(
        self, since: date, today: date
    ) -> list[tuple[CellInfo, list]]:
        """Like `loaded_cells_rain`, with the temperatures of the past days."""
        return await self._light_cells(temperature_statement(since, today), today)

    async def loaded_cells_wind(
        self, since: date, today: date, *, until: date | None = None,
        recent_from: date | None = None,
    ) -> list[tuple[CellInfo, list]]:
        """Like `loaded_cells_temperature`, with the wind detail, which no other read carries.
        For an old date the past stops at `until` (see `climate_statement`)."""
        past = wind_statement(since, today, until=until, recent_from=recent_from)
        return await self._light_cells(past, today, wind_ahead_statement(today))

    async def wind_data_from(self) -> date | None:
        """The first day on which at least half of the loaded cells have the wind detail, so
        that a cell loaded later, with its months of history, does not speak for all."""
        loaded = await self.db.scalar(
            select(func.count()).select_from(Cell).where(Cell.loaded_to.is_not(None))
        )
        if not loaded:
            return None
        return await self.db.scalar(wind_data_from_statement((loaded + 1) // 2))

    async def _light_cells(
        self, past_days, today: date, ahead_days=None
    ) -> list[tuple[CellInfo, list]]:
        """Every loaded cell with the columns of `past_days` up to yesterday and its whole rows
        from `today` on (`ahead_days`: another query for those)."""
        cells = [c for c in await self.list_cells() if c.loaded_to is not None]
        if not cells:
            return []
        past = await self.db.execute(
            past_days.order_by(ClimateCellHistory.cell_id, ClimateCellHistory.date)
        )
        ahead = await self.db.execute(
            climate_statement(today) if ahead_days is None else ahead_days
        )
        return self._by_cell(cells, [*past, *ahead])

    @staticmethod
    def _by_cell(cells: list[CellInfo], rows) -> list[tuple[CellInfo, list]]:
        by_cell: dict[str, list] = {}
        for row in rows:
            by_cell.setdefault(row.cell_id, []).append(row)
        return [(c, by_cell.get(c.id, [])) for c in cells]

    async def mark_loaded(
        self, cell_id: str, loaded_from: date, loaded_to: date, at: datetime | None
    ) -> None:
        await self.db.execute(
            update(Cell)
            .where(Cell.id == cell_id)
            .values(loaded_from=loaded_from, loaded_to=loaded_to, refreshed_at=at)
        )
        await self.db.commit()
        forget_data_signature()  # again after the commit: a request may have read it in between
