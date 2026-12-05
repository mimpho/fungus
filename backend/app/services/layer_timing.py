"""Wall time of the stages of a map layer, written as one log line.

Why: a layer that takes 30 s on Render's free instance spends it in one of a few places (the
catalogue query, the data signature, reading the stored rows, scoring) and the profile on a
developer machine cannot tell which, because the database is next door and the CPU is not
throttled. The line is only written when the layer is computed, not when an answer comes from
the cache, so the log shows what each real computation cost.

    layer excellent computed: species=0.15s signature=0.05s load=1.20s score=17.30s total=18.70s
    cells=426 rows=64752 species_n=36
"""
import logging
import time

log = logging.getLogger(__name__)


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
        log.info(
            "layer %s computed: %s total=%.2fs%s", self.layer, " ".join(self._marks), total, extra
        )
