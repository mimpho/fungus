"""Wall time of the stages of a map layer, written as one log line.

Why: a layer that takes 30 s on Render's free instance spends it in one of a few places (the
catalogue query, the data signature, reading the stored rows, scoring) and the profile on a
developer machine cannot tell which, because the database is next door and the CPU is not
throttled. The line is only written when the layer is computed, not when an answer comes from
the cache, so the log shows what each real computation cost.

    layer excellent computed: species=0.15s signature=0.05s load=1.20s score=17.30s total=18.70s
    cells=426 rows=64752 species_n=36 rss_mb=231 peak_mb=268

`rss_mb` is the process' resident memory when the layer is done, `peak_mb` the highest it has been
since the start: Render's free instance has 512 MiB and kills the process above it (2026-12-08,
after 26 layers in a row), so the log shows how much each computation leaves behind.
"""
import logging
import resource
import time

log = logging.getLogger(__name__)


def memory_mb() -> tuple[int | None, int]:
    """(resident MB now, peak resident MB). The first is None where /proc is not there."""
    peak = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss // 1024  # KB on Linux
    try:
        with open("/proc/self/status") as status:
            for line in status:
                if line.startswith("VmRSS:"):
                    return int(line.split()[1]) // 1024, peak
    except OSError:
        pass
    return None, peak


class Stages:
    def __init__(self, layer: str) -> None:
        self.layer = layer
        self._start = self._last = time.perf_counter()
        self._marks: list[str] = []

    def mark(self, stage: str) -> None:
        """Closes a stage: the time since the previous mark (or since the start)."""
        now = time.perf_counter()
        self._marks.append(f"{stage}={now - self._last:.2f}s")
        self._last = now

    def done(self, **facts: object) -> None:
        total = time.perf_counter() - self._start
        extra = "".join(f" {name}={value}" for name, value in facts.items())
        rss, peak = memory_mb()
        if rss is not None:
            extra += f" rss_mb={rss}"
        extra += f" peak_mb={peak}"
        log.info(
            "layer %s computed: %s total=%.2fs%s", self.layer, " ".join(self._marks), total, extra
        )
