"""Stage timing of the map's scoring layers (`Stages`). The endpoints' log lines are tested with
the layer endpoints, in test_layer_probability.py. Pure, no DB."""
import logging
import re

from app.services.layer_timing import Stages, memory_mb

LOGGER = "app.services.layer_timing"


class TestStages:
    def test_it_writes_every_stage_in_order_with_the_facts(self, caplog):
        caplog.set_level(logging.INFO, logger=LOGGER)
        stages = Stages("demo")
        stages.mark("load")
        stages.mark("score")
        stages.done(cells=3, rows=30)
        (record,) = caplog.records
        text = record.getMessage()
        assert text.startswith("layer demo computed: load=")
        assert text.index("load=") < text.index("score=") < text.index("total=")
        assert " cells=3 rows=30" in text
        assert re.search(r" peak_mb=\d+$", text)

    def test_an_answer_not_computed_writes_a_served_line(self, caplog):
        caplog.set_level(logging.INFO, logger=LOGGER)
        stages = Stages("demo")
        stages.mark("key")
        stages.served()
        (record,) = caplog.records
        assert record.getMessage().startswith("layer demo served: key=")

    def test_a_computed_answer_writes_only_its_computed_line(self, caplog):
        caplog.set_level(logging.INFO, logger=LOGGER)
        stages = Stages("demo")
        stages.done(cells=3)
        stages.served()
        (record,) = caplog.records
        assert "computed" in record.getMessage()

    def test_without_marks_it_still_writes_the_total(self, caplog):
        caplog.set_level(logging.INFO, logger=LOGGER)
        Stages("demo").done()
        assert "total=" in caplog.records[0].getMessage()


class TestMemory:
    def test_it_reads_the_resident_and_the_peak_memory(self):
        rss, peak = memory_mb()
        assert peak > 0
        assert rss is None or rss > 0

    def test_the_log_line_carries_the_memory_of_the_process(self, caplog):
        caplog.set_level(logging.INFO, logger=LOGGER)
        Stages("demo").done(cells=1)
        text = caplog.records[0].getMessage()
        assert re.search(r" (rss_mb=\d+ )?peak_mb=\d+$", text)
