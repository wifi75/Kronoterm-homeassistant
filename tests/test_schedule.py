import json

import pytest

import kronoterm_schedule as s
from kronoterm_schedule import Interval, ScheduleError


def test_parse_floor_monday(load_fixture):
    intervals, last_mode = s.parse_day(load_fixture("floor_mon.json"))
    assert intervals == [Interval(0, 330, 0), Interval(330, 990, 1), Interval(990, 1440, 0)]
    assert last_mode == 0


def test_parse_dhw_monday(load_fixture):
    intervals, _ = s.parse_day(load_fixture("dhw_mon.json"))
    assert intervals == [
        Interval(0, 720, 0),
        Interval(720, 1080, 3),
        Interval(1080, 1200, 0),
        Interval(1200, 1380, 2),
        Interval(1380, 1440, 0),
    ]


def test_parse_empty_day_uses_last_mode():
    resp = {"ScheduleData": [], "LastSetIntervalMode": 2, "result": "success"}
    assert s.parse_day(resp) == ([Interval(0, 1440, 2)], 2)


def test_parse_point_at_midnight_has_no_empty_first_interval():
    resp = {
        "ScheduleData": [{"hour": 0, "minute": 0, "status": 1}],
        "LastSetIntervalMode": 0,
    }
    assert s.parse_day(resp)[0] == [Interval(0, 1440, 1)]


def test_fill_day_adds_off_gaps():
    assert s.fill_day([Interval(330, 990, 1)]) == [
        Interval(0, 330, 0),
        Interval(330, 990, 1),
        Interval(990, 1440, 0),
    ]


def test_fill_day_merges_adjacent_same_mode():
    out = s.fill_day([Interval(360, 720, 1), Interval(720, 900, 1)])
    assert out == [Interval(0, 360, 0), Interval(360, 900, 1), Interval(900, 1440, 0)]


def test_fill_day_rejects_overlap():
    with pytest.raises(ScheduleError):
        s.fill_day([Interval(360, 720, 1), Interval(700, 900, 2)])


def test_fill_day_rejects_non_quarter_hour():
    with pytest.raises(ScheduleError):
        s.fill_day([Interval(367, 720, 1)])


@pytest.mark.parametrize(
    "slot",
    [Interval(720, 720, 1), Interval(900, 720, 1), Interval(0, 1455, 1), Interval(0, 60, 9)],
)
def test_fill_day_rejects_invalid_slot(slot):
    with pytest.raises(ScheduleError):
        s.fill_day([slot])


def _decode(form):
    return json.loads(form["ScheduleData"])["schedule_intervals"]


def test_save_form_floor_matches_portal():
    day = s.fill_day([Interval(330, 990, 1)])
    form = s.build_save_form("floor", 0, day, 0, 6)
    assert _decode(form) == [
        {"id": 0, "hour": 5, "minutes": 30, "mode": 1},
        {"id": 1, "hour": 16, "minutes": 30, "mode": 0},
    ]
    assert form["Circle"] == "1"
    assert form["Day"] == "0"


def test_save_form_dhw_circle_and_modes():
    day = s.fill_day([Interval(720, 1080, 3), Interval(1200, 1380, 2)])
    form = s.build_save_form("dhw", 4, day, 0, 6)
    assert form["Circle"] == "5"
    assert form["Day"] == "4"
    assert [p["mode"] for p in _decode(form)] == [3, 0, 2, 0]


def test_save_form_adds_midnight_point_when_first_level_differs():
    day = s.fill_day([Interval(0, 360, 1)])
    form = s.build_save_form("floor", 1, day, 0, 6)
    assert _decode(form)[0] == {"id": 0, "hour": 0, "minutes": "00", "mode": 1}


def test_save_form_clear_day_last_mode_zero_is_empty_list():
    form = s.build_save_form("floor", 0, s.fill_day([]), 0, 6)
    assert _decode(form) == []


def test_save_form_clear_day_last_mode_nonzero_has_midnight_off():
    form = s.build_save_form("floor", 0, s.fill_day([]), 2, 6)
    assert _decode(form) == [{"id": 0, "hour": 0, "minutes": "00", "mode": 0}]


def test_save_form_minutes_are_00_string_or_int():
    day = s.fill_day([Interval(375, 450, 1)])  # 6:15 -> 7:30
    points = _decode(s.build_save_form("floor", 0, day, 0, 6))
    assert points[0]["minutes"] == 15 and isinstance(points[0]["minutes"], int)
    assert points[1]["minutes"] == 30


def test_save_form_too_many_changes_raises():
    day = s.fill_day([Interval(60, 120, 1), Interval(180, 240, 1), Interval(300, 360, 1)])
    with pytest.raises(ScheduleError):
        s.build_save_form("floor", 0, day, 0, 5)  # 6 punti > 5


def test_mode_at_boundaries():
    day = s.fill_day([Interval(330, 990, 1)])
    assert s.mode_at(day, 329) == 0
    assert s.mode_at(day, 330) == 1
    assert s.mode_at(day, 989) == 1
    assert s.mode_at(day, 990) == 0
    assert s.mode_at(day, 1439) == 0


def test_queries_and_forms():
    assert s.read_query("floor") == {"TopPage": "2", "Subpage": "3", "Action": "1"}
    assert s.read_query("dhw") == {"TopPage": "2", "Subpage": "7", "Action": "1"}
    assert s.save_query("dhw") == {"TopPage": "2", "Subpage": "7", "Action": "2"}
    assert s.read_form(6) == {"day": "6"}
