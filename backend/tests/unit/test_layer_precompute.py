"""The species whose answers are precomputed in their strong season (feat/stored-answers-species):
the list, its windows, and what the cap does with them. No DB."""
from datetime import date

from sqlalchemy.dialects import postgresql

from app.services import layer_answer_store as store
from app.services import layer_precompute as pre


def _sql(statement) -> str:
    return str(statement.compile(dialect=postgresql.dialect()))


class TestList:
    def test_every_species_has_a_window_of_at_most_four_consecutive_months(self):
        assert pre.PRECOMPUTED
        for species_id, months in pre.PRECOMPUTED.items():
            assert species_id.startswith("esp-")
            assert 1 <= len(months) <= 4, species_id
            assert all(1 <= m <= 12 for m in months)
            assert list(months) == sorted(months)
            assert months[-1] - months[0] == len(months) - 1, species_id

    def test_the_agreed_species_and_windows(self):
        assert pre.PRECOMPUTED == {
            "esp-001": (8, 9, 10, 11),   # Boletus edulis
            "esp-035": (9, 10, 11, 12),  # Lactarius deliciosus
            "esp-036": (9, 10, 11),      # Lactarius sanguifluus
            "esp-045": (7, 8, 9, 10),    # Cantharellus cibarius
            "esp-049": (9, 10, 11, 12),  # Craterellus lutescens
            "esp-050": (9, 10, 11, 12),  # Craterellus tubaeformis
            "esp-091": (10, 11, 12),     # Tricholoma portentosum
        }


class TestWindow:
    def test_a_date_inside_the_window(self):
        assert pre.in_window("esp-001", date(2026, 10, 30))

    def test_a_date_outside_the_window(self):
        assert not pre.in_window("esp-001", date(2026, 3, 1))

    def test_a_species_that_is_not_on_the_list_is_never_in_a_window(self):
        assert not pre.in_window("esp-999", date(2026, 10, 30))

    def test_the_dates_of_a_species_between_two_days(self):
        days = list(pre.window_dates("esp-091", date(2025, 9, 28), date(2025, 10, 3)))
        assert days == [date(2025, 10, d) for d in (1, 2, 3)]

    def test_the_species_whose_window_holds_a_date(self):
        assert pre.species_in_window(date(2026, 7, 15)) == ["esp-045"]
        assert pre.species_in_window(date(2026, 2, 1)) == []


class TestCapExemption:
    def test_total_bytes_leaves_out_the_protected_species(self):
        sql = _sql(store.total_bytes_statement("species", exclude=["esp-001"]))
        assert "species_id NOT IN" in sql

    def test_eviction_never_picks_a_protected_species(self):
        sql = _sql(store.evict_statement("species", 1000, keep=["esp-001"]))
        assert "species_id NOT IN" in sql and "ORDER BY" in sql

    def test_without_a_list_the_statements_are_as_before(self):
        assert "NOT IN" not in _sql(store.total_bytes_statement("species"))
        assert "NOT IN" not in _sql(store.evict_statement("species", 1000))
