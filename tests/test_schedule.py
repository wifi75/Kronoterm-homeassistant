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


def test_minutes_to_hhmm():
    assert s.minutes_to_hhmm(330) == "05:30"
    assert s.minutes_to_hhmm(0) == "00:00"
    assert s.minutes_to_hhmm(1440) == "24:00"


def test_hhmm_to_minutes():
    assert s.hhmm_to_minutes("05:30") == 330
    assert s.hhmm_to_minutes("5:30") == 330
    assert s.hhmm_to_minutes("24:00") == 1440


@pytest.mark.parametrize("text", ["25:00", "12:7", "ab", "24:15", "-1:00", ""])
def test_hhmm_to_minutes_rejects_invalid(text):
    with pytest.raises(ScheduleError):
        s.hhmm_to_minutes(text)


def test_mode_key_roundtrip():
    assert s.mode_key(3) == "comfort"
    assert s.key_to_mode("eco") == 2
    assert [s.key_to_mode(s.mode_key(m)) for m in range(4)] == [0, 1, 2, 3]
    with pytest.raises(ScheduleError):
        s.key_to_mode("turbo")


def test_week_attribute_lists_only_non_off_slots(load_fixture):
    monday, _ = s.parse_day(load_fixture("floor_mon.json"))
    off_day = [Interval(0, 1440, 0)]
    week = {0: monday, **{d: off_day for d in range(1, 7)}}
    attr = s.week_attribute(week)
    assert attr["monday"] == [{"start": "05:30", "end": "16:30", "mode": "normal"}]
    assert attr["sunday"] == []
    assert list(attr) == [
        "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"
    ]


def test_slots_from_service_converts_and_orders():
    slots = [
        {"start": "20:00", "end": "23:00", "mode": "eco"},
        {"start": "12:00", "end": "18:00", "mode": "comfort"},
    ]
    assert s.slots_from_service(slots) == [
        Interval(1200, 1380, 2),
        Interval(720, 1080, 3),
    ]


def test_slots_from_service_end_of_day():
    assert s.slots_from_service([{"start": "22:00", "end": "24:00", "mode": "normal"}]) == [
        Interval(1320, 1440, 1)
    ]


@pytest.mark.parametrize(
    "slot",
    [
        {"start": "99:00", "end": "10:00", "mode": "normal"},
        {"start": "08:00", "end": "10:00", "mode": "turbo"},
        {"start": "08:00", "mode": "normal"},
    ],
)
def test_slots_from_service_rejects_bad_input(slot):
    with pytest.raises(ScheduleError):
        s.slots_from_service([slot])


@pytest.mark.parametrize(("circuit", "circle"), [("dhw", "5"), ("floor", "1")])
@pytest.mark.parametrize(
    "extra",
    [
        [],
        [{"start": "19:00", "end": "21:00", "mode": "comfort"}],
        [{"start": "06:00", "end": "08:00", "mode": "comfort"}],
    ],
)
def test_touching_slots_keep_their_level_from_service_to_attribute(circuit, circle, extra):
    slots = [
        {"start": "08:00", "end": "18:00", "mode": "normal"},
        {"start": "18:00", "end": "19:00", "mode": "eco"},
        *extra,
    ]
    day = s.fill_day(s.slots_from_service(slots))
    form = s.build_save_form(circuit, 0, day, 0, 6)
    assert form["Circle"] == circle
    # Il portale restituisce gli stessi punti con i nomi della lettura.
    response = {
        "ScheduleData": [
            {"hour": p["hour"], "minute": int(p["minutes"]), "status": p["mode"]}
            for p in _decode(form)
        ],
        "LastSetIntervalMode": 0,
    }
    parsed, _ = s.parse_day(response)
    assert parsed == day
    assert s.week_attribute({0: parsed})["monday"] == sorted(
        slots, key=lambda slot: slot["start"]
    )
