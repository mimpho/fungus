"""The process' memory: what each nightly job leaves behind, and giving the free part back.

Why: Render's free instance kills the process above 512 MB, and it did at 01:14 UTC on 2026-12-10,
in the middle of the cell refresh. What a job frees stays inside the process unless glibc is asked
to return it (`malloc_trim`), so the next job starts from the highest the last one reached.
"""
import asyncio
import ctypes
import logging
import sys
from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager

from app.services.layer_timing import memory_mb

log = logging.getLogger(__name__)


def _glibc_trim():
    """glibc's `malloc_trim`, or None where there is no glibc (macOS, Alpine)."""
    if sys.platform != "linux":
        return None
    try:
        return ctypes.CDLL("libc.so.6").malloc_trim
    except (OSError, AttributeError):
        return None


_trim = _glibc_trim()


async def release() -> None:
    """Gives the memory that is free inside the process back to the system. In a worker thread:
    walking a big heap takes a moment, and ctypes lets the other threads run meanwhile."""
    if _trim is not None:
        await asyncio.to_thread(_trim, 0)


@asynccontextmanager
async def job(name: str) -> AsyncGenerator[None, None]:
    """Runs a job, releases its memory and writes one line, however the job ended:

        Job memory: cell refresh 206 -> 464 MB, 231 MB once released (peak 475)
    """
    before, _ = memory_mb()
    try:
        yield
    finally:
        after, _ = memory_mb()
        await release()
        released, peak = memory_mb()
        if released is not None:  # not where /proc is not there
            log.info(
                "Job memory: %s %d -> %d MB, %d MB once released (peak %d)",
                name, before, after, released, peak,
            )
