"""Storico degli sbrinamenti: dalla serie D24 delle tendenze alle entità."""

import importlib
import importlib.util
import json
import pathlib
import sys
import types
from datetime import datetime
from zoneinfo import ZoneInfo

import pytest

ROOT = pathlib.Path(__file__).resolve().parent.parent
COMPONENT = ROOT / "custom_components/kronoterm"
DAYS = json.loads((ROOT / "tests/fixtures/trend_defrost_days.json").read_text("utf-8"))
ROME = ZoneInfo("Europe/Rome")


def _load(name):
    spec = importlib.util.spec_from_file_location(f"kt_defrost_{name}", COMPONENT / f"{name}.py")
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


R, D = _load("regs"), _load("cloud_data")
SENSORS = {d.key: d for d in D.SENSORS}


def _page(ts, ev, last=None):
    return {"trend_data": {"type": "day", "D24": {"ts": ts, "ev": ev, "last": last}}}


def _episode(start, end=None):
    return {"start": start, "end": end}


def test_episodes_of_a_day():
    assert R.defrost_episodes(DAYS["2026-12-26"]) == [
        _episode(1798264978, 1798265327),
        _episode(1798270227, 1798270580),
        _episode(1798275610, 1798275950),
    ]


def test_day_without_defrosts_is_empty_and_not_missing():
    assert R.defrost_episodes(DAYS["2026-12-25"]) == []


def test_day_that_starts_inside_a_defrost_has_its_real_start():
    assert R.defrost_episodes(DAYS["2026-12-24"]) == [
        _episode(1798066680, 1798067000),
        _episode(1798100000, 1798100360),
    ]
    # Ancora in corso, senza altri cambi nel giorno
    assert R.defrost_episodes(_page([], [], [1000, 1])) == [_episode(1000)]


def test_defrost_open_at_the_end_of_the_day_has_no_end():
    assert R.defrost_episodes(_page([10, 20, 30], [1, 0, 1])) == [_episode(10, 20), _episode(30)]


@pytest.mark.parametrize(
    "page",
    [
        None,
        {},
        {"result": "failure", "desc": "Access denied!"},
        {"trend_data": {}},
        {"trend_data": {"D24": None}},
        _page(None, None),
        _page([1, 2], [1]),
        _page(["x"], [1]),
    ],
)
def test_page_without_a_valid_series_is_not_a_day_without_defrosts(page):
    assert R.defrost_episodes(page) is None


def test_malformed_changes_are_ignored():
    episodes = R.defrost_episodes(
        _page([None, "10", 15, 20, "x", 30], [1, "1", 7, 0, 0, None], ["x", 1])
    )
    assert episodes == [_episode(10, 20)]
    # Fine senza inizio, cambi non in ordine, due inizi di fila, ripetizioni
    assert R.defrost_episodes(_page([5], [0])) == []
    assert R.defrost_episodes(_page([20, 10], [0, 1])) == [_episode(10, 20)]
    assert R.defrost_episodes(_page([10, 50, 60], [1, 1, 0])) == [_episode(10), _episode(50, 60)]
    assert R.defrost_episodes(_page([10, 10, 20], [1, 1, 0])) == [_episode(10, 20)]
    # "last" non è prima dei cambi del giorno: non è l'inizio di niente
    assert R.defrost_episodes(_page([10, 20], [1, 0], [30, 1])) == [_episode(10, 20)]


def test_merge_joins_a_defrost_across_midnight():
    before, after = [_episode(10, 20), _episode(90)], [_episode(90, 110), _episode(200)]
    merged = [_episode(10, 20), _episode(90, 110), _episode(200)]
    assert R.merge_defrosts([before, after]) == merged
    assert R.merge_defrosts([after, before]) == merged
    assert R.merge_defrosts([]) == []


def test_count_of_the_last_24_hours():
    now = 1_000_000
    starts = [now - 90_000, now - 86_400, now - 86_399, now - 10, now, now + 60]
    assert R.count_defrost_starts([_episode(s) for s in starts], now) == 3
    assert R.count_defrost_starts([], now) == 0


def _data(episodes, starts=2):
    timeline = {"episodes": episodes, "days": 6, "missing_days": ["2026-12-20"], "timezone": ROME}
    return {"defrost_history": {"starts_24h": starts, "timeline": timeline}}


def test_entity_values():
    data = _data([_episode(1798264978, 1798265327), _episode(1798270227)])
    count, history = SENSORS["defrosts_24h"], SENSORS["defrost_history"]
    assert D.read(count, data) == (True, 2)
    assert (count.state_class, history.device_class) == ("measurement", "timestamp")
    available, start = D.read(history, data)
    assert available and start == datetime(2026, 12, 26, 8, 30, 27, tzinfo=ROME)
    assert D.attributes(history, data) == {
        "days": 6,
        "missing_days": ["2026-12-20"],
        "episodes": [
            {"start": "2026-12-26T07:02:58+01:00", "end": "2026-12-26T07:08:47+01:00"},
            {"start": "2026-12-26T08:30:27+01:00", "end": None},
        ],
    }


def test_entity_without_defrosts_and_without_data():
    count, history = SENSORS["defrosts_24h"], SENSORS["defrost_history"]
    empty = _data([], 0)
    assert D.read(count, empty) == (True, 0)
    assert D.read(history, empty) == (True, None)
    assert D.attributes(history, empty)["episodes"] == []
    # Ieri non è ancora stato letto: il conteggio non è noto, lo storico sì
    assert D.read(count, _data([], None)) == (False, None)
    coordinator = types.SimpleNamespace(data=_data([], None))
    assert D.is_published(count, coordinator) and D.is_published(history, coordinator)
    for data in ({"defrost_history": None}, {}):
        assert D.read(count, data) == D.read(history, data) == (False, None)
        assert D.attributes(history, data) == {}
        assert D.is_published(history, types.SimpleNamespace(data=data))


def test_the_attribute_keeps_only_the_newest_defrosts():
    data = _data([_episode(1798000000 + n * 600) for n in range(500)])
    episodes = D.attributes(SENSORS["defrost_history"], data)["episodes"]
    assert len(episodes) == 200
    last = D.read(SENSORS["defrost_history"], data)[1]
    assert episodes[-1]["start"] == last.isoformat()


def test_real_entity_does_not_send_the_list_to_the_recorder():
    pytest.importorskip("homeassistant")
    pytest.importorskip("sqlalchemy")
    sys.path.insert(0, str(ROOT))
    try:
        sensor = importlib.import_module("custom_components.kronoterm.sensor")
    finally:
        sys.path.remove(str(ROOT))
    data = _data([_episode(1798264978, 1798265327)])
    coordinator = types.SimpleNamespace(
        data=data, last_update_success=True, config_entry=types.SimpleNamespace(entry_id="e")
    )
    entity = sensor.KronotermCloudValueSensor(coordinator, {}, SENSORS["defrost_history"])
    assert entity.available and entity.device_class == "timestamp"
    assert entity.native_value.isoformat() == "2026-12-26T07:02:58+01:00"
    assert len(entity.extra_state_attributes["episodes"]) == 1
    assert "episodes" in entity._Entity__combined_unrecorded_attributes


def test_fixture_has_no_personal_data():
    text = json.dumps(DAYS).lower()
    for word in ("device", "hp_id", "@", "location", "user", "name"):
        assert word not in text
