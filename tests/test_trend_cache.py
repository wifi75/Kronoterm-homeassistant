"""Giorni passati salvati su disco: andata e ritorno, scadenza, file non validi."""

import copy
import importlib.util
import json
import pathlib
import sys
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

import pytest

COMPONENT = pathlib.Path(__file__).resolve().parent.parent / "custom_components/kronoterm"
_spec = importlib.util.spec_from_file_location("kt_trend_cache", COMPONENT / "trend_cache.py")
T = importlib.util.module_from_spec(_spec)
sys.modules["kt_trend_cache"] = T
_spec.loader.exec_module(T)

ROME = ZoneInfo("Europe/Rome")
NOW = datetime(2026, 12, 26, 18, 0, tzinfo=ROME)
YESTERDAY = date(2026, 12, 25)
START = datetime(2026, 12, 25, tzinfo=ROME).timestamp()


def _day(start=START):
    return (
        [{"start": int(start) + 100, "end": int(start) + 400}, {"start": int(start) + 9000, "end": None}],
        [(start, 0.0), (start + 300.0, 50.5), (start + 86100.0, 60.0)],
    )


def _saved(days, complete, now=NOW):
    return json.loads(json.dumps(T.dump_days(days, complete, now)))


def test_round_trip():
    other = date(2026, 12, 24)
    days = {YESTERDAY: _day(), other: ([], None), date(2026, 12, 23): (None, [])}
    saved = _saved(days, set(days))
    assert T.load_days(saved, NOW, 6) == days
    assert saved["saved_at"] == NOW.isoformat()
    assert saved["days"][-1]["seconds"] == [0, 300, 86100]


def test_round_trip_when_the_clock_changes():
    day = date(2026, 10, 25)  # 25 ore
    start = datetime(2026, 10, 25, tzinfo=ROME).timestamp()
    days = {day: ([], [(start, 1.0), (start + 86100.0, 2.0)])}
    now = datetime(2026, 10, 26, 9, tzinfo=ROME)
    assert T.load_days(_saved(days, {day}, now), now, 6) == days


def test_expired_future_and_incomplete_days_are_left_out():
    days = {NOW.date() - timedelta(days=back): ([], None) for back in range(-1, 9)}
    loaded = T.load_days(_saved(days, set(days)), NOW, 6)
    assert sorted(loaded) == [date(2026, 12, day) for day in range(20, 26)]
    # Il 26 salvato alle 18, letto il giorno dopo: non è completo
    saved = _saved({YESTERDAY: _day(), NOW.date(): ([], None)}, {YESTERDAY})
    assert [day["complete"] for day in saved["days"]] == [True, False]
    assert list(T.load_days(saved, NOW + timedelta(days=1), 6)) == [YESTERDAY]


@pytest.mark.parametrize("saved", [None, [], "x", {}, {"days": None}, {"days": [None, 3, {}]}])
def test_corrupt_content_is_empty(saved):
    assert T.load_days(saved, NOW, 6) == {}


@pytest.mark.parametrize(
    "change",
    [
        {"date": "ieri"}, {"date": 5}, {"complete": 1}, {"defrosts": [[1]]}, {"defrosts": [["a", 2]]},
        {"hz": [1]}, {"hz": [1, "x", 2]}, {"hz": [1, -5, 2]}, {"seconds": None}, {"seconds": [300, 0, 600]},
        {"seconds": [0, 300, 999999]}, {"hz": None, "defrosts": None},
    ],
)
def test_a_day_not_valid_does_not_lose_the_others(change):
    other = date(2026, 12, 24)
    saved = _saved({YESTERDAY: _day(), other: ([], None)}, {YESTERDAY, other})
    broken = copy.deepcopy(saved)
    broken["days"][1].update(change)
    assert T.load_days(broken, NOW, 6) == {other: ([], None)}
