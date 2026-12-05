"""Stage timing of the map's scoring layers (`Stages`). The endpoints' log lines are tested with
the layer endpoints, in test_layer_probability.py. Pure, no DB."""
import logging

from app.services.layer_timing import Stages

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
        assert text.endswith("cells=3 rows=30")

    def test_without_marks_it_still_writes_the_total(self, caplog):
        caplog.set_level(logging.INFO, logger=LOGGER)
        Stages("demo").done()
        assert "total=" in caplog.records[0].getMessage()
